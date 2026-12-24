using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>My heart rate over time: the settings, changed from the date of each period on.</summary>
public class HeartRateHistoryTests
{
    private static readonly HeartRateOptions Defaults = new() { Max = 184, Rest = 49 };

    private static readonly HeartRateHistory History = new(Defaults,
    [
        // Out of order on purpose: the history sorts them.
        new HeartRatePeriod { From = new DateOnly(2026, 6, 1), RestBpm = 45, MaxBpm = 186 },
        new HeartRatePeriod { From = new DateOnly(2026, 3, 1), RestBpm = 47, MaxBpm = 184 }
    ]);

    [Theory]
    [InlineData("2026-02-28", 49, 184)] // Before the first period: the settings.
    [InlineData("2026-03-01", 47, 184)] // From its first day on.
    [InlineData("2026-05-31", 47, 184)] // Until the next period...
    [InlineData("2026-06-01", 45, 186)] // ...which takes over.
    [InlineData("2027-01-01", 45, 186)]
    public void For_TheLastPeriodOnOrBeforeTheDate(string date, int rest, int max)
    {
        // Act
        var values = History.For(DateOnly.Parse(date));

        // Assert
        Assert.Equal((rest, max), (values.Rest, values.Max));
        Assert.Equal(Defaults.ZoneStarts, values.ZoneStarts);
    }
}
