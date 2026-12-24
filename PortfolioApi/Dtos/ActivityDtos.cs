using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <summary>
/// An activity as the API returns it after an upload. Its start time goes to editors only; the public pages will show
/// the day part, never the clock time.
/// </summary>
/// <param name="PointCount">The measurements stored, after the privacy zone was cut out.</param>
/// <param name="BestEffortCount">The best efforts found (running outdoors only).</param>
public record ActivityUploadDto(
    int Id,
    DateTime StartTime,
    string Sport,
    string? SubSport,
    bool IsIndoor,
    double DistanceM,
    double TimerSeconds,
    bool HasRoute,
    int PointCount,
    int BestEffortCount);

/// <summary>
/// An indoor run whose distance is still the watch's guess, for the corrections page (editors only). The start time
/// is the watch's local time, so I recognise the run.
/// </summary>
public record DistanceCorrectionCandidateDto(int Id, DateTime LocalStartTime, double TimerSeconds, int? AvgHr, double DistanceM);

/// <summary>Request body for PUT /api/activities/{id}/corrected-distance. Null removes the correction.</summary>
public record SetCorrectedDistanceDto(
    [Range(1, ActivityRules.MaxCorrectedDistanceM)] double? CorrectedDistanceM);

/// <summary>One line of the corrections file: a run by its start time (UTC), with the distance from Garmin Connect.</summary>
public record DistanceCorrectionLineDto(
    [Required] DateTime? StartTime,
    [Required, Range(1, ActivityRules.MaxCorrectedDistanceM)] double? DistanceM);

/// <summary>Request body for POST /api/activities/corrections: the lines of the corrections file.</summary>
public record ApplyDistanceCorrectionsDto(
    [Required, MinLength(1), MaxLength(ActivityRules.MaxCorrectionLines)] List<DistanceCorrectionLineDto> Lines);

/// <param name="Applied">Indoor runs that got the distance from their line.</param>
/// <param name="NotFound">Start times of lines without an activity that started within a minute of them.</param>
/// <param name="NotIndoor">Start times of lines whose activity is no indoor run: its own distance is kept.</param>
public record DistanceCorrectionsResultDto(int Applied, IReadOnlyList<DateTime> NotFound, IReadOnlyList<DateTime> NotIndoor);
