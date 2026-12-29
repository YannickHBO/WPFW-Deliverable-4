using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>The trends of all my runs together, for the public running page.</summary>
public interface IRunningTrendsService
{
    Task<RunningTrendsDto> GetAsync(CancellationToken cancellationToken = default);
}
