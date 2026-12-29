using System.ComponentModel.DataAnnotations;
using System.IO.Compression;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using PortfolioApi.Activities;
using PortfolioApi.Demo;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// The try-it demo of the training plan, for everyone: made-up data on the real services, and nothing is stored. The
/// visitor's changes come along with every request (POST, so they fit in the body). No CSRF token: a POST here
/// changes nothing and isn't tied to an account, so a token would only cost every request an extra round trip.
/// </summary>
[ApiController]
[Route("api/demo")]
[AllowAnonymous]
[IgnoreAntiforgeryToken]
public class DemoController(IDemoService demo, [FromKeyedServices(DemoService.LimiterKey)] RateLimiter limiter) : ControllerBase
{
    [HttpGet]
    public ActionResult<DemoStartDto> Start() => demo.Start();

    [HttpPost("plan")]
    [ProducesResponseType<TrainingPlanDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<TrainingPlanDto>> Plan(DemoStateDto state)
    {
        if (Refused(state) is { } refused) return refused;
        return await demo.PlanAsync(state);
    }

    /// <summary>The activity list, with the same filter and paging as GET /api/activities.</summary>
    [HttpPost("runs")]
    [ProducesResponseType<ActivityListDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ActivityListDto>> Runs(
        DemoStateDto state,
        [FromQuery, StringLength(40)] string? sport,
        [FromQuery, Range(2000, 2100)] int? year,
        [FromQuery, Range(0, int.MaxValue)] int skip = 0,
        [FromQuery, Range(1, ActivityRules.MaxPageSize)] int take = 30)
    {
        if (Refused(state) is { } refused) return refused;
        return await demo.RunsAsync(state, sport, year, skip, take);
    }

    [HttpPost("plans")]
    [ProducesResponseType<IReadOnlyList<TrainingPlanSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TrainingPlanSummaryDto>>> Plans(DemoStateDto state)
    {
        if (Refused(state) is { } refused) return refused;
        return Ok(await demo.PlansAsync(state));
    }

    [HttpPost("runs/{id:int}")]
    [ProducesResponseType<ActivityDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDetailDto>> Run(int id, DemoStateDto state)
    {
        if (Refused(state) is { } refused) return refused;
        return await demo.RunAsync(id, state) is { } run ? run : NotFound();
    }

    [HttpPost("runs/{id:int}/streams")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Streams(int id, DemoStateDto state)
    {
        if (Refused(state) is { } refused) return refused;
        if (await demo.StreamAsync(id, state) is not { } data) return NotFound();

        if (Request.GetTypedHeaders().AcceptEncoding.Any(e => e.Value.Equals("gzip", StringComparison.OrdinalIgnoreCase) && (e.Quality ?? 1) > 0))
        {
            Response.Headers.ContentEncoding = "gzip";
            Response.Headers.Vary = HeaderNames.AcceptEncoding;
            return File(data, "application/json");
        }
        using var gzip = new GZipStream(new MemoryStream(data), CompressionMode.Decompress);
        using var json = new MemoryStream();
        await gzip.CopyToAsync(json);
        return File(json.ToArray(), "application/json");
    }

    /// <summary>A sample file through the real upload: stored in the copy of this request only.</summary>
    [HttpPost("upload")]
    [ProducesResponseType<ActivityUploadDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ActivityUploadDto>> Upload(DemoUploadDto upload)
    {
        if (Refused(upload.State!) is { } refused) return refused;
        var result = await demo.UploadAsync(upload.State!, upload.File!);
        return result?.Outcome switch
        {
            null => NotFound(),
            ActivityUploadOutcome.Stored => StatusCode(StatusCodes.Status201Created, result.Activity),
            ActivityUploadOutcome.Invalid => Problem(statusCode: StatusCodes.Status400BadRequest, title: result.Reason),
            ActivityUploadOutcome.Duplicate => Problem(statusCode: StatusCodes.Status409Conflict,
                title: Language.Pick("This file was uploaded before.", "Dit bestand is al eerder geüpload.")),
            _ => Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: Language.Pick("The demo can't upload now.", "De demo kan nu niet uploaden."))
        };
    }

    /// <summary>Too many requests, or an event the real calendar wouldn't take either.</summary>
    private ActionResult? Refused(DemoStateDto state)
    {
        using var permit = limiter.AttemptAcquire();
        if (!permit.IsAcquired)
            return Problem(statusCode: StatusCodes.Status429TooManyRequests, title: Language.Pick("The demo is busy. Try again in a minute.", "De demo heeft het druk. Probeer het over een minuut opnieuw."));

        foreach (var e in state.Events ?? [])
        {
            foreach (var (field, message) in TrainingEventRules.Problems(e.Kind, e.InjuryType, e.From!.Value, TrainingEventRules.LastDay(e.Kind, e.From.Value, e.To)))
                ModelState.AddModelError(field, message);
        }
        return ModelState.IsValid ? null : ValidationProblem();
    }
}
