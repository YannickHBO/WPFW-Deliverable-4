using System.ComponentModel.DataAnnotations;
using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <summary>My heart rate over time: the values from the settings, and the changes from a date on.</summary>
/// <param name="DefaultRestBpm">From appsettings.json: counts before the first period.</param>
/// <param name="Periods">In date order.</param>
public record HeartRateSettingsDto(int DefaultRestBpm, int DefaultMaxBpm, IReadOnlyList<HeartRatePeriodDto> Periods);

public record HeartRatePeriodDto(DateOnly From, int RestBpm, int MaxBpm);

/// <summary>The values from a date on (the date is in the address).</summary>
public record SetHeartRatePeriodDto(
    [Required, Range(HeartRateRules.MinRest, HeartRateRules.MaxRest)] int? RestBpm,
    [Required, Range(HeartRateRules.MinMax, HeartRateRules.MaxMax)] int? MaxBpm);
