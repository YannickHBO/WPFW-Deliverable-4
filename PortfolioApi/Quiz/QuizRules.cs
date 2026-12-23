namespace PortfolioApi.Quiz;

/// <summary>
/// The rules of the US states quiz. The server hands out the order of the states and measures the time itself, so
/// a result can't simply be made up in the browser. It stays a game on a portfolio: a determined cheater can still
/// write a script that clicks for them, but not faster than <see cref="MinTime"/>.
/// </summary>
public static class QuizRules
{
    /// <summary>The name of the rate limiter for starting games (a keyed service, see Program.cs).</summary>
    public const string LimiterKey = "quiz";

    /// <summary>New games per hour, for all visitors together. Far above what real players need.</summary>
    public const int GamesPerHour = 300;

    /// <summary>The number of results on the leaderboard.</summary>
    public const int LeaderboardSize = 10;

    /// <summary>Faster than this is not a person clicking 50 states: the result is kept off the leaderboard.</summary>
    public static readonly TimeSpan MinTime = TimeSpan.FromSeconds(15);

    /// <summary>A game that isn't finished within this time can't be finished anymore.</summary>
    public static readonly TimeSpan MaxDuration = TimeSpan.FromHours(1);

    /// <summary>How long after finishing the player can still put a name on the leaderboard.</summary>
    public static readonly TimeSpan NameWindow = TimeSpan.FromMinutes(15);

    /// <summary>Games without a name on the leaderboard are deleted after this time.</summary>
    public static readonly TimeSpan KeepUnnamed = TimeSpan.FromDays(1);
}
