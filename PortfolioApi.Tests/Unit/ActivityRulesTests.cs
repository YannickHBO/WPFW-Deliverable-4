using PortfolioApi.Activities;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Unit;

/// <summary>The privacy cut, the indoor rule and the best efforts on their own, without HTTP or a database.</summary>
public class ActivityRulesTests
{
    private static readonly PrivacyZoneOptions Zone = new()
    {
        CentreLatitude = FitFiles.ZoneLatitude, CentreLongitude = FitFiles.ZoneLongitude, RadiusMetres = FitFiles.ZoneRadius
    };

    /// <summary>How far along the route the first kept point lies, for a run east from the zone's centre at 1 m/s.</summary>
    private static double FirstKeptMetres(Func<double> random)
    {
        var points = FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 1, 2000);
        return PrivacyCut.Apply(points, Zone, random)[0].Distance!.Value;
    }

    [Fact]
    public void Apply_ExtraCut_LiesBetweenTheEdgeAndTheEdgePlusTheMaximum()
    {
        Assert.InRange(FirstKeptMetres(() => 0), 500, 502);
        Assert.InRange(FirstKeptMetres(() => 0.5), 600, 602);
        Assert.InRange(FirstKeptMetres(() => 1), 700, 702);
    }

    [Fact]
    public void Apply_PointsWithoutPositionBeforeTheGpsFix_AreRemovedWithTheZone()
    {
        // Arrange: a minute at the door without a GPS fix, then 2 km east from the centre.
        var waiting = Enumerable.Range(-60, 60).Select(s => new TrackPoint(s, HeartRate: 90)).ToList();
        var points = waiting.Concat(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 1, 2000)).ToList();

        // Act
        var kept = PrivacyCut.Apply(points, Zone, () => 0);

        // Assert
        Assert.All(kept, p => Assert.True(p.HasPosition));
    }

    [Fact]
    public void Apply_WithoutValidZone_Throws()
    {
        var points = FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 1, 100);
        Assert.Throws<InvalidOperationException>(() => PrivacyCut.Apply(points, new PrivacyZoneOptions(), () => 0));
        Assert.Throws<InvalidOperationException>(() =>
            PrivacyCut.Apply(points, new PrivacyZoneOptions { CentreLatitude = 10, CentreLongitude = 20, RadiusMetres = 100 }, () => 0));
    }

    [Fact]
    public void StaysInOneSpot_TreadmillWithGpsIsIndoorAndARouteIsNot()
    {
        Assert.True(PrivacyCut.StaysInOneSpot(FitFiles.InOneSpot(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 600)));
        // A straight kilometre is a route: most points lie more than 200 m from its middle.
        Assert.False(PrivacyCut.StaysInOneSpot(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 1, 1000)));
    }

    [Fact]
    public void Find_DistanceThatStepsBack_IsTreatedAsStandingStill()
    {
        // Arrange: 2 m/s, but at second 100 the watch corrects its distance 30 m backwards.
        var points = Enumerable.Range(0, 600)
            .Select(s => new TrackPoint(s, Distance: s * 2.0 - (s >= 100 ? 30 : 0)))
            .ToList();

        // Act
        var efforts = BestEfforts.Find(points);

        // Assert: never faster than the real 2 m/s.
        var oneKm = Assert.Single(efforts, e => e.DistanceM == 1000);
        Assert.True(oneKm.Seconds >= 500 - 0.01);
    }

    [Fact]
    public void Find_RunShorterThan400Metres_FindsNothing() =>
        Assert.Empty(BestEfforts.Find(Enumerable.Range(0, 100).Select(s => new TrackPoint(s, Distance: s * 3.0)).ToList()));
}
