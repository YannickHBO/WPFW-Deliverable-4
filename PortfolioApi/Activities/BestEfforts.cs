namespace PortfolioApi.Activities;

/// <summary>The fastest stretch of a distance within one run.</summary>
/// <param name="StartSeconds">Where the stretch starts, in seconds after the activity's start.</param>
public sealed record BestEffortResult(int DistanceM, double Seconds, double StartSeconds);

/// <summary>
/// Finds the best efforts in a run: for every distance in ActivityRules.BestEffortDistances, the fastest stretch of
/// that length, with a window that slides along the watch's distance. Works on all measurements, also those inside
/// the privacy zone, so a record that starts at the front door still counts.
/// </summary>
public static class BestEfforts
{
    public static List<BestEffortResult> Find(IReadOnlyList<TrackPoint> points)
    {
        // The watch's distance, never going down (a GPS correction can make it step back a little).
        var times = new List<double>();
        var distances = new List<double>();
        foreach (var point in points)
        {
            if (point.Distance is not { } distance) continue;
            times.Add(point.Seconds);
            distances.Add(distances.Count == 0 ? distance : Math.Max(distance, distances[^1]));
        }

        var results = new List<BestEffortResult>();
        foreach (var length in ActivityRules.BestEffortDistances)
        {
            if (distances.Count == 0 || distances[^1] - distances[0] < length) break; // Longer distances won't fit either.
            results.Add(Fastest(times, distances, length));
        }
        return results;
    }

    /// <summary>
    /// For every start point, the first moment the distance reaches start + length, in between two measurements worked
    /// out by straight-line interpolation. Two pointers: the end only moves forward, so this takes one pass.
    /// </summary>
    private static BestEffortResult Fastest(List<double> times, List<double> distances, int length)
    {
        var best = new BestEffortResult(length, double.MaxValue, 0);
        var end = 0;
        for (var start = 0; start < distances.Count; start++)
        {
            var target = distances[start] + length;
            while (end < distances.Count && distances[end] < target) end++;
            if (end == distances.Count) break;

            var reached = times[end];
            if (end > 0 && distances[end] > distances[end - 1])
            {
                var share = (target - distances[end - 1]) / (distances[end] - distances[end - 1]);
                reached = times[end - 1] + share * (times[end] - times[end - 1]);
            }

            var seconds = reached - times[start];
            if (seconds < best.Seconds) best = new BestEffortResult(length, seconds, times[start]);
        }
        return best;
    }
}
