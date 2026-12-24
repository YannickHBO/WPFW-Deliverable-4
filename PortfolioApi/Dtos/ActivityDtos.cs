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

/// <summary>
/// An activity in the overview. Only the date and the part of the day, never the clock time: together with a route
/// that would say when I am away from home.
/// </summary>
/// <param name="DayPart">"morning", "afternoon" or "evening".</param>
/// <param name="Title">My own title; null = the page makes one from sport and distance.</param>
/// <param name="DistanceM">Null for a treadmill run that still needs its distance from Garmin Connect.</param>
/// <param name="DistanceIsCorrected">True when the distance came from Garmin Connect instead of the watch.</param>
/// <param name="IsPublished">Published by an editor; visitors only see published activities of a public sport.</param>
/// <param name="IsPublic">On the public pages: a public sport and published.</param>
/// <param name="Purpose">A run's purpose (see RunTypes); null for walks and hikes.</param>
/// <param name="PurposeIsEstimated">True when the purpose is a guess from the totals, not set by me.</param>
public record ActivitySummaryDto(
    int Id,
    DateOnly Date,
    string DayPart,
    string Sport,
    string? SubSport,
    bool IsIndoor,
    string? Title,
    double? DistanceM,
    bool DistanceIsCorrected,
    double TimerSeconds,
    int? AvgHr,
    int? AscentM,
    bool HasRoute,
    bool IsPublished,
    bool IsPublic,
    string? Purpose,
    bool PurposeIsEstimated);

/// <summary>One page of the overview, with the totals of everything that matches the filter.</summary>
/// <param name="TotalCount">All activities that match the filter, not only this page.</param>
/// <param name="Years">The years with activities, newest first, for the filter.</param>
/// <param name="Sports">The sports with activities, for the filter.</param>
/// <param name="UnpublishedCount">For editors: activities of a public sport in the filter that aren't published yet.</param>
public record ActivityListDto(
    IReadOnlyList<ActivitySummaryDto> Items,
    int TotalCount,
    double TotalDistanceM,
    double TotalSeconds,
    IReadOnlyList<int> Years,
    IReadOnlyList<string> Sports,
    int UnpublishedCount);

/// <param name="IsRecord">The fastest of all my visible runs over this distance.</param>
public record BestEffortDto(int DistanceM, double Seconds, bool IsRecord);

/// <summary>One activity with everything worked out for its page. The measurements themselves come from /streams.</summary>
/// <param name="Splits">Per kilometre; empty indoors, where no distance along the way is stored.</param>
/// <param name="Zones">Time per heart-rate zone, zone 0 (below zone 1) to 5; empty without heart rate.</param>
/// <param name="Grade">
/// How well a run did what its purpose asked; null for walks and hikes. For a run on a plan day: of all the day's
/// runs together, against the day's session.
/// </param>
/// <param name="Plan">The plan day the run was for; null without one, or (for visitors) when the plan isn't published.</param>
public record ActivityDetailDto(
    ActivitySummaryDto Summary,
    int? MaxHr,
    double ElapsedSeconds,
    IReadOnlyList<Split> Splits,
    IReadOnlyList<ZoneTime> Zones,
    IReadOnlyList<BestEffortDto> BestEfforts,
    RunGrade? Grade,
    PlanLinkDto? Plan);

/// <summary>The plan day a run was for.</summary>
/// <param name="Week">The book's week, counting down to the race; 0 is the race week.</param>
public record PlanLinkDto(int PlanId, DateOnly Date, int Week);

/// <summary>
/// Request body for PUT /api/activities/{id}/plan-day: the plan and the date of the day the run was for. Both null
/// takes the run off its day; it keeps the day's run type as its purpose.
/// </summary>
public record SetPlanDayDto(int? PlanId, DateOnly? Date);

/// <summary>Request body for PUT /api/activities/{id}. An empty title goes back to the one made from sport and distance.</summary>
public record UpdateActivityDto(
    [MaxLength(ActivityRules.MaxTitleLength)] string? Title,
    [Required] bool? IsPublished);

/// <summary>Request body for PUT /api/activities/{id}/purpose: one of RunTypes.All, or null to go back to the guess.</summary>
public record SetPurposeDto([StringLength(RunTypes.MaxCodeLength)] string? Purpose);

/// <param name="Published">How many activities were published by this request.</param>
public record PublishResultDto(int Published);

/// <param name="Applied">Indoor runs that got the distance from their line.</param>
/// <param name="NotFound">Start times of lines without an activity that started within a minute of them.</param>
/// <param name="NotIndoor">Start times of lines whose activity is no indoor run: its own distance is kept.</param>
public record DistanceCorrectionsResultDto(int Applied, IReadOnlyList<DateTime> NotFound, IReadOnlyList<DateTime> NotIndoor);
