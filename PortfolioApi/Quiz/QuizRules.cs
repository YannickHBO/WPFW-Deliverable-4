namespace PortfolioApi.Quiz;

/// <summary>
/// The rules of the geography quiz. The game itself runs in the browser, which also measures the time and counts the
/// correct answers. The API only stores the results that get a name, and checks that they are possible. A made-up
/// result can still be sent; an Editor or Admin can remove it from the leaderboard.
/// </summary>
public static class QuizRules
{
    /// <summary>The name of the rate limiter for new results (a keyed service, see Program.cs).</summary>
    public const string LimiterKey = "quiz";

    /// <summary>New results per hour, for all visitors and maps together. Far above what real players need.</summary>
    public const int ScoresPerHour = 60;

    /// <summary>
    /// The maps of the quiz, by the name in the address (/play/europe, /api/quiz/europe/...), with the number of
    /// states or countries on each. Each map has its own leaderboard.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, int> Regions = new Dictionary<string, int>
    {
        ["us-states"] = 50,
        ["europe"] = 50,
        ["africa"] = 54
    };

    /// <summary>The most states or countries on one map: the upper limit before the map itself is known.</summary>
    public const int MaxAreaCount = 54;

    /// <summary>The longest region name, and so the length of the column.</summary>
    public const int RegionMaxLength = 20;

    /// <summary>The number of results on each leaderboard.</summary>
    public const int LeaderboardSize = 10;

    /// <summary>
    /// The shortest time that is accepted: 20 seconds, in milliseconds. Every game is 50 clicks or more, also with
    /// misses, and nobody makes that many aimed clicks in less. Stops the obvious fakes, such as 50 out of 50 in a
    /// tenth of a second.
    /// </summary>
    public const int MinTimeMs = 20 * 1000;

    /// <summary>The longest time that is accepted: a day, in milliseconds.</summary>
    public const int MaxTimeMs = 24 * 60 * 60 * 1000;
}
