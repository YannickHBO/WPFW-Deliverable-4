using System.Collections.Concurrent;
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
    /// <summary>Where the demo starts. The first call after a server start begins building the demo database.</summary>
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
public sealed class DemoService : IDemoService, IDisposable
{
    public const string LimiterKey = "demo";

    /// <summary>Requests per minute, for all visitors together: every request builds a database in memory.</summary>
    public const int RequestsPerMinute = 300;

    public const int MaxMoves = 300;
    public const int MaxEvents = 20;
    public const int MaxUploads = 10;
    public const int MaxNotes = 60;

    /// <summary>Databases kept with sample files uploaded on top of the demo, besides the demo itself.</summary>
    public const int MaxSnapshots = 16;

    private readonly TimeProvider time;

    // Built when the demo is first opened (the runs are written as FIT files and uploaded), then copied for every
    // request. On another thread, so Start answers right away and can report how far the build is.
    private readonly Lazy<Task<SqliteConnection>> template;
    private int built;

    // The demo with the visitor's uploads, by the names in upload order: reading a sample once, not on every request.
    private readonly ConcurrentDictionary<string, Lazy<Task<SqliteConnection>>> snapshots = new();
    private readonly SemaphoreSlim copying = new(1, 1);

    public DemoService(TimeProvider time)
    {
        this.time = time;
        template = new(() => Task.Run(BuildTemplateAsync));
    }

    /// <summary>The runs the demo database is built from: the build's steps.</summary>
    public static int BuildSteps => DemoData.Runs.Count + DemoData.PastRuns.Count;

    public DemoStartDto Start()
    {
        var build = template.Value;
        // A build that failed fails the same way again: let it show as an error.
        if (build.IsFaulted) build.GetAwaiter().GetResult();
        return new(
            new DemoStateDto([], DemoData.Events.ToList(), [], DemoData.Notes.ToList()),
            DemoData.Samples.Select(s => s.Name).ToList(),
            build.IsCompletedSuccessfully ? BuildSteps : Math.Min(Volatile.Read(ref built), BuildSteps - 1),
            BuildSteps);
    }

    public async Task<TrainingPlanDto> PlanAsync(DemoStateDto state)
    {
        await using var sandbox = await OpenAsync(state);
        // The demo's texts in the visitor's language: only here, on the way out (DemoDutch).
        return DemoDutch.Localize((await sandbox.Plans.GetAsync(sandbox.PlanId, asEditor: true))!);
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
        return (await sandbox.Plans.ListAsync(asEditor: true)).Select(DemoDutch.Localize).ToList();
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
        var uploads = (state.Uploads ?? []).Distinct().Where(name => DemoData.Samples.Any(s => s.Name == name)).ToArray();
        var (source, covered) = await SourceAsync(uploads);
        var sandbox = new Sandbox(await CopyAsync(source), time);
        // Only when all snapshots are taken: the uploads read again, for this request.
        if (covered < uploads.Length)
        {
            foreach (var name in uploads[covered..]) await sandbox.Activities.UploadAsync(DemoData.SampleFile(name)!);
            await PublishAllAsync(sandbox);
        }
        // A move the demo doesn't allow (an unknown run, a date outside the plan) changes nothing.
        foreach (var move in state.Moves ?? [])
        {
            await sandbox.Activities.SetPlanDayAsync(move.RunId!.Value, move.Date is null ? null : sandbox.PlanId, move.Date);
        }
        foreach (var e in state.Events ?? [])
        {
            await sandbox.Events.CreateAsync(e.Kind!, e.InjuryType, e.From!.Value, TrainingEventRules.LastDay(e.Kind, e.From.Value, e.To), e.Note, e.IsPublished ?? false);
        }
        foreach (var note in state.Notes ?? [])
        {
            await sandbox.Plans.SetDayNoteAsync(sandbox.PlanId, note.Date!.Value, note.Note);
        }
        return sandbox;
    }

    /// <summary>
    /// The snapshot with the most of these uploads (from the first), and how many it has. A visitor's uploads grow one
    /// file at a time, so a snapshot is the one before it plus one upload.
    /// </summary>
    private async Task<(SqliteConnection Source, int Covered)> SourceAsync(string[] uploads)
    {
        var source = await template.Value;
        for (var count = 1; count <= uploads.Length; count++)
        {
            var key = string.Join('\n', uploads[..count]);
            if (!snapshots.TryGetValue(key, out var snapshot))
            {
                if (snapshots.Count >= MaxSnapshots) return (source, count - 1);
                var (parent, name) = (source, uploads[count - 1]);
                snapshot = snapshots.GetOrAdd(key, _ => new(() => SnapshotAsync(parent, name)));
            }
            source = await snapshot.Value;
        }
        return (source, uploads.Length);
    }

    private async Task<SqliteConnection> SnapshotAsync(SqliteConnection parent, string upload)
    {
        var connection = await CopyAsync(parent);
        await using var sandbox = new Sandbox(connection, time, ownsConnection: false);
        await sandbox.Activities.UploadAsync(DemoData.SampleFile(upload)!);
        await PublishAllAsync(sandbox);
        return connection;
    }

    private async Task<SqliteConnection> CopyAsync(SqliteConnection source)
    {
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
        return connection;
    }

    /// <summary>The demo has no publishing: an upload counts like the runs that were there, its records included.</summary>
    private static Task PublishAllAsync(Sandbox sandbox) =>
        sandbox.Db.Activities.ExecuteUpdateAsync(set => set.SetProperty(a => a.IsPublished, true));

    private async Task<SqliteConnection> BuildTemplateAsync()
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
            Interlocked.Increment(ref built);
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
            Interlocked.Increment(ref built);
        }
        // Published, like my own runs: the best efforts count as records.
        await PublishAllAsync(sandbox);
        return connection;
    }

    public void Dispose()
    {
        foreach (var snapshot in snapshots.Values)
        {
            if (snapshot.IsValueCreated && snapshot.Value.IsCompletedSuccessfully) snapshot.Value.Result.Dispose();
        }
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
