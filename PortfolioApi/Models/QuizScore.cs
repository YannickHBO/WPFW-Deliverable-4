namespace PortfolioApi.Models;

/// <summary>EF Core entity: one result of the geography quiz, with the name the player gave it.</summary>
public class QuizScore
{
    public int Id { get; set; }

    /// <summary>The map that was played, such as "europe" (see QuizRules.Regions).</summary>
    public string Region { get; set; } = string.Empty;

    /// <summary>The name on the leaderboard.</summary>
    public string Nickname { get; set; } = string.Empty;

    /// <summary>The number of states or countries clicked correctly.</summary>
    public int Correct { get; set; }

    /// <summary>From Start to the last answer, in milliseconds, as measured by the browser.</summary>
    public int TimeMs { get; set; }

    /// <summary>When the result was sent (UTC).</summary>
    public DateTime PlayedAt { get; set; }
}
