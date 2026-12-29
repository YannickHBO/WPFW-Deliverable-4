using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <summary>An event on the training calendar.</summary>
/// <param name="Kind">One of TrainingEventRules.Kinds.</param>
/// <param name="InjuryType">For an injury: one of TrainingEventRules.InjuryTypes, or null.</param>
/// <param name="To">The last day; the same as From for one day.</param>
/// <param name="Note">Editors only: visitors get null, also for a published event.</param>
public record TrainingEventDto(int Id, string Kind, string? InjuryType, DateOnly From, DateOnly To, string? Note, bool IsPublished);

/// <summary>Request body for POST /api/events and PUT /api/events/{id}.</summary>
/// <param name="To">Empty for one day.</param>
/// <param name="InjuryType">Only for an injury, and optional: one of TrainingEventRules.InjuryTypes.</param>
public record SaveTrainingEventDto(
    [Required, StringLength(TrainingEventRules.MaxKindLength)] string? Kind,
    [Required] DateOnly? From,
    DateOnly? To,
    [StringLength(TrainingEventRules.MaxNoteLength)] string? Note,
    [Required] bool? IsPublished,
    [StringLength(TrainingEventRules.MaxInjuryTypeLength)] string? InjuryType = null);
