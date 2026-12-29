using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>My GitHub activity for the home page. Public: it only contains what my GitHub profile shows.</summary>
[ApiController]
[Route("api/github")]
[Produces("application/json")]
public class GitHubController(IGitHubActivityService activityService) : ControllerBase
{
    [HttpGet("activity")]
    [ProducesResponseType<GitHubActivityDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<GitHubActivityDto>> GetActivity()
    {
        var activity = await activityService.GetAsync(HttpContext.RequestAborted);
        return activity is null
            ? Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: Language.Pick("GitHub activity is not available right now.", "De GitHub-activiteit is nu niet beschikbaar."))
            : Ok(activity);
    }
}
