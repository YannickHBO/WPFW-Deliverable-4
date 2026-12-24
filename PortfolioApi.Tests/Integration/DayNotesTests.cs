using System.Net;
using System.Net.Http.Json;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>My own note per plan day (PUT /api/plans/{id}/days/{date}/note): private, so visitors never get it.</summary>
public class DayNotesTests
{
    private static readonly DateOnly Monday = PlanRunsTests.Monday;

    private static string NoteUrl(int plan, DateOnly date) => $"/api/plans/{plan}/days/{date:yyyy-MM-dd}/note";

    private static async Task<TrainingPlanDto> GetPlanAsync(HttpClient client, int id) =>
        (await client.GetFromJsonAsync<TrainingPlanDto>($"/api/plans/{id}", Json.Options))!;

    [Fact]
    public async Task Note_IsSavedTrimmed_OnlyEditorsGetIt_EmptyRemovesIt()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var visitor = factory.CreateBrowserClient();
        var plan = await PlanRunsTests.CreatePlanAsync(editor);
        await editor.PutAsJsonAsync($"/api/plans/{plan}", new { name = "Spring", startDate = Monday, isPublished = true });
        var tuesday = Monday.AddDays(1);

        // Act
        var saved = await editor.PutAsJsonAsync(NoteUrl(plan, tuesday), new { note = "  Legs heavy.  " });
        var editorView = await GetPlanAsync(editor, plan);
        var visitorView = await GetPlanAsync(visitor, plan);
        var cleared = await editor.PutAsJsonAsync(NoteUrl(plan, tuesday), new { note = " " });
        var afterClearing = await GetPlanAsync(editor, plan);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, saved.StatusCode);
        Assert.Equal("Legs heavy.", editorView.Days.Single(d => d.Date == tuesday).Note);
        Assert.All(visitorView.Days, d => Assert.Null(d.Note));
        Assert.Equal(HttpStatusCode.NoContent, cleared.StatusCode);
        Assert.Null(afterClearing.Days.Single(d => d.Date == tuesday).Note);
    }

    [Fact]
    public async Task Note_OutsideThePlan_TooLong_OrNotAnEditor_IsRefused()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var guest = await factory.CreateClientAsync(RoleNames.Guest);
        var anonymous = factory.CreateBrowserClient();
        var plan = await PlanRunsTests.CreatePlanAsync(editor);

        // Act
        var outside = await editor.PutAsJsonAsync(NoteUrl(plan, Monday.AddDays(-1)), new { note = "Before the plan" });
        var noPlan = await editor.PutAsJsonAsync(NoteUrl(9999, Monday), new { note = "No plan" });
        var tooLong = await editor.PutAsJsonAsync(NoteUrl(plan, Monday), new { note = new string('x', 501) });
        var asGuest = await guest.PutAsJsonAsync(NoteUrl(plan, Monday), new { note = "Guest" });
        var asNobody = await anonymous.PutAsJsonAsync(NoteUrl(plan, Monday), new { note = "Nobody" });

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, outside.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, noPlan.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, asGuest.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, asNobody.StatusCode);
    }

    [Fact]
    public async Task Demo_StartsWithNotes_AndTakesTheVisitorsOwn()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var visitor = factory.CreateBrowserClient();
        var start = (await visitor.GetFromJsonAsync<DemoStartDto>("/api/demo", Json.Options))!;
        var monday = new DateOnly(2026, 9, 7);

        // Act
        var response = await visitor.PostAsJsonAsync("/api/demo/plan",
            start.State with { Notes = [.. start.State.Notes!, new DemoNoteDto(monday, "Easy start")] });
        var plan = await response.ReadAsync<TrainingPlanDto>();

        // Assert
        Assert.Equal(2, start.State.Notes!.Count);
        Assert.Equal(3, plan.Days.Count(d => d.Note is not null));
        Assert.Equal("Easy start", plan.Days.Single(d => d.Date == monday).Note);
    }
}
