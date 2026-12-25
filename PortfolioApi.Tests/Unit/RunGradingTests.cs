using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>
/// Grading a run against the heart-rate band of its purpose, and the guess for runs without one. Heart-rate reserve
/// 184/49, as in appsettings.json.
/// </summary>
public class RunGradingTests
{
    private static readonly HeartRateOptions HeartRate = new() { Max = 184, Rest = 49 };

    private static RunType Type(string code) => RunTypes.Find(code)!;

    /// <summary>One measurement per second: each part is (minutes, heart rate).</summary>
    private static StreamColumns Run(params (double Minutes, double Bpm)[] parts)
    {
        var rates = parts.SelectMany(p => Enumerable.Repeat((double?)p.Bpm, (int)(p.Minutes * 60))).ToArray();
        return new StreamColumns
        {
            Seconds = Enumerable.Range(0, rates.Length).Select(s => (double)s).ToArray(),
            HeartRate = rates
        };
    }

    private static RunGrade Grade(string code, StreamColumns columns) => RunGrading.Grade(columns, Type(code), HeartRate);

    // ---------- Bands ----------

    [Theory]
    [InlineData("recovery", null, 138)]
    [InlineData("general_aerobic", 133, 149)]
    [InlineData("long", 138, 153)]
    [InlineData("marathon_pace", 149, 162)]
    [InlineData("lactate_threshold", 153, 166)]
    [InlineData("vo2max", 172, 176)]
    public void Band_FromTheHeartRateReserve(string code, int? min, int max)
    {
        // Act
        var band = (Type(code).MinBpm(HeartRate), Type(code).MaxBpm(HeartRate));

        // Assert
        Assert.Equal((min, (int?)max), band);
    }

    // ---------- Easy runs ----------

    [Fact]
    public void Easy_InTheBand_IsOnTarget_AndTheWarmUpDoesNotCount()
    {
        // Arrange: ten minutes of warming up far below the band, then 50 minutes in it.
        var run = Run((10, 110), (50, 140));

        // Act
        var grade = Grade("general_aerobic", run);

        // Assert
        Assert.Equal(("on_target", "in_band"), (grade.Verdict, grade.Reason));
        Assert.Equal(600, grade.SkippedSeconds);
        Assert.Equal(3000, grade.InBandSeconds, precision: 0);
        Assert.Equal(0, grade.BelowSeconds, precision: 0);
    }

    [Fact]
    public void Grade_CarriesTheRulesItIsGradedBy()
    {
        // Act
        var grade = Grade("general_aerobic", Run((60, 140)));

        // Assert: the page shows these as what was needed.
        Assert.Equal(new GradeRules(0.7, 0.3, 0.9, 0.8), grade.Rules);
    }

    [Fact]
    public void Easy_TooHard_IsOffTarget()
    {
        // Act
        var grade = Grade("general_aerobic", Run((60, 155)));

        // Assert
        Assert.Equal(("off_target", "harder"), (grade.Verdict, grade.Reason));
    }

    [Fact]
    public void Easy_EasierThanTheBand_IsOnlyPartly_NeverOffTarget()
    {
        // Act
        var grade = Grade("general_aerobic", Run((60, 125)));

        // Assert
        Assert.Equal(("partly", "easier"), (grade.Verdict, grade.Reason));
    }

    [Fact]
    public void Recovery_HasNoBottom_SoSlowIsOnTarget()
    {
        // Act
        var grade = Grade("recovery", Run((40, 115)));

        // Assert
        Assert.Equal(("on_target", "in_band"), (grade.Verdict, grade.Reason));
        Assert.Null(grade.BandMinBpm);
    }

    [Fact]
    public void Easy_ShortRun_SkipsOnlyTheFirstQuarter()
    {
        // Act
        var grade = Grade("recovery", Run((20, 120)));

        // Assert
        Assert.Equal(300, grade.SkippedSeconds);
    }

    [Fact]
    public void WithoutHeartRate_IsNotJudged()
    {
        // Arrange
        var run = new StreamColumns { Seconds = [0, 1, 2], HeartRate = null };

        // Act
        var grade = Grade("general_aerobic", run);

        // Assert
        Assert.Equal(("not_judged", "no_heart_rate"), (grade.Verdict, grade.Reason));
    }

    // ---------- Workouts ----------

    [Fact]
    public void Threshold_25MinutesInTheBand_IsOnTarget()
    {
        // Arrange: warm-up, 25 minutes at threshold, cool-down.
        var run = Run((10, 130), (25, 160), (10, 130));

        // Act
        var grade = Grade("lactate_threshold", run);

        // Assert
        Assert.Equal(("on_target", "in_band"), (grade.Verdict, grade.Reason));
        Assert.Equal(1500, grade.SegmentSeconds!.Value, precision: 0);
        Assert.Equal(1200, grade.TargetSeconds);
    }

    [Fact]
    public void Threshold_AShortDip_DoesNotEndTheStretch_ALongOneDoes()
    {
        // Arrange: 12 + 12 minutes at threshold, with 30 seconds or 3 minutes easier in between.
        var shortDip = Run((10, 130), (12, 160), (0.5, 145), (12, 160));
        var longDip = Run((10, 130), (12, 160), (3, 145), (12, 160));

        // Act
        var withShortDip = Grade("lactate_threshold", shortDip);
        var withLongDip = Grade("lactate_threshold", longDip);

        // Assert
        Assert.Equal(1470, withShortDip.SegmentSeconds!.Value, precision: 0);
        Assert.Equal("on_target", withShortDip.Verdict);
        Assert.Equal(720, withLongDip.SegmentSeconds!.Value, precision: 0);
        Assert.Equal(("partly", "too_short"), (withLongDip.Verdict, withLongDip.Reason));
    }

    [Fact]
    public void Threshold_JustUnderTheBand_CountsWithTheMargin_FurtherUnderDoesNot()
    {
        // Arrange: the threshold band starts at 153. 25 minutes at 151 (2 under), or at 148 (5 under).
        var justUnder = Run((10, 130), (25, 151), (10, 130));
        var further = Run((10, 130), (25, 148), (10, 130));

        // Act
        var withMargin = Grade("lactate_threshold", justUnder);
        var tooEasy = Grade("lactate_threshold", further);

        // Assert
        Assert.Equal(("on_target", 3), (withMargin.Verdict, withMargin.MarginBpm));
        Assert.Equal(("off_target", "easier"), (tooEasy.Verdict, tooEasy.Reason));
    }

    [Fact]
    public void Easy_HasNoMargin()
    {
        // Act: an hour 2 under the general aerobic band (133).
        var grade = Grade("general_aerobic", Run((60, 131)));

        // Assert
        Assert.Equal(("partly", "easier", 0), (grade.Verdict, grade.Reason, grade.MarginBpm));
    }

    [Fact]
    public void Threshold_AboveTheBand_IsPartlyHarder()
    {
        // Act
        var grade = Grade("lactate_threshold", Run((10, 130), (25, 170)));

        // Assert
        Assert.Equal(("partly", "harder"), (grade.Verdict, grade.Reason));
    }

    [Fact]
    public void Threshold_NeverInTheBand_IsOffTargetEasier()
    {
        // Act
        var grade = Grade("lactate_threshold", Run((45, 140)));

        // Assert
        Assert.Equal(("off_target", "easier"), (grade.Verdict, grade.Reason));
        Assert.Equal(0, grade.SegmentSeconds);
    }

    [Fact]
    public void Threshold_InTheBandButFarTooShort_IsOffTargetTooShort()
    {
        // Act
        var grade = Grade("lactate_threshold", Run((5, 160)));

        // Assert
        Assert.Equal(("off_target", "too_short"), (grade.Verdict, grade.Reason));
    }

    [Theory]
    [InlineData("vo2max", "intervals")]
    [InlineData("tune_up_race", "race")]
    [InlineData("race", "race")]
    public void IntervalsAndRaces_AreNotJudged(string code, string reason)
    {
        // Act
        var grade = Grade(code, Run((40, 165)));

        // Assert
        Assert.Equal(("not_judged", reason), (grade.Verdict, grade.Reason));
    }

    // ---------- The guess ----------

    private static Activity Totals(double? km, double minutes, int? avgHr, bool treadmillWithGps = false) => new()
    {
        Sport = "running",
        IsIndoor = treadmillWithGps,
        DistanceM = km is { } value ? value * 1000 : 300,
        TimerSeconds = minutes * 60,
        AvgHr = avgHr
    };

    [Theory]
    [InlineData(5.0, 22, 160, "lactate_threshold")]
    [InlineData(18.0, 87, 150, "marathon_pace")]
    [InlineData(25.0, 125, 140, "long")]
    [InlineData(18.5, 93, 144, "medium_long")]
    [InlineData(6.2, 40, 124, "recovery")]
    [InlineData(9.2, 61, 131, "general_aerobic")]
    [InlineData(10.0, 60, null, "general_aerobic")]
    public void Estimate_FromHeartRateFirst_ThenDistance(double km, double minutes, int? avgHr, string expected)
    {
        // Act
        var purpose = RunTypes.Estimate(Totals(km, minutes, avgHr), HeartRate);

        // Assert
        Assert.Equal(expected, purpose);
    }

    [Theory]
    [InlineData(125, "long")]
    [InlineData(90, "medium_long")]
    [InlineData(61, "general_aerobic")]
    [InlineData(35, "recovery")]
    public void Estimate_TreadmillRunWithoutDistance_GoesByTime(double minutes, string expected)
    {
        // Act
        var purpose = RunTypes.Estimate(Totals(null, minutes, 130, treadmillWithGps: true), HeartRate);

        // Assert
        Assert.Equal(expected, purpose);
    }
}
