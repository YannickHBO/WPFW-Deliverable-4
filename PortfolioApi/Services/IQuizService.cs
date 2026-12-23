using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>The leaderboards of the geography quiz, one per map. Region: a key of QuizRules.Regions.</summary>
public interface IQuizService
{
    Task<IReadOnlyList<LeaderboardEntryDto>> GetLeaderboardAsync(string region);

    /// <returns>The stored result, or null when too many results were sent this hour.</returns>
    Task<LeaderboardEntryDto?> SubmitAsync(string region, SubmitQuizScoreDto score);

    /// <returns>False when this map has no result with this id.</returns>
    Task<bool> RemoveAsync(string region, int id);
}
