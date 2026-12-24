using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Training plans on the calendar: editors import and publish them, visitors only see the run type per day. The plan
/// here is made up: the real one is a book's and never goes into the repository.
/// </summary>
public class TrainingPlansTests
{
    private const string Plans = "/api/plans";
    private static readonly DateOnly Monday = new(2026, 2, 23);

    private static object Line(string week, string day, string type, string? session = null, double? kmMin = null,
        double? kmMax = null, string? block = null) =>
        new { week, day, type, session, kmMin, kmMax, block };

    /// <summary>Week 2, week 1 and the race week, a few days each, deliberately out of order.</summary>
    private static object[] Lines() =>
    [
        Line("race", "Sun", "race", "Secret race text", 42.2, 42.2),
        Line("2", "Mon", "rest", "Secret rest text"),
        Line("2", "Tue", "lactate_threshold", "Secret threshold text", 12, 14),
        Line("1", "Sun", "long", "Secret long text", 25, 28),
        Line("2", "Sun", "general_aerobic", "Secret easy text", 10, 12)
    ];

    private static async Task<TrainingPlanSummaryDto> CreateAsync(HttpClient editor, object? body = null)
    {
        var response = await editor.PostAsJsonAsync(Plans, body ?? new { name = "Spring", startDate = Monday, days = Lines() });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.ReadAsync<TrainingPlanSummaryDto>();
    }

    private static Task<HttpResponseMessage> PublishAsync(HttpClient editor, int id, DateOnly? start = null) =>
        editor.PutAsJsonAsync($"{Plans}/{id}", new { name = "Spring", startDate = start ?? Monday, isPublished = true });

    [Fact]
    public async Task Create_LaysTheWeeksOnTheCalendar_CountingDownToTheRace()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var summary = await CreateAsync(editor);
        var plan = (await editor.GetFromJsonAsync<TrainingPlanDto>($"{Plans}/{summary.Id}", Json.Options))!;

        // Assert: week 2 starts on the start date, the race is on the Sunday of the third week.
        Assert.Equal((3, new DateOnly(2026, 3, 15), false), (summary.WeekCount, summary.EndDate, summary.IsPublished));
        Assert.Equal(
            [(new DateOnly(2026, 2, 23), 2, "rest"), (new DateOnly(2026, 2, 24), 2, "lactate_threshold"),
             (new DateOnly(2026, 3, 1), 2, "general_aerobic"), (new DateOnly(2026, 3, 8), 1, "long"),
             (new DateOnly(2026, 3, 15), 0, "race")],
            plan.Days.Select(d => (d.Date, d.Week, d.RunType)));
        Assert.Equal(("Secret threshold text", 12.0, 14.0), (plan.Days[1].Session, plan.Days[1].KmMin, plan.Days[1].KmMax));
    }

    [Fact]
    public async Task Visitors_SeeOnlyPublishedPlans_AndNeverTheSessionsOrDistances()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = (await CreateAsync(editor)).Id;
        var anonymous = factory.CreateBrowserClient();

        // Act
        var beforeList = await anonymous.GetFromJsonAsync<List<TrainingPlanSummaryDto>>(Plans, Json.Options);
        var before = await anonymous.GetAsync($"{Plans}/{id}");
        await PublishAsync(editor, id);
        var afterList = await anonymous.GetFromJsonAsync<List<TrainingPlanSummaryDto>>(Plans, Json.Options);
        var after = await anonymous.GetStringAsync($"{Plans}/{id}");

        // Assert
        Assert.Empty(beforeList!);
        Assert.Equal(HttpStatusCode.NotFound, before.StatusCode);
        Assert.Single(afterList!);
        Assert.Contains("lactate_threshold", after);
        Assert.DoesNotContain("Secret", after);
        var shown = System.Text.Json.JsonSerializer.Deserialize<TrainingPlanDto>(after, Json.Options)!;
        Assert.All(shown.Days, d => Assert.Equal((null, null, null), (d.Session, d.KmMin, d.KmMax)));
        // The grades' reference: every band, with max 184 and rest 49 (races have none).
        var bands = Assert.Single(shown.BandSets).Bands;
        Assert.Contains(new HeartRateBandDto("recovery", null, 138), bands);
        Assert.Contains(new HeartRateBandDto("lactate_threshold", 153, 166), bands);
        Assert.DoesNotContain(bands, b => b.RunType == "race");
    }

    [Fact]
    public async Task Update_NewStartDate_MovesTheWholePlan()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = (await CreateAsync(editor)).Id;

        // Act
        var moved = await PublishAsync(editor, id, Monday.AddDays(7));
        var plan = (await editor.GetFromJsonAsync<TrainingPlanDto>($"{Plans}/{id}", Json.Options))!;

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, moved.StatusCode);
        Assert.Equal((new DateOnly(2026, 3, 2), new DateOnly(2026, 3, 22)), (plan.Days[0].Date, plan.Summary.EndDate));
        Assert.True(plan.Summary.IsPublished);
    }

    [Fact]
    public async Task Create_NotAMondayOrABadFile_Returns400WithTheReason()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var tuesday = await editor.PostAsJsonAsync(Plans, new { name = "Spring", startDate = Monday.AddDays(1), days = Lines() });
        var badLines = await editor.PostAsJsonAsync(Plans, new
        {
            name = "Spring",
            startDate = Monday,
            days = new[]
            {
                Line("2", "Mon", "fartlek"), Line("0", "Tue", "rest"), Line("2", "Fun", "rest"),
                Line("1", "Sun", "long", kmMin: 30, kmMax: 20), Line("2", "Wed", "rest"), Line("2", "Wed", "recovery")
            }
        });
        var problems = string.Join('\n', (await badLines.Content.ReadFromJsonAsync<Microsoft.AspNetCore.Mvc.ValidationProblemDetails>())!
            .Errors.SelectMany(e => e.Value));

        // Assert
        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest), (tuesday.StatusCode, badLines.StatusCode));
        Assert.Contains("Monday", await tuesday.Content.ReadAsStringAsync());
        Assert.Contains("\"fartlek\" is no run type", problems);
        Assert.Contains("Line 2: the week", problems);
        Assert.Contains("Line 3: the day", problems);
        Assert.Contains("Line 4: the shortest distance", problems);
        Assert.Contains("Week 2 Wed is in the file more than once", problems);
        Assert.Equal(0, await factory.WithDbAsync(db => db.TrainingPlans.CountAsync()));
    }

    [Fact]
    public async Task Delete_RemovesThePlanWithItsDays()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = (await CreateAsync(editor)).Id;

        // Act
        var deleted = await editor.DeleteAsync($"{Plans}/{id}");
        var again = await editor.DeleteAsync($"{Plans}/{id}");

        // Assert
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound), (deleted.StatusCode, again.StatusCode));
        Assert.Equal((0, 0), await factory.WithDbAsync(async db => (await db.TrainingPlans.CountAsync(), await db.PlanDays.CountAsync())));
    }

    [Fact]
    public async Task CreateUpdateDelete_Anonymous_Return401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = (await CreateAsync(editor)).Id;
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        foreach (var (client, expected) in new[] { (anonymous, HttpStatusCode.Unauthorized), (guest, HttpStatusCode.Forbidden) })
        {
            // Act
            var create = await client.PostAsJsonAsync(Plans, new { name = "Mine", startDate = Monday, days = Lines() });
            var update = await PublishAsync(client, id);
            var delete = await client.DeleteAsync($"{Plans}/{id}");

            // Assert
            Assert.Equal((expected, expected, expected), (create.StatusCode, update.StatusCode, delete.StatusCode));
        }
        Assert.Equal((1, false), await factory.WithDbAsync(async db =>
            (await db.TrainingPlans.CountAsync(), await db.TrainingPlans.AnyAsync(p => p.IsPublished))));
    }

    // ---------- Blocks ----------

    private static async Task<string> ProblemsAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        return string.Join('\n', (await response.Content.ReadFromJsonAsync<Microsoft.AspNetCore.Mvc.ValidationProblemDetails>())!
            .Errors.SelectMany(e => e.Value));
    }

    [Fact]
    public async Task Blocks_GoToEveryDay_AndVisitorsSeeThem()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = (await CreateAsync(editor, new
        {
            name = "Spring",
            startDate = Monday,
            days = new[]
            {
                Line("2", "Tue", "lactate_threshold", block: "Build"), Line("2", "Sun", "long", block: " Build "),
                Line("1", "Sun", "long", block: "Taper"), Line("race", "Sun", "race", block: "Taper")
            }
        })).Id;
        await PublishAsync(editor, id);
        var anonymous = factory.CreateBrowserClient();

        // Act
        var plan = (await anonymous.GetFromJsonAsync<TrainingPlanDto>($"{Plans}/{id}", Json.Options))!;

        // Assert
        Assert.Equal(["Build", "Build", "Taper", "Taper"], plan.Days.Select(d => d.Block));
    }

    [Fact]
    public async Task Blocks_EveryWeekInOne_AndEveryBlockInOnePiece()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        object Plan(params object[] days) => new { name = "Spring", startDate = Monday, days };

        // Act
        var missing = await ProblemsAsync(await editor.PostAsJsonAsync(Plans,
            Plan(Line("2", "Tue", "recovery", block: "Build"), Line("1", "Tue", "recovery"))));
        var twoInAWeek = await ProblemsAsync(await editor.PostAsJsonAsync(Plans,
            Plan(Line("2", "Tue", "recovery", block: "Build"), Line("2", "Wed", "recovery", block: "Peak"))));
        var split = await ProblemsAsync(await editor.PostAsJsonAsync(Plans,
            Plan(Line("3", "Tue", "recovery", block: "Build"), Line("2", "Tue", "recovery", block: "Peak"),
                Line("1", "Tue", "recovery", block: "Build"))));

        // Assert
        Assert.Contains("Week 1 has no block.", missing);
        Assert.Contains("Week 2 is in more than one block.", twoInAWeek);
        Assert.Contains("The block \"Build\" is split up.", split);
    }
}
