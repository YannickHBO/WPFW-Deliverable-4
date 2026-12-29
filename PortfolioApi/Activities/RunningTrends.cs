using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>One week of the fitness line.</summary>
/// <param name="Week">The Monday the week starts.</param>
/// <param name="Fitness">Fitness at the end of the week (today, for this week), in TRIMP points per day.</param>
/// <param name="Km">Kilometres run that week; a treadmill run without its real distance doesn't count.</param>
public sealed record FitnessWeek(DateOnly Week, double Fitness, double Km);

/// <summary>The pace of easy treadmill runs at the reference heart rate in one quarter: the median of its runs.</summary>
public sealed record QuarterPace(int Year, int Quarter, double SecondsPerKm, int Runs);

/// <summary>What the trends need of one run.</summary>
/// <param name="Trimp">The training load of the run (see RunningTrends.Trimp).</param>
/// <param name="Km">In metres; null for a treadmill run without its real distance.</param>
/// <param name="PaceAtReference">Seconds per km at the reference heart rate; null when it is no easy treadmill run.</param>
public sealed record TrendRun(DateOnly Date, double Trimp, double? Km, double? PaceAtReference);

/// <summary>
/// How my running developed, from all runs together: no route or note leaves this class, and of a single run only the
/// date of a marathon, the goal the training was for. Two measures, chosen by testing them on my own runs (2026-12-24):
/// fitness, the training load of the last weeks, and the pace of easy treadmill runs at the same heart rate. On the
/// treadmill there is no wind, slope or GPS error, so the same heart rate at a faster pace means a fitter runner.
/// </summary>
public static class RunningTrends
{
    /// <summary>The heart rate the treadmill pace is compared at: an easy effort for me.</summary>
    public const int ReferenceBpm = 140;

    /// <summary>Fitness follows the load of about this many days: the usual time constant of the Banister model.</summary>
    public const int FitnessDays = 42;

    /// <summary>As in ActivityAnalysis: a longer gap between two measurements is a pause, not effort.</summary>
    private const double MaxSampleSeconds = 10;

    /// <summary>
    /// A run at least this long is a marathon: a little under 42.195 km, because the watch can measure a bit short.
    /// </summary>
    public const double MarathonMetres = 42_000;

    /// <summary>The heart rate is still climbing in the first minutes, so the easy pace is measured after them.</summary>
    private const double WarmUpSeconds = 10 * 60;

    /// <summary>A run is easy when its heart rate after the warm-up is in this range (bpm).</summary>
    private const double EasyMinBpm = 120;
    private const double EasyMaxBpm = 152;

    /// <summary>Shorter treadmill runs leave too little after the warm-up.</summary>
    private const double MinTreadmillSeconds = 20 * 60;
    private const double MinMeasuredSeconds = 5 * 60;

    /// <summary>A heart rate as a share of the reserve: 0 at rest, 1 at maximum.</summary>
    public static double Reserve(double bpm, HeartRateOptions heartRate) =>
        Math.Clamp((bpm - heartRate.Rest) / (heartRate.Max - heartRate.Rest), 0, 1);

    /// <summary>
    /// The training load of a run as Banister's TRIMP: minutes, weighted by how hard the heart worked, with a weight
    /// that grows exponentially, so ten minutes near the maximum count far more than ten easy ones. Per measurement
    /// when the heart rate was stored, otherwise from the average.
    /// </summary>
    public static double Trimp(StreamColumns? columns, double timerSeconds, int? avgHr, HeartRateOptions heartRate)
    {
        if (columns?.HeartRate is { } bpm)
        {
            var total = 0.0;
            for (var i = 0; i < bpm.Length - 1; i++)
            {
                if (bpm[i] is not { } value) continue;
                total += Load(Math.Min(columns.Seconds[i + 1] - columns.Seconds[i], MaxSampleSeconds), value, heartRate);
            }
            return total;
        }
        return avgHr is { } average ? Load(timerSeconds, average, heartRate) : 0;
    }

    private static double Load(double seconds, double bpm, HeartRateOptions heartRate)
    {
        var reserve = Reserve(bpm, heartRate);
        return seconds / 60 * reserve * 0.64 * Math.Exp(1.92 * reserve);
    }

    /// <summary>
    /// The pace of an easy treadmill run, converted to the reference heart rate: the speed per share of the reserve,
    /// times the share at the reference. Null for anything else: outdoors, too short, too hard, or no distance yet.
    /// </summary>
    public static double? PaceAtReference(Activity activity, StreamColumns? columns, HeartRateOptions heartRate)
    {
        if (activity.Sport != "running" || !activity.IsIndoor || activity.TimerSeconds < MinTreadmillSeconds) return null;
        if (ActivityAnalysis.Distance(activity) is not { } metres || metres <= 0) return null;
        if (columns?.HeartRate is not { } bpm) return null;

        // The average heart rate after the warm-up, weighted by time.
        double beats = 0, seconds = 0;
        for (var i = 0; i < bpm.Length - 1; i++)
        {
            if (columns.Seconds[i] < WarmUpSeconds || bpm[i] is not { } value) continue;
            var step = Math.Min(columns.Seconds[i + 1] - columns.Seconds[i], MaxSampleSeconds);
            beats += value * step;
            seconds += step;
        }
        if (seconds < MinMeasuredSeconds) return null;
        var average = beats / seconds;
        if (average is < EasyMinBpm or > EasyMaxBpm) return null;

        var reserve = Reserve(average, heartRate);
        if (reserve <= 0) return null;
        var speedAtReference = metres / activity.TimerSeconds * Reserve(ReferenceBpm, heartRate) / reserve;
        return 1000 / speedAtReference;
    }

    /// <summary>
    /// Fitness per week, from the week of the first run until this week. Fitness is the moving average of the daily
    /// load over about FitnessDays (exponentially weighted): it builds up slowly and fades slowly, also in weeks
    /// without running.
    /// </summary>
    public static List<FitnessWeek> Weeks(IReadOnlyCollection<TrendRun> runs, DateOnly today)
    {
        if (runs.Count == 0) return [];
        var load = runs.GroupBy(r => r.Date).ToDictionary(g => g.Key, g => g.Sum(r => r.Trimp));
        var km = runs.GroupBy(r => Monday(r.Date)).ToDictionary(g => g.Key, g => g.Sum(r => r.Km ?? 0) / 1000);
        var share = 1 - Math.Exp(-1.0 / FitnessDays);

        var weeks = new List<FitnessWeek>();
        var fitness = 0.0;
        var first = Monday(runs.Min(r => r.Date));
        for (var day = first; day <= today; day = day.AddDays(1))
        {
            fitness += (load.GetValueOrDefault(day) - fitness) * share;
            if (day.DayOfWeek == DayOfWeek.Sunday || day == today)
            {
                var monday = Monday(day);
                weeks.Add(new FitnessWeek(monday, Math.Round(fitness, 1), Math.Round(km.GetValueOrDefault(monday), 1)));
            }
        }
        return weeks;
    }

    /// <summary>The easy treadmill pace per quarter, as the median: one unusual run doesn't move it.</summary>
    public static List<QuarterPace> Quarters(IEnumerable<TrendRun> runs) =>
        runs.Where(r => r.PaceAtReference is not null)
            .GroupBy(r => (r.Date.Year, Quarter: (r.Date.Month - 1) / 3 + 1))
            .OrderBy(g => g.Key)
            .Select(g => new QuarterPace(g.Key.Year, g.Key.Quarter, Math.Round(Median(g.Select(r => r.PaceAtReference!.Value)), 1), g.Count()))
            .ToList();

    /// <summary>The days I ran a marathon, oldest first: the chart marks them.</summary>
    public static List<DateOnly> Marathons(IEnumerable<TrendRun> runs) =>
        runs.Where(r => r.Km >= MarathonMetres).Select(r => r.Date).Distinct().Order().ToList();

    private static DateOnly Monday(DateOnly date) => date.AddDays(-(((int)date.DayOfWeek + 6) % 7));

    private static double Median(IEnumerable<double> values)
    {
        var sorted = values.Order().ToArray();
        var middle = sorted.Length / 2;
        return sorted.Length % 2 == 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }
}
