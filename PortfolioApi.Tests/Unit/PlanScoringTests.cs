using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>The score of a finished plan: distance share × adherence, with the events as tags.</summary>
public class PlanScoringTests
{
    private static PlanDay Day(int id, string type, double? kmMin = null, double? kmMax = null) =>
        new() { Id = id, DayIndex = id, RunType = type, KmMin = kmMin, KmMax = kmMax };

    private static readonly PlanDay[] Days =
    [
        Day(1, "rest"),
        Day(2, "lactate_threshold", 9, 11),  // asks 10
        Day(3, "general_aerobic", 8, 10),    // asks 9
        Day(4, "long", 25, 28),              // asks 26.5, missed
        Day(5, "race", 42.2, 42.2),          // not graded
        Day(6, "vo2max", 10, 10)             // asks 10
    ];

    private static RunGrade Grade(string verdict) => new(verdict, "test", null, null, 0, 0, 0, 0, 0, null, null);

    [Fact]
    public void Score_IsDistanceShareTimesAdherence_PartlyCountsHalf_ExtraDistanceDoesNot()
    {
        // Arrange: 12 km on a 10 km day counts as 10; the race counts for distance but has no grade.
        var sessions = new Dictionary<int, (double, RunGrade?)>
        {
            [2] = (12, Grade("on_target")),
            [3] = (4.5, Grade("partly")),
            [5] = (42.2, Grade("not_judged")),
            [6] = (10, Grade("off_target"))
        };

        // Act
        var score = PlanScoring.Score(Days, sessions, []);

        // Assert: 66.7 of 97.7 km (68%) × (1 + ½) / 3 graded = 34.
        Assert.Equal((97.7, 66.7, 68), (score.PlannedKm, score.DoneKm, score.DistancePercent));
        Assert.Equal((3, 1, 1, 1, 33), (score.Graded, score.OnTarget, score.Partly, score.OffTarget, score.OnTargetPercent));
        Assert.Equal(34, score.Score);
    }

    [Fact]
    public void Score_WithoutGradedSessions_HasNoScore_ButStillTheDistance()
    {
        // Act
        var score = PlanScoring.Score(Days, new Dictionary<int, (double, RunGrade?)> { [5] = (42.2, null) }, []);

        // Assert
        Assert.Null(score.Score);
        Assert.Equal((42.2, 43), (score.DoneKm, score.DistancePercent));
    }

    [Fact]
    public void Tags_AreTheKindsThatExplainMissedTraining_EachOnce()
    {
        // Act
        var score = PlanScoring.Score(Days, new Dictionary<int, (double, RunGrade?)>(),
            ["other", "holiday", "injury", "holiday"]);

        // Assert
        Assert.Equal(["injury", "holiday"], score.Tags);
    }
}
