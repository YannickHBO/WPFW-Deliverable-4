using System.Text.RegularExpressions;
using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>
/// The runs of one day as one session: a threshold workout is often three files (warm-up, tempo, cool-down), and a
/// long run sometimes two. Their measurements are laid after each other on one clock, from the first start.
/// </summary>
public sealed class RunSession
{
    /// <summary>Heart rate (and distance, when every run has it) on one clock; null without measurements.</summary>
    public StreamColumns? Columns { get; private init; }

    /// <summary>The distance of all runs together; null when one of them has no known distance.</summary>
    public double? DistanceM { get; private init; }

    public int RunCount { get; private init; } = 1;

    /// <summary>Each run's place on the clock and its average speed (m/s), for runs without distance along the way.</summary>
    private List<(double Start, double End, double? Speed)> _runs = [];

    /// <summary>One run's measurements, without anything else known about it (for tests).</summary>
    public static RunSession FromColumns(StreamColumns? columns) => new() { Columns = columns };

    /// <summary>The runs of one day, with their streams loaded.</summary>
    public static RunSession From(IReadOnlyCollection<Activity> activities)
    {
        var ordered = activities.OrderBy(a => a.StartTime).ToList();
        var first = ordered[0].StartTime;
        var seconds = new List<double>();
        var heartRate = new List<double?>();
        var distance = new List<double?>();
        var runs = new List<(double, double, double?)>();
        var everyRunHasDistance = true;
        var distanceBefore = 0.0;

        foreach (var activity in ordered)
        {
            var offset = (activity.StartTime - first).TotalSeconds;
            var metres = ActivityAnalysis.Distance(activity);
            runs.Add((offset, offset + activity.ElapsedSeconds,
                metres is { } m && activity.TimerSeconds > 0 ? m / activity.TimerSeconds : null));

            var columns = activity.Stream is { } stream ? ActivityStreamCodec.Decode(stream.Data) : null;
            if (columns?.Distance is null) everyRunHasDistance = false;
            if (columns is null) continue;
            for (var i = 0; i < columns.Seconds.Length; i++)
            {
                seconds.Add(offset + columns.Seconds[i]);
                heartRate.Add(columns.HeartRate?[i]);
                distance.Add(columns.Distance?[i] is { } d ? distanceBefore + d : null);
            }
            distanceBefore += activity.DistanceM;
        }

        var known = ordered.Select(ActivityAnalysis.Distance).ToList();
        return new RunSession
        {
            Columns = seconds.Count == 0 ? null : new StreamColumns
            {
                Seconds = seconds.ToArray(),
                HeartRate = heartRate.Any(h => h is not null) ? heartRate.ToArray() : null,
                Distance = everyRunHasDistance ? distance.ToArray() : null
            },
            DistanceM = known.All(d => d is not null) ? known.Sum() : null,
            RunCount = ordered.Count,
            _runs = runs
        };
    }

    /// <summary>
    /// The metres run between two moments of the session: from the distance along the way when there is one, otherwise
    /// from the average speed of the run that was going (a treadmill run only knows its total).
    /// </summary>
    public double? MetresBetween(double from, double to)
    {
        if (Columns?.Distance is { } distances)
        {
            double? DistanceAt(double time)
            {
                double? found = null;
                for (var i = 0; i < Columns.Seconds.Length && Columns.Seconds[i] <= time; i++)
                    if (distances[i] is { } d) found = d;
                return found;
            }
            return DistanceAt(to) - DistanceAt(from) is { } metres ? Math.Max(0, metres) : null;
        }

        var run = _runs.FirstOrDefault(r => r.Start <= from && from <= r.End);
        return run.Speed is { } speed ? speed * (to - from) : null;
    }
}

/// <summary>What a plan day asks for, read from the book's session text.</summary>
/// <param name="Minutes">"with 25-30 minutes at LT pace": the lower number.</param>
/// <param name="Km">"with 8 miles (13 km) at marathon pace": the km.</param>
public sealed partial record GradeTarget(double? Minutes, double? Km, double? PlannedKmMin, double? PlannedKmMax)
{
    public static GradeTarget FromPlanDay(PlanDay day)
    {
        var session = day.Session ?? string.Empty;
        var minutes = MinutesPattern().Match(session);
        var km = KmAtPacePattern().Match(session);
        return new GradeTarget(
            minutes.Success ? double.Parse(minutes.Groups[1].Value) : null,
            km.Success ? double.Parse(km.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture) : null,
            day.KmMin,
            day.KmMax);
    }

    [GeneratedRegex(@"(\d+)(?:\s*-\s*\d+)?\s*minutes", RegexOptions.IgnoreCase)]
    private static partial Regex MinutesPattern();

    [GeneratedRegex(@"\((\d+(?:\.\d+)?)\s*km\)\s*at marathon pace", RegexOptions.IgnoreCase)]
    private static partial Regex KmAtPacePattern();
}
