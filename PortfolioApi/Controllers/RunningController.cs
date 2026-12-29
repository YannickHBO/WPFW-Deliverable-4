using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// The public running page: how my running developed, from all runs together. Public, also for runs that aren't
/// published, because it only gives totals per week and per quarter: no single run, route, time of day or note.
/// </summary>
[ApiController]
[Route("api/running")]
[Produces("application/json")]
public class RunningController(IRunningTrendsService trendsService) : ControllerBase
{
    /// <summary>Fitness and kilometres per week, and the easy treadmill pace per quarter.</summary>
    [HttpGet("trends")]
    [ProducesResponseType<RunningTrendsDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<RunningTrendsDto>> GetTrends(CancellationToken cancellationToken) =>
        Ok(await trendsService.GetAsync(cancellationToken));
}
