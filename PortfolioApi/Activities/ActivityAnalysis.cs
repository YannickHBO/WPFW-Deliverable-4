using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>One kilometre of an activity; the last one can be shorter.</summary>
/// <param name="Index">1 for the first kilometre.</param>
/// <param name="AvgHr">Null when no heart rate was stored in this stretch (inside the privacy zone, for example).</param>
/// <param name="AscentM">Metres climbed in this stretch, as far as measured.</param>
public sealed record Split(int Index, double DistanceM, double Seconds, int? AvgHr, double? AscentM);

/// <summary>The time spent in one heart-rate zone. Zone 0 is below zone 1: warming up, walking, standing still.</summary>
/// <param name="MinBpm">The first heart rate of the zone; null for zone 0.</param>
/// <param name="MaxBpm">The first heart rate of the next zone; null for zone 5.</param>
public sealed record ZoneTime(int Zone, int? MinBpm, int? MaxBpm, double Seconds);

/// <summary>What the pages show about an activity, worked out from what is stored.</summary>
public static class ActivityAnalysis
{
    /// <summary>
    /// A measurement counts until the next one, but for at most this long: the watch writes every few seconds, and a
    /// longer gap is a pause or the privacy zone.
    /// </summary>
    private const double MaxSampleSeconds = 10;

    /// <summary>
    /// Slower than this (in m/s, about 1.8 km/h) across a gap longer than MaxSampleSeconds is a pause. A gap where the
    /// privacy zone was cut out is faster: the distance goes on.
    /// </summary>
    private const double PauseSpeed = 0.5;

    /// <summary>A last stretch shorter than this is not shown as a split of its own.</summary>
    private const double MinLastSplitMetres = 50;

    /// <summary>Altitude changes smaller than this are measurement noise, not climbing.</summary>
    private const double AscentThresholdMetres = 1;

    /// <summary>
    /// The distance the pages use: the corrected one, otherwise the watch's. Null for a treadmill run recorded with
    /// GPS on that has no correction yet: then the watch's few hundred metres would be wrong.
    /// </summary>
    public static double? Distance(Activity activity) =>
        activity.CorrectedDistanceM
        ?? (NeedsCorrection(activity) ? null : activity.DistanceM);

    /// <summary>A treadmill run recorded as a normal run: the watch's distance is the GPS wandering around one spot.</summary>
    public static bool NeedsCorrection(Activity activity) =>
        activity.Sport == "running" && activity.IsIndoor && activity.SubSport != ActivityRules.TreadmillSubSport;

    /// <summary>The local date, without the time: the public pages never show when I am away from home.</summary>
    public static DateOnly LocalDate(Activity activity) =>
        DateOnly.FromDateTime(activity.StartTime.AddMinutes(activity.UtcOffsetMinutes));

    /// <summary>"morning" (before 12:00), "afternoon" (before 18:00) or "evening", in the watch's local time.</summary>
    public static string DayPart(Activity activity) =>
        activity.StartTime.AddMinutes(activity.UtcOffsetMinutes).Hour switch
        {
            < 12 => "morning",
            < 18 => "afternoon",
            _ => "evening"
        };

    /// <summary>
    /// Splits per kilometre, from the stored distance. The start (0 s, 0 m) and the end (the watch's totals) are always
    /// known, so a kilometre that ends inside the privacy zone is worked out across the gap in a straight line. Heart
    /// rate and climbing only count what was stored. The time of a split is moving time: a pause doesn't count.
    /// </summary>
    public static List<Split> Splits(StreamColumns columns, double elapsedSeconds, double totalDistanceM)
    {
        // Time, moving time and distance, never going down, with the start and the end added.
        var times = new List<double> { 0 };
        var moving = new List<double> { 0 };
        var distances = new List<double> { 0 };
        void Add(double time, double distance)
        {
            var step = time - times[^1];
            var metres = Math.Max(distance, distances[^1]) - distances[^1];
            var paused = step > MaxSampleSeconds && metres / step < PauseSpeed;
            times.Add(time);
            moving.Add(moving[^1] + (paused ? 0 : step));
            distances.Add(distances[^1] + metres);
        }
        for (var i = 0; i < columns.Seconds.Length; i++)
        {
            if (columns.Distance?[i] is not { } distance || columns.Seconds[i] <= times[^1]) continue;
            Add(columns.Seconds[i], distance);
        }
        if (elapsedSeconds > times[^1] && totalDistanceM >= distances[^1]) Add(elapsedSeconds, totalDistanceM);

        var total = distances[^1];
        var splits = new List<Split>();
        var startSeconds = 0.0;
        var startMoving = 0.0;
        for (var index = 1; (index - 1) * 1000 < total; index++)
        {
            var endDistance = Math.Min(index * 1000.0, total);
            var length = endDistance - (index - 1) * 1000.0;
            if (endDistance < index * 1000 && length < MinLastSplitMetres) break;

            var endSeconds = ValueAt(times, distances, endDistance);
            var endMoving = ValueAt(moving, distances, endDistance);
            splits.Add(new Split(index, length, Math.Round(endMoving - startMoving, 1),
                AverageHeartRate(columns, startSeconds, endSeconds), Ascent(columns, startSeconds, endSeconds)));
            startSeconds = endSeconds;
            startMoving = endMoving;
        }
        return splits;
    }

    /// <summary>The time per zone (0 to 5) from the stored heart rates. Each measurement counts until the next one.</summary>
    public static List<ZoneTime> ZoneTimes(StreamColumns columns, HeartRateOptions heartRate)
    {
        var starts = heartRate.ZoneStartBpm();
        var seconds = new double[starts.Length + 1];
        if (columns.HeartRate is { } rates)
        {
            for (var i = 0; i < rates.Length; i++)
            {
                if (rates[i] is not { } bpm) continue;
                var duration = i + 1 < rates.Length
                    ? Math.Clamp(columns.Seconds[i + 1] - columns.Seconds[i], 0, MaxSampleSeconds)
                    : 1;
                var zone = starts.Count(start => bpm >= start);
                seconds[zone] += duration;
            }
        }

        return Enumerable.Range(0, seconds.Length)
            .Select(zone => new ZoneTime(zone,
                zone == 0 ? null : starts[zone - 1],
                zone == starts.Length ? null : starts[zone],
                seconds[zone]))
            .ToList();
    }

    /// <summary>
    /// The time (or moving time) when the distance reached `distance`, in between two measurements by straight-line
    /// interpolation.
    /// </summary>
    private static double ValueAt(List<double> values, List<double> distances, double distance)
    {
        var index = distances.FindIndex(d => d >= distance);
        if (index <= 0) return index == 0 ? values[0] : values[^1];
        var span = distances[index] - distances[index - 1];
        var share = span > 0 ? (distance - distances[index - 1]) / span : 1;
        return values[index - 1] + share * (values[index] - values[index - 1]);
    }

    private static int? AverageHeartRate(StreamColumns columns, double from, double to)
    {
        if (columns.HeartRate is not { } rates) return null;
        var values = Enumerable.Range(0, rates.Length)
            .Where(i => rates[i] is not null && columns.Seconds[i] >= from && columns.Seconds[i] < to)
            .Select(i => rates[i]!.Value)
            .ToList();
        return values.Count == 0 ? null : (int)Math.Round(values.Average());
    }

    /// <summary>Metres climbed: every rise of more than a metre above the lowest point since the last counted rise.</summary>
    private static double? Ascent(StreamColumns columns, double from, double to)
    {
        if (columns.Altitude is not { } altitudes) return null;
        double? reference = null;
        var ascent = 0.0;
        var any = false;
        for (var i = 0; i < altitudes.Length; i++)
        {
            if (altitudes[i] is not { } altitude || columns.Seconds[i] < from || columns.Seconds[i] >= to) continue;
            any = true;
            if (reference is null || altitude < reference) reference = altitude;
            else if (altitude - reference > AscentThresholdMetres)
            {
                ascent += altitude - reference.Value;
                reference = altitude;
            }
        }
        return any ? Math.Round(ascent, 1) : null;
    }
}
