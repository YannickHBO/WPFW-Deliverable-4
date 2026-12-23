using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

public enum QuizFinishStatus
{
    Finished,
    NotFound,      // unknown id, or started more than an hour ago
    AlreadyFinished
}

public record QuizFinishOutcome(QuizFinishStatus Status, QuizResultDto? Result = null);

public enum QuizNameResult
{
    Named,
    NotFound,      // unknown id
    NotAllowed     // not finished, already named, too late, or not good enough for the top 10
}

public interface IQuizService
{
    /// <returns>The new game, or null when too many games were started this hour.</returns>
    Task<QuizGameDto?> StartAsync();

    Task<QuizFinishOutcome> FinishAsync(Guid id, FinishQuizDto answers);

    Task<QuizNameResult> NameAsync(Guid id, string nickname);

    Task<IReadOnlyList<LeaderboardEntryDto>> GetLeaderboardAsync();

    /// <returns>False when there is no named game with this id.</returns>
    Task<bool> RemoveFromLeaderboardAsync(Guid id);
}
