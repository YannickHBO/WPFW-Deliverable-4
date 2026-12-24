namespace PortfolioApi.Activities;

/// <summary>
/// One measurement of an activity, usually one per second. Every value can be missing: before the GPS has a fix there
/// is no position, and a watch without a heart-rate sensor has no heart rate.
/// </summary>
/// <param name="Seconds">After the activity's start.</param>
/// <param name="Latitude">In degrees.</param>
/// <param name="Longitude">In degrees.</param>
/// <param name="Distance">Metres from the start, as the watch counts it.</param>
/// <param name="HeartRate">Beats per minute.</param>
/// <param name="Cadence">As the watch stores it: for running, steps of one foot per minute (half the steps per minute).</param>
/// <param name="Altitude">Metres above sea level.</param>
/// <param name="Speed">Metres per second.</param>
public sealed record TrackPoint(
    double Seconds,
    double? Latitude = null,
    double? Longitude = null,
    double? Distance = null,
    int? HeartRate = null,
    int? Cadence = null,
    double? Altitude = null,
    double? Speed = null)
{
    public bool HasPosition => Latitude is not null && Longitude is not null;
}

/// <summary>Distances on the earth's surface.</summary>
public static class Geo
{
    private const double EarthRadiusMetres = 6_371_000;

    /// <summary>The distance between two points in metres (haversine).</summary>
    public static double Metres(double latitude1, double longitude1, double latitude2, double longitude2)
    {
        var dLat = ToRadians(latitude2 - latitude1);
        var dLon = ToRadians(longitude2 - longitude1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(ToRadians(latitude1)) * Math.Cos(ToRadians(latitude2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return 2 * EarthRadiusMetres * Math.Asin(Math.Min(1, Math.Sqrt(a)));
    }

    private static double ToRadians(double degrees) => degrees * Math.PI / 180;
}
