using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;
using PortfolioApi.Demo;

namespace PortfolioApi.Dtos;

/// <summary>A run moved in the demo: onto a plan day, or off it (no date).</summary>
public record DemoMoveDto([Required] int? RunId, DateOnly? Date);

/// <summary>
/// Everything a visitor did in the demo, kept in their browser and sent with every request: the server stores none
/// of it. It starts from DemoStartDto.State.
/// </summary>
/// <param name="Moves">In the order they were made.</param>
/// <param name="Events">All of the demo's events; their ids are their place in this list, from 1.</param>
/// <param name="Uploads">The sample files uploaded so far.</param>
/// <param name="Notes">A note per plan day; the last one for a date counts.</param>
public record DemoStateDto(
    [MaxLength(DemoService.MaxMoves)] List<DemoMoveDto>? Moves,
    [MaxLength(DemoService.MaxEvents)] List<SaveTrainingEventDto>? Events,
    [MaxLength(DemoService.MaxUploads)] List<string>? Uploads,
    [MaxLength(DemoService.MaxNotes)] List<DemoNoteDto>? Notes = null);

/// <summary>A note on a day of the demo plan.</summary>
public record DemoNoteDto([Required] DateOnly? Date, [StringLength(TrainingPlanRules.MaxNoteLength)] string? Note);

/// <summary>Request body for POST /api/demo/upload: one of the sample files, by name.</summary>
public record DemoUploadDto([Required] DemoStateDto? State, [Required, StringLength(100)] string? File);

/// <summary>
/// Where the demo starts, and the sample files a visitor can upload. The first visitor after a server start waits for
/// the demo to be built: it is ready when Built reaches Steps.
/// </summary>
public record DemoStartDto(DemoStateDto State, IReadOnlyList<string> Samples, int Built, int Steps);
