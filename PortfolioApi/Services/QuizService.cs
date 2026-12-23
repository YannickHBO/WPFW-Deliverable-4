using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Quiz;

namespace PortfolioApi.Services;

/// <summary>
/// The US states quiz. The browser shows the game and says right away whether a click is correct; the server decides
/// the order of the states, measures the time and counts the correct answers again at the finish.
/// </summary>
/// <param name="limiter">One limit on new games for all visitors together (see Program.cs).</param>
public class QuizService(
    PortfolioDbContext db,
    TimeProvider time,
    [FromKeyedServices(QuizRules.LimiterKey)] RateLimiter limiter) : IQuizService
{
    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public async Task<QuizGameDto?> StartAsync()
    {
        using var permit = limiter.AttemptAcquire();
        if (!permit.IsAcquired) return null;

        // Clean up first: games nobody put a name on are only needed for a short while.
        var cutoff = Now - QuizRules.KeepUnnamed;
        await db.QuizGames.Where(g => g.Nickname == null && g.StartedAt < cutoff).ExecuteDeleteAsync();

        var order = UsStates.Codes.ToArray();
        Random.Shared.Shuffle(order);

        var game = new QuizGame { Id = Guid.NewGuid(), StateOrder = string.Join(',', order), StartedAt = Now };
        db.QuizGames.Add(game);
        await db.SaveChangesAsync();

        return new QuizGameDto(game.Id, order);
    }

    public async Task<QuizFinishOutcome> FinishAsync(Guid id, FinishQuizDto answers)
    {
        var now = Now;
        var game = await db.QuizGames.AsNoTracking().FirstOrDefaultAsync(g => g.Id == id);
        if (game is null || now - game.StartedAt > QuizRules.MaxDuration) return new(QuizFinishStatus.NotFound);
        if (game.FinishedAt is not null) return new(QuizFinishStatus.AlreadyFinished);

        var correct = game.StateOrder.Split(',').Zip(answers.Answers!).Count(pair => pair.First == pair.Second);
        var timeMs = (int)(now - game.StartedAt).TotalMilliseconds;

        // "Where FinishedAt is null" in the same statement: when the same game is finished twice at the same time,
        // only one of them gets through.
        var updated = await db.QuizGames
            .Where(g => g.Id == id && g.FinishedAt == null)
            .ExecuteUpdateAsync(s => s
                .SetProperty(g => g.FinishedAt, now)
                .SetProperty(g => g.Correct, correct)
                .SetProperty(g => g.TimeMs, timeMs));
        if (updated == 0) return new(QuizFinishStatus.AlreadyFinished);

        var qualifies = await QualifiesAsync(correct, timeMs);
        return new(QuizFinishStatus.Finished, new QuizResultDto(correct, UsStates.Count, timeMs, qualifies));
    }

    public async Task<QuizNameResult> NameAsync(Guid id, string nickname)
    {
        var game = await db.QuizGames.AsNoTracking().FirstOrDefaultAsync(g => g.Id == id);
        if (game is null) return QuizNameResult.NotFound;

        if (game.FinishedAt is null || game.Nickname is not null || Now - game.FinishedAt > QuizRules.NameWindow
            || !await QualifiesAsync(game.Correct!.Value, game.TimeMs!.Value))
            return QuizNameResult.NotAllowed;

        var updated = await db.QuizGames
            .Where(g => g.Id == id && g.Nickname == null)
            .ExecuteUpdateAsync(s => s.SetProperty(g => g.Nickname, nickname));
        return updated == 0 ? QuizNameResult.NotAllowed : QuizNameResult.Named;
    }

    public async Task<IReadOnlyList<LeaderboardEntryDto>> GetLeaderboardAsync()
    {
        var games = await Ranked(db.QuizGames.AsNoTracking().Where(g => g.Nickname != null))
            .Take(QuizRules.LeaderboardSize)
            .ToListAsync();

        // The database doesn't keep DateTime.Kind; these times are UTC, so the JSON gets a "Z".
        return games
            .Select(g => new LeaderboardEntryDto(g.Id, g.Nickname!, g.Correct!.Value, UsStates.Count, g.TimeMs!.Value,
                DateTime.SpecifyKind(g.FinishedAt!.Value, DateTimeKind.Utc)))
            .ToList();
    }

    public async Task<bool> RemoveFromLeaderboardAsync(Guid id) =>
        await db.QuizGames.Where(g => g.Id == id && g.Nickname != null).ExecuteDeleteAsync() > 0;

    /// <summary>Most correct first, then fastest; on a tie, whoever got there first.</summary>
    private static IQueryable<QuizGame> Ranked(IQueryable<QuizGame> games) => games
        .OrderByDescending(g => g.Correct)
        .ThenBy(g => g.TimeMs)
        .ThenBy(g => g.FinishedAt);

    /// <summary>
    /// Would this result be in the top 10 now? Not with 0 correct, and not when it was faster than a person can click.
    /// A new result ranks below an equal one that is already there.
    /// </summary>
    private async Task<bool> QualifiesAsync(int correct, int timeMs)
    {
        if (correct == 0 || timeMs < QuizRules.MinTime.TotalMilliseconds) return false;

        var ahead = await db.QuizGames.CountAsync(g => g.Nickname != null
            && (g.Correct > correct || (g.Correct == correct && g.TimeMs <= timeMs)));
        return ahead < QuizRules.LeaderboardSize;
    }
}
