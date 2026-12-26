using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Demo;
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
    public async Task Start_ReportsHowFarTheDemoIsBuilt_UntilItIsReady()
    {
        // Act
        var first = await StartAsync();
        var ready = first;
        for (var tries = 0; ready.Built < ready.Steps && tries < 300; tries++)
        {
            await Task.Delay(100);
            ready = await StartAsync();
        }

        // Assert
        Assert.Equal(DemoService.BuildSteps, first.Steps);
        Assert.InRange(first.Built, 0, first.Steps);
        Assert.Equal(ready.Steps, ready.Built);
    }

    [Fact]
    public async Task Requests_NeedNoCsrfToken_TheyChangeNothing()
    {
        // Arrange
        using var plain = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        var start = (await plain.GetFromJsonAsync<DemoStartDto>("/api/demo", Json.Options))!;

        // Act
        var response = await plain.PostAsJsonAsync("/api/demo/plan", start.State);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Uploads_CountTheSameInAnyOrder_AlsoPastTheSnapshotsKept()
    {
        // Arrange
        var start = await StartAsync();
        string[] newRuns = ["2026-09-29-rehearsal.fit", "2026-09-30-recovery.fit", "2026-10-01-treadmill.fit",
            "2026-10-04-half-marathon.fit"];
        // Every order of three of them, and the file that is cut off: far more upload lists than the snapshots kept.
        var orders = (from a in newRuns
                      from b in newRuns
                      from c in newRuns
                      where a != b && b != c && a != c
                      select new List<string> { a, b, c, "2026-10-02-cut-off.fit" }).ToList();

        // Act
        var counts = new List<int>();
        foreach (var order in orders)
        {
            var response = await visitor.PostAsJsonAsync("/api/demo/runs?take=1", start.State with { Uploads = order });
            counts.Add((await response.ReadAsync<ActivityListDto>()).TotalCount);
        }

        // Assert
        Assert.True(orders.Count > DemoService.MaxSnapshots);
        Assert.All(counts, count => Assert.Equal(25, count));
    }

    [Fact]
    public async Task Plan_ForAVisitor_IsFinished_WithEveryKindOfGrade_SuggestionsAndAScore()
    {
        // Act
        var start = await StartAsync();
        var plan = await PlanAsync(start.State);

        // Assert: the editor's view of a made-up plan, its sessions included.
        Assert.Equal("4 weeks to a half marathon", plan.Summary.Name);
        Assert.All(plan.Days.Where(d => d.RunType != "rest"), d => Assert.NotNull(d.Session));
        var verdicts = plan.Runs.Select(r => r.Grade?.Verdict).ToHashSet();
        Assert.Superset(new HashSet<string?> { "on_target", "partly", "off_target", "not_judged" }, verdicts);
        Assert.Equal(16, plan.Runs.Count);
        Assert.DoesNotContain(plan.Runs, r => r.SuggestedDate is not null);
        Assert.NotNull(plan.Summary.Score?.Score);
        Assert.Equal(["illness"], plan.Summary.Score!.Tags);
        Assert.Single(plan.Events);
        Assert.Equal(6, start.Samples.Count);
    }

    [Fact]
    public async Task Moves_AreGradedOnTheirNewDay_AndForgottenOnTheNextRequest_NothingIsStored()
    {
        // Arrange: the easy run on Thursday 2026-09-24.
        var start = await StartAsync();
        var thursday = new DateOnly(2026, 9, 24);
        var easy = (await PlanAsync(start.State)).Runs.Single(r => r.Date == thursday);

        // Act: off its day, and then onto the rest day after it.
        var offDay = await PlanAsync(start.State with { Moves = [new DemoMoveDto(easy.Id, null)] });
        var onRestDay = await PlanAsync(start.State with
        {
            Moves = [new DemoMoveDto(easy.Id, null), new DemoMoveDto(easy.Id, new DateOnly(2026, 9, 25))]
        });
        var again = await PlanAsync(start.State);

        // Assert
        var waiting = offDay.Runs.Single(r => r.Id == easy.Id);
        Assert.Null(waiting.PlanDate);
        Assert.Equal(thursday, waiting.SuggestedDate);
        Assert.Equal(new DateOnly(2026, 9, 25), onRestDay.Runs.Single(r => r.Id == easy.Id).PlanDate);
        Assert.Equal(thursday, again.Runs.Single(r => r.Id == easy.Id).PlanDate);
        Assert.True(again.Summary.Score!.DoneKm > offDay.Summary.Score!.DoneKm);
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
    public async Task Upload_TheLastWeek_WaitsForItsDays_AndAssigningItRaisesTheScore_NothingIsStored()
    {
        // Arrange
        var start = await StartAsync();
        string[] lastWeek = ["2026-09-29-rehearsal.fit", "2026-09-30-recovery.fit", "2026-10-01-treadmill.fit",
            "2026-10-04-half-marathon.fit"];

        // Act
        var first = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, lastWeek[1]));
        var withUploads = start.State with { Uploads = [.. lastWeek] };
        var twice = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(withUploads, lastWeek[1]));
        var duplicate = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "2026-09-27-mid-long.fit"));
        var cutOff = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "2026-10-02-cut-off.fit"));
        var unknown = await visitor.PostAsJsonAsync("/api/demo/upload", new DemoUploadDto(start.State, "mine.fit"));
        var waiting = await PlanAsync(withUploads);
        var assigned = await PlanAsync(withUploads with
        {
            Moves = [.. waiting.Runs.Where(r => r.SuggestedDate is not null).Select(r => new DemoMoveDto(r.Id, r.SuggestedDate))]
        });
        var before = await PlanAsync(start.State);

        // Assert
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.True((await first.ReadAsync<ActivityUploadDto>()).HasRoute);
        Assert.Equal(HttpStatusCode.Conflict, twice.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, cutOff.StatusCode);
        Assert.Contains("checksum", await cutOff.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(4, waiting.Runs.Count(r => r.SuggestedDate is not null));
        Assert.DoesNotContain(assigned.Runs, r => r.PlanDate is null);
        Assert.True(assigned.Summary.Score!.Score > before.Summary.Score!.Score);
        Assert.Equal(0, await factory.WithDbAsync(db => db.Activities.CountAsync()));
    }

    [Fact]
    public async Task Run_HasItsGradeRecordsAndMeasurements()
    {
        // Arrange: the uploaded race, put on race day (until then its type is only an estimate).
        var start = await StartAsync();
        var uploaded = start.State with { Uploads = ["2026-10-04-half-marathon.fit"] };
        var race = (await PlanAsync(uploaded)).Runs.Last();
        var state = uploaded with { Moves = [new DemoMoveDto(race.Id, new DateOnly(2026, 10, 4))] };

        // Act
        var detail = await visitor.PostAsJsonAsync($"/api/demo/runs/{race.Id}", state);
        var streams = await visitor.PostAsJsonAsync($"/api/demo/runs/{race.Id}/streams", state);
        var missing = await visitor.PostAsJsonAsync("/api/demo/runs/9999", state);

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
    public async Task Runs_ListTheDemoRuns_WithTheVisitorsUploads_AndPlans_ListTheDemoPlanAboveAWorseEarlierOne()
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
        Assert.Equal(22, first.TotalCount);
        Assert.Equal(5, first.Items.Count);
        Assert.Equal(23, (await after.ReadAsync<ActivityListDto>()).TotalCount);
        var list = await plans.ReadAsync<List<TrainingPlanSummaryDto>>();
        Assert.Equal(["4 weeks to a half marathon", "4 weeks to a 10K"], list.Select(p => p.Name));
        Assert.True(list[0].Score!.Score > list[1].Score!.Score);
        Assert.Equal(["injury"], list[1].Score!.Tags);
    }
}
