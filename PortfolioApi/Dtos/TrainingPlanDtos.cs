using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <param name="EndDate">The last day of the plan: race day.</param>
/// <param name="IsPublished">Visitors only get published plans.</param>
public record TrainingPlanSummaryDto(int Id, string Name, DateOnly StartDate, DateOnly EndDate, int WeekCount, bool IsPublished);

/// <summary>One day of a plan. Session and distance are the book's: only editors get them, visitors get null.</summary>
/// <param name="Week">The book's week, counting down to the race; 0 is the race week.</param>
/// <param name="RunType">One of RunTypes.All, or "rest".</param>
public record PlanDayDto(DateOnly Date, int Week, string RunType, string? Session, double? KmMin, double? KmMax);

/// <param name="Days">In date order.</param>
public record TrainingPlanDto(TrainingPlanSummaryDto Summary, IReadOnlyList<PlanDayDto> Days);

/// <summary>One line of the plan file: week,day,type,session,km_min,km_max.</summary>
/// <param name="Week">"17" to "1", or "race".</param>
/// <param name="Day">"Mon" to "Sun".</param>
/// <param name="Type">One of RunTypes.All, or "rest".</param>
public record PlanDayLineDto(
    [Required, StringLength(10)] string? Week,
    [Required, StringLength(3)] string? Day,
    [Required, StringLength(RunTypes.MaxCodeLength)] string? Type,
    [StringLength(TrainingPlanRules.MaxSessionLength)] string? Session,
    [Range(0, TrainingPlanRules.MaxKm)] double? KmMin,
    [Range(0, TrainingPlanRules.MaxKm)] double? KmMax);

/// <summary>Request body for POST /api/plans: the plan file, read by the page, with a name and a start date.</summary>
public record CreateTrainingPlanDto(
    [Required, StringLength(TrainingPlanRules.MaxNameLength, MinimumLength = 1)] string? Name,
    [Required] DateOnly? StartDate,
    [Required, MinLength(1), MaxLength(TrainingPlanRules.MaxDays)] List<PlanDayLineDto>? Days);

/// <summary>Request body for PUT /api/plans/{id}. A new start date moves the whole plan.</summary>
public record UpdateTrainingPlanDto(
    [Required, StringLength(TrainingPlanRules.MaxNameLength, MinimumLength = 1)] string? Name,
    [Required] DateOnly? StartDate,
    [Required] bool? IsPublished);
