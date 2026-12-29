using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>
/// Works out the trends from every run and its measurements. That means reading all streams, so the result is kept in
/// memory until something it depends on changes: a run added or removed, a corrected distance, the heart-rate
/// settings, or a new day (fitness fades on days without running). The injuries and holidays are one small query, so they are read
/// fresh every time: publishing one shows at once.
/// </summary>
public class RunningTrendsService(
    PortfolioDbContext db,
    IHeartRateService heartRateService,
    IMemoryCache cache,
    TimeProvider time) : IRunningTrendsService
{
    private const string CacheKey = "running-trends";

    private sealed record Entry(string Stamp, RunningTrendsDto Trends);

    public async Task<RunningTrendsDto> GetAsync(CancellationToken cancellationToken = default)
    {
        var trends = await RunsAsync(cancellationToken);
        var events = await db.TrainingEvents.AsNoTracking()
            .Where(e => (e.Kind == TrainingEventRules.Injury || e.Kind == TrainingEventRules.Holiday) && e.IsPublished)
            .OrderBy(e => e.From)
            .Select(e => new { e.Kind, e.From, e.To, e.InjuryType })
            .ToListAsync(cancellationToken);
        var injuries = events
            .Where(e => e.Kind == TrainingEventRules.Injury)
            .Select(e => (e, Type: TrainingEventRules.InjuryTypeOf(e.InjuryType)))
            .Select(x => new TrendInjury(x.e.From, x.e.To, x.Type?.Key, x.Type?.ShortestDays, x.Type?.LongestDays))
            .ToList();
        var holidays = events
            .Where(e => e.Kind == TrainingEventRules.Holiday)
            .Select(e => new TrendPeriod(e.From, e.To))
            .ToList();
        return trends with { Injuries = injuries, Holidays = holidays };
    }

    /// <summary>Everything worked out from the runs, from memory when nothing changed.</summary>
    private async Task<RunningTrendsDto> RunsAsync(CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);
        var history = await heartRateService.HistoryAsync();
        var runs = db.Activities.AsNoTracking().Where(a => a.Sport == "running");

        // What the trends depend on, in one cheap query.
        var totals = await runs
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                LastImport = g.Max(a => a.ImportedAt),
                Corrected = g.Sum(a => a.CorrectedDistanceM ?? 0)
            })
            .FirstOrDefaultAsync(cancellationToken);
        var periods = string.Join(",", history.Periods.Select(p => $"{p.From:O}/{p.RestBpm}/{p.MaxBpm}"));
        var stamp = $"{today:O}|{totals?.Count}|{totals?.LastImport:O}|{totals?.Corrected:R}|{history.Defaults.Rest}/{history.Defaults.Max}|{periods}";

        if (cache.TryGetValue(CacheKey, out Entry? known) && known!.Stamp == stamp) return known.Trends;

        var trendRuns = new List<TrendRun>();
        foreach (var activity in await runs.Include(a => a.Stream).ToListAsync(cancellationToken))
        {
            var columns = activity.Stream is { } stream ? ActivityStreamCodec.Decode(stream.Data) : null;
            var heartRate = history.For(activity);
            trendRuns.Add(new TrendRun(
                ActivityAnalysis.LocalDate(activity),
                RunningTrends.Trimp(columns, activity.TimerSeconds, activity.AvgHr, heartRate),
                ActivityAnalysis.Distance(activity),
                RunningTrends.PaceAtReference(activity, columns, heartRate)));
        }

        var trends = new RunningTrendsDto(
            RunningTrends.ReferenceBpm,
            RunningTrends.FitnessDays,
            RunningTrends.Weeks(trendRuns, today),
            RunningTrends.Quarters(trendRuns),
            RunningTrends.Marathons(trendRuns),
            [],
            []);
        cache.Set(CacheKey, new Entry(stamp, trends), TimeSpan.FromDays(1));
        return trends;
    }
}
