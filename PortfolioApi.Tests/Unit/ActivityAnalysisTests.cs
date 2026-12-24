using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>Splits, heart-rate zones and the other things the pages work out from what is stored.</summary>
public class ActivityAnalysisTests
{
    /// <summary>One measurement per second at a steady speed, with heart rate and altitude.</summary>
    private static StreamColumns Steady(double metresPerSecond, int seconds, double heartRate = 150)
    {
        var range = Enumerable.Range(0, seconds + 1).ToList();
        return new StreamColumns
        {
            Seconds = range.Select(s => (double)s).ToArray(),
            Distance = range.Select(s => (double?)(s * metresPerSecond)).ToArray(),
            HeartRate = range.Select(_ => (double?)heartRate).ToArray(),
            Altitude = range.Select(_ => (double?)5).ToArray()
        };
    }

    /// <summary>The measurements at the given indexes left out, as the privacy cut does.</summary>
    private static StreamColumns Without(StreamColumns columns, Func<int, bool> cut)
    {
        var keep = Enumerable.Range(0, columns.Seconds.Length).Where(i => !cut(i)).ToList();
        return new StreamColumns
        {
            Seconds = keep.Select(i => columns.Seconds[i]).ToArray(),
            Distance = keep.Select(i => columns.Distance![i]).ToArray(),
            HeartRate = keep.Select(i => columns.HeartRate![i]).ToArray(),
            Altitude = keep.Select(i => columns.Altitude![i]).ToArray()
        };
    }

    // ---------- Splits ----------

    [Fact]
    public void Splits_SteadyRun_GivesOneSplitPerKilometreAndTheRestIfLongEnough()
    {
        // Arrange: 2.1 km at 4 m/s.
        var columns = Steady(4, 525);

        // Act
        var splits = ActivityAnalysis.Splits(columns, 525, 2100);

        // Assert
        Assert.Equal([1000, 1000, 100], splits.Select(s => s.DistanceM));
        Assert.Equal([250, 250, 25], splits.Select(s => s.Seconds));
        Assert.All(splits, s => Assert.Equal(150, s.AvgHr));
    }

    [Fact]
    public void Splits_LastStretchUnder50Metres_IsLeftOut()
    {
        // Arrange: 2.04 km at 4 m/s.
        var columns = Steady(4, 510);

        // Act
        var splits = ActivityAnalysis.Splits(columns, 510, 2040);

        // Assert
        Assert.Equal(2, splits.Count);
    }

    [Fact]
    public void Splits_StartCutOut_AreWorkedOutFromTheStartAndTheFirstKeptPoint()
    {
        // Arrange: the first 300 s (1.2 km) lie in the privacy zone.
        var columns = Without(Steady(4, 750), i => i < 300);

        // Act
        var splits = ActivityAnalysis.Splits(columns, 750, 3000);

        // Assert: the first kilometre ended inside the zone; it still takes 250 s, but has no heart rate.
        Assert.Equal([250, 250, 250], splits.Select(s => Math.Round(s.Seconds)));
        Assert.Equal([null, 150, 150], splits.Select(s => s.AvgHr));
    }

    [Fact]
    public void Splits_EndCutOut_UseTheWatchTotals()
    {
        // Arrange: the last 200 s (800 m) lie in the privacy zone.
        var columns = Without(Steady(4, 750), i => i > 550);

        // Act
        var splits = ActivityAnalysis.Splits(columns, 750, 3000);

        // Assert
        Assert.Equal([250, 250, 250], splits.Select(s => Math.Round(s.Seconds)));
    }

    [Fact]
    public void Splits_Pause_DoesNotCountAsTime()
    {
        // Arrange: 500 m, two minutes standing still (the watch writes nothing), then 500 m more.
        var before = Steady(4, 125);
        var seconds = before.Seconds.Concat(before.Seconds.Select(s => s + 245)).ToArray();
        var distances = before.Distance!.Concat(before.Distance!.Select(d => d + 500)).ToArray();
        var columns = new StreamColumns { Seconds = seconds, Distance = distances };

        // Act
        var splits = ActivityAnalysis.Splits(columns, 370, 1000);

        // Assert
        Assert.Equal(250, Assert.Single(splits).Seconds, precision: 0);
    }

    [Fact]
    public void Splits_Ascent_IgnoresNoiseUnderAMetre()
    {
        // Arrange: altitude wobbling by half a metre, then a climb of 10 m.
        var columns = Steady(4, 250);
        var altitudes = Enumerable.Range(0, 251)
            .Select(s => (double?)(s < 150 ? 5 + (s % 2) * 0.5 : 5 + (s - 150) * 0.1))
            .ToArray();
        var climbing = new StreamColumns { Seconds = columns.Seconds, Distance = columns.Distance, Altitude = altitudes };

        // Act
        var split = Assert.Single(ActivityAnalysis.Splits(climbing, 250, 1000));

        // Assert
        Assert.InRange(split.AscentM!.Value, 9, 10.5);
    }

    // ---------- Heart-rate zones ----------

    [Fact]
    public void ZoneStartBpm_HeartRateReserveFrom184And49_GivesTheStandardZones()
    {
        // Act
        var starts = new HeartRateOptions().ZoneStartBpm();

        // Assert
        Assert.Equal([117, 130, 144, 157, 171], starts);
    }

    [Theory]
    [InlineData(116, 0)]
    [InlineData(117, 1)]
    [InlineData(143, 2)]
    [InlineData(144, 3)]
    [InlineData(170, 4)]
    [InlineData(184, 5)]
    public void ZoneTimes_HeartRate_FallsInTheRightZone(double bpm, int zone)
    {
        // Arrange
        var columns = Steady(3, 60, bpm);

        // Act
        var zones = ActivityAnalysis.ZoneTimes(columns, new HeartRateOptions());

        // Assert
        Assert.Equal(61, zones[zone].Seconds);
        Assert.Equal(61, zones.Sum(z => z.Seconds));
    }

    [Fact]
    public void ZoneTimes_LongGap_CountsAtMostTenSeconds()
    {
        // Arrange: two measurements a minute apart.
        var columns = new StreamColumns { Seconds = [0, 60], HeartRate = [140, 140] };

        // Act
        var zones = ActivityAnalysis.ZoneTimes(columns, new HeartRateOptions());

        // Assert
        Assert.Equal(11, zones[2].Seconds);
    }

    // ---------- Date, day part and distance ----------

    [Theory]
    [InlineData(9, 59, "morning")]  // 11:59 local
    [InlineData(10, 0, "afternoon")]
    [InlineData(15, 59, "afternoon")]
    [InlineData(16, 0, "evening")]
    [InlineData(21, 59, "evening")]  // 23:59 local
    public void DayPart_UsesTheWatchLocalTime(int utcHour, int minute, string expected)
    {
        // Arrange: Dutch summer time.
        var activity = new Activity { StartTime = new DateTime(2026, 6, 1, utcHour, minute, 0), UtcOffsetMinutes = 120 };

        // Act + Assert
        Assert.Equal(expected, ActivityAnalysis.DayPart(activity));
    }

    [Fact]
    public void LocalDate_JustAfterMidnightLocal_IsTheNextDay()
    {
        // Arrange
        var activity = new Activity { StartTime = new DateTime(2026, 6, 1, 22, 30, 0), UtcOffsetMinutes = 120 };

        // Act + Assert
        Assert.Equal(new DateOnly(2026, 6, 2), ActivityAnalysis.LocalDate(activity));
    }

    [Fact]
    public void Distance_TreadmillRunWithGpsOn_IsNullUntilCorrected()
    {
        // Arrange
        var run = new Activity { Sport = "running", IsIndoor = true, DistanceM = 400 };
        var tagged = new Activity { Sport = "running", SubSport = "treadmill", IsIndoor = true, DistanceM = 8000 };
        var outdoor = new Activity { Sport = "running", DistanceM = 5000 };

        // Act + Assert
        Assert.Null(ActivityAnalysis.Distance(run));
        Assert.Equal(8000, ActivityAnalysis.Distance(tagged));
        Assert.Equal(5000, ActivityAnalysis.Distance(outdoor));
        run.CorrectedDistanceM = 8810;
        Assert.Equal(8810, ActivityAnalysis.Distance(run));
    }
}
