namespace PortfolioApi.Activities;

/// <summary>
/// How well a run did what its purpose asked, with the numbers behind it. The page writes the sentence; the API only
/// gives codes and seconds.
/// </summary>
/// <param name="Verdict">"on_target", "partly", "off_target" or "not_judged".</param>
/// <param name="Reason">
/// "in_band", "easier" (below the band), "harder" (above it), "too_short" (a workout whose stretch in the band was
/// short), "short_run" (well under the distance the plan day asked for), "no_heart_rate", "intervals" (VO2max) or
/// "race".
/// </param>
/// <param name="BandMinBpm">The bottom of the band; null for recovery runs and races.</param>
/// <param name="BandMaxBpm">The top of the band (still in it); null for races.</param>
/// <param name="SkippedSeconds">The warm-up at the start that an easy run isn't graded on.</param>
/// <param name="CountedSeconds">The time with heart rate that was graded.</param>
/// <param name="SegmentSeconds">For a workout: its longest stretch in the band.</param>
/// <param name="TargetSeconds">For a workout: how long that stretch should be (null when it is a distance).</param>
/// <param name="SegmentMetres">For a workout measured in distance: the metres of its longest stretch in the band.</param>
/// <param name="TargetMetres">For a workout measured in distance: "13 km at marathon pace".</param>
/// <param name="DistanceM">All runs of the session together; null when one has no known distance.</param>
/// <param name="PlannedKmMin">The distance the plan day asked for (km); null without a plan day.</param>
/// <param name="RunCount">The runs graded together: a plan day's warm-up, workout and cool-down can be three files.</param>
/// <param name="MarginBpm">
/// For a workout: how far under the band's bottom still counts as in it (the heart rate's climb into the band, a cool
/// day); 0 for other runs.
/// </param>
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
    double? TargetSeconds,
    double? SegmentMetres = null,
    double? TargetMetres = null,
    double? DistanceM = null,
    double? PlannedKmMin = null,
    double? PlannedKmMax = null,
    int RunCount = 1,
    int MarginBpm = 0)
{
    /// <summary>What each verdict needs, so the page can say why without a copy of the numbers.</summary>
    public GradeRules Rules => RunGrading.Rules;
}

/// <param name="EasyInBandShare">An easy run is on target with this share of its time in the band.</param>
/// <param name="EasyTooHardShare">An easy run is off target with this share above the band.</param>
/// <param name="WorkoutOnTargetShare">A workout is on target when its stretch in the band reaches this share.</param>
/// <param name="ShortRunShare">A run under this share of the plan day's distance is at best partly done.</param>
public sealed record GradeRules(double EasyInBandShare, double EasyTooHardShare, double WorkoutOnTargetShare,
    double ShortRunShare);

/// <summary>
/// Grades a run against the heart-rate band of its purpose (see RunTypes), and against its plan day's session when it
/// has one: the session's minutes or kilometres at pace, and its distance.
/// </summary>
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

    /// <summary>
    /// A workout's heart rate this far under the band's bottom still counts as in the band. Pfitzinger gives the bands
    /// as a guide that the day moves (heat, cold, fatigue), and the heart rate needs minutes to climb into the band.
    /// </summary>
    public const int WorkoutMarginBpm = 3;

    /// <summary>A run well under the plan day's distance is at best partly done, whatever its heart rate.</summary>
    private const double ShortRunShare = 0.8;

    /// <summary>The thresholds above, sent with every grade.</summary>
    public static GradeRules Rules { get; } =
        new(EasyOnTargetShare, EasyTooHardShare, WorkoutOnTargetShare, ShortRunShare);

    /// <summary>One run on its own, without a plan day.</summary>
    public static RunGrade Grade(StreamColumns? columns, RunType type, HeartRateOptions heartRate) =>
        Grade(RunSession.FromColumns(columns), type, heartRate, null);

    public static RunGrade Grade(RunSession session, RunType type, HeartRateOptions heartRate, GradeTarget? target)
    {
        var grade = GradeHeartRate(session, type, heartRate, target) with
        {
            DistanceM = session.DistanceM is { } m ? Math.Round(m) : null,
            PlannedKmMin = target?.PlannedKmMin,
            PlannedKmMax = target?.PlannedKmMax,
            RunCount = session.RunCount
        };
        var tooShort = grade.Verdict == "on_target" && target?.PlannedKmMin is { } km && session.DistanceM is { } metres
                     && metres < ShortRunShare * km * 1000;
        return tooShort ? grade with { Verdict = "partly", Reason = "short_run" } : grade;
    }

    private static RunGrade GradeHeartRate(RunSession session, RunType type, HeartRateOptions heartRate, GradeTarget? target)
    {
        var min = type.MinBpm(heartRate);
        var max = type.MaxBpm(heartRate);
        if (type.MaxShare is null) return NotJudged("race", null, null);

        var samples = Samples(session.Columns);
        if (samples.Sum(s => s.Duration) < MinCountedSeconds) return NotJudged("no_heart_rate", min, max);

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

        // A workout: the longest stretch in the band (with the margin under it), and the longest at or above that
        // (run too hard). The plan day says how long, in minutes or in kilometres; kilometres need a distance along
        // the way (or a treadmill's average speed), otherwise the type's minutes count.
        var bottom = min - WorkoutMarginBpm;
        bool InWorkoutBand(double bpm) => (bottom is null || bpm >= bottom) && bpm <= max;
        totals = Split(samples, bottom, max);
        var segment = LongestStretch(samples, InWorkoutBand);
        var hard = LongestStretch(samples, bpm => bottom is null || bpm >= bottom);
        var segmentMetres = session.MetresBetween(segment.Start, segment.End);
        var hardMetres = session.MetresBetween(hard.Start, hard.End);
        var inKm = target?.Km is not null && segmentMetres is not null && hardMetres is not null;

        double goal, reached, reachedHard;
        if (inKm)
        {
            (goal, reached, reachedHard) = (target!.Km!.Value * 1000, segmentMetres!.Value, hardMetres!.Value);
        }
        else
        {
            goal = (target?.Minutes ?? type.TargetMinutes) * 60;
            (reached, reachedHard) = (segment.Length, hard.Length);
        }

        var (workoutVerdict, workoutReason) =
            reached >= WorkoutOnTargetShare * goal ? ("on_target", "in_band")
            : reachedHard >= WorkoutOnTargetShare * goal ? ("partly", "harder")
            : reached >= WorkoutPartlyShare * goal ? ("partly", "too_short")
            : ("off_target",
                totals.Below > totals.InBand + totals.Above ? "easier"
                : totals.Above > totals.InBand ? "harder"
                : "too_short");
        return new RunGrade(workoutVerdict, workoutReason, min, max, 0, countedAll,
            totals.Below, totals.InBand, totals.Above, Math.Round(segment.Length), inKm ? null : goal,
            inKm ? Math.Round(reached) : null, inKm ? goal : null, MarginBpm: WorkoutMarginBpm);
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
    private static (double Length, double Start, double End) LongestStretch(List<Sample> samples, Func<double, bool> matches)
    {
        (double Length, double Start, double End) longest = (0, 0, 0);
        double? start = null;
        double end = 0;
        foreach (var sample in samples.Where(s => matches(s.Bpm)))
        {
            if (start is null || sample.Time - end > MaxDipSeconds) start = sample.Time;
            end = sample.Time + sample.Duration;
            if (end - start.Value > longest.Length) longest = (end - start.Value, start.Value, end);
        }
        return longest;
    }
}
