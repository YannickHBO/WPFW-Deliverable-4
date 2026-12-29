using System.Net;
using System.Net.Http.Json;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Events on the training calendar (/api/events) and the score of a finished plan. The plan is PlanRunsTests' made-up
/// one: week 1 from Monday 2026-02-23, then race week.
/// </summary>
public class TrainingEventsTests
{
    private const string Events = "/api/events";
    private static readonly DateOnly Monday = PlanRunsTests.Monday;

    private static async Task<TrainingPlanDto> GetPlanAsync(HttpClient client, int id) =>
        (await client.GetFromJsonAsync<TrainingPlanDto>($"/api/plans/{id}", Json.Options))!;

    [Fact]
    public async Task Event_CreateUpdateDelete_PlanShowsIt_VisitorsOnlyPublished_WithoutTheNote()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var visitor = factory.CreateBrowserClient();
        var plan = await PlanRunsTests.CreatePlanAsync(editor);
        await editor.PutAsJsonAsync($"/api/plans/{plan}", new { name = "Spring", startDate = Monday, isPublished = true });

        // Act: a private holiday, then published; a one-day event long after the plan.
        var created = await editor.PostAsJsonAsync(Events,
            new { kind = "holiday", from = Monday.AddDays(1), to = Monday.AddDays(3), note = "Alps", isPublished = false });
        var holiday = await created.ReadAsync<TrainingEventDto>();
        var visitorBefore = await GetPlanAsync(visitor, plan);
        var updated = await editor.PutAsJsonAsync($"{Events}/{holiday.Id}",
            new { kind = "holiday", from = Monday.AddDays(1), to = Monday.AddDays(4), note = "Alps", isPublished = true });
        await editor.PostAsJsonAsync(Events, new { kind = "injury", from = Monday.AddDays(100), isPublished = true });
        var editorView = await GetPlanAsync(editor, plan);
        var visitorAfter = await GetPlanAsync(visitor, plan);
        var deleted = await editor.DeleteAsync($"{Events}/{holiday.Id}");
        var again = await editor.DeleteAsync($"{Events}/{holiday.Id}");

        // Assert
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Empty(visitorBefore.Events);
        Assert.Equal(HttpStatusCode.NoContent, updated.StatusCode);
        Assert.Equal(new TrainingEventDto(holiday.Id, "holiday", null, Monday.AddDays(1), Monday.AddDays(4), "Alps", true),
            Assert.Single(editorView.Events));
        Assert.Null(Assert.Single(visitorAfter.Events).Note);
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound), (deleted.StatusCode, again.StatusCode));
        Assert.Empty((await GetPlanAsync(editor, plan)).Events);
    }

    [Fact]
    public async Task Event_WithoutAnEnd_IsOneDay()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await editor.PostAsJsonAsync(Events, new { kind = "injury", from = Monday, isPublished = false });

        // Assert
        var injury = await response.ReadAsync<TrainingEventDto>();
        Assert.Equal((Monday, Monday, (string?)null, (string?)null), (injury.From, injury.To, injury.Note, injury.InjuryType));
    }

    [Fact]
    public async Task Injury_IsAlwaysOneDay_AHolidayKeepsItsEnd()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act: both sent with an end three days later.
        var injury = await (await editor.PostAsJsonAsync(Events,
            new { kind = "injury", from = Monday, to = Monday.AddDays(3), isPublished = false })).ReadAsync<TrainingEventDto>();
        var holiday = await (await editor.PostAsJsonAsync(Events,
            new { kind = "holiday", from = Monday, to = Monday.AddDays(3), isPublished = false })).ReadAsync<TrainingEventDto>();

        // Assert
        Assert.Equal((Monday, Monday.AddDays(3)), (injury.To, holiday.To));
    }

    [Fact]
    public async Task Event_InjuryType_IsKeptAndChanged_AndRefusedOnAnotherKindOrWhenUnknown()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var plan = await PlanRunsTests.CreatePlanAsync(editor);

        // Act: a tendon injury, changed to a sprain; a holiday with a type; an injury with an unknown type.
        var created = await editor.PostAsJsonAsync(Events,
            new { kind = "injury", injuryType = "tendon", from = Monday.AddDays(2), isPublished = true });
        var injury = await created.ReadAsync<TrainingEventDto>();
        var updated = await editor.PutAsJsonAsync($"{Events}/{injury.Id}",
            new { kind = "injury", injuryType = "sprain", from = Monday.AddDays(2), isPublished = true });
        var holiday = await editor.PostAsJsonAsync(Events,
            new { kind = "holiday", injuryType = "tendon", from = Monday, isPublished = true });
        var unknown = await editor.PostAsJsonAsync(Events,
            new { kind = "injury", injuryType = "knee", from = Monday, isPublished = true });

        // Assert
        Assert.Equal("tendon", injury.InjuryType);
        Assert.Equal(HttpStatusCode.NoContent, updated.StatusCode);
        Assert.Equal("sprain", Assert.Single((await GetPlanAsync(editor, plan)).Events).InjuryType);
        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest), (holiday.StatusCode, unknown.StatusCode));
    }

    [Theory]
    [InlineData("party", "2026-03-01", "2026-03-02")]   // Unknown kind.
    [InlineData("illness", "2026-03-02", "2026-03-01")] // Ends before it starts.
    [InlineData("holiday", "2026-01-01", "2027-01-02")] // Longer than a year.
    public async Task Event_Invalid_IsRefused(string kind, string from, string to)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await editor.PostAsJsonAsync(Events, new { kind, from, to, isPublished = false });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Events_OnlyEditorsChangeThem()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);
        var body = new { kind = "holiday", from = Monday, isPublished = true };

        // Act
        var responses = new[]
        {
            await anonymous.PostAsJsonAsync(Events, body),
            await guest.PostAsJsonAsync(Events, body),
            await guest.PutAsJsonAsync($"{Events}/1", body),
            await guest.DeleteAsync($"{Events}/1")
        };

        // Assert
        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden],
            responses.Select(r => r.StatusCode));
    }

    [Fact]
    public async Task FinishedPlan_HasAScore_VisitorsGetTheSame_WithOnlyPublishedEventsAsTags_UnfinishedPlansHaveNone()
    {
        // Arrange: Tuesday's threshold session (9.6 km, on target) and Thursday's easy run (12 km, counts as 9, on
        // target, not published); the long run and the race missed, because of an injury on Saturday. A holiday that
        // isn't published.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var visitor = factory.CreateBrowserClient();
        var plan = await PlanRunsTests.CreatePlanAsync(editor);
        await editor.PutAsJsonAsync($"/api/plans/{plan}", new { name = "Spring", startDate = Monday, isPublished = true });
        await factory.WithDbAsync(async db =>
        {
            db.Activities.AddRange(
                PlanRunsTests.Run(Monday.AddDays(1), 7, true, (15, 125)),
                PlanRunsTests.Run(Monday.AddDays(1), 8, true, (25, 160)),
                PlanRunsTests.Run(Monday.AddDays(3), 7, false, (50, 140)));
            return await db.SaveChangesAsync();
        });
        await editor.PostAsync($"/api/plans/{plan}/accept-suggestions", null);
        await editor.PostAsJsonAsync(Events, new { kind = "injury", from = Monday.AddDays(5), isPublished = true });
        await editor.PostAsJsonAsync(Events, new { kind = "other", from = Monday.AddDays(2), isPublished = true });
        await editor.PostAsJsonAsync(Events, new { kind = "holiday", from = Monday.AddDays(6), isPublished = false });

        // A plan that hasn't started yet.
        var today = DateOnly.FromDateTime(DateTime.Now);
        var nextMonday = today.AddDays(7 - ((int)today.DayOfWeek + 6) % 7);
        var future = await editor.PostAsJsonAsync("/api/plans", new
        {
            name = "Later", startDate = nextMonday,
            days = new[] { new { week = "1", day = "Tue", type = "general_aerobic", kmMin = 8, kmMax = 10 } }
        });
        var futureId = (await future.ReadAsync<TrainingPlanSummaryDto>()).Id;

        // Act
        var score = (await GetPlanAsync(editor, plan)).Summary.Score;
        var list = (await editor.GetFromJsonAsync<List<TrainingPlanSummaryDto>>("/api/plans", Json.Options))!;
        var shown = (await GetPlanAsync(visitor, plan)).Summary.Score;
        var visitorList = (await visitor.GetFromJsonAsync<List<TrainingPlanSummaryDto>>("/api/plans", Json.Options))!;

        // Assert: 18.6 of 87.7 km (21%), both graded sessions on target.
        Assert.NotNull(score);
        Assert.Equal((87.7, 18.6, 21), (score.PlannedKm, score.DoneKm, score.DistancePercent));
        Assert.Equal((2, 2, 100, 21), (score.Graded, score.OnTarget, score.OnTargetPercent, score.Score));
        Assert.Equal(["injury", "holiday"], score.Tags);
        Assert.Equal(score.Score, list.Single(p => p.Id == plan).Score!.Score);
        Assert.Null(list.Single(p => p.Id == futureId).Score);
        // Visitors: the same score, also from the unpublished run; only the published injury as a tag.
        Assert.NotNull(shown);
        Assert.Equal((18.6, 21), (shown.DoneKm, shown.Score));
        Assert.Equal(["injury"], shown.Tags);
        Assert.Equal(["injury"], Assert.Single(visitorList).Score!.Tags);
    }
}
