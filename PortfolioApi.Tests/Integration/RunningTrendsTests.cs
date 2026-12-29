using System.Net;
using System.Net.Http.Json;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>The public running page's trends (/api/running/trends): totals of all runs, published or not.</summary>
public class RunningTrendsTests
{
    private const string Trends = "/api/running/trends";

    /// <summary>An easy treadmill run of 30 minutes at 140 bpm: 6 km, so 5:00 per km at the reference heart rate.</summary>
    private static Activity Treadmill(DateOnly date)
    {
        var run = PlanRunsTests.Run(date, 7, published: false, (30, 140));
        run.IsIndoor = true;
        run.CorrectedDistanceM = 6000;
        return run;
    }

    [Fact]
    public async Task Get_Anonymous_TotalsOfAllRuns_PublishedOrNot()
    {
        // Arrange: an unpublished outdoor run (30 minutes at 4 m/s: 7.2 km), a treadmill run, and a hike.
        using var factory = new PortfolioApiFactory();
        var monday = new DateOnly(2026, 6, 1);
        var hike = PlanRunsTests.Run(monday, 9, published: true, (60, 120));
        hike.Sport = "hiking";
        await factory.WithDbAsync(async db =>
        {
            db.Activities.AddRange(PlanRunsTests.Run(monday, 7, published: false, (30, 140)), Treadmill(monday.AddDays(2)), hike);
            return await db.SaveChangesAsync();
        });
        var visitor = factory.CreateClient();

        // Act
        var response = await visitor.GetAsync(Trends);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var trends = await response.ReadAsync<RunningTrendsDto>();
        Assert.Equal((140, 42), (trends.ReferenceBpm, trends.FitnessDays));
        Assert.Equal(monday, trends.Weeks[0].Week);
        Assert.Equal(13.2, trends.Weeks[0].Km); // The two runs; the hike doesn't count.
        Assert.True(trends.Weeks[0].Fitness > 0);
        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-(((int)DateTime.UtcNow.DayOfWeek + 6) % 7)), trends.Weeks[^1].Week);
        var quarter = Assert.Single(trends.Quarters);
        Assert.Equal((2026, 2, 300.0, 1), (quarter.Year, quarter.Quarter, quarter.SecondsPerKm, quarter.Runs));
    }

    [Fact]
    public async Task Get_NoRuns_EmptyLists()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();

        // Act
        var trends = await factory.CreateClient().GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);

        // Assert
        Assert.Empty(trends!.Weeks);
        Assert.Empty(trends.Quarters);
        Assert.Empty(trends.Marathons);
    }

    [Fact]
    public async Task Get_AMarathon_GivesOnlyItsDate()
    {
        // Arrange: an unpublished run of 176 minutes at 4 m/s (42.24 km) and one of 140 minutes (33.6 km).
        using var factory = new PortfolioApiFactory();
        var marathon = new DateOnly(2026, 11, 1);
        await factory.WithDbAsync(async db =>
        {
            db.Activities.AddRange(
                PlanRunsTests.Run(marathon, 9, published: false, (176, 160)),
                PlanRunsTests.Run(marathon.AddDays(-14), 9, published: false, (140, 140)));
            return await db.SaveChangesAsync();
        });

        // Act
        var trends = await factory.CreateClient().GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);

        // Assert
        Assert.Equal([marathon], trends!.Marathons);
    }

    [Fact]
    public async Task Get_InjuriesAndHolidays_OnlyPublished_WithoutTheirNote_AndAtOnceAfterPublishing()
    {
        // Arrange: a run, a published injury, an unpublished one, a published holiday, an unpublished one and an
        // illness. The first answer is kept.
        using var factory = new PortfolioApiFactory();
        var day = new DateOnly(2026, 6, 3);
        await factory.WithDbAsync(async db =>
        {
            db.Activities.Add(PlanRunsTests.Run(day, 7, published: false, (30, 140)));
            db.TrainingEvents.AddRange(
                new TrainingEvent { Kind = "injury", InjuryType = "tendon", From = day.AddDays(4), To = day.AddDays(4), Note = "Secret calf", IsPublished = true },
                new TrainingEvent { Kind = "injury", From = day.AddDays(20), To = day.AddDays(30), IsPublished = false },
                new TrainingEvent { Kind = "holiday", From = day.AddDays(40), To = day.AddDays(45), Note = "Secret beach", IsPublished = true },
                new TrainingEvent { Kind = "holiday", From = day.AddDays(60), To = day.AddDays(62), IsPublished = false },
                new TrainingEvent { Kind = "illness", From = day.AddDays(70), To = day.AddDays(72), IsPublished = true });
            return await db.SaveChangesAsync();
        });
        var visitor = factory.CreateClient();
        var first = await visitor.GetAsync(Trends);

        // Act: the second injury is published.
        await factory.WithDbAsync(async db =>
        {
            db.TrainingEvents.Single(e => e.From == day.AddDays(20)).IsPublished = true;
            return await db.SaveChangesAsync();
        });
        var after = await visitor.GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);

        // Assert
        var body = await first.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Secret calf", body);
        Assert.DoesNotContain("Secret beach", body);
        Assert.Equal([new TrendPeriod(day.AddDays(40), day.AddDays(45))], after!.Holidays);
        // The tendon injury brings its usual recovery along; the one without a type has none.
        var tendon = new TrendInjury(day.AddDays(4), day.AddDays(4), "tendon", 42, 207);
        Assert.Equal([tendon], (await first.ReadAsync<RunningTrendsDto>()).Injuries);
        Assert.Equal([tendon, new TrendInjury(day.AddDays(20), day.AddDays(30), null, null, null)], after!.Injuries);
    }

    [Fact]
    public async Task Get_AfterANewRunOrACorrection_WorkedOutAgain()
    {
        // Arrange: the first answer is kept in memory.
        using var factory = new PortfolioApiFactory();
        var day = new DateOnly(2026, 6, 3);
        await factory.WithDbAsync(async db =>
        {
            db.Activities.Add(Treadmill(day));
            return await db.SaveChangesAsync();
        });
        var visitor = factory.CreateClient();
        var before = await visitor.GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);

        // Act: a corrected distance, then a second run.
        await factory.WithDbAsync(async db =>
        {
            db.Activities.Single().CorrectedDistanceM = 7500;
            return await db.SaveChangesAsync();
        });
        var corrected = await visitor.GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);
        await factory.WithDbAsync(async db =>
        {
            db.Activities.Add(Treadmill(day.AddDays(1)));
            return await db.SaveChangesAsync();
        });
        var added = await visitor.GetFromJsonAsync<RunningTrendsDto>(Trends, Json.Options);

        // Assert
        Assert.Equal((6.0, 300.0), (before!.Weeks[0].Km, before.Quarters[0].SecondsPerKm));
        Assert.Equal((7.5, 240.0), (corrected!.Weeks[0].Km, corrected.Quarters[0].SecondsPerKm));
        Assert.Equal((13.5, 2), (added!.Weeks[0].Km, added.Quarters[0].Runs));
    }
}
