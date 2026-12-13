using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using PortfolioApi.Dtos;
using PortfolioApi.GitHub;

namespace PortfolioApi.Services;

/// <summary>
/// Remembers GitHub's answer for a while, so a visit to the home page doesn't wait for GitHub and many
/// visitors don't use up the rate limit. If GitHub is down, visitors keep seeing the last known answer.
/// </summary>
public class GitHubActivityService(
    GitHubActivityClient gitHub,
    IMemoryCache cache,
    IOptions<GitHubOptions> options,
    ILogger<GitHubActivityService> logger) : IGitHubActivityService
{
    private const string CacheKey = "github-activity";
    private static readonly TimeSpan Fresh = TimeSpan.FromMinutes(30);
    private static readonly TimeSpan RetryAfterFailure = TimeSpan.FromMinutes(1);

    private record Entry(GitHubActivityDto? Activity, DateTime AskAgainAt);

    public async Task<GitHubActivityDto?> GetAsync(CancellationToken cancellationToken)
    {
        // Without a token GitHub always refuses, so don't ask (for example in the tests).
        if (string.IsNullOrWhiteSpace(options.Value.Token)) return null;

        var known = cache.Get<Entry>(CacheKey);
        if (known is not null && DateTime.UtcNow < known.AskAgainAt) return known.Activity;

        Entry entry;
        try
        {
            entry = new Entry(await gitHub.GetAsync(cancellationToken), DateTime.UtcNow + Fresh);
        }
        // A timeout is also an OperationCanceledException; a visitor who left is not a GitHub problem.
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException
                                   && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "GitHub activity could not be fetched.");
            entry = new Entry(known?.Activity, DateTime.UtcNow + RetryAfterFailure);
        }

        cache.Set(CacheKey, entry);
        return entry.Activity;
    }
}
