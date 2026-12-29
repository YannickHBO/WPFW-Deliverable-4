using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Quiz;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// The leaderboards of the geography quiz at /play/{region}: one per map (QuizRules.Regions), such as
/// /api/quiz/europe/leaderboard. An unknown map gives 404. Public: anyone can put a result on it under a nickname,
/// no account needed. Removing a result requires the policy CanEditContent (Editor or Admin).
/// </summary>
[ApiController]
[Route("api/quiz/{region}")]
[Produces("application/json")]
public class QuizController(IQuizService quizService) : ControllerBase
{
    [HttpGet("leaderboard")]
    [ProducesResponseType<IReadOnlyList<LeaderboardEntryDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<LeaderboardEntryDto>>> GetLeaderboard(string region) =>
        QuizRules.Regions.ContainsKey(region) ? Ok(await quizService.GetLeaderboardAsync(region)) : NotFound();

    /// <summary>A result from the browser, with the player's nickname.</summary>
    [HttpPost("scores")]
    [ProducesResponseType<LeaderboardEntryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<LeaderboardEntryDto>> Submit(string region, SubmitQuizScoreDto dto)
    {
        if (!QuizRules.Regions.TryGetValue(region, out var count)) return NotFound();
        if (dto.Correct > count)
        {
            ModelState.AddModelError(nameof(dto.Correct), Language.Pick($"This map has {count} answers.", $"Deze kaart heeft {count} antwoorden."));
            return ValidationProblem();
        }

        var entry = await quizService.SubmitAsync(region, dto);
        return entry is null
            ? Problem(statusCode: StatusCodes.Status429TooManyRequests, title: Language.Pick("Too many results were sent. Try again later.", "Er zijn te veel resultaten verstuurd. Probeer het later opnieuw."))
            : StatusCode(StatusCodes.Status201Created, entry);
    }

    /// <summary>Moderation: removes a result, for example a made-up one or one with an offensive name.</summary>
    [HttpDelete("leaderboard/{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Remove(string region, int id) =>
        await quizService.RemoveAsync(region, id) ? NoContent() : NotFound();
}
