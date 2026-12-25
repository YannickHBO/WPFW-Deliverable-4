using System.Threading.RateLimiting;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Demo;

public interface IDemoService
{
    DemoStartDto Start();

    /// <summary>The demo plan as an editor sees it, after the visitor's changes.</summary>
    Task<TrainingPlanDto> PlanAsync(DemoStateDto state);

    Task<ActivityDetailDto?> RunAsync(int id, DemoStateDto state);

    /// <summary>The demo's activity list, like the real overview, with the visitor's uploads in it.</summary>
    Task<ActivityListDto> RunsAsync(DemoStateDto state, string? sport, int? year, int skip, int take);

    /// <summary>The demo's plans overview: its plan, with the score after the visitor's changes, and an earlier one.</summary>
    Task<IReadOnlyList<TrainingPlanSummaryDto>> PlansAsync(DemoStateDto state);

    /// <summary>A run's measurements, gzipped JSON.</summary>
    Task<byte[]?> StreamAsync(int id, DemoStateDto state);

    /// <summary>Uploads a sample file on top of the state; null when there is no sample by that name.</summary>
    Task<ActivityUploadResult?> UploadAsync(DemoStateDto state, string file);
}

/// <summary>
/// The try-it demo of the training plan, on the real services: every request gets its own copy of a made-up database
/// in memory, applies what the visitor did (kept in their browser), answers, and throws the copy away. Nothing reaches
/// my database, and visitors can't see each other's changes.
/// </summary>
public sealed class DemoService(TimeProvider time) : IDemoService, IDisposable
{
    public const string LimiterKey = "demo";

    /// <summary>Requests per minute, for all visitors together: every request builds a database in memory.</summary>
    public const int RequestsPerMinute = 300;

    public const int MaxMoves = 300;
    public const int MaxEvents = 20;
    public const int MaxUploads = 10;
    public const int MaxNotes = 60;

    // Built on the first request (the runs are written as FIT files and uploaded), then copied for every request.
    private readonly Lazy<Task<SqliteConnection>> template = new(() => BuildTemplateAsync(time));
    private readonly SemaphoreSlim copying = new(1, 1);

    public DemoStartDto Start() => new(
        new DemoStateDto([], DemoData.Events.ToList(), [], DemoData.Notes.ToList()),
        DemoData.Samples.Select(s => s.Name).ToList());

    public async Task<TrainingPlanDto> PlanAsync(DemoStateDto state)
    {
        await using var sandbox = await OpenAsync(state);
        return (await sandbox.Plans.GetAsync(sandbox.PlanId, asEditor: true))!;
    }

    public async Task<ActivityDetailDto?> RunAsync(int id, DemoStateDto state)
    {
        await using var sandbox = await OpenAsync(state);
        return await sandbox.Activities.GetAsync(id, asEditor: true);
    }

    public async Task<ActivityListDto> RunsAsync(DemoStateDto state, string? sport, int? year, int skip, int take)
    {
        await using var sandbox = await OpenAsync(state);
        return await sandbox.Activities.ListAsync(sport, year, skip, take, asEditor: true);
    }

    public async Task<IReadOnlyList<TrainingPlanSummaryDto>> PlansAsync(DemoStateDto state)
    {
        await using var sandbox = await OpenAsync(state);
        return await sandbox.Plans.ListAsync(asEditor: true);
    }

    public async Task<byte[]?> StreamAsync(int id, DemoStateDto state)
    {
        await using var sandbox = await OpenAsync(state);
        return await sandbox.Activities.GetStreamAsync(id, asEditor: true);
    }

    public async Task<ActivityUploadResult?> UploadAsync(DemoStateDto state, string file)
    {
        if (DemoData.SampleFile(file) is not { } bytes) return null;
        await using var sandbox = await OpenAsync(state);
        return await sandbox.Activities.UploadAsync(bytes);
    }

    /// <summary>A fresh copy of the demo database with the visitor's uploads, moves and events, in that order.</summary>
    private async Task<Sandbox> OpenAsync(DemoStateDto state)
    {
        var source = await template.Value;
        var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();
        await copying.WaitAsync(); // One connection can't be read by two copies at once.
        try
        {
            source.BackupDatabase(connection);
        }
        finally
        {
            copying.Release();
        }

        var sandbox = new Sandbox(connection, time);
        foreach (var name in (state.Uploads ?? []).Distinct())
        {
            if (DemoData.SampleFile(name) is { } bytes) await sandbox.Activities.UploadAsync(bytes);
        }
        // The demo has no publishing: an upload counts like the runs that were there, its records included.
        if (state.Uploads is { Count: > 0 })
            await sandbox.Db.Activities.ExecuteUpdateAsync(set => set.SetProperty(a => a.IsPublished, true));
        // A move the demo doesn't allow (an unknown run, a date outside the plan) changes nothing.
        foreach (var move in state.Moves ?? [])
        {
            await sandbox.Activities.SetPlanDayAsync(move.RunId!.Value, move.Date is null ? null : sandbox.PlanId, move.Date);
        }
        foreach (var e in state.Events ?? [])
        {
            await sandbox.Events.CreateAsync(e.Kind!, e.From!.Value, e.To ?? e.From.Value, e.Note, e.IsPublished ?? false);
        }
        foreach (var note in state.Notes ?? [])
        {
            await sandbox.Plans.SetDayNoteAsync(sandbox.PlanId, note.Date!.Value, note.Note);
        }
        return sandbox;
    }

    private static async Task<SqliteConnection> BuildTemplateAsync(TimeProvider time)
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();
        await using var sandbox = new Sandbox(connection, time, ownsConnection: false);
        await sandbox.Db.Database.EnsureCreatedAsync();

        var (plan, errors) = await sandbox.Plans.CreateAsync(DemoData.PlanName, DemoData.PlanStart, DemoData.PlanLines);
        if (plan is null) throw new InvalidOperationException($"The demo plan is invalid: {string.Join(" ", errors)}");

        foreach (var run in DemoData.Runs)
        {
            var result = await sandbox.Activities.UploadAsync(DemoData.File(run));
            if (result.Activity is not { } uploaded)
                throw new InvalidOperationException($"A demo run was refused: {result.Outcome} {result.Reason}");
            if (run.OnPlanDay)
                await sandbox.Activities.SetPlanDayAsync(uploaded.Id, plan.Id, DateOnly.FromDateTime(run.LocalStart));
        }

        // After the demo plan, so that one keeps id 1 (Sandbox.PlanId).
        var (past, pastErrors) =
            await sandbox.Plans.CreateAsync(DemoData.PastPlanName, DemoData.PastPlanStart, DemoData.PastPlanLines);
        if (past is null) throw new InvalidOperationException($"The earlier demo plan is invalid: {string.Join(" ", pastErrors)}");
        foreach (var run in DemoData.PastRuns)
        {
            var result = await sandbox.Activities.UploadAsync(DemoData.File(run));
            if (result.Activity is not { } uploaded)
                throw new InvalidOperationException($"An earlier demo run was refused: {result.Outcome} {result.Reason}");
            await sandbox.Activities.SetPlanDayAsync(uploaded.Id, past.Id, DateOnly.FromDateTime(run.LocalStart));
        }
        // Published, like my own runs: the best efforts count as records.
        await sandbox.Db.Activities.ExecuteUpdateAsync(set => set.SetProperty(a => a.IsPublished, true));
        return connection;
    }

    public void Dispose()
    {
        if (template.IsValueCreated && template.Value.IsCompletedSuccessfully) template.Value.Result.Dispose();
        copying.Dispose();
    }

    /// <summary>The real services on one copy of the demo database, with the demo's own heart rate and privacy zone.</summary>
    private sealed class Sandbox : IAsyncDisposable
    {
        // The demo's own limit on uploads is the one on requests (see DemoController); this one never runs out.
        private static readonly RateLimiter Unlimited = new ConcurrencyLimiter(
            new ConcurrencyLimiterOptions { PermitLimit = 10_000, QueueLimit = 0 });

        private readonly SqliteConnection connection;
        private readonly bool ownsConnection;

        public Sandbox(SqliteConnection connection, TimeProvider time, bool ownsConnection = true)
        {
            this.connection = connection;
            this.ownsConnection = ownsConnection;
            Db = new PortfolioDbContext(new DbContextOptionsBuilder<PortfolioDbContext>().UseSqlite(connection).Options);
            var heartRates = new HeartRateService(Db, Options.Create(DemoData.HeartRate));
            Events = new TrainingEventService(Db);
            Plans = new TrainingPlanService(Db, heartRates, Events, time);
            Activities = new ActivityService(Db, Options.Create(DemoData.PrivacyZone), heartRates, Unlimited);
        }

        public PortfolioDbContext Db { get; }
        public TrainingPlanService Plans { get; }
        public ActivityService Activities { get; }
        public TrainingEventService Events { get; }

        /// <summary>The demo plan, the one the visitor works on; the earlier plan is 2.</summary>
        public int PlanId => 1;

        public async ValueTask DisposeAsync()
        {
            await Db.DisposeAsync();
            if (ownsConnection) await connection.DisposeAsync();
        }
    }
}
