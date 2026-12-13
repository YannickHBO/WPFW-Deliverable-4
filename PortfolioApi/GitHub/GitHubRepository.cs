namespace PortfolioApi.GitHub;

/// <summary>The repository of this portfolio. The first blog posts link to their commit in it.</summary>
public static class GitHubRepository
{
    private const string Url = "https://github.com/YannickHBO/WPFW-Deliverable-4";

    /// <summary>The commit's page on GitHub, for the "commit 0528197" link on the blog.</summary>
    public static string CommitUrl(string sha) => $"{Url}/commit/{sha}";
}
