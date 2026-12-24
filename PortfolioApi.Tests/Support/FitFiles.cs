using Dynastream.Fit;
using PortfolioApi.Activities;
using DateTime = System.DateTime;
using FitDateTime = Dynastream.Fit.DateTime;
using FitFile = Dynastream.Fit.File;

namespace PortfolioApi.Tests.Support;

/// <summary>
/// Synthetic FIT files, written with Garmin's FIT SDK. Real FIT files never go into the repository: they hold the user
/// profile and the home location. The privacy zone of the tests lies on a made-up spot.
/// </summary>
public static class FitFiles
{
    public const double ZoneLatitude = 10.0;
    public const double ZoneLongitude = 20.0;
    public const double ZoneRadius = 500;

    /// <summary>The extra cut the API uses when the settings don't name one (PrivacyZoneOptions.ExtraCutMetres).</summary>
    public const double ZoneExtraCut = 200;

    public static readonly DateTime Start = new(2026, 6, 1, 7, 0, 0, DateTimeKind.Utc);

    private const double MetresPerDegreeLatitude = 111_320;
    private const double SemicirclesPerDegree = 2147483648.0 / 180.0;

    /// <summary>
    /// A run in a straight line to the east, one point per second, at a steady speed and heart rate. Distance is what
    /// the watch would count from the start.
    /// </summary>
    public static List<TrackPoint> East(double fromLatitude, double fromLongitude, double metresPerSecond, int seconds)
    {
        var metresPerDegreeLongitude = MetresPerDegreeLatitude * Math.Cos(fromLatitude * Math.PI / 180);
        return Enumerable.Range(0, seconds + 1)
            .Select(s => new TrackPoint(s, fromLatitude, fromLongitude + s * metresPerSecond / metresPerDegreeLongitude,
                s * metresPerSecond, HeartRate: 150, Cadence: 85, Altitude: 5, Speed: metresPerSecond))
            .ToList();
    }

    /// <summary>A point the given number of metres east of the zone's centre.</summary>
    public static (double Latitude, double Longitude) EastOfZone(double metres) =>
        (ZoneLatitude, ZoneLongitude + metres / (MetresPerDegreeLatitude * Math.Cos(ZoneLatitude * Math.PI / 180)));

    /// <summary>
    /// A treadmill run with GPS on: the GPS wanders within about 10 m of one spot, while the watch's distance creeps up
    /// a little, as it did for my real treadmill runs.
    /// </summary>
    public static List<TrackPoint> InOneSpot(double latitude, double longitude, int seconds)
    {
        var random = new Random(1);
        return Enumerable.Range(0, seconds + 1)
            .Select(s => new TrackPoint(s,
                latitude + (random.NextDouble() - 0.5) * 20 / MetresPerDegreeLatitude,
                longitude + (random.NextDouble() - 0.5) * 20 / MetresPerDegreeLatitude,
                s * 0.5, HeartRate: 140, Cadence: 84))
            .ToList();
    }

    /// <summary>A FIT activity file with one session and one lap, as a watch writes it.</summary>
    /// <param name="start">When the activity started; FitFiles.Start when left out.</param>
    public static byte[] Activity(IReadOnlyList<TrackPoint> points, Sport sport = Sport.Running, SubSport? subSport = null,
        FitFile type = FitFile.Activity, DateTime? start = null)
    {
        var begin = start ?? Start;
        var end = begin.AddSeconds(points.Count == 0 ? 0 : points[^1].Seconds);
        var distance = (float)(points.LastOrDefault(p => p.Distance is not null)?.Distance ?? 0);
        var seconds = (float)(end - begin).TotalSeconds;

        var fileId = new FileIdMesg();
        fileId.SetType(type);
        fileId.SetManufacturer(Manufacturer.Development);
        fileId.SetProduct(1);
        fileId.SetSerialNumber(12345);
        fileId.SetTimeCreated(new FitDateTime(begin));

        var messages = new List<Mesg> { fileId };
        foreach (var point in points)
        {
            var record = new RecordMesg();
            record.SetTimestamp(new FitDateTime(begin.AddSeconds(point.Seconds)));
            if (point.HasPosition)
            {
                record.SetPositionLat((int)Math.Round(point.Latitude!.Value * SemicirclesPerDegree));
                record.SetPositionLong((int)Math.Round(point.Longitude!.Value * SemicirclesPerDegree));
            }
            record.SetDistance((float?)point.Distance);
            record.SetHeartRate((byte?)point.HeartRate);
            record.SetCadence((byte?)point.Cadence);
            record.SetEnhancedAltitude((float?)point.Altitude);
            record.SetEnhancedSpeed((float?)point.Speed);
            messages.Add(record);
        }

        var lap = new LapMesg();
        lap.SetTimestamp(new FitDateTime(end));
        lap.SetStartTime(new FitDateTime(begin));
        lap.SetTotalTimerTime(seconds);
        lap.SetTotalElapsedTime(seconds);
        lap.SetTotalDistance(distance);
        lap.SetAvgHeartRate(150);
        messages.Add(lap);

        var session = new SessionMesg();
        session.SetTimestamp(new FitDateTime(end));
        session.SetStartTime(new FitDateTime(begin));
        session.SetSport(sport);
        session.SetSubSport(subSport ?? SubSport.Generic);
        session.SetTotalTimerTime(seconds);
        session.SetTotalElapsedTime(seconds);
        session.SetTotalDistance(distance);
        session.SetAvgHeartRate(150);
        session.SetMaxHeartRate(170);
        session.SetTotalAscent(12);
        messages.Add(session);

        var activity = new ActivityMesg();
        var endStamp = new FitDateTime(end);
        activity.SetTimestamp(endStamp);
        activity.SetLocalTimestamp(endStamp.GetTimeStamp() + 2 * 3600); // Dutch summer time.
        activity.SetNumSessions(1);
        activity.SetTotalTimerTime(seconds);
        messages.Add(activity);

        using var stream = new MemoryStream();
        var encoder = new Encode(ProtocolVersion.V20);
        encoder.Open(stream);
        encoder.Write(messages);
        encoder.Close();
        return stream.ToArray();
    }
}
