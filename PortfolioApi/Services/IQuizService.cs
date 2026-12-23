using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

public interface IQuizService
{
    Task<IReadOnlyList<LeaderboardEntryDto>> GetLeaderboardAsync();

    /// <returns>The stored result, or null when too many results were sent this hour.</returns>
    Task<LeaderboardEntryDto?> SubmitAsync(SubmitQuizScoreDto score);

    /// <returns>False when there is no result with this id.</returns>
    Task<bool> RemoveAsync(int id);
}
