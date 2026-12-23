using System.ComponentModel.DataAnnotations;
using PortfolioApi.Quiz;

namespace PortfolioApi.Dtos;

/// <summary>
/// Request body for POST /api/quiz/{region}/scores. Nickname: exactly 3 letters (A to Z) or digits, like on an arcade
/// machine; QuizService stores it in capitals. Correct and TimeMs are nullable so that [Required] can see when they
/// are missing. Correct is checked again against the map in the address (QuizController).
/// </summary>
public record SubmitQuizScoreDto(
    [Required, RegularExpression("^[A-Za-z0-9]{3}$", ErrorMessage = "Use exactly 3 letters (A to Z) or digits.")]
    string Nickname,
    [Required, Range(1, QuizRules.MaxAreaCount)] int? Correct,
    [Required, Range(QuizRules.MinTimeMs, QuizRules.MaxTimeMs)] int? TimeMs);

/// <summary>One line of a leaderboard. Ranked on Correct (most first), then TimeMs (fastest first).</summary>
public record LeaderboardEntryDto(int Id, string Nickname, int Correct, int Total, int TimeMs, DateTime PlayedAt);
