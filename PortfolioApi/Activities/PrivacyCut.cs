namespace PortfolioApi.Activities;

/// <summary>
/// Takes my home out of an activity before anything is stored: the points inside the privacy zone, plus a random
/// extra stretch on each side, so the cut ends don't lie on one circle around the zone's centre.
/// </summary>
public static class PrivacyCut
{
    /// <summary>
    /// The points that may be stored. A stretch inside the zone is removed together with a random 0 to
    /// ExtraCutMetres of route before and after it (measured along the route). A route that passes the zone halfway
    /// gets a gap there. Points without a position are removed when the nearest point with a position on either side
    /// is removed: before the GPS has a fix, the watch is usually still at the door.
    /// </summary>
    /// <param name="random">A number from 0 to 1; Random.Shared.NextDouble, or a fixed value in tests.</param>
    public static List<TrackPoint> Apply(IReadOnlyList<TrackPoint> points, PrivacyZoneOptions zone, Func<double> random)
    {
        if (!zone.IsValid) throw new InvalidOperationException("The privacy zone is not configured.");
        var centreLat = zone.CentreLatitude!.Value;
        var centreLon = zone.CentreLongitude!.Value;
        var radius = zone.RadiusMetres!.Value;

        // Indexes of the points with a position, with the distance along the route up to each one.
        var positioned = new List<int>();
        var along = new List<double>();
        for (var i = 0; i < points.Count; i++)
        {
            if (!points[i].HasPosition) continue;
            along.Add(positioned.Count == 0 ? 0 : along[^1] + Metres(points[positioned[^1]], points[i]));
            positioned.Add(i);
        }
        if (positioned.Count == 0) return [.. points]; // No positions, so nothing that points at home.

        var inZone = positioned
            .Select(i => Geo.Metres(points[i].Latitude!.Value, points[i].Longitude!.Value, centreLat, centreLon) <= radius)
            .ToList();

        // Each stretch inside the zone becomes a cut [from, to] along the route, widened by a random extra on both
        // sides. No extra before the start or after the end: there is nothing left there to hide.
        var cuts = new List<(double From, double To)>();
        for (var k = 0; k < inZone.Count; k++)
        {
            if (!inZone[k]) continue;
            var first = k;
            while (k + 1 < inZone.Count && inZone[k + 1]) k++;
            var before = first == 0 ? 0 : random() * zone.ExtraCutMetres;
            var after = k == inZone.Count - 1 ? 0 : random() * zone.ExtraCutMetres;
            cuts.Add((along[first] - before, along[k] + after));
        }

        var removed = new bool[points.Count];
        for (var k = 0; k < positioned.Count; k++)
            removed[positioned[k]] = cuts.Any(c => along[k] >= c.From && along[k] <= c.To);

        // Points without a position follow their neighbours with a position: first the one before, then the one after.
        var previousRemoved = false;
        for (var i = 0; i < points.Count; i++)
        {
            if (points[i].HasPosition) previousRemoved = removed[i];
            else removed[i] = previousRemoved;
        }
        var nextRemoved = false;
        for (var i = points.Count - 1; i >= 0; i--)
        {
            if (points[i].HasPosition) nextRemoved = removed[i];
            else removed[i] |= nextRemoved;
        }

        return points.Where((_, i) => !removed[i]).ToList();
    }

    /// <summary>
    /// True when 95% of the GPS points lie within ActivityRules.IndoorSpreadMetres of their middle: a treadmill run
    /// with GPS on, where the "route" is the GPS wandering around one spot.
    /// </summary>
    public static bool StaysInOneSpot(IReadOnlyList<TrackPoint> points)
    {
        var withPosition = points.Where(p => p.HasPosition).ToList();
        if (withPosition.Count < ActivityRules.IndoorMinPoints) return false;

        var middleLat = Median(withPosition.Select(p => p.Latitude!.Value));
        var middleLon = Median(withPosition.Select(p => p.Longitude!.Value));
        var distances = withPosition
            .Select(p => Geo.Metres(p.Latitude!.Value, p.Longitude!.Value, middleLat, middleLon))
            .Order()
            .ToList();
        return distances[(int)(distances.Count * 0.95) - 1] < ActivityRules.IndoorSpreadMetres;
    }

    private static double Metres(TrackPoint a, TrackPoint b) =>
        Geo.Metres(a.Latitude!.Value, a.Longitude!.Value, b.Latitude!.Value, b.Longitude!.Value);

    private static double Median(IEnumerable<double> values)
    {
        var sorted = values.Order().ToList();
        var middle = sorted.Count / 2;
        return sorted.Count % 2 == 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }
}
