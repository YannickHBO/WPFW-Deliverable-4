using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// My training plans on the calendar. Reading is public, but visitors only see published plans, and only the run type
/// per day: the sessions and distances are the book's text. Everything else requires the policy CanEditContent.
/// </summary>
[ApiController]
[Route("api/plans")]
[Produces("application/json")]
public class TrainingPlansController(ITrainingPlanService planService, IAuthorizationService authorization) : ControllerBase
{
    /// <summary>The plans, newest start first.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<TrainingPlanSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TrainingPlanSummaryDto>>> List() =>
        Ok(await planService.ListAsync(await IsEditorAsync()));

    /// <summary>One plan with a run type per day; editors also get the sessions and distances.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType<TrainingPlanDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TrainingPlanDto>> Get(int id) =>
        await planService.GetAsync(id, await IsEditorAsync()) is { } plan ? Ok(plan) : NotFound();

    /// <summary>Imports a plan from the lines of its file. It starts unpublished.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType<TrainingPlanSummaryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TrainingPlanSummaryDto>> Create(CreateTrainingPlanDto dto)
    {
        if (!StartsOnMonday(dto.StartDate!.Value)) return ValidationProblem();

        var (plan, errors) = await planService.CreateAsync(dto.Name!, dto.StartDate.Value, dto.Days!);
        if (plan is null)
        {
            foreach (var error in errors) ModelState.AddModelError(nameof(dto.Days), error);
            return ValidationProblem();
        }
        return CreatedAtAction(nameof(Get), new { id = plan.Id }, plan);
    }

    /// <summary>Name, start date (moves the whole plan) and whether it is published.</summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdateTrainingPlanDto dto)
    {
        if (!StartsOnMonday(dto.StartDate!.Value)) return ValidationProblem();
        return await planService.UpdateAsync(id, dto.Name!, dto.StartDate.Value, dto.IsPublished!.Value)
            ? NoContent()
            : NotFound();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id) =>
        await planService.DeleteAsync(id) ? NoContent() : NotFound();

    /// <summary>My own note on one day; empty removes it. Private: visitors never get it.</summary>
    [HttpPut("{id:int}/days/{date}/note")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetDayNote(int id, DateOnly date, DayNoteDto dto) =>
        await planService.SetDayNoteAsync(id, date, dto.Note) ? NoContent() : NotFound();

    /// <summary>Puts every run without a day on the day suggested for it.</summary>
    [HttpPost("{id:int}/accept-suggestions")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType<AssignResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AssignResultDto>> AcceptSuggestions(int id) =>
        await planService.AcceptSuggestionsAsync(id) is { } count ? Ok(new AssignResultDto(count)) : NotFound();

    /// <summary>A plan's weeks run Monday to Sunday, like the book's.</summary>
    private bool StartsOnMonday(DateOnly startDate)
    {
        if (startDate.DayOfWeek == DayOfWeek.Monday) return true;
        ModelState.AddModelError("StartDate", Language.Pick("The plan starts on a Monday.", "Het schema begint op een maandag."));
        return false;
    }

    private async Task<bool> IsEditorAsync() =>
        (await authorization.AuthorizeAsync(User, Policies.CanEditContent)).Succeeded;
}
