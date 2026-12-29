using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// Events on the training calendar: a holiday, an injury. Only editors change them; the plans show them (visitors only
/// the published ones, without the note).
/// </summary>
[ApiController]
[Route("api/events")]
[Produces("application/json")]
[Authorize(Policy = Policies.CanEditContent)]
public class TrainingEventsController(ITrainingEventService events) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType<TrainingEventDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TrainingEventDto>> Create(SaveTrainingEventDto dto)
    {
        if (!IsValid(dto, out var to)) return ValidationProblem();
        var created = await events.CreateAsync(dto.Kind!, dto.InjuryType, dto.From!.Value, to, dto.Note, dto.IsPublished!.Value);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, SaveTrainingEventDto dto)
    {
        if (!IsValid(dto, out var to)) return ValidationProblem();
        return await events.UpdateAsync(id, dto.Kind!, dto.InjuryType, dto.From!.Value, to, dto.Note, dto.IsPublished!.Value)
            ? NoContent()
            : NotFound();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id) =>
        await events.DeleteAsync(id) ? NoContent() : NotFound();

    /// <summary>
    /// A known kind and injury type, and an end on or after the start, at most a year later. No end: one day; an injury
    /// is always one day.
    /// </summary>
    private bool IsValid(SaveTrainingEventDto dto, out DateOnly to)
    {
        var from = dto.From!.Value;
        to = TrainingEventRules.LastDay(dto.Kind, from, dto.To);
        foreach (var (field, message) in TrainingEventRules.Problems(dto.Kind, dto.InjuryType, from, to)) ModelState.AddModelError(field, message);
        return ModelState.IsValid;
    }
}
