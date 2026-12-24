namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: my resting and maximum heart rate from a date on, until the next period. Before the first period the
/// values from appsettings.json count (HeartRateOptions). Fitness lowers the resting heart rate, and a test can show a
/// different maximum: the zones, bands and grades of a run use the values of its date.
/// </summary>
public class HeartRatePeriod
{
    public int Id { get; set; }

    /// <summary>The first day these values count; one period per date.</summary>
    public DateOnly From { get; set; }

    public int RestBpm { get; set; }

    public int MaxBpm { get; set; }
}
