using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Quiz;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The leaderboards of the geography quiz via HTTP, one per map. The game runs in the browser; the API stores results
/// with a name. Every test has its own factory, so its own database, leaderboards and limit on new results.
/// Most tests use the US states map; the last ones check what differs per map.
/// </summary>
public class QuizRoutesTests
{
    private const string Scores = "/api/quiz/us-states/scores";
    private const string Leaderboard = "/api/quiz/us-states/leaderboard";

    private static object Score(string nickname = "map", int correct = 48, int timeMs = 95_000) =>
        new { nickname, correct, timeMs };

    /// <summary>A result that is already on the leaderboard.</summary>
    private static Task<int> ArrangeScoreAsync(PortfolioApiFactory factory, string nickname, int correct, int timeMs,
        string region = "us-states") =>
        factory.WithDbAsync(async db =>
        {
            var score = new QuizScore
            {
                Region = region, Nickname = nickname, Correct = correct, TimeMs = timeMs, PlayedAt = DateTime.UtcNow.AddDays(-1)
            };
            db.QuizScores.Add(score);
            await db.SaveChangesAsync();
            return score.Id;
        });

    private static Task<int> CountScoresAsync(PortfolioApiFactory factory) => factory.WithDbAsync(db => db.QuizScores.CountAsync());

    // ---------- POST scores ----------

    [Fact]
    public async Task Submit_ValidScore_Returns201AndPutsItOnTheLeaderboard()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync(Scores, Score());

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<LeaderboardEntryDto>();
        Assert.Equal(("MAP", 48, 50, 95_000), (created.Nickname, created.Correct, created.Total, created.TimeMs)); // Sent as "map".
        var entry = Assert.Single(await client.GetFromJsonAsync<List<LeaderboardEntryDto>>(Leaderboard, Json.Options) ?? []);
        Assert.Equal(created.Id, entry.Id);
        Assert.Equal(DateTimeKind.Utc, entry.PlayedAt.Kind);
    }

    [Theory]
    [InlineData(0, 95_000)]                     // Not one state correct.
    [InlineData(51, 95_000)]                    // The US has 50 states.
    [InlineData(50, QuizRules.MinTimeMs - 1)]   // Faster than anyone can click 50 states.
    [InlineData(50, QuizRules.MaxTimeMs + 1)]   // More than a day.
    public async Task Submit_ImpossibleScore_Returns400AndStoresNothing(int correct, int timeMs)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync(Scores, Score(correct: correct, timeMs: timeMs));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await CountScoresAsync(factory));
    }

    [Theory]
    [InlineData("AB")]                          // Too short.
    [InlineData("ABCD")]                        // Too long.
    [InlineData("AB\n")]                        // Three characters, but one is a line break.
    [InlineData("<b>")]
    [InlineData("ÅSA")]                         // Only A to Z.
    public async Task Submit_InvalidNickname_Returns400AndStoresNothing(string nickname)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync(Scores, Score(nickname: nickname));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Nickname", await response.Content.ReadAsStringAsync());
        Assert.Equal(0, await CountScoresAsync(factory));
    }

    [Fact]
    public async Task Submit_MoreThanTheHourlyLimit_Returns429AndStoresNoMore()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        for (var i = 0; i < QuizRules.ScoresPerHour; i++) await client.PostAsJsonAsync(Scores, Score());

        // Act
        var response = await client.PostAsJsonAsync(Scores, Score());

        // Assert
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal(QuizRules.ScoresPerHour, await CountScoresAsync(factory));
    }

    // ---------- GET leaderboard ----------

    [Fact]
    public async Task Leaderboard_RanksMostCorrectFirstThenFastest_AndShowsOnlyTheTop10()
    {
        // Arrange: 12 results; "Slow but perfect" beats every result with a miss.
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        await ArrangeScoreAsync(factory, "Fast with a miss", 49, 40_000);
        await ArrangeScoreAsync(factory, "Slow but perfect", 50, 300_000);
        await ArrangeScoreAsync(factory, "Fast and perfect", 50, 60_000);
        for (var i = 0; i < 9; i++) await ArrangeScoreAsync(factory, $"Player {i}", 40 - i, 100_000);

        // Act
        var entries = await client.GetFromJsonAsync<List<LeaderboardEntryDto>>(Leaderboard, Json.Options) ?? [];

        // Assert
        Assert.Equal(10, entries.Count);
        Assert.Equal(["Fast and perfect", "Slow but perfect", "Fast with a miss"], entries.Take(3).Select(e => e.Nickname));
        Assert.Equal("Player 6", entries[^1].Nickname);
    }

    // ---------- DELETE leaderboard/{id} ----------

    [Fact]
    public async Task Remove_Anonymous_Returns401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var id = await ArrangeScoreAsync(factory, "Rude name", 50, 90_000);
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        // Act
        var asAnonymous = await anonymous.DeleteAsync($"{Leaderboard}/{id}");
        var asGuest = await guest.DeleteAsync($"{Leaderboard}/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, asAnonymous.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, asGuest.StatusCode);
        Assert.Equal(1, await CountScoresAsync(factory));
    }

    [Fact]
    public async Task Remove_AsEditor_Returns204AndRemovesTheResult()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var id = await ArrangeScoreAsync(factory, "Made up", 50, 1_000);
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.DeleteAsync($"{Leaderboard}/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, await CountScoresAsync(factory));
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"{Leaderboard}/{id}")).StatusCode);
    }
    // ---------- One leaderboard per map ----------

    [Theory]
    [InlineData("europe", 50)]
    [InlineData("africa", 54)]
    public async Task Submit_AllOfTheMap_Returns201WithTheTotalOfThatMap(string region, int count)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync($"/api/quiz/{region}/scores", Score(correct: count));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<LeaderboardEntryDto>();
        Assert.Equal((count, count), (created.Correct, created.Total));
        Assert.Equal(region, await factory.WithDbAsync(db => db.QuizScores.Select(s => s.Region).SingleAsync()));
    }

    [Theory]
    [InlineData("europe", 51)]
    [InlineData("africa", 55)]
    public async Task Submit_MoreThanTheMapHas_Returns400AndStoresNothing(string region, int correct)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync($"/api/quiz/{region}/scores", Score(correct: correct));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Correct", await response.Content.ReadAsStringAsync());
        Assert.Equal(0, await CountScoresAsync(factory));
    }

    [Fact]
    public async Task UnknownMap_Returns404AndStoresNothing()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var leaderboard = await client.GetAsync("/api/quiz/asia/leaderboard");
        var submit = await client.PostAsJsonAsync("/api/quiz/asia/scores", Score());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, leaderboard.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, submit.StatusCode);
        Assert.Equal(0, await CountScoresAsync(factory));
    }

    [Fact]
    public async Task Leaderboard_ShowsOnlyTheResultsOfItsOwnMap()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        await ArrangeScoreAsync(factory, "USA", 50, 90_000);
        await ArrangeScoreAsync(factory, "EUR", 50, 120_000, region: "europe");

        // Act
        var us = await client.GetFromJsonAsync<List<LeaderboardEntryDto>>(Leaderboard, Json.Options) ?? [];
        var europe = await client.GetFromJsonAsync<List<LeaderboardEntryDto>>("/api/quiz/europe/leaderboard", Json.Options) ?? [];
        var africa = await client.GetFromJsonAsync<List<LeaderboardEntryDto>>("/api/quiz/africa/leaderboard", Json.Options) ?? [];

        // Assert
        Assert.Equal("USA", Assert.Single(us).Nickname);
        Assert.Equal("EUR", Assert.Single(europe).Nickname);
        Assert.Empty(africa);
    }

    [Fact]
    public async Task Remove_ThroughAnotherMap_Returns404AndKeepsTheResult()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var id = await ArrangeScoreAsync(factory, "EUR", 50, 120_000, region: "europe");
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.DeleteAsync($"{Leaderboard}/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(1, await CountScoresAsync(factory));
    }
}
