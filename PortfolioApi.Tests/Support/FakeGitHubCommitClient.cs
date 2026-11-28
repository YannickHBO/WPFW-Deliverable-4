using PortfolioApi.GitHub;

namespace PortfolioApi.Tests.Support;

/// <summary>Stand-in for GitHub, so the tests never call the real GitHub API. It has no commits.</summary>
public class FakeGitHubCommitClient : IGitHubCommitClient
{
    public Task<GitHubCommitsResponse> GetCommitsAsync(string? etag, CancellationToken cancellationToken) =>
        Task.FromResult(new GitHubCommitsResponse(NotModified: false, [], ETag: null));
}
