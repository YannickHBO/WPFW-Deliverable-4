using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>Fitness and the easy treadmill pace at the reference heart rate (RunningTrends).</summary>
public class RunningTrendsTests
{
    private static readonly HeartRateOptions HeartRate = new() { Rest = 49, Max = 184 };

    /// <summary>One measurement every `step` seconds for `seconds`, at one heart rate.</summary>
    private static StreamColumns Steady(int seconds, double? bpm, int step = 1) => new()
    {
        Seconds = Enumerable.Range(0, seconds / step + 1).Select(i => (double)i * step).ToArray(),
        HeartRate = Enumerable.Repeat(bpm, seconds / step + 1).ToArray()
    };

    private static Activity Treadmill(double seconds, double? correctedMetres, string? subSport = null) => new()
    {
        Sport = "running",
        SubSport = subSport,
        IsIndoor = true,
        TimerSeconds = seconds,
        DistanceM = 300, // The GPS wandering around one spot.
        CorrectedDistanceM = correctedMetres
    };

    [Fact]
    public void Trimp_TenMinutesAtOneHeartRate_IsBanistersFormula()
    {
        // Arrange: 150 bpm is (150 − 49) / (184 − 49) of the reserve.
        var reserve = (150 - 49) / 135.0;
        var expected = 10 * reserve * 0.64 * Math.Exp(1.92 * reserve);

        // Act
        var trimp = RunningTrends.Trimp(Steady(600, 150), 600, 150, HeartRate);

        // Assert
        Assert.Equal(expected, trimp, 6);
    }

    [Fact]
    public void Trimp_HarderMinutes_CountFarMore()
    {
        // Act
        var easy = RunningTrends.Trimp(Steady(600, 130), 600, null, HeartRate);
        var hard = RunningTrends.Trimp(Steady(600, 175), 600, null, HeartRate);

        // Assert: 1.6 times the reserve, but almost 3 times the load.
        Assert.InRange(hard / easy, 2.9, 3.0);
    }

    [Fact]
    public void Trimp_AGapInTheMeasurements_CountsAsAPause()
    {
        // Arrange: a minute, a gap of ten minutes, the same minute again.
        var minute = Steady(60, 150);
        var columns = new StreamColumns
        {
            Seconds = [.. minute.Seconds, .. minute.Seconds.Select(s => s + 660)],
            HeartRate = [.. minute.HeartRate!, .. minute.HeartRate!]
        };

        // Act
        var withGap = RunningTrends.Trimp(columns, 780, null, HeartRate);
        var oneMinute = RunningTrends.Trimp(minute, 60, null, HeartRate);

        // Assert: two minutes, plus at most 10 seconds for the gap.
        Assert.InRange(withGap, 2 * oneMinute, 2 * oneMinute + oneMinute / 6 + 0.001);
    }

    [Fact]
    public void Trimp_WithoutStoredHeartRate_UsesTheAverage_AndWithoutAnyIsZero()
    {
        // Act
        var fromAverage = RunningTrends.Trimp(new StreamColumns { Seconds = [0, 600] }, 600, 150, HeartRate);
        var fromStream = RunningTrends.Trimp(Steady(600, 150), 600, 150, HeartRate);
        var none = RunningTrends.Trimp(null, 600, null, HeartRate);

        // Assert
        Assert.Equal(fromStream, fromAverage, 6);
        Assert.Equal(0, none);
    }

    [Fact]
    public void PaceAtReference_AtTheReferenceHeartRate_IsTheRunsOwnPace()
    {
        // Arrange: 30 minutes, 6 km, 140 bpm throughout: 5:00 per km.
        var run = Treadmill(1800, 6000);

        // Act
        var pace = RunningTrends.PaceAtReference(run, Steady(1800, 140, step: 5), HeartRate);

        // Assert
        Assert.Equal(300, pace!.Value, 6);
    }

    [Fact]
    public void PaceAtReference_AHigherHeartRate_GivesASlowerPaceAt140()
    {
        // Arrange: the same 5:00 per km, but at 150 bpm.
        var run = Treadmill(1800, 6000);

        // Act
        var pace = RunningTrends.PaceAtReference(run, Steady(1800, 150, step: 5), HeartRate);

        // Assert: at 140 the same runner would go slower, in proportion to the reserve (91/101).
        Assert.Equal(300 * (101.0 / 91), pace!.Value, 6);
    }

    [Fact]
    public void PaceAtReference_OnlyCountsTheHeartRateAfterTheWarmUp()
    {
        // Arrange: 10 minutes at 100 bpm (still warming up), then 20 minutes at 140.
        var columns = Steady(1800, 140, step: 5);
        for (var i = 0; columns.Seconds[i] < 600; i++) columns.HeartRate![i] = 100;

        // Act
        var pace = RunningTrends.PaceAtReference(Treadmill(1800, 6000), columns, HeartRate);

        // Assert
        Assert.Equal(300, pace!.Value, 6);
    }

    [Theory]
    [InlineData(1800, 6000.0, 160.0, null)]          // Too hard for an easy run.
    [InlineData(1800, 6000.0, 110.0, null)]          // Walking pace heart rate.
    [InlineData(900, 3000.0, 140.0, null)]           // Too short: little left after the warm-up.
    [InlineData(1800, null, 140.0, null)]            // GPS on, no real distance yet.
    [InlineData(1800, null, 140.0, "treadmill")]     // The watch knew it was a treadmill: its distance counts.
    public void PaceAtReference_OnlyEasyTreadmillRunsWithADistance(int seconds, double? metres, double bpm, string? subSport)
    {
        // Arrange
        var run = Treadmill(seconds, metres, subSport);
        if (subSport is not null) run.DistanceM = 6000;

        // Act
        var pace = RunningTrends.PaceAtReference(run, Steady(seconds, bpm, step: 5), HeartRate);

        // Assert
        Assert.Equal(subSport is not null, pace is not null);
    }

    [Fact]
    public void PaceAtReference_Outdoors_IsNull()
    {
        // Arrange
        var run = new Activity { Sport = "running", TimerSeconds = 1800, DistanceM = 6000 };

        // Act + Assert
        Assert.Null(RunningTrends.PaceAtReference(run, Steady(1800, 140, step: 5), HeartRate));
    }

    [Fact]
    public void Weeks_FromTheFirstRunsMondayUntilToday_FitnessBuildsAndFades()
    {
        // Arrange: Wednesday 2026-06-03, 10 km with a load of 1000; today is the Tuesday three weeks later.
        var runs = new[] { new TrendRun(new DateOnly(2026, 6, 3), 1000, 10_000, null) };
        var today = new DateOnly(2026, 6, 23);

        // Act
        var weeks = RunningTrends.Weeks(runs, today);

        // Assert: four weeks, the last one until today.
        Assert.Equal(
            [new DateOnly(2026, 6, 1), new DateOnly(2026, 6, 8), new DateOnly(2026, 6, 15), new DateOnly(2026, 6, 22)],
            weeks.Select(w => w.Week));
        Assert.Equal([10.0, 0, 0, 0], weeks.Select(w => w.Km));
        var share = 1 - Math.Exp(-1.0 / RunningTrends.FitnessDays);
        Assert.Equal(Math.Round(1000 * share * Math.Pow(1 - share, 4), 1), weeks[0].Fitness); // Wednesday, then 4 days
        Assert.True(weeks[1].Fitness < weeks[0].Fitness && weeks[3].Fitness < weeks[2].Fitness);
    }

    [Fact]
    public void Weeks_TwoRunsOnADay_AddUp_AndARunWithoutDistanceAddsNoKm()
    {
        // Arrange
        var day = new DateOnly(2026, 6, 1);
        var runs = new[] { new TrendRun(day, 30, 5_000, null), new TrendRun(day, 20, null, null) };

        // Act
        var week = Assert.Single(RunningTrends.Weeks(runs, day));

        // Assert
        var share = 1 - Math.Exp(-1.0 / RunningTrends.FitnessDays);
        Assert.Equal((5.0, Math.Round(50 * share, 1)), (week.Km, week.Fitness));
    }

    [Fact]
    public void Weeks_NoRuns_IsEmpty()
    {
        // Act + Assert
        Assert.Empty(RunningTrends.Weeks([], new DateOnly(2026, 6, 1)));
    }

    [Fact]
    public void Quarters_TheMedianOfTheEasyTreadmillRuns()
    {
        // Arrange: one unusual run in the first quarter; an outdoor run (no pace) in the second.
        var runs = new[]
        {
            new TrendRun(new DateOnly(2026, 1, 5), 50, 5_000, 360),
            new TrendRun(new DateOnly(2026, 2, 5), 50, 5_000, 350),
            new TrendRun(new DateOnly(2026, 3, 31), 50, 5_000, 500),
            new TrendRun(new DateOnly(2026, 4, 1), 50, 5_000, 330),
            new TrendRun(new DateOnly(2026, 4, 2), 50, 5_000, 320),
            new TrendRun(new DateOnly(2026, 5, 2), 50, 10_000, null)
        };

        // Act
        var quarters = RunningTrends.Quarters(runs);

        // Assert
        Assert.Equal([new QuarterPace(2026, 1, 360, 3), new QuarterPace(2026, 2, 325, 2)], quarters);
    }

    [Fact]
    public void Marathons_RunsOfAtLeast42Km_OldestFirst()
    {
        // Arrange: a marathon measured a little short, one measured long, a 34 km training run, and a treadmill run
        // without its real distance.
        var runs = new[]
        {
            new TrendRun(new DateOnly(2026, 11, 1), 400, 42_440, null),
            new TrendRun(new DateOnly(2026, 4, 12), 400, 42_000, null),
            new TrendRun(new DateOnly(2026, 3, 22), 300, 34_000, null),
            new TrendRun(new DateOnly(2026, 2, 1), 100, null, null)
        };

        // Act
        var marathons = RunningTrends.Marathons(runs);

        // Assert
        Assert.Equal([new DateOnly(2026, 4, 12), new DateOnly(2026, 11, 1)], marathons);
    }
}
