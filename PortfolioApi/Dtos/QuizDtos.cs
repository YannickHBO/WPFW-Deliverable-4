using System.ComponentModel.DataAnnotations;
using PortfolioApi.Quiz;

namespace PortfolioApi.Dtos;

/// <summary>
/// Request body for POST /api/quiz/us-states/scores. Nickname: letters, digits, spaces, "_", "." and "-", without a
/// space at the start or end; it is shown on a public page, so no other characters. Correct and TimeMs are nullable
/// so that [Required] can see when they are missing.
/// </summary>
public record SubmitQuizScoreDto(
    [Required, StringLength(20, MinimumLength = 3),
     RegularExpression(@"^(?! )[\p{L}\p{N} _.\-]+(?<! )$",
         ErrorMessage = "Use letters, digits, spaces, _ . or -, without a space at the start or end.")]
    string Nickname,
    [Required, Range(1, QuizRules.StateCount)] int? Correct,
    [Required, Range(1, QuizRules.MaxTimeMs)] int? TimeMs);

/// <summary>One line of the leaderboard. Ranked on Correct (most first), then TimeMs (fastest first).</summary>
public record LeaderboardEntryDto(int Id, string Nickname, int Correct, int Total, int TimeMs, DateTime PlayedAt);
