using System.ComponentModel.DataAnnotations;
using PortfolioApi.Quiz;

namespace PortfolioApi.Dtos;

/// <summary>A new game: its id and the 50 states in the order they will be asked.</summary>
public record QuizGameDto(Guid Id, IReadOnlyList<string> States);

/// <summary>
/// Request body for POST /api/quiz/us-states/games/{id}/finish: per asked state, in the same order, the state the
/// player clicked. One try per state, so every state has exactly one answer.
/// </summary>
public record FinishQuizDto([Required] List<string>? Answers) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        string[] member = [nameof(Answers)];
        if (Answers is null) yield break; // [Required] reports this one.

        if (Answers.Count != UsStates.Count)
            yield return new ValidationResult($"There must be exactly {UsStates.Count} answers.", member);
        else if (!Answers.All(UsStates.IsKnown))
            yield return new ValidationResult("Every answer must be the code of a state, such as \"OH\".", member);
    }
}

/// <summary>The result of a game. Qualifies: the result is good enough for the top 10, so it can get a name.</summary>
public record QuizResultDto(int Correct, int Total, int TimeMs, bool Qualifies);

/// <summary>
/// Request body for POST /api/quiz/us-states/games/{id}/name. Letters, digits, spaces, "_", "." and "-", without a
/// space at the start or end. Shown on a public page, so no other characters.
/// </summary>
public record NameQuizGameDto(
    [Required, StringLength(20, MinimumLength = 3),
     RegularExpression(@"^(?! )[\p{L}\p{N} _.\-]+(?<! )$",
         ErrorMessage = "Use letters, digits, spaces, _ . or -, without a space at the start or end.")]
    string Nickname);

/// <summary>One line of the leaderboard. Ranked on Correct (most first), then TimeMs (fastest first).</summary>
public record LeaderboardEntryDto(Guid Id, string Nickname, int Correct, int Total, int TimeMs, DateTime FinishedAt);
