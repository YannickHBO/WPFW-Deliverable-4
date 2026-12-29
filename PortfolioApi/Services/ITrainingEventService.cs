using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>Events on the training calendar (a holiday, an injury): only editors change them.</summary>
public interface ITrainingEventService
{
    /// <summary>The events that overlap these dates, by start. Visitors only get published ones, without the note.</summary>
    Task<IReadOnlyList<TrainingEventDto>> BetweenAsync(DateOnly first, DateOnly last, bool asEditor);

    Task<TrainingEventDto> CreateAsync(string kind, string? injuryType, DateOnly from, DateOnly to, string? note, bool isPublished);

    /// <returns>False when there is no event with this id.</returns>
    Task<bool> UpdateAsync(int id, string kind, string? injuryType, DateOnly from, DateOnly to, string? note, bool isPublished);

    /// <returns>False when there is no event with this id.</returns>
    Task<bool> DeleteAsync(int id);
}
