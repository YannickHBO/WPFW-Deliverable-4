using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>
/// My training plans on the calendar. The sessions are the book's text: they only leave the API for editors.
/// </summary>
public interface ITrainingPlanService
{
    /// <summary>The plans, newest start first. Visitors only get published ones.</summary>
    Task<IReadOnlyList<TrainingPlanSummaryDto>> ListAsync(bool asEditor);

    /// <summary>One plan with its days; null when it doesn't exist or isn't published (for visitors).</summary>
    Task<TrainingPlanDto?> GetAsync(int id, bool asEditor);

    /// <summary>Imports a plan, not published yet. The lines are checked first (TrainingPlanRules.ToDays).</summary>
    /// <returns>The new plan, or the problems with the lines.</returns>
    Task<(TrainingPlanSummaryDto? Plan, IReadOnlyList<string> Errors)> CreateAsync(string name, DateOnly startDate,
        IReadOnlyList<PlanDayLineDto> lines);

    /// <returns>False when there is no plan with this id.</returns>
    Task<bool> UpdateAsync(int id, string name, DateOnly startDate, bool isPublished);

    /// <returns>False when there is no plan with this id.</returns>
    Task<bool> DeleteAsync(int id);

    /// <summary>My note on one day of the plan; empty removes it.</summary>
    /// <returns>False when the plan has no day on this date.</returns>
    Task<bool> SetDayNoteAsync(int id, DateOnly date, string? note);

    /// <summary>Puts every run without a day on the day suggested for it (see PlanMatching.Suggest).</summary>
    /// <returns>How many runs were put on a day; null when there is no plan with this id.</returns>
    Task<int?> AcceptSuggestionsAsync(int id);
}
