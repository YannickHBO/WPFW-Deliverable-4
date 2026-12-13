namespace PortfolioApi.GitHub;

/// <summary>The "GitHub" configuration section.</summary>
public class GitHubOptions
{
    public const string SectionName = "GitHub";

    /// <summary>
    /// GitHub token without any scopes: it can only read what is public anyway, but GitHub requires one
    /// for the contribution data. Never in appsettings.json: only in user-secrets or the host's settings.
    /// </summary>
    public string? Token { get; set; }
}
