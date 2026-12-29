using PortfolioApi.Activities;
using PortfolioApi.Dtos;
using static PortfolioApi.Demo.DemoFit;

namespace PortfolioApi.Demo;

/// <summary>
/// The demo: a made-up four-week plan towards a half marathon, with made-up runs. The sessions are my own words, not
/// the book's, in plain words. Some runs went well, some too hard, one day was missed and a long run was cut short, so
/// every grade shows up. The last week (the rehearsal, the easy days and the race) is left for the visitor to upload,
/// like I upload my own runs, and then to put on their days.
/// </summary>
public static class DemoData
{
    public const string PlanName = "4 weeks to a half marathon";

    /// <summary>A Monday; the plan ends on 2026-10-04, so it is finished and has a score.</summary>
    public static readonly DateOnly PlanStart = new(2026, 9, 7);

    /// <summary>The demo runner's heart rate: not mine.</summary>
    public static HeartRateOptions HeartRate => new() { Rest = 50, Max = 190 };

    public static PrivacyZoneOptions PrivacyZone => new()
    {
        CentreLatitude = ZoneLatitude, CentreLongitude = ZoneLongitude, RadiusMetres = ZoneRadius
    };

    public static IReadOnlyList<PlanDayLineDto> PlanLines { get; } =
    [
        Day("3", "Mon", "rest"),
        Day("3", "Tue", "lactate_threshold", "Tempo: 11 km with 25 minutes at tempo pace", 11),
        Day("3", "Wed", "recovery", "Recovery: 6 km, very easy", 6),
        Day("3", "Thu", "medium_long", "Mid-long: 15 km", 15),
        Day("3", "Fri", "rest"),
        Day("3", "Sat", "general_aerobic_speed", "Easy 10 km with 8 short sprints", 10),
        Day("3", "Sun", "long", "Long run: 20 km", 20),
        Day("2", "Mon", "rest"),
        Day("2", "Tue", "vo2max", "Intervals: 12 km with 5 × 1 km fast", 12),
        Day("2", "Wed", "recovery", "Recovery: 6 km, very easy", 6),
        Day("2", "Thu", "marathon_pace", "Race pace: 14 km with 40 minutes at marathon pace", 14),
        Day("2", "Fri", "rest"),
        Day("2", "Sat", "general_aerobic", "Easy 10 km", 10),
        Day("2", "Sun", "long", "Long run: 18 km", 18),
        Day("1", "Mon", "rest"),
        Day("1", "Tue", "lactate_threshold", "Tempo: 10 km with 20 minutes at tempo pace", 10),
        Day("1", "Wed", "recovery", "Recovery: 6 km, very easy", 6),
        Day("1", "Thu", "general_aerobic", "Easy 10 km", 10),
        Day("1", "Fri", "rest"),
        Day("1", "Sat", "recovery_speed", "Recovery 6 km with 6 short sprints", 6),
        Day("1", "Sun", "medium_long", "Mid-long: 14 km", 14),
        Day("race", "Mon", "rest"),
        Day("race", "Tue", "dress_rehearsal", "Rehearsal: 10 km with 15 minutes at race pace", 10),
        Day("race", "Wed", "recovery", "Recovery: 6 km, very easy", 6),
        Day("race", "Thu", "general_aerobic", "Easy 8 km", 8),
        Day("race", "Fri", "rest"),
        Day("race", "Sat", "recovery_speed", "Recovery 5 km with 4 short sprints", 5),
        Day("race", "Sun", "race", "Half marathon", 21.1)
    ];

    /// <summary>An earlier plan, to compare the score with: a sore calf cost the middle two weeks.</summary>
    public const string PastPlanName = "4 weeks to a 10K";

    /// <summary>A Monday; the plan ends on 2026-05-31.</summary>
    public static readonly DateOnly PastPlanStart = new(2026, 5, 4);

    public static IReadOnlyList<PlanDayLineDto> PastPlanLines { get; } =
    [
        Day("3", "Mon", "rest"),
        Day("3", "Tue", "lactate_threshold", "Tempo: 8 km with 20 minutes at tempo pace", 8),
        Day("3", "Wed", "recovery", "Recovery: 5 km, very easy", 5),
        Day("3", "Thu", "general_aerobic", "Easy 8 km", 8),
        Day("3", "Fri", "rest"),
        Day("3", "Sat", "general_aerobic_speed", "Easy 7 km with 6 short sprints", 7),
        Day("3", "Sun", "long", "Long run: 14 km", 14),
        Day("2", "Mon", "rest"),
        Day("2", "Tue", "vo2max", "Intervals: 9 km with 4 × 1 km fast", 9),
        Day("2", "Wed", "recovery", "Recovery: 5 km, very easy", 5),
        Day("2", "Thu", "general_aerobic", "Easy 8 km", 8),
        Day("2", "Fri", "rest"),
        Day("2", "Sat", "recovery", "Recovery: 5 km, very easy", 5),
        Day("2", "Sun", "long", "Long run: 12 km", 12),
        Day("1", "Mon", "rest"),
        Day("1", "Tue", "lactate_threshold", "Tempo: 8 km with 15 minutes at tempo pace", 8),
        Day("1", "Wed", "recovery", "Recovery: 5 km, very easy", 5),
        Day("1", "Thu", "general_aerobic", "Easy 7 km", 7),
        Day("1", "Fri", "rest"),
        Day("1", "Sat", "recovery_speed", "Recovery 5 km with 4 short sprints", 5),
        Day("1", "Sun", "medium_long", "Mid-long: 10 km", 10),
        Day("race", "Mon", "rest"),
        Day("race", "Tue", "dress_rehearsal", "Rehearsal: 7 km with 10 minutes at race pace", 7),
        Day("race", "Wed", "recovery", "Recovery: 5 km, very easy", 5),
        Day("race", "Thu", "general_aerobic", "Easy 6 km", 6),
        Day("race", "Fri", "rest"),
        Day("race", "Sat", "recovery_speed", "Recovery 4 km with 4 short sprints", 4),
        Day("race", "Sun", "race", "10K", 10)
    ];

    /// <summary>A run of the demo. OnPlanDay: already on the day of its date; otherwise it waits for a suggestion.</summary>
    public sealed record Run(DateTime LocalStart, IReadOnlyList<Part> Parts, bool Treadmill = false, bool OnPlanDay = true);

    /// <summary>Declared before Runs and Samples: static fields are set in this order.</summary>
    private static readonly Run Race =
        new(At(10, 4, 9, 30), [Km(1, 3.6, 160), Km(10, 3.78, 170), Km(8, 3.76, 175), Km(2.1, 3.9, 180)], OnPlanDay: false);

    private static readonly Run MidLong = new(At(9, 27, 8, 30), [Km(14, 3.05, 150)]);

    /// <summary>The runs that are in the demo from the start (weeks 1 to 3), in the order they were run.</summary>
    public static IReadOnlyList<Run> Runs { get; } =
    [
        // A short run on a rest day: on that day, but graded on its own.
        new(At(9, 7, 7, 10), [Km(5, 2.8, 131)]),
        // Threshold, with the cool-down as a second file: the day's two runs are graded together.
        new(At(9, 8, 18, 30), [Km(2.5, 2.95, 137), Minutes(25, 3.85, 165)]),
        new(At(9, 8, 19, 9), [Km(2, 2.75, 142)]),
        new(At(9, 9, 7, 0), [Km(6, 2.75, 133)]),
        new(At(9, 10, 18, 30), [Km(15, 3.0, 149)]),
        // Too hard for an easy run.
        new(At(9, 12, 9, 0), [Km(8.4, 3.2, 160), .. Strides(8), Km(0.6, 3.0, 156)]),
        new(At(9, 13, 8, 30), [Km(20, 3.05, 148)]),
        new(At(9, 15, 18, 30), [Km(3, 3.0, 140), .. Intervals(5), Km(2, 2.8, 146)]),
        new(At(9, 16, 7, 0), [Km(6, 2.8, 137)], Treadmill: true),
        // Marathon pace that faded after 25 of the 40 minutes.
        new(At(9, 17, 18, 30), [Km(3, 3.0, 139), Minutes(25, 3.5, 161), Minutes(15, 3.3, 146), Km(1.5, 2.9, 141)]),
        // Ill on Saturday; the long run cut short.
        new(At(9, 20, 9, 0), [Km(12, 3.0, 146)]),
        new(At(9, 22, 18, 30), [Minutes(15, 2.9, 138), Minutes(20, 3.8, 166), Minutes(10, 2.8, 146)], Treadmill: true),
        // A recovery run that wasn't.
        new(At(9, 23, 7, 0), [Km(6, 2.95, 148)]),
        new(At(9, 24, 18, 30), [Km(10, 3.1, 145)]),
        // Saturday's run, a day early: on the rest day, graded on its own.
        new(At(9, 25, 18, 30), [Km(5.4, 2.8, 135), .. Strides(6), Km(0.2, 2.7, 136)]),
        MidLong
    ];

    /// <summary>The earlier plan's runs, each on its day: too hard in the first week, then the calf, then the race.</summary>
    public static IReadOnlyList<Run> PastRuns { get; } =
    [
        new(At(5, 5, 18, 30), [Km(2, 2.95, 138), Minutes(20, 3.9, 178), Km(1.5, 2.8, 150)]),
        new(At(5, 6, 7, 0), [Km(5, 2.9, 150)]),
        new(At(5, 7, 18, 30), [Km(8, 3.0, 146)]),
        // The calf: the long run stopped at 9 km.
        new(At(5, 10, 9, 0), [Km(9, 3.0, 150)]),
        new(At(5, 28, 18, 30), [Km(4, 2.8, 140)]),
        new(At(5, 31, 9, 30), [Km(10, 3.5, 176)])
    ];

    /// <summary>
    /// The files a visitor uploads: the last week's four runs, one that is already in the demo, and one cut off halfway.
    /// </summary>
    public static IReadOnlyList<(string Name, Run Run, bool CutOff)> Samples { get; } =
    [
        ("2026-09-27-mid-long.fit", MidLong, false),
        ("2026-09-29-rehearsal.fit", new Run(At(9, 29, 18, 30), [Km(3, 3.0, 140), Minutes(15, 3.75, 160), Km(2, 2.8, 145)], OnPlanDay: false), false),
        ("2026-09-30-recovery.fit", new Run(At(9, 30, 7, 0), [Km(6, 2.78, 134)], OnPlanDay: false), false),
        ("2026-10-01-treadmill.fit", new Run(At(10, 1, 18, 30), [Km(8.5, 3.1, 144)], Treadmill: true, OnPlanDay: false), false),
        // A sync that stopped halfway: the file ends early, so its checksum doesn't match.
        ("2026-10-02-cut-off.fit", new Run(At(10, 2, 7, 0), [Km(5, 2.8, 133)], OnPlanDay: false), true),
        ("2026-10-04-half-marathon.fit", Race, false)
    ];

    /// <summary>The events at the start: the sore calf in the earlier plan, and the cold that cost the Saturday run.</summary>
    public static IReadOnlyList<SaveTrainingEventDto> Events { get; } =
    [
        new("injury", new DateOnly(2026, 5, 11), new DateOnly(2026, 5, 26), "A sore calf", true, "muscle"),
        new("illness", new DateOnly(2026, 9, 18), new DateOnly(2026, 9, 20), "A cold", true)
    ];

    /// <summary>The day notes at the start: how two of the harder days went.</summary>
    public static IReadOnlyList<DemoNoteDto> Notes { get; } =
    [
        new(new DateOnly(2026, 9, 17), "Too warm. Held marathon pace for 25 minutes, then eased off."),
        new(new DateOnly(2026, 9, 20), "Still a bit ill. Stopped at 12 km.")
    ];

    /// <summary>A run's FIT file. The seed makes every run its own, and the same on every server start.</summary>
    public static byte[] File(Run run) =>
        Activity(Points(run.Parts, outdoors: !run.Treadmill, seed: run.LocalStart.DayOfYear * 100 + run.LocalStart.Hour),
            run.LocalStart, run.Treadmill);

    /// <summary>What a visitor uploads by name; null for a name that isn't a sample.</summary>
    public static byte[]? SampleFile(string name) =>
        Samples.FirstOrDefault(s => s.Name == name) is { Name: not null } sample
            ? CutOff(File(sample.Run), sample.CutOff)
            : null;

    private static byte[] CutOff(byte[] file, bool cutOff) => cutOff ? file[..(file.Length / 2)] : file;

    private static PlanDayLineDto Day(string week, string day, string type, string? session = null, double? km = null) =>
        new(week, day, type, session, km, km);

    private static DateTime At(int month, int day, int hour, int minute) => new(2026, month, day, hour, minute, 0);

    private static IEnumerable<Part> Strides(int count) => Enumerable.Range(0, count)
        .SelectMany(_ => new[] { new Part(20, 5.3, 158), new Part(70, 2.8, 140) });

    private static IEnumerable<Part> Intervals(int count) => Enumerable.Range(0, count)
        .SelectMany(_ => new[] { Km(1, 4.3, 179), Km(0.4, 2.6, 150) });
}
