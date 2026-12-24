using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Runs on the days of a training plan: suggested, confirmed by an editor, graded together per day. The plan and the
/// runs are made up; the runs go straight into the database, with their heart rate and distance every 5 seconds.
/// </summary>
public class PlanRunsTests
{
    private const string Plans = "/api/plans";
    private const string Activities = "/api/activities";
    internal static readonly DateOnly Monday = new(2026, 2, 23);
    private static readonly DateOnly Tuesday = Monday.AddDays(1);
    private static readonly DateOnly Thursday = Monday.AddDays(3);

    /// <summary>One week and the race: Mon rest, Tue threshold, Wed rest, Thu easy, Sun long.</summary>
    internal static async Task<int> CreatePlanAsync(HttpClient editor)
    {
        object Line(string week, string day, string type, string? session = null, double? kmMin = null, double? kmMax = null) =>
            new { week, day, type, session, kmMin, kmMax };
        var response = await editor.PostAsJsonAsync(Plans, new
        {
            name = "Spring",
            startDate = Monday,
            days = new[]
            {
                Line("1", "Mon", "rest"),
                Line("1", "Tue", "lactate_threshold", "Secret session with 20-25 minutes at LT pace", 9, 11),
                Line("1", "Wed", "rest"),
                Line("1", "Thu", "general_aerobic", "Secret easy text", 8, 10),
                Line("1", "Sun", "long", "Secret long text", 25, 28),
                Line("race", "Sun", "race", "Secret race text", 42.2, 42.2)
            }
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.ReadAsync<TrainingPlanSummaryDto>()).Id;
    }

    /// <summary>A run at 4 m/s, one heart rate per part: (minutes, bpm). Dutch winter time, so the local date is the UTC date.</summary>
    internal static Activity Run(DateOnly date, int hour, bool published, params (int Minutes, int Bpm)[] parts)
    {
        var points = new List<TrackPoint>();
        var seconds = 0;
        foreach (var (minutes, bpm) in parts)
            for (var end = seconds + minutes * 60; seconds < end; seconds += 5)
                points.Add(new TrackPoint(seconds, Distance: seconds * 4.0, HeartRate: bpm));
        return new Activity
        {
            StartTime = date.ToDateTime(new TimeOnly(hour, 0), DateTimeKind.Utc),
            UtcOffsetMinutes = 60,
            Sport = "running",
            TimerSeconds = seconds,
            ElapsedSeconds = seconds,
            DistanceM = seconds * 4.0,
            AvgHr = (int)parts.Average(p => p.Bpm),
            IsPublished = published,
            FileHash = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N"),
            ImportedAt = DateTime.UtcNow,
            Stream = new ActivityStream
            {
                FormatVersion = ActivityStreamCodec.FormatVersion,
                PointCount = points.Count,
                Data = ActivityStreamCodec.Encode(points, withPositions: true)
            }
        };
    }

    private sealed record Week(int WarmUp, int Workout, int Extra, int Easy);

    /// <summary>
    /// Tuesday's warm-up and threshold run (two files), an extra easy run on Wednesday's rest day, and Thursday's easy
    /// run, which isn't published.
    /// </summary>
    private static async Task<Week> ArrangeWeekAsync(PortfolioApiFactory factory)
    {
        var runs = new[]
        {
            Run(Tuesday, 7, true, (15, 125)),
            Run(Tuesday, 8, true, (25, 160)),
            Run(Monday.AddDays(2), 7, true, (30, 130)),
            Run(Thursday, 7, false, (50, 140))
        };
        await factory.WithDbAsync(async db =>
        {
            db.Activities.AddRange(runs);
            return await db.SaveChangesAsync();
        });
        return new Week(runs[0].Id, runs[1].Id, runs[2].Id, runs[3].Id);
    }

    private static async Task<TrainingPlanDto> GetPlanAsync(HttpClient client, int id) =>
        (await client.GetFromJsonAsync<TrainingPlanDto>($"{Plans}/{id}", Json.Options))!;

    private static Task<HttpResponseMessage> SetDayAsync(HttpClient editor, int run, int? plan, DateOnly? date) =>
        editor.PutAsJsonAsync($"{Activities}/{run}/plan-day", new { planId = plan, date });

    [Fact]
    public async Task HeartRateChange_CountsFromItsDate_ForTheGradesAndTheBands()
    {
        // Arrange: an hour at 131 bpm on Thursday's general aerobic day, just under its band (133-149 at rest 49).
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var run = Run(Thursday, 7, true, (60, 131));
        await factory.WithDbAsync(async db =>
        {
            db.Activities.Add(run);
            return await db.SaveChangesAsync();
        });
        await SetDayAsync(editor, run.Id, plan, Thursday);
        var before = (await GetPlanAsync(editor, plan)).Runs.Single(r => r.Id == run.Id).Grade!;
        var wednesday = Thursday.AddDays(-1);

        // Act: fitter from Wednesday on, with a resting heart rate of 40.
        var set = await editor.PutAsJsonAsync($"/api/heart-rate/{wednesday:yyyy-MM-dd}", new { restBpm = 40, maxBpm = 184 });
        var after = await GetPlanAsync(editor, plan);

        // Assert: the band moved down to 129-147, so the run is in it.
        Assert.Equal(HttpStatusCode.NoContent, set.StatusCode);
        Assert.Equal(("partly", 133), (before.Verdict, before.BandMinBpm));
        var graded = after.Runs.Single(r => r.Id == run.Id).Grade!;
        Assert.Equal(("on_target", 129), (graded.Verdict, graded.BandMinBpm));
        Assert.Equal([Monday, wednesday], after.BandSets.Select(s => s.From));
        Assert.Contains(new HeartRateBandDto("general_aerobic", 133, 149), after.BandSets[0].Bands);
        Assert.Contains(new HeartRateBandDto("general_aerobic", 129, 147), after.BandSets[1].Bands);
    }

    [Fact]
    public async Task Plan_ForEditors_SuggestsADayForEachRun_ButNotForTheExtraRunOnARestDay()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);

        // Act
        var runs = (await GetPlanAsync(editor, plan)).Runs.ToDictionary(r => r.Id);

        // Assert
        Assert.Equal(4, runs.Count);
        Assert.Equal(Tuesday, runs[week.WarmUp].SuggestedDate);
        Assert.Equal(Tuesday, runs[week.Workout].SuggestedDate);
        Assert.Equal(Thursday, runs[week.Easy].SuggestedDate);
        Assert.Null(runs[week.Extra].SuggestedDate);
        Assert.All(runs.Values, r => Assert.Null(r.PlanDate));
    }

    [Fact]
    public async Task AcceptSuggestions_PutsTheRunsOnTheirDays_AndGradesTheDayTogether()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);

        // Act
        var response = await editor.PostAsync($"{Plans}/{plan}/accept-suggestions", null);
        var runs = (await GetPlanAsync(editor, plan)).Runs.ToDictionary(r => r.Id);
        var workout = (await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{week.Workout}", Json.Options))!;

        // Assert
        Assert.Equal(3, (await response.ReadAsync<AssignResultDto>()).Assigned);
        Assert.Equal(Tuesday, runs[week.WarmUp].PlanDate);
        Assert.Equal(Thursday, runs[week.Easy].PlanDate);
        Assert.Null(runs[week.Extra].PlanDate);
        Assert.Equal(("lactate_threshold", "on_target"), (runs[week.WarmUp].Purpose, runs[week.WarmUp].Grade!.Verdict));
        Assert.Equal(("recovery", "on_target"), (runs[week.Extra].Purpose, runs[week.Extra].Grade!.Verdict)); // Its own guess.
        // The runs of a day share the session's grade, with the numbers behind it.
        Assert.Equal(runs[week.WarmUp].Grade, runs[week.Workout].Grade);
        Assert.Equal((2, 1200.0), (runs[week.Workout].Grade!.RunCount, runs[week.Workout].Grade!.TargetSeconds));

        Assert.Equal(new PlanLinkDto(plan, Tuesday, 1), workout.Plan);
        Assert.Equal((2, 1200.0, "on_target"), (workout.Grade!.RunCount, workout.Grade.TargetSeconds, workout.Grade.Verdict));
        Assert.False(workout.Summary.PurposeIsEstimated);
    }

    [Fact]
    public async Task SetPlanDay_MovesARun_AndTakesItOffAgain_KeepingTheDaysType()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);

        // Act
        var put = await SetDayAsync(editor, week.Extra, plan, Thursday);
        var onThursday = (await GetPlanAsync(editor, plan)).Runs.Single(r => r.Id == week.Extra);
        var off = await SetDayAsync(editor, week.Extra, null, null);
        var detail = (await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{week.Extra}", Json.Options))!;

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);
        Assert.Equal((Thursday, "general_aerobic"), (onThursday.PlanDate, onThursday.Purpose));
        Assert.Equal(HttpStatusCode.NoContent, off.StatusCode);
        Assert.Null(detail.Plan);
        Assert.Equal("general_aerobic", detail.Summary.Purpose);
    }

    [Fact]
    public async Task SetPlanDay_DatesOutsideThePlan_AreRefused()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);

        // Act
        var outside = await SetDayAsync(editor, week.Extra, plan, Monday.AddDays(-7));
        var half = await SetDayAsync(editor, week.Extra, plan, null);
        var guest = await (await factory.CreateClientAsync(RoleNames.Guest)).PutAsJsonAsync(
            $"{Activities}/{week.Extra}/plan-day", new { planId = plan, date = Thursday });

        // Assert
        Assert.Equal(
            [HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.Forbidden],
            new[] { outside.StatusCode, half.StatusCode, guest.StatusCode });
    }

    [Fact]
    public async Task SetPlanDay_ARestDay_TakesRuns_EachKeepingItsOwnPurposeAndGrade()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);

        // Act: Tuesday's warm-up and threshold run moved to Monday, a rest day.
        var warmUp = await SetDayAsync(editor, week.WarmUp, plan, Monday);
        var workout = await SetDayAsync(editor, week.Workout, plan, Monday);
        var runs = (await GetPlanAsync(editor, plan)).Runs.ToDictionary(r => r.Id);
        var detail = (await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{week.Workout}", Json.Options))!;

        // Assert: graded one by one on their own (guessed) purpose, not as one session.
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (warmUp.StatusCode, workout.StatusCode));
        Assert.Equal((Monday, "recovery", "on_target"), (runs[week.WarmUp].PlanDate, runs[week.WarmUp].Purpose, runs[week.WarmUp].Grade!.Verdict));
        Assert.Equal((Monday, "lactate_threshold"), (runs[week.Workout].PlanDate, runs[week.Workout].Purpose));
        Assert.Equal((1, true), (detail.Grade!.RunCount, detail.Summary.PurposeIsEstimated));
        Assert.Equal(new PlanLinkDto(plan, Monday, 1), detail.Plan);
    }

    [Fact]
    public async Task Visitors_SeeOnlyPublishedRuns_WithoutSuggestions()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);
        await editor.PutAsJsonAsync($"{Plans}/{plan}", new { name = "Spring", startDate = Monday, isPublished = true });
        await SetDayAsync(editor, week.Workout, plan, Tuesday);
        var anonymous = factory.CreateBrowserClient();

        // Act
        var runs = (await GetPlanAsync(anonymous, plan)).Runs;
        var json = await anonymous.GetStringAsync($"{Plans}/{plan}");

        // Assert: Thursday's run isn't published.
        Assert.Equal([week.WarmUp, week.Workout, week.Extra], runs.Select(r => r.Id));
        Assert.All(runs, r => Assert.Null(r.SuggestedDate));
        Assert.DoesNotContain("Secret", json);
    }

    [Fact]
    public async Task MovingTheStartDate_KeepsTheRunsOnTheirDays_AndDeletingThePlanKeepsTheRuns()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await CreatePlanAsync(editor);
        var week = await ArrangeWeekAsync(factory);
        await SetDayAsync(editor, week.Workout, plan, Tuesday);

        // Act
        await editor.PutAsJsonAsync($"{Plans}/{plan}", new { name = "Spring", startDate = Monday.AddDays(7), isPublished = false });
        var moved = (await GetPlanAsync(editor, plan)).Runs.Single(r => r.Id == week.Workout);
        await editor.DeleteAsync($"{Plans}/{plan}");
        var kept = await factory.WithDbAsync(db => db.Activities.AsNoTracking().SingleAsync(a => a.Id == week.Workout));

        // Assert: the run stays on the plan's Tuesday, a week later now.
        Assert.Equal(Tuesday.AddDays(7), moved.PlanDate);
        Assert.Equal((null, "lactate_threshold"), (kept.PlanDayId, kept.Purpose));
    }
}
