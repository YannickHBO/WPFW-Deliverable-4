using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// The leaderboard of the US states quiz at /play/us-states. Public: anyone can put a result on it under a nickname,
/// no account needed. Removing a result requires the policy CanEditContent (Editor or Admin).
/// </summary>
[ApiController]
[Route("api/quiz/us-states")]
[Produces("application/json")]
public class QuizController(IQuizService quizService) : ControllerBase
{
    [HttpGet("leaderboard")]
    [ProducesResponseType<IReadOnlyList<LeaderboardEntryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaderboardEntryDto>>> GetLeaderboard() =>
        Ok(await quizService.GetLeaderboardAsync());

    /// <summary>A result from the browser, with the player's nickname.</summary>
    [HttpPost("scores")]
    [ProducesResponseType<LeaderboardEntryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<LeaderboardEntryDto>> Submit(SubmitQuizScoreDto dto)
    {
        var entry = await quizService.SubmitAsync(dto);
        return entry is null
            ? Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many results were sent. Try again later.")
            : StatusCode(StatusCodes.Status201Created, entry);
    }

    /// <summary>Moderation: removes a result, for example a made-up one or one with an offensive name.</summary>
    [HttpDelete("leaderboard/{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Remove(int id) =>
        await quizService.RemoveAsync(id) ? NoContent() : NotFound();
}
