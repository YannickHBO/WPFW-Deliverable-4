namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: one game of the US states quiz. Created at Start; the result is filled in at the finish.
/// Only games that got a nickname stay longer than a day (see Quiz/QuizRules.cs).
/// </summary>
public class QuizGame
{
    /// <summary>Random and unguessable: whoever knows it can finish the game and name it.</summary>
    public Guid Id { get; set; }

    /// <summary>The order in which the states are asked: 50 postal codes, separated by commas.</summary>
    public string StateOrder { get; set; } = string.Empty;

    /// <summary>When the player pressed Start (UTC), according to the server.</summary>
    public DateTime StartedAt { get; set; }

    /// <summary>When the answers came in (UTC); null while the game is being played.</summary>
    public DateTime? FinishedAt { get; set; }

    /// <summary>The number of states clicked correctly, out of 50.</summary>
    public int? Correct { get; set; }

    /// <summary>From Start to the last answer, in milliseconds, measured by the server.</summary>
    public int? TimeMs { get; set; }

    /// <summary>The name on the leaderboard; null when the player didn't give one.</summary>
    public string? Nickname { get; set; }
}
