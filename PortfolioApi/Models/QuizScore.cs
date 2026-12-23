namespace PortfolioApi.Models;

/// <summary>EF Core entity: one result of the US states quiz, with the name the player gave it.</summary>
public class QuizScore
{
    public int Id { get; set; }

    /// <summary>The name on the leaderboard.</summary>
    public string Nickname { get; set; } = string.Empty;

    /// <summary>The number of states clicked correctly, out of 50.</summary>
    public int Correct { get; set; }

    /// <summary>From Start to the last answer, in milliseconds, as measured by the browser.</summary>
    public int TimeMs { get; set; }

    /// <summary>When the result was sent (UTC).</summary>
    public DateTime PlayedAt { get; set; }
}
