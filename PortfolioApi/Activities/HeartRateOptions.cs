namespace PortfolioApi.Activities;

/// <summary>
/// My heart-rate zones, by heart-rate reserve (Karvonen): a zone starts at rest + share × (max − rest). From
/// appsettings.json (section "HeartRate"), so they can change without new code. Every activity is measured with the
/// same zones.
/// </summary>
public class HeartRateOptions
{
    public const string SectionName = "HeartRate";

    public int Max { get; set; } = 184;

    public int Rest { get; set; } = 49;

    /// <summary>Where zones 1 to 5 start, as a share of the reserve: the standard 50, 60, 70, 80 and 90%.</summary>
    public double[] ZoneStarts { get; set; } = [0.5, 0.6, 0.7, 0.8, 0.9];

    /// <summary>The first heart rate of zones 1 to 5, in beats per minute.</summary>
    public int[] ZoneStartBpm() => ZoneStarts.Select(share => (int)Math.Round(Rest + share * (Max - Rest), MidpointRounding.AwayFromZero)).ToArray();
}
