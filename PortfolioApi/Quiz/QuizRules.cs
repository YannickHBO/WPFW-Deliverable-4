namespace PortfolioApi.Quiz;

/// <summary>
/// The rules of the US states quiz. The game itself runs in the browser, which also measures the time and counts the
/// correct states. The API only stores the results that get a name, and checks that they are possible. A made-up
/// result can still be sent; an Editor or Admin can remove it from the leaderboard.
/// </summary>
public static class QuizRules
{
    /// <summary>The name of the rate limiter for new results (a keyed service, see Program.cs).</summary>
    public const string LimiterKey = "quiz";

    /// <summary>New results per hour, for all visitors together. Far above what real players need.</summary>
    public const int ScoresPerHour = 60;

    /// <summary>The number of states in the game.</summary>
    public const int StateCount = 50;

    /// <summary>The number of results on the leaderboard.</summary>
    public const int LeaderboardSize = 10;

    /// <summary>
    /// The shortest time that is accepted: 20 seconds, in milliseconds. Every game is 50 clicks, also with misses, and
    /// nobody makes 50 aimed clicks in less. Stops the obvious fakes, such as 50 out of 50 in a tenth of a second.
    /// </summary>
    public const int MinTimeMs = 20 * 1000;

    /// <summary>The longest time that is accepted: a day, in milliseconds.</summary>
    public const int MaxTimeMs = 24 * 60 * 60 * 1000;
}
