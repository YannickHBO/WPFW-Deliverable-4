using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <param name="EndDate">The last day of the plan: race day.</param>
/// <param name="IsPublished">Visitors only get published plans.</param>
/// <param name="Score">
/// Once the plan is over: how much of it I ran and how well (see PlanScoring), from all its runs. Visitors get it with
/// the published plan, its tags only from published events.
/// </param>
public record TrainingPlanSummaryDto(int Id, string Name, DateOnly StartDate, DateOnly EndDate, int WeekCount, bool IsPublished,
    PlanScore? Score = null);

/// <summary>One day of a plan. Session and distance are the book's: only editors get them, visitors get null.</summary>
/// <param name="Week">The book's week, counting down to the race; 0 is the race week.</param>
/// <param name="RunType">One of RunTypes.All, or "rest".</param>
/// <param name="Block">The block of weeks the day is in ("Endurance"); null when the plan has no blocks.</param>
/// <param name="Note">My own note on the day; editors only.</param>
public record PlanDayDto(DateOnly Date, int Week, string RunType, string? Session, double? KmMin, double? KmMax, string? Block,
    string? Note = null);

/// <param name="Days">In date order.</param>
/// <param name="Runs">
/// The runs on the plan's days, and the runs without a day within the plan's dates (extra runs). Visitors only get
/// published ones.
/// </param>
/// <param name="BandSets">
/// The heart-rate band of each run type, the grades' reference: from the plan's start, and again from every date in the
/// plan where my resting or maximum heart rate changed (see HeartRatePeriod).
/// </param>
/// <param name="Events">The events that overlap the plan's dates (a holiday, an injury); visitors only published ones.</param>
public record TrainingPlanDto(
    TrainingPlanSummaryDto Summary,
    IReadOnlyList<PlanDayDto> Days,
    IReadOnlyList<PlanRunDto> Runs,
    IReadOnlyList<HeartRateBandSetDto> BandSets,
    IReadOnlyList<TrainingEventDto> Events);

/// <summary>The bands from a date on, until the next set.</summary>
/// <param name="Bands">Each run type that has one, from easy to hard.</param>
public record HeartRateBandSetDto(DateOnly From, IReadOnlyList<HeartRateBandDto> Bands);

/// <summary>The band a run type is graded against, in beats per minute.</summary>
/// <param name="MinBpm">Null for recovery runs, which have no bottom.</param>
public record HeartRateBandDto(string RunType, int? MinBpm, int MaxBpm);

/// <summary>A run on the plan's calendar.</summary>
/// <param name="Date">When it was run (the watch's local date).</param>
/// <param name="PlanDate">The date of the plan day it was for; null for an extra run.</param>
/// <param name="SuggestedDate">For editors, a run without a day: the plan day it was probably for.</param>
/// <param name="Purpose">The plan day's run type, otherwise the run's own (see RunTypes.PurposeOf).</param>
/// <param name="Grade">The grade of a run day's runs together (the same for each of them), or of a run on a rest day or
/// without a day on its own; null without heart rate.</param>
public record PlanRunDto(
    int Id,
    DateOnly Date,
    DateOnly? PlanDate,
    DateOnly? SuggestedDate,
    double? DistanceM,
    double TimerSeconds,
    string Purpose,
    bool IsPublished,
    RunGrade? Grade);

/// <param name="Assigned">How many runs were put on their suggested day.</param>
public record AssignResultDto(int Assigned);

/// <summary>One line of the plan file: week,day,type,session,km_min,km_max and optionally block.</summary>
/// <param name="Week">"17" to "1", or "race".</param>
/// <param name="Day">"Mon" to "Sun".</param>
/// <param name="Type">One of RunTypes.All, or "rest".</param>
public record PlanDayLineDto(
    [Required, StringLength(10)] string? Week,
    [Required, StringLength(3)] string? Day,
    [Required, StringLength(RunTypes.MaxCodeLength)] string? Type,
    [StringLength(TrainingPlanRules.MaxSessionLength)] string? Session,
    [Range(0, TrainingPlanRules.MaxKm)] double? KmMin,
    [Range(0, TrainingPlanRules.MaxKm)] double? KmMax,
    [StringLength(TrainingPlanRules.MaxBlockLength)] string? Block = null);

/// <summary>Request body for POST /api/plans: the plan file, read by the page, with a name and a start date.</summary>
public record CreateTrainingPlanDto(
    [Required, StringLength(TrainingPlanRules.MaxNameLength, MinimumLength = 1)] string? Name,
    [Required] DateOnly? StartDate,
    [Required, MinLength(1), MaxLength(TrainingPlanRules.MaxDays)] List<PlanDayLineDto>? Days);

/// <summary>Request body for PUT /api/plans/{id}/days/{date}/note. Empty: no note.</summary>
public record DayNoteDto([StringLength(TrainingPlanRules.MaxNoteLength)] string? Note);

/// <summary>Request body for PUT /api/plans/{id}. A new start date moves the whole plan.</summary>
public record UpdateTrainingPlanDto(
    [Required, StringLength(TrainingPlanRules.MaxNameLength, MinimumLength = 1)] string? Name,
    [Required] DateOnly? StartDate,
    [Required] bool? IsPublished);
