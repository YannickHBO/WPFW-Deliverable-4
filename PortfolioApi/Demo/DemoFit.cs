using Dynastream.Fit;
using PortfolioApi.Activities;
using DateTime = System.DateTime;
using FitDateTime = Dynastream.Fit.DateTime;
using FitFile = Dynastream.Fit.File;

namespace PortfolioApi.Demo;

/// <summary>
/// Made-up runs as FIT files, written with Garmin's FIT SDK like a watch would: the demo sends them through the same
/// upload path as my real files. Nothing here comes from a real run; the routes lie around a made-up spot.
/// </summary>
public static class DemoFit
{
    /// <summary>The demo's privacy zone: a made-up spot, nowhere near me.</summary>
    public const double ZoneLatitude = 10.0;
    public const double ZoneLongitude = 20.0;
    public const double ZoneRadius = 500;

    private const double MetresPerDegreeLatitude = 111_320;
    private const double SemicirclesPerDegree = 2147483648.0 / 180.0;

    /// <summary>Dutch summer time: the plan runs in September.</summary>
    public const int UtcOffsetHours = 2;

    /// <summary>A stretch of a run at one speed, with the heart rate the body settles at.</summary>
    public sealed record Part(double Seconds, double MetresPerSecond, int Bpm);

    public static Part Km(double km, double metresPerSecond, int bpm) => new(km * 1000 / metresPerSecond, metresPerSecond, bpm);

    public static Part Minutes(double minutes, double metresPerSecond, int bpm) => new(minutes * 60, metresPerSecond, bpm);

    /// <summary>
    /// One point per second. The heart rate follows the parts with a lag (faster up than down), drifts up slowly over
    /// the run and wanders a few beats; outdoors the route is a loop that starts next to the zone's centre.
    /// </summary>
    public static List<TrackPoint> Points(IReadOnlyList<Part> parts, bool outdoors, int seed)
    {
        var random = new Random(seed);
        var total = parts.Sum(p => p.Seconds * p.MetresPerSecond);
        var route = outdoors ? Loop(total, random) : null;

        var points = new List<TrackPoint>();
        double second = 0, distance = 0, heartRate = 92, noise = 0;
        foreach (var part in parts)
        {
            for (var s = 0; s < (int)Math.Round(part.Seconds); s++)
            {
                var speed = part.MetresPerSecond * (1 + 0.015 * Math.Sin(second / 23.0 + seed));
                var target = part.Bpm + second / 60 * 0.04;
                heartRate += (target - heartRate) / (target > heartRate ? 30 : 45);
                noise = 0.96 * noise + (random.NextDouble() - 0.5) * 0.9;
                var (latitude, longitude) = route?.At(distance) ?? (null, null);
                points.Add(new TrackPoint(second, latitude, longitude, distance, (int)Math.Round(heartRate + noise),
                    Cadence: (int)Math.Round(76 + 3.2 * speed), Altitude: 6 + 7 * Math.Sin(distance / 1700),
                    Speed: speed));
                distance += speed;
                second++;
            }
        }
        return points;
    }

    /// <summary>A FIT activity file with one session and one lap, as a watch writes it.</summary>
    /// <param name="localStart">The watch's local time at the start.</param>
    public static byte[] Activity(IReadOnlyList<TrackPoint> points, DateTime localStart, bool treadmill)
    {
        var begin = DateTime.SpecifyKind(localStart.AddHours(-UtcOffsetHours), DateTimeKind.Utc);
        var end = begin.AddSeconds(points[^1].Seconds);
        var distance = (float)(points[^1].Distance ?? 0);
        var seconds = (float)(end - begin).TotalSeconds;
        var rates = points.Where(p => p.HeartRate is not null).Select(p => p.HeartRate!.Value).ToList();
        var average = (byte)Math.Round(rates.Average());
        var climb = points.Zip(points.Skip(1), (a, b) => Math.Max(0, (b.Altitude ?? 0) - (a.Altitude ?? 0))).Sum();

        var fileId = new FileIdMesg();
        fileId.SetType(FitFile.Activity);
        fileId.SetManufacturer(Manufacturer.Development);
        fileId.SetProduct(1);
        fileId.SetSerialNumber(4242);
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
            if (!treadmill) record.SetEnhancedAltitude((float?)point.Altitude);
            record.SetEnhancedSpeed((float?)point.Speed);
            messages.Add(record);
        }

        var lap = new LapMesg();
        lap.SetTimestamp(new FitDateTime(end));
        lap.SetStartTime(new FitDateTime(begin));
        lap.SetTotalTimerTime(seconds);
        lap.SetTotalElapsedTime(seconds);
        lap.SetTotalDistance(distance);
        lap.SetAvgHeartRate(average);
        messages.Add(lap);

        var session = new SessionMesg();
        session.SetTimestamp(new FitDateTime(end));
        session.SetStartTime(new FitDateTime(begin));
        session.SetSport(Sport.Running);
        session.SetSubSport(treadmill ? SubSport.Treadmill : SubSport.Generic);
        session.SetTotalTimerTime(seconds);
        session.SetTotalElapsedTime(seconds);
        session.SetTotalDistance(distance);
        session.SetAvgHeartRate(average);
        session.SetMaxHeartRate((byte)rates.Max());
        if (!treadmill) session.SetTotalAscent((ushort)Math.Round(climb));
        messages.Add(session);

        var activity = new ActivityMesg();
        var endStamp = new FitDateTime(end);
        activity.SetTimestamp(endStamp);
        activity.SetLocalTimestamp(endStamp.GetTimeStamp() + UtcOffsetHours * 3600);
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

    /// <summary>
    /// A wobbly loop as long as the run, starting 150 m from the zone's centre (inside the zone, like a run from home):
    /// a different shape and direction for every run.
    /// </summary>
    private static Route Loop(double length, Random random)
    {
        var direction = random.NextDouble() * 2 * Math.PI;
        var wobble = random.NextDouble() * 2 * Math.PI;
        var shape = new List<(double X, double Y)>();
        for (var i = 0; i <= 720; i++)
        {
            var angle = direction + Math.PI + i * 2 * Math.PI / 720;
            var radius = 1 + 0.22 * Math.Sin(2 * angle + wobble) + 0.08 * Math.Sin(5 * angle);
            shape.Add((Math.Cos(direction) + radius * Math.Cos(angle), Math.Sin(direction) + radius * Math.Sin(angle)));
        }

        // Scaled around the first point so the loop is exactly the run's length.
        var perimeter = shape.Zip(shape.Skip(1), (a, b) => Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y))).Sum();
        var scale = length / perimeter;
        var (startX, startY) = (150 * Math.Cos(direction + 1), 150 * Math.Sin(direction + 1));
        var metres = shape.Select(p => (X: startX + (p.X - shape[0].X) * scale, Y: startY + (p.Y - shape[0].Y) * scale)).ToList();
        return new Route(metres);
    }

    /// <summary>A route in metres east and north of the zone's centre.</summary>
    private sealed class Route(List<(double X, double Y)> points)
    {
        private readonly double[] along = Along(points);

        private static double[] Along(List<(double X, double Y)> points)
        {
            var along = new double[points.Count];
            for (var i = 1; i < points.Count; i++)
            {
                var (dx, dy) = (points[i].X - points[i - 1].X, points[i].Y - points[i - 1].Y);
                along[i] = along[i - 1] + Math.Sqrt(dx * dx + dy * dy);
            }
            return along;
        }

        public (double?, double?) At(double distance)
        {
            var index = Array.BinarySearch(along, Math.Min(distance, along[^1]));
            if (index < 0) index = ~index;
            index = Math.Clamp(index, 1, along.Length - 1);
            var share = (distance - along[index - 1]) / Math.Max(1e-9, along[index] - along[index - 1]);
            share = Math.Clamp(share, 0, 1);
            var x = points[index - 1].X + share * (points[index].X - points[index - 1].X);
            var y = points[index - 1].Y + share * (points[index].Y - points[index - 1].Y);
            return (ZoneLatitude + y / MetresPerDegreeLatitude,
                ZoneLongitude + x / (MetresPerDegreeLatitude * Math.Cos(ZoneLatitude * Math.PI / 180)));
        }
    }
}
