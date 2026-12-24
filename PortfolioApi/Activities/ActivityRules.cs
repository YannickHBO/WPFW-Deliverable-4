namespace PortfolioApi.Activities;

/// <summary>The rules for my Garmin activities: what an upload may be, when an activity is indoors, which records count.</summary>
public static class ActivityRules
{
    /// <summary>The name of the rate limiter for uploads (a keyed service, see Program.cs).</summary>
    public const string LimiterKey = "activities";

    /// <summary>
    /// Uploads per hour. Only editors can upload, so this only stops runaway scripts; the history from the Garmin export
    /// is about 400 files in one go.
    /// </summary>
    public const int UploadsPerHour = 1000;

    /// <summary>The largest FIT file accepted: 5 MB. The largest in my export of more than two years is 1.6 MB.</summary>
    public const int MaxFileBytes = 5 * 1024 * 1024;

    /// <summary>How long reading one FIT file may take. A normal file takes well under a second.</summary>
    public static readonly TimeSpan ParseTimeout = TimeSpan.FromSeconds(10);

    /// <summary>
    /// The sports on the public pages. The others (cycling, gym, kayaking) are stored too, but only shown when they
    /// are added here: I record only about 1 in 30 of them, so they don't give a fair picture.
    /// </summary>
    public static readonly IReadOnlySet<string> PublicSports = new HashSet<string> { "running", "walking", "hiking" };

    /// <summary>On the public pages: a public sport, and published by an editor.</summary>
    public static bool IsPublic(string sport, bool isPublished) => isPublished && PublicSports.Contains(sport);

    /// <summary>The longest own title of an activity.</summary>
    public const int MaxTitleLength = 100;

    /// <summary>The overview gives at most this many activities at a time.</summary>
    public const int MaxPageSize = 100;

    /// <summary>The distances of the best efforts, in metres: 400 m, 1 km, 1 mile, 5 km, 10 km, half and full marathon.</summary>
    public static readonly IReadOnlyList<int> BestEffortDistances = [400, 1000, 1609, 5000, 10000, 21097, 42195];

    /// <summary>
    /// An activity counts as indoors when 95% of its GPS points lie within this distance of their middle. Treadmill
    /// runs with GPS on stay within about 11 m; the tightest real route in my export spreads 295 m.
    /// </summary>
    public const double IndoorSpreadMetres = 200;

    /// <summary>The longest corrected distance accepted: 200 km, in metres.</summary>
    public const int MaxCorrectedDistanceM = 200_000;

    /// <summary>The most lines in one corrections file. My export has about 130.</summary>
    public const int MaxCorrectionLines = 5000;

    /// <summary>A line of the corrections file belongs to the activity that started within this many seconds of it.</summary>
    public const int StartTimeMatchSeconds = 60;

    /// <summary>
    /// A run recorded as a treadmill run already has the right distance: the watch asks for it at the end. Only a
    /// treadmill run recorded as a normal run with GPS on needs the distance from Garmin Connect.
    /// </summary>
    public const string TreadmillSubSport = "treadmill";

    /// <summary>With fewer GPS points than this, the spread says nothing: the watch decides alone.</summary>
    public const int IndoorMinPoints = 20;

    /// <summary>The sub-sports a watch only uses indoors.</summary>
    private static readonly HashSet<string> IndoorSubSports =
    [
        "treadmill", "indoor_running", "indoor_walking", "indoor_cycling", "spin", "indoor_rowing", "elliptical",
        "stair_climbing", "indoor_climbing", "indoor_skiing", "virtual_activity", "strength_training",
        "cardio_training", "flexibility_training", "yoga", "pilates", "hiit"
    ];

    /// <summary>Indoors according to the watch: gym equipment, training, or a sub-sport such as "treadmill".</summary>
    public static bool IsIndoorSport(string sport, string? subSport) =>
        sport is "fitness_equipment" or "training" || (subSport is not null && IndoorSubSports.Contains(subSport));
}
