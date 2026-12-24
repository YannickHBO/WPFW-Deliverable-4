using PortfolioApi.Activities;
using PortfolioApi.Models;

namespace PortfolioApi.Tests.Unit;

/// <summary>
/// The runs of a plan day graded together against the day's session, and the suggested day for a run. The sessions
/// are made up in the book's shape; heart-rate reserve 184/49, as in appsettings.json.
/// </summary>
public class PlanSessionTests
{
    private static readonly HeartRateOptions HeartRate = new() { Max = 184, Rest = 49 };
    private static readonly DateTime Morning = new(2026, 2, 24, 7, 0, 0, DateTimeKind.Utc);

    /// <summary>A run with a point every 5 seconds: each part is (minutes, heart rate), at a steady speed.</summary>
    private static Activity Run(DateTime start, double metresPerSecond, params (double Minutes, int Bpm)[] parts)
    {
        var points = new List<TrackPoint>();
        var seconds = 0.0;
        foreach (var (minutes, bpm) in parts)
        {
            for (var end = seconds + minutes * 60; seconds < end; seconds += 5)
                points.Add(new TrackPoint(seconds, Distance: seconds * metresPerSecond, HeartRate: bpm));
        }
        return new Activity
        {
            Id = Random.Shared.Next(1, int.MaxValue),
            StartTime = start,
            UtcOffsetMinutes = 60,
            Sport = "running",
            TimerSeconds = seconds,
            ElapsedSeconds = seconds,
            DistanceM = seconds * metresPerSecond,
            Stream = new ActivityStream { Data = ActivityStreamCodec.Encode(points, withPositions: true) }
        };
    }

    private static PlanDay Day(string type, string? session = null, double? kmMin = null, double? kmMax = null) =>
        new() { RunType = type, Session = session, KmMin = kmMin, KmMax = kmMax };

    private static RunGrade Grade(PlanDay day, params Activity[] runs) =>
        PlanMatching.Grade(runs, day, null, HeartRate)!;

    // ---------- Targets from the session ----------

    [Fact]
    public void Target_ReadsTheMinutesAtPace_AndTheKilometresAtMarathonPace()
    {
        // Act
        var threshold = GradeTarget.FromPlanDay(Day("lactate_threshold", "Made-up 9-11 km with 22-27 minutes at LT pace", 9, 11));
        var marathon = GradeTarget.FromPlanDay(Day("marathon_pace", "Made-up 16 miles (26 km) with 9 miles (14.5 km) at marathon pace"));

        // Assert
        Assert.Equal(new GradeTarget(22, null, 9, 11), threshold);
        Assert.Equal((null, 14.5), (marathon.Minutes, marathon.Km));
    }

    // ---------- Several runs as one session ----------

    [Fact]
    public void Session_WarmUpWorkoutAndCoolDown_AreGradedTogether()
    {
        // Arrange: three files, a few minutes apart.
        var day = Day("lactate_threshold", "Made-up with 20-25 minutes at LT pace", 9, 11);
        var warmUp = Run(Morning, 3.5, (15, 125));
        var workout = Run(Morning.AddMinutes(17), 4.2, (24, 160));
        var coolDown = Run(Morning.AddMinutes(43), 3.3, (10, 128));

        // Act
        var together = Grade(day, coolDown, warmUp, workout);
        var warmUpAlone = Grade(day, warmUp);

        // Assert
        Assert.Equal(("on_target", "in_band", 3), (together.Verdict, together.Reason, together.RunCount));
        Assert.Equal(1200, together.TargetSeconds); // The session's 20 minutes, not the type's default.
        Assert.Equal(15 * 60 * 3.5 + 24 * 60 * 4.2 + 10 * 60 * 3.3, together.DistanceM!.Value, precision: 0);
        Assert.Equal("off_target", warmUpAlone.Verdict);
    }

    [Theory]
    [InlineData(12.5, "on_target", "in_band")] // 0.9 of 13 km is enough.
    [InlineData(8, "partly", "too_short")]
    [InlineData(5, "off_target", "too_short")]
    public void MarathonPace_IsMeasuredInKilometres(double kmAtPace, string verdict, string reason)
    {
        // Arrange: 3 km easy, then kmAtPace at 4 m/s in the band (149-162), then 2 km easy.
        var day = Day("marathon_pace", "Made-up with 8 miles (13 km) at marathon pace");
        var run = Run(Morning, 4, (12.5, 135), (kmAtPace * 1000 / 4 / 60, 155), (8.3, 135));

        // Act
        var grade = Grade(day, run);

        // Assert
        Assert.Equal((verdict, reason), (grade.Verdict, grade.Reason));
        Assert.Equal(13000, grade.TargetMetres);
        Assert.Null(grade.TargetSeconds);
        Assert.Equal(kmAtPace * 1000, grade.SegmentMetres!.Value, tolerance: 25);
    }

    [Fact]
    public void MarathonPace_OnATreadmill_UsesTheAverageSpeed()
    {
        // Arrange: no distance along the way, only the total (60 min at 3.6 m/s), 50 minutes of it in the band.
        var day = Day("marathon_pace", "Made-up with 6 miles (10 km) at marathon pace");
        var run = Run(Morning, 3.6, (5, 135), (50, 155), (5, 135));
        var columns = ActivityStreamCodec.Decode(run.Stream!.Data);
        run.Stream.Data = ActivityStreamCodec.Encode(
            columns.Seconds.Select((s, i) => new TrackPoint(s, HeartRate: (int?)columns.HeartRate![i])).ToList(), withPositions: false);
        run.IsIndoor = true;
        run.SubSport = ActivityRules.TreadmillSubSport;

        // Act
        var grade = Grade(day, run);

        // Assert: 50 minutes at 3.6 m/s is 10.8 km.
        Assert.Equal("on_target", grade.Verdict);
        Assert.Equal(10800, grade.SegmentMetres!.Value, tolerance: 25);
    }

    [Fact]
    public void EasyRun_WellUnderThePlannedDistance_IsOnlyPartly()
    {
        // Arrange: 10 km in the band, the day asked for 16-19 km.
        var day = Day("medium_long", "Made-up medium-long run", 16, 19);

        // Act
        var grade = Grade(day, Run(Morning, 3.33, (50, 145)));

        // Assert
        Assert.Equal(("partly", "short_run"), (grade.Verdict, grade.Reason));
        Assert.Equal((16.0, 19.0), (grade.PlannedKmMin, grade.PlannedKmMax));
    }

    // ---------- Suggestions ----------

    private static TrainingPlan Plan(params string[] types) => new()
    {
        Id = 1,
        StartDate = new DateOnly(2026, 2, 23), // A Monday.
        Days = types.Select((type, index) => new PlanDay { Id = 100 + index, DayIndex = index, RunType = type }).ToList()
    };

    private static DateTime On(int dayIndex, int hour = 7) => Morning.AddDays(dayIndex - 1).AddHours(hour - 7);

    [Fact]
    public void Suggest_RunsOfOneDate_GoToThatDay_AndAnExtraRunOnARestDayGetsNone()
    {
        // Arrange: Mon rest, Tue threshold, Wed rest, Thu general aerobic.
        var plan = Plan("rest", "lactate_threshold", "rest", "general_aerobic");
        var warmUp = Run(On(1), 3.5, (15, 125));
        var workout = Run(On(1).AddMinutes(17), 4.2, (25, 160));
        var extra = Run(On(2), 3, (30, 130));
        var easy = Run(On(3), 3.2, (50, 140));
        var purposes = new Dictionary<Activity, string>
        {
            [warmUp] = "recovery", [workout] = "lactate_threshold", [extra] = "recovery", [easy] = "general_aerobic"
        };

        // Act
        var suggestions = PlanMatching.Suggest(plan, purposes.Keys, [], a => purposes[a]);

        // Assert
        Assert.Equal(101, suggestions[warmUp.Id].Id);
        Assert.Equal(101, suggestions[workout.Id].Id);
        Assert.Equal(103, suggestions[easy.Id].Id);
        Assert.False(suggestions.ContainsKey(extra.Id));
    }

    [Fact]
    public void Suggest_SwappedDays_FollowTheKindOfRun()
    {
        // Arrange: Tue threshold and Wed easy were run the other way round.
        var plan = Plan("rest", "lactate_threshold", "general_aerobic");
        var easyOnTuesday = Run(On(1), 3.2, (50, 140));
        var thresholdOnWednesday = Run(On(2), 4, (45, 160));

        // Act
        var suggestions = PlanMatching.Suggest(plan, [easyOnTuesday, thresholdOnWednesday], [],
            a => a == easyOnTuesday ? "general_aerobic" : "lactate_threshold");

        // Assert
        Assert.Equal(102, suggestions[easyOnTuesday.Id].Id);
        Assert.Equal(101, suggestions[thresholdOnWednesday.Id].Id);
    }

    [Fact]
    public void Suggest_SkipsDaysThatAlreadyHaveARunOfAnotherDate()
    {
        // Arrange: Tuesday's run is already on Tuesday; Wednesday's easy run doesn't belong there.
        var plan = Plan("rest", "general_aerobic", "rest");
        var onTuesday = Run(On(1), 3.2, (50, 140));
        onTuesday.PlanDayId = 101;
        var wednesday = Run(On(2), 3.2, (50, 140));

        // Act
        var suggestions = PlanMatching.Suggest(plan, [wednesday], [onTuesday], _ => "general_aerobic");

        // Assert
        Assert.Empty(suggestions);
    }
}
