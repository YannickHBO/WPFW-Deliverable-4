using PortfolioApi.Activities;

namespace PortfolioApi.Dtos;

/// <summary>
/// How my running developed, from all runs together (RunningTrends): only totals per week and per quarter, never a
/// single run except the date of a marathon, so it is public, also for runs that aren't published.
/// </summary>
/// <param name="ReferenceBpm">The heart rate the treadmill pace is compared at.</param>
/// <param name="FitnessDays">The number of days fitness follows, for the explanation.</param>
/// <param name="Weeks">From the week of the first run until this week; empty when there are no runs.</param>
/// <param name="Quarters">Only quarters with at least one easy treadmill run.</param>
/// <param name="Marathons">The days I ran a marathon, oldest first.</param>
/// <param name="Injuries">The injuries I published on the training calendar, oldest first: only their days, never the note.</param>
/// <param name="Holidays">The holidays I published on the training calendar, oldest first: only their days, never the note.</param>
public sealed record RunningTrendsDto(
    int ReferenceBpm,
    int FitnessDays,
    IReadOnlyList<FitnessWeek> Weeks,
    IReadOnlyList<QuarterPace> Quarters,
    IReadOnlyList<DateOnly> Marathons,
    IReadOnlyList<TrendInjury> Injuries,
    IReadOnlyList<TrendPeriod> Holidays);

/// <summary>A stretch of days on the chart, such as a holiday: its first and last day.</summary>
public sealed record TrendPeriod(DateOnly From, DateOnly To);

/// <summary>An injury on the chart: its first and last day, the same for a one-day injury.</summary>
/// <param name="Type">One of TrainingEventRules.InjuryTypes, or null when I didn't give one.</param>
/// <param name="ShortestDays">With a type: from the first day, how long recovery usually takes at the least.</param>
/// <param name="LongestDays">With a type: and at the most. Without a type both are null and the chart draws no recovery.</param>
public sealed record TrendInjury(DateOnly From, DateOnly To, string? Type, int? ShortestDays, int? LongestDays);
