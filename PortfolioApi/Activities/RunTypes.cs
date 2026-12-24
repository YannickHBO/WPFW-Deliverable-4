using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>How a run type is graded.</summary>
public enum GradeKind
{
    /// <summary>An easy run: most of the time should be in the band.</summary>
    Easy,

    /// <summary>A workout: one stretch in the band of about the planned length, around warm-up and cool-down.</summary>
    Workout,

    /// <summary>Not by heart rate: intervals are too short for it, and a race is run on feel.</summary>
    NotJudged
}

/// <summary>
/// One of Pete Pfitzinger's run types (Advanced Marathoning), with its heart-rate band as a share of the heart-rate
/// reserve, from table 1.2 of the book.
/// </summary>
/// <param name="Code">How the API names it: "general_aerobic".</param>
/// <param name="MinShare">The bottom of the band; null = no bottom (recovery).</param>
/// <param name="MaxShare">The top of the band; null = no band at all (races).</param>
/// <param name="TargetMinutes">For a workout: the stretch in the band it should have, when no plan says otherwise.</param>
public sealed record RunType(string Code, double? MinShare, double? MaxShare, GradeKind Kind, double TargetMinutes = 0)
{
    /// <summary>The bottom of the band in beats per minute, rounded like the zones.</summary>
    public int? MinBpm(HeartRateOptions heartRate) => MinShare is { } share ? Bpm(heartRate, share) : null;

    /// <summary>The top of the band in beats per minute; a heart rate equal to it is still in the band.</summary>
    public int? MaxBpm(HeartRateOptions heartRate) => MaxShare is { } share ? Bpm(heartRate, share) : null;

    private static int Bpm(HeartRateOptions heartRate, double share) =>
        (int)Math.Round(heartRate.Rest + share * (heartRate.Max - heartRate.Rest), MidpointRounding.AwayFromZero);
}

/// <summary>The run types, and a guess for runs that don't have one yet.</summary>
public static class RunTypes
{
    /// <summary>The longest code; the database column has this length.</summary>
    public const int MaxCodeLength = 40;

    /// <summary>
    /// The book's lowest LT workout is 20 minutes; a marathon-pace run has at least 13 km at that pace, but without a
    /// plan I ask for 30 minutes; a dress rehearsal has about 3 km at marathon pace.
    /// </summary>
    public static readonly IReadOnlyList<RunType> All =
    [
        new("recovery", null, 0.66, GradeKind.Easy),
        new("recovery_speed", null, 0.66, GradeKind.Easy),
        new("general_aerobic", 0.62, 0.74, GradeKind.Easy),
        new("general_aerobic_speed", 0.62, 0.74, GradeKind.Easy),
        new("medium_long", 0.66, 0.77, GradeKind.Easy),
        new("long", 0.66, 0.77, GradeKind.Easy),
        new("marathon_pace", 0.74, 0.84, GradeKind.Workout, TargetMinutes: 30),
        new("lactate_threshold", 0.77, 0.87, GradeKind.Workout, TargetMinutes: 20),
        new("dress_rehearsal", 0.74, 0.84, GradeKind.Workout, TargetMinutes: 10),
        new("vo2max", 0.91, 0.94, GradeKind.NotJudged),
        new("tune_up_race", null, null, GradeKind.NotJudged),
        new("race", null, null, GradeKind.NotJudged)
    ];

    private static readonly Dictionary<string, RunType> ByCode = All.ToDictionary(t => t.Code);

    /// <summary>The run type with this code; null when there is none.</summary>
    public static RunType? Find(string? code) => code is not null && ByCode.TryGetValue(code, out var type) ? type : null;

    /// <summary>Only runs have a purpose; walks and hikes don't.</summary>
    public static bool HasPurpose(string sport) => sport == "running";

    /// <summary>
    /// A run's purpose: its plan day's run type, otherwise the one I set, otherwise the guess; null for walks and
    /// hikes. A run on a rest day keeps its own. The plan day must be loaded.
    /// </summary>
    public static string? PurposeOf(Activity activity, HeartRateOptions heartRate) =>
        HasPurpose(activity.Sport)
            ? (PlanMatching.IsRunDay(activity.PlanDay) ? activity.PlanDay!.RunType : null)
              ?? activity.Purpose ?? Estimate(activity, heartRate)
            : null;

    /// <summary>True when the purpose is only a guess: no run day of a plan and nothing set by me.</summary>
    public static bool PurposeIsEstimated(Activity activity) =>
        HasPurpose(activity.Sport) && !PlanMatching.IsRunDay(activity.PlanDay) && activity.Purpose is null;

    /// <summary>
    /// A guess from the totals, for a run that has no purpose yet: a high average heart rate means a workout, otherwise
    /// the distance decides (or the time, for a treadmill run whose distance is still unknown). Most of my runs are
    /// general aerobic.
    /// </summary>
    public static string Estimate(Activity activity, HeartRateOptions heartRate)
    {
        if (activity.AvgHr is { } avg)
        {
            var share = (avg - heartRate.Rest) / (double)(heartRate.Max - heartRate.Rest);
            if (share >= 0.77) return "lactate_threshold";
            if (share >= 0.74) return "marathon_pace";
        }

        var minutes = activity.TimerSeconds / 60;
        if (ActivityAnalysis.Distance(activity) is { } metres)
        {
            var km = metres / 1000;
            if (km >= 24) return "long";
            if (km >= 17) return "medium_long";
            if (km < 8) return "recovery";
        }
        else
        {
            if (minutes >= 120) return "long";
            if (minutes >= 85) return "medium_long";
            if (minutes < 45) return "recovery";
        }
        return "general_aerobic";
    }
}
