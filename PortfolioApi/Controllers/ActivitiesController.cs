using System.ComponentModel.DataAnnotations;
using System.IO.Compression;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// My Garmin activities. Reading is public, but visitors only see the public sports (ActivityRules.PublicSports) and
/// nothing an editor hid; a hidden activity answers 404, as if it didn't exist. Everything else requires the policy
/// CanEditContent (Editor or Admin).
/// </summary>
[ApiController]
[Route("api/activities")]
[Produces("application/json")]
public class ActivitiesController(IActivityService activityService, IAuthorizationService authorization) : ControllerBase
{
    /// <summary>The overview, newest first, with the totals of everything that matches the filter.</summary>
    /// <param name="sport">Only this sport, as the API names it ("running", "hiking").</param>
    /// <param name="year">Only this year.</param>
    /// <param name="skip">How many activities to skip, for the next page.</param>
    /// <param name="take">How many to return, at most 100.</param>
    [HttpGet]
    [ProducesResponseType<ActivityListDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ActivityListDto>> List(
        [StringLength(40)] string? sport,
        [Range(2000, 2100)] int? year,
        [Range(0, int.MaxValue)] int skip = 0,
        [Range(1, ActivityRules.MaxPageSize)] int take = 30) =>
        Ok(await activityService.ListAsync(sport, year, skip, take, await IsEditorAsync()));

    /// <summary>One activity with its splits, heart-rate zones and best efforts.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType<ActivityDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDetailDto>> Get(int id) =>
        await activityService.GetAsync(id, await IsEditorAsync()) is { } activity ? Ok(activity) : NotFound();

    /// <summary>
    /// The measurements of one activity as columns (seconds, distance, latitude, longitude, heartRate, cadence,
    /// altitude, speed), with the privacy zone already cut out. Sent as stored, gzip-compressed.
    /// </summary>
    [HttpGet("{id:int}/streams")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetStreams(int id)
    {
        var data = await activityService.GetStreamAsync(id, await IsEditorAsync());
        if (data is null) return NotFound();

        // The measurements never change, so the browser may keep them for an hour.
        Response.Headers.CacheControl = "private, max-age=3600";
        Response.Headers.Vary = HeaderNames.AcceptEncoding;
        if (Request.GetTypedHeaders().AcceptEncoding.Any(e => e.Value.Equals("gzip", StringComparison.OrdinalIgnoreCase) &&(e.Quality ?? 1) > 0))
        {
            Response.Headers.ContentEncoding = "gzip";
            return File(data, "application/json");
        }

        // Every browser accepts gzip; this is for other clients.
        using var gzip = new GZipStream(new MemoryStream(data), CompressionMode.Decompress);
        using var json = new MemoryStream();
        await gzip.CopyToAsync(json);
        return File(json.ToArray(), "application/json");
    }

    /// <summary>My own title (empty = the automatic one) and whether the activity is hidden from the public pages.</summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, UpdateActivityDto dto) =>
        await activityService.UpdateAsync(id, dto.Title, dto.IsHidden!.Value) ? NoContent() : NotFound();

    /// <summary>Deletes an activity with its measurements; its FIT file can then be uploaded again.</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = Policies.CanEditContent)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id) =>
        await activityService.DeleteAsync(id) ? NoContent() : NotFound();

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

    /// <summary>Editors also see hidden activities and the sports that aren't public.</summary>
    private async Task<bool> IsEditorAsync() =>
        (await authorization.AuthorizeAsync(User, Policies.CanEditContent)).Succeeded;
}
