using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// My Garmin activities. Uploading and correcting distances require the policy CanEditContent (Editor or Admin). The
/// public pages (overview, activity, records) follow in a later step.
/// </summary>
[ApiController]
[Route("api/activities")]
[Produces("application/json")]
public class ActivitiesController(IActivityService activityService) : ControllerBase
{
    /// <summary>
    /// One FIT file, as Garmin Connect exports it (Export File), in the form field "file". The privacy zone is cut out
    /// before anything is stored; the file itself is not stored.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = Policies.CanEditContent)]
    [RequestSizeLimit(ActivityRules.MaxFileBytes + 64 * 1024)] // The file plus the rest of the form.
    [ProducesResponseType<ActivityUploadDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<ActivityUploadDto>> Upload(IFormFile? file)
    {
        if (file is null || file.Length == 0)
        {
            ModelState.AddModelError(nameof(file), "Choose a FIT file.");
            return ValidationProblem();
        }
        if (file.Length > ActivityRules.MaxFileBytes)
            return Problem(statusCode: StatusCodes.Status413PayloadTooLarge,
                title: $"A FIT file may be at most {ActivityRules.MaxFileBytes / (1024 * 1024)} MB.");

        using var memory = new MemoryStream((int)file.Length);
        await file.CopyToAsync(memory);

        var result = await activityService.UploadAsync(memory.ToArray());
        return result.Outcome switch
        {
            ActivityUploadOutcome.Stored => StatusCode(StatusCodes.Status201Created, result.Activity),
            ActivityUploadOutcome.Invalid => Problem(statusCode: StatusCodes.Status400BadRequest, title: result.Reason),
            ActivityUploadOutcome.Duplicate => Problem(statusCode: StatusCodes.Status409Conflict,
                title: "This file was uploaded before."),
            ActivityUploadOutcome.TooMany => Problem(statusCode: StatusCodes.Status429TooManyRequests,
                title: "Too many files were uploaded this hour. Try again later."),
            _ => Problem(statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Uploading is off: the privacy zone is not configured on the server.")
        };
    }

    /// <summary>Indoor runs that still have the watch's distance (a treadmill run with GPS on), newest first.</summary>
    [HttpGet("corrections")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType<IReadOnlyList<DistanceCorrectionCandidateDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<DistanceCorrectionCandidateDto>>> GetCorrectionCandidates() =>
        Ok(await activityService.GetCorrectionCandidatesAsync());

    /// <summary>
    /// The corrections file from scripts/garmin-export.cs: the distances I entered in Garmin Connect, by start time.
    /// Lines are only applied to indoor activities.
    /// </summary>
    [HttpPost("corrections")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType<DistanceCorrectionsResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<DistanceCorrectionsResultDto>> ApplyCorrections(ApplyDistanceCorrectionsDto dto) =>
        Ok(await activityService.ApplyCorrectionsAsync(dto.Lines));

    /// <summary>The real distance of one activity, or null to go back to the watch's distance.</summary>
    [HttpPut("{id:int}/corrected-distance")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetCorrectedDistance(int id, SetCorrectedDistanceDto dto) =>
        await activityService.SetCorrectedDistanceAsync(id, dto.CorrectedDistanceM) ? NoContent() : NotFound();
}
