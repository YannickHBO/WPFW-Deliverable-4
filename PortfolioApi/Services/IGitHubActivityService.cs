using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

public interface IGitHubActivityService
{
    /// <summary>The activity of the last four weeks, or null when GitHub has never been reached yet.</summary>
    Task<GitHubActivityDto?> GetAsync(CancellationToken cancellationToken);
}
