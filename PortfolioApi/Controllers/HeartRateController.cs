using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// My resting and maximum heart rate over time: the zones, bands and grades of every run use the values of its date.
/// Only editors: visitors see the zones and bands, not the settings behind them.
/// </summary>
[ApiController]
[Route("api/heart-rate")]
[Produces("application/json")]
[Authorize(Policy = Policies.CanEditContent)]
public class HeartRateController(IHeartRateService heartRateService) : ControllerBase
{
    /// <summary>The values from the settings and the changes from a date on.</summary>
    [HttpGet]
    [ProducesResponseType<HeartRateSettingsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<HeartRateSettingsDto>> Get() => Ok(await heartRateService.GetAsync());

    /// <summary>The values from this date on, until the next change.</summary>
    [HttpPut("{from}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Set(DateOnly from, SetHeartRatePeriodDto dto)
    {
        if (await heartRateService.SetAsync(from, dto.RestBpm!.Value, dto.MaxBpm!.Value)) return NoContent();
        ModelState.AddModelError(nameof(dto.MaxBpm),
            Language.Pick($"Max heart rate must be at least {HeartRateRules.MinReserve} above resting.",
                $"De maximale hartslag moet minstens {HeartRateRules.MinReserve} boven de rusthartslag liggen."));
        return ValidationProblem();
    }

    /// <summary>Removes the change of this date: the values before it count again.</summary>
    [HttpDelete("{from}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(DateOnly from) =>
        await heartRateService.DeleteAsync(from) ? NoContent() : NotFound();
}
