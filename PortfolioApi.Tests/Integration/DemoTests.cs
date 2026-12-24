using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The try-it demo (/api/demo): made-up data on the real services, for visitors who aren't signed in. What a visitor
/// does comes along with every request; nothing reaches the database.
/// </summary>
public class DemoTests : IClassFixture<PortfolioApiFactory>
{
    private readonly PortfolioApiFactory factory;
    private readonly HttpClient visitor;

    public DemoTests(PortfolioApiFactory factory)
    {
        this.factory = factory;
        visitor = factory.CreateBrowserClient();
    }

    private async Task<DemoStartDto> StartAsync() =>
        (await visitor.GetFromJsonAsync<DemoStartDto>("/api/demo", Json.Options))!;

    private async Task<TrainingPlanDto> PlanAsync(DemoStateDto state)
    {
        var response = await visitor.PostAsJsonAsync("/api/demo/plan", state);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.ReadAsync<TrainingPlanDto>();
    }

    [Fact]
    public async Task Plan_ForAVisitor_IsFinished_WithEveryKindOfGrade_SuggestionsAndAScore()
    {
        // Act
        var start = await StartAsync();
        var plan = await PlanAsync(start.State);

        // Assert: the editor's view of a made-up plan, its sessions included.
        Assert.Equal("Half marathon (demo)", plan.Summary.Name);
        Assert.All(plan.Days.Where(d => d.RunType != "rest"), d => Assert.NotNull(d.Session));
        var verdicts = plan.Runs.Select(r => r.Grade?.Verdict).ToHashSet();
        Assert.Superset(new HashSet<string?> { "on_target", "partly", "off_target", "not_judged" }, verdicts);
        Assert.Equal(2, plan.Runs.Count(r => r.SuggestedDate is not null));
        Assert.NotNull(plan.Summary.Score?.Score);
        Assert.Equal(["illness"], plan.Summary.Score!.Tags);
        Assert.Single(plan.Events);
        Assert.Equal(4, start.Samples.Count);
    }

    [Fact]
    public async Task Moves_AreGradedOnTheirNewDay_AndForgottenOnTheNextRequest_NothingIsStored()
    {
        // Arrange: the run that waits for Thursday 2026-09-24.
        var start = await StartAsync();
        var waiting = (await PlanAsync(start.State)).Runs.First(r => r.SuggestedDate is not null);

        // Act: on its day, and then onto a rest day.
        var onDay = await PlanAsync(start.State with { Moves = [new DemoMoveDto(waiting.Id, waiting.SuggestedDate)] });
        var onRestDay = await PlanAsync(start.State with
        {
            Moves = [new DemoMoveDto(waiting.Id, waiting.SuggestedDate), new DemoMoveDto(waiting.Id, new DateOnly(2026, 9, 25))]
        });
        var again = await PlanAsync(start.State);

        // Assert
        var run = onDay.Runs.Single(r => r.Id == waiting.Id);
        Assert.Equal(waiting.SuggestedDate, run.PlanDate);
        Assert.Equal("general_aerobic", run.Purpose);
        Assert.Equal(new DateOnly(2026, 9, 25), onRestDay.Runs.Single(r => r.Id == waiting.Id).PlanDate);
        Assert.Null(again.Runs.Single(r => r.Id == waiting.Id).PlanDate);
        Assert.True(onDay.Summary.Score!.DoneKm > again.Summary.Score!.DoneKm);
        Assert.Equal(0, await factory.WithDbAsync(db => db.Activities.CountAsync()));
        Assert.Equal(0, await factory.WithDbAsync(db => db.TrainingPlans.CountAsync()));
    }

    [Fact]
    public async Task Events_AreTagsOnTheScore_AndAreCheckedLikeTheRealOnes()
    {
        // Arrange
        var start = await StartAsync();
        var holiday = new SaveTrainingEventDto("holiday", new DateOnly(2026, 9, 26), null, "Beach", true);
        var backwards = new SaveTrainingEventDto("holiday", new DateOnly(2026, 9, 26), new DateOnly(2026, 9, 20), null, true);

        // Act
        var plan = await PlanAsync(start.State with { Events = [.. start.State.Events!, holiday] });
        var refused = await visitor.PostAsJsonAsync("/api/demo/plan", start.State with { Events = [backwards] });

        // Assert
        Assert.Equal(["illness", "holiday"], plan.Summary.Score!.Tags);
        Assert.Equal(2, plan.Events.Count);
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
    }

    [Fact]
    public async Task Upload_StoresInTheCopyOnly_ThenTheRunWaitsForItsDay_TwiceIsADuplicate()
    {
        // Arrange
        var start = await StartAsync();
        var recovery = start.Samples[0];

        // Act
        var first = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, recovery));
        var withUpload = start.State with { Uploads = [recovery] };
        var twice = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(withUpload, recovery));
        var plan = await PlanAsync(withUpload);
        var race = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "2026-10-04-race.fit"));
        var cutOff = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "2026-10-02-cut-off.fit"));
        var unknown = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "mine.fit"));

        // Assert
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var uploaded = await first.ReadAsync<ActivityUploadDto>();
        Assert.True(uploaded.HasRoute);
        Assert.Equal(HttpStatusCode.Conflict, twice.StatusCode);
        Assert.Equal(new DateOnly(2026, 9, 30), plan.Runs.Single(r => r.Id == uploaded.Id).SuggestedDate);
        Assert.Equal(HttpStatusCode.Conflict, race.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, cutOff.StatusCode);
        Assert.Contains("checksum", (await cutOff.Content.ReadAsStringAsync()));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(0, await factory.WithDbAsync(db => db.Activities.CountAsync()));
    }

    [Fact]
    public async Task Run_HasItsGradeRecordsAndMeasurements()
    {
        // Arrange: the race, the last run.
        var start = await StartAsync();
        var race = (await PlanAsync(start.State)).Runs.Last();

        // Act
        var detail = await visitor.PostAsJsonAsync($"/api/demo/runs/{race.Id}", start.State);
        var streams = await visitor.PostAsJsonAsync($"/api/demo/runs/{race.Id}/streams", start.State);
        var missing = await visitor.PostAsJsonAsync("/api/demo/runs/9999", start.State);

        // Assert
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        var run = await detail.ReadAsync<ActivityDetailDto>();
        Assert.Equal("race", run.Summary.Purpose);
        Assert.Contains(run.BestEfforts, b => b.DistanceM == 21097 && b.IsRecord);
        Assert.Equal(HttpStatusCode.OK, streams.StatusCode);
        Assert.Contains("\"heartRate\"", await streams.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    [Fact]
    public async Task Runs_ListTheDemoRuns_WithTheVisitorsUploads_AndPlans_ListTheDemoPlanWithItsScore()
    {
        // Arrange
        var start = await StartAsync();
        var uploaded = start.State with { Uploads = ["2026-09-30-recovery.fit"] };

        // Act
        var before = await visitor.PostAsJsonAsync("/api/demo/runs?take=5", start.State);
        var after = await visitor.PostAsJsonAsync("/api/demo/runs?sport=running", uploaded);
        var plans = await visitor.PostAsJsonAsync("/api/demo/plans", start.State);

        // Assert
        var first = await before.ReadAsync<ActivityListDto>();
        Assert.Equal(18, first.TotalCount);
        Assert.Equal(5, first.Items.Count);
        Assert.Equal(19, (await after.ReadAsync<ActivityListDto>()).TotalCount);
        var plan = Assert.Single(await plans.ReadAsync<List<TrainingPlanSummaryDto>>());
        Assert.Equal("Half marathon (demo)", plan.Name);
        Assert.NotNull(plan.Score?.Score);
    }
}
