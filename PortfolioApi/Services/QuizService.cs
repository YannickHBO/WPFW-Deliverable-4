using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Quiz;

namespace PortfolioApi.Services;

/// <summary>The leaderboards of the geography quiz. The game itself runs in the browser (see Quiz/QuizRules.cs).</summary>
/// <param name="limiter">One limit on new results for all visitors together (see Program.cs).</param>
public class QuizService(PortfolioDbContext db, [FromKeyedServices(QuizRules.LimiterKey)] RateLimiter limiter) : IQuizService
{
    public async Task<IReadOnlyList<LeaderboardEntryDto>> GetLeaderboardAsync(string region)
    {
        // Most correct first, then fastest; on a tie, whoever got there first.
        var scores = await db.QuizScores
            .AsNoTracking()
            .Where(s => s.Region == region)
            .OrderByDescending(s => s.Correct)
            .ThenBy(s => s.TimeMs)
            .ThenBy(s => s.PlayedAt)
            .Take(QuizRules.LeaderboardSize)
            .ToListAsync();

        return scores.Select(ToDto).ToList();
    }

    public async Task<LeaderboardEntryDto?> SubmitAsync(string region, SubmitQuizScoreDto score)
    {
        using var permit = limiter.AttemptAcquire();
        if (!permit.IsAcquired) return null;

        var entity = new QuizScore
        {
            Region = region,
            Nickname = score.Nickname.ToUpperInvariant(), // Arcade style: "map" goes on the board as "MAP".
            Correct = score.Correct!.Value, // [Required], so never null here
            TimeMs = score.TimeMs!.Value,
            PlayedAt = DateTime.UtcNow
        };
        db.QuizScores.Add(entity);
        await db.SaveChangesAsync();
        return ToDto(entity);
    }

    public async Task<bool> RemoveAsync(string region, int id) =>
        await db.QuizScores.Where(s => s.Id == id && s.Region == region).ExecuteDeleteAsync() > 0;

    // The database doesn't keep DateTime.Kind; these times are UTC, so the JSON gets a "Z".
    private static LeaderboardEntryDto ToDto(QuizScore score) =>
        new(score.Id, score.Nickname, score.Correct, QuizRules.Regions[score.Region], score.TimeMs,
            DateTime.SpecifyKind(score.PlayedAt, DateTimeKind.Utc));
}
