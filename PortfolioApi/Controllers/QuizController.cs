using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// The US states quiz at /play/us-states. Public: anyone can play and put a nickname on the leaderboard, no account
/// needed. Removing a name from the leaderboard requires the policy CanEditContent (Editor or Admin).
/// </summary>
[ApiController]
[Route("api/quiz/us-states")]
[Produces("application/json")]
public class QuizController(IQuizService quizService) : ControllerBase
{
    /// <summary>Start: the server picks the order of the states and starts the clock.</summary>
    [HttpPost("games")]
    [ProducesResponseType<QuizGameDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<QuizGameDto>> Start()
    {
        var game = await quizService.StartAsync();
        return game is null
            ? Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many games were started. Try again later.")
            : StatusCode(StatusCodes.Status201Created, game);
    }

    /// <summary>The answers of a game. The server stops the clock and counts the correct answers.</summary>
    [HttpPost("games/{id:guid}/finish")]
    [ProducesResponseType<QuizResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QuizResultDto>> Finish(Guid id, FinishQuizDto dto)
    {
        var outcome = await quizService.FinishAsync(id, dto);
        return outcome.Status switch
        {
            QuizFinishStatus.Finished => Ok(outcome.Result),
            QuizFinishStatus.AlreadyFinished => Problem(statusCode: StatusCodes.Status409Conflict, title: "This game is already finished."),
            _ => Problem(statusCode: StatusCodes.Status404NotFound, title: "This game does not exist or has expired.")
        };
    }

    /// <summary>Puts a finished game on the leaderboard under a nickname: once, shortly after finishing.</summary>
    [HttpPost("games/{id:guid}/name")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Name(Guid id, NameQuizGameDto dto) => await quizService.NameAsync(id, dto.Nickname) switch
    {
        QuizNameResult.Named => NoContent(),
        QuizNameResult.NotAllowed => Problem(statusCode: StatusCodes.Status409Conflict,
            title: "This result can't get a name (anymore): it already has one, it's too late, or it's not in the top 10."),
        _ => Problem(statusCode: StatusCodes.Status404NotFound, title: "This game does not exist.")
    };

    [HttpGet("leaderboard")]
    [ProducesResponseType<IReadOnlyList<LeaderboardEntryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaderboardEntryDto>>> GetLeaderboard() =>
        Ok(await quizService.GetLeaderboardAsync());

    /// <summary>Moderation: removes a result, for example because of an offensive name.</summary>
    [HttpDelete("leaderboard/{id:guid}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> RemoveFromLeaderboard(Guid id) =>
        await quizService.RemoveFromLeaderboardAsync(id) ? NoContent() : NotFound();
}
