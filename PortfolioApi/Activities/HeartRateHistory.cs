using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>The limits of a heart-rate period: wide enough for any adult runner, narrow enough to catch a typo.</summary>
public static class HeartRateRules
{
    public const int MinRest = 30;
    public const int MaxRest = 100;
    public const int MinMax = 140;
    public const int MaxMax = 230;

    /// <summary>A reserve smaller than this leaves no room for five zones.</summary>
    public const int MinReserve = 60;
}

/// <summary>
/// My heart rate over time: the values from appsettings.json, changed from the date of each period on. Everything that
/// depends on it (zones, run-type bands, grades, the guessed purpose) asks for the values of the run's own date.
/// </summary>
public sealed class HeartRateHistory(HeartRateOptions defaults, IEnumerable<HeartRatePeriod> periods)
{
    private readonly List<HeartRatePeriod> sorted = periods.OrderBy(p => p.From).ToList();

    /// <summary>The values in appsettings.json, which count before the first period.</summary>
    public HeartRateOptions Defaults => defaults;

    /// <summary>The periods, in date order.</summary>
    public IReadOnlyList<HeartRatePeriod> Periods => sorted;

    /// <summary>The values that count on this date.</summary>
    public HeartRateOptions For(DateOnly date) =>
        sorted.LastOrDefault(p => p.From <= date) is { } period
            ? new HeartRateOptions { Rest = period.RestBpm, Max = period.MaxBpm, ZoneStarts = defaults.ZoneStarts }
            : defaults;

    /// <summary>The values on the day of the activity (the watch's local date).</summary>
    public HeartRateOptions For(Activity activity) => For(ActivityAnalysis.LocalDate(activity));
}
