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
public sealed record RunningTrendsDto(
    int ReferenceBpm,
    int FitnessDays,
    IReadOnlyList<FitnessWeek> Weeks,
    IReadOnlyList<QuarterPace> Quarters,
    IReadOnlyList<DateOnly> Marathons);
