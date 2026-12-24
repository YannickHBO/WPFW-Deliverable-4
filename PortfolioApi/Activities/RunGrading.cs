namespace PortfolioApi.Activities;

/// <summary>
/// How well a run did what its purpose asked, with the numbers behind it. The page writes the sentence; the API only
/// gives codes and seconds.
/// </summary>
/// <param name="Verdict">"on_target", "partly", "off_target" or "not_judged".</param>
/// <param name="Reason">
/// "in_band", "easier" (below the band), "harder" (above it), "too_short" (a workout whose stretch in the band was
/// short), "no_heart_rate", "intervals" (VO2max) or "race".
/// </param>
/// <param name="BandMinBpm">The bottom of the band; null for recovery runs and races.</param>
/// <param name="BandMaxBpm">The top of the band (still in it); null for races.</param>
/// <param name="SkippedSeconds">The warm-up at the start that an easy run isn't graded on.</param>
/// <param name="CountedSeconds">The time with heart rate that was graded.</param>
/// <param name="SegmentSeconds">For a workout: its longest stretch in the band.</param>
/// <param name="TargetSeconds">For a workout: how long that stretch should be.</param>
public sealed record RunGrade(
    string Verdict,
    string Reason,
    int? BandMinBpm,
    int? BandMaxBpm,
    double SkippedSeconds,
    double CountedSeconds,
    double BelowSeconds,
    double InBandSeconds,
    double AboveSeconds,
    double? SegmentSeconds,
    double? TargetSeconds);

/// <summary>Grades a run against the heart-rate band of its purpose (see RunTypes).</summary>
public static class RunGrading
{
    /// <summary>As in the zones: a measurement counts until the next one, but for at most this long.</summary>
    private const double MaxSampleSeconds = 10;

    /// <summary>An easy run starts slowly: the first ten minutes don't count, or the first quarter of a short run.</summary>
    private const double WarmUpSeconds = 600;

    /// <summary>With less heart rate than this, there is nothing to grade.</summary>
    private const double MinCountedSeconds = 60;

    /// <summary>An easy run is on target with this share of the time in the band...</summary>
    private const double EasyOnTargetShare = 0.7;

    /// <summary>...and off target with this share above it. Running easier than the band is never off target.</summary>
    private const double EasyTooHardShare = 0.3;

    /// <summary>A workout is on target when its stretch in the band reaches this share of the target...</summary>
    private const double WorkoutOnTargetShare = 0.9;

    /// <summary>...and partly with at least this share. The heart rate needs a minute or two to get into the band.</summary>
    private const double WorkoutPartlyShare = 0.5;

    /// <summary>A dip out of the band this short doesn't end a workout's stretch: a drink, a turn, a hill.</summary>
    private const double MaxDipSeconds = 60;

    public static RunGrade Grade(StreamColumns? columns, RunType type, HeartRateOptions heartRate)
    {
        var min = type.MinBpm(heartRate);
        var max = type.MaxBpm(heartRate);
        if (type.MaxShare is null) return NotJudged("race", null, null);

        var samples = Samples(columns);
        if (samples.Sum(s => s.Duration) < MinCountedSeconds) return NotJudged("no_heart_rate", min, max);

        bool InBand(double bpm) => (min is null || bpm >= min) && bpm <= max;

        if (type.Kind == GradeKind.Easy)
        {
            var end = samples[^1].Time + samples[^1].Duration;
            var skipped = Math.Min(WarmUpSeconds, end / 4);
            var (below, inBand, above) = Split(samples.Where(s => s.Time >= skipped), min, max);
            var counted = below + inBand + above;
            if (counted < MinCountedSeconds) return NotJudged("no_heart_rate", min, max);

            var (verdict, reason) =
                above / counted >= EasyTooHardShare ? ("off_target", "harder")
                : inBand / counted >= EasyOnTargetShare ? ("on_target", "in_band")
                : ("partly", above > below ? "harder" : "easier");
            return new RunGrade(verdict, reason, min, max, skipped, counted, below, inBand, above, null, null);
        }

        var totals = Split(samples, min, max);
        var countedAll = totals.Below + totals.InBand + totals.Above;
        if (type.Kind == GradeKind.NotJudged)
        {
            return new RunGrade("not_judged", "intervals", min, max, 0, countedAll,
                totals.Below, totals.InBand, totals.Above, null, null);
        }

        // A workout: the longest stretch in the band, and the longest at or above its bottom (run too hard).
        var target = type.TargetMinutes * 60;
        var segment = LongestStretch(samples, InBand);
        var hard = LongestStretch(samples, bpm => min is null || bpm >= min);
        var (workoutVerdict, workoutReason) =
            segment >= WorkoutOnTargetShare * target ? ("on_target", "in_band")
            : hard >= WorkoutOnTargetShare * target ? ("partly", "harder")
            : segment >= WorkoutPartlyShare * target ? ("partly", "too_short")
            : ("off_target",
                totals.Below > totals.InBand + totals.Above ? "easier"
                : totals.Above > totals.InBand ? "harder"
                : "too_short");
        return new RunGrade(workoutVerdict, workoutReason, min, max, 0, countedAll,
            totals.Below, totals.InBand, totals.Above, Math.Round(segment), target);
    }

    private static RunGrade NotJudged(string reason, int? min, int? max) =>
        new("not_judged", reason, min, max, 0, 0, 0, 0, 0, null, null);

    private readonly record struct Sample(double Time, double Duration, double Bpm);

    /// <summary>The measurements with a heart rate; each counts until the next one, for at most ten seconds.</summary>
    private static List<Sample> Samples(StreamColumns? columns)
    {
        var samples = new List<Sample>();
        if (columns?.HeartRate is not { } rates) return samples;
        for (var i = 0; i < rates.Length; i++)
        {
            if (rates[i] is not { } bpm) continue;
            var duration = i + 1 < rates.Length
                ? Math.Clamp(columns.Seconds[i + 1] - columns.Seconds[i], 0, MaxSampleSeconds)
                : 1;
            samples.Add(new Sample(columns.Seconds[i], duration, bpm));
        }
        return samples;
    }

    private static (double Below, double InBand, double Above) Split(IEnumerable<Sample> samples, int? min, int? max)
    {
        double below = 0, inBand = 0, above = 0;
        foreach (var sample in samples)
        {
            if (min is not null && sample.Bpm < min) below += sample.Duration;
            else if (sample.Bpm > max) above += sample.Duration;
            else inBand += sample.Duration;
        }
        return (below, inBand, above);
    }

    /// <summary>
    /// The longest stretch of time where the heart rate matches, from the first matching measurement to the end of the
    /// last one. A gap of at most a minute between matching measurements doesn't end it.
    /// </summary>
    private static double LongestStretch(List<Sample> samples, Func<double, bool> matches)
    {
        double longest = 0;
        double? start = null;
        double end = 0;
        foreach (var sample in samples.Where(s => matches(s.Bpm)))
        {
            if (start is null || sample.Time - end > MaxDipSeconds) start = sample.Time;
            end = sample.Time + sample.Duration;
            longest = Math.Max(longest, end - start.Value);
        }
        return longest;
    }
}
