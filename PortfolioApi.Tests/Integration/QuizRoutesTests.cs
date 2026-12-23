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
/// The US states quiz via HTTP. Every test has its own factory, so its own database, leaderboard and limit on new
/// games. The clock can't be waited for in a test, so a test moves StartedAt or FinishedAt back in the database.
/// </summary>
public class QuizRoutesTests
{
    private const string Games = "/api/quiz/us-states/games";
    private const string Leaderboard = "/api/quiz/us-states/leaderboard";

    private static async Task<QuizGameDto> StartAsync(HttpClient client)
    {
        var response = await client.PostAsync(Games, null);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.ReadAsync<QuizGameDto>();
    }

    /// <summary>The asked states, with the first <paramref name="wrong"/> answers replaced by another state.</summary>
    private static object Answers(QuizGameDto game, int wrong = 0) => new
    {
        answers = game.States.Select((code, i) => i < wrong ? (code == "OH" ? "TX" : "OH") : code).ToList()
    };

    /// <summary>As if the player pressed Start this many seconds ago.</summary>
    private static Task StartedAgoAsync(PortfolioApiFactory factory, Guid id, double seconds) =>
        factory.WithDbAsync(async db =>
        {
            var game = await db.QuizGames.SingleAsync(g => g.Id == id);
            game.StartedAt = game.StartedAt.AddSeconds(-seconds);
            return await db.SaveChangesAsync();
        });

    /// <summary>A game that is already on the leaderboard.</summary>
    private static Task<Guid> ArrangeNamedGameAsync(PortfolioApiFactory factory, string nickname, int correct, int timeMs) =>
        factory.WithDbAsync(async db =>
        {
            var finishedAt = DateTime.UtcNow.AddDays(-2);
            var game = new QuizGame
            {
                Id = Guid.NewGuid(), StateOrder = string.Join(',', UsStates.Codes), StartedAt = finishedAt.AddMilliseconds(-timeMs),
                FinishedAt = finishedAt, Correct = correct, TimeMs = timeMs, Nickname = nickname
            };
            db.QuizGames.Add(game);
            await db.SaveChangesAsync();
            return game.Id;
        });

    private static async Task<QuizResultDto> PlayAsync(PortfolioApiFactory factory, HttpClient client, int wrong, double seconds)
    {
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, seconds);
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game, wrong));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.ReadAsync<QuizResultDto>();
    }

    // ---------- Start ----------

    [Fact]
    public async Task Start_Returns201WithEveryStateOnceAndStoresTheGame()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var game = await StartAsync(client);

        // Assert
        Assert.Equal(UsStates.Codes.Order(), game.States.Order());
        var stored = await factory.WithDbAsync(db => db.QuizGames.AsNoTracking().SingleAsync(g => g.Id == game.Id));
        Assert.Equal(string.Join(',', game.States), stored.StateOrder);
        Assert.Null(stored.FinishedAt);
    }

    [Fact]
    public async Task Start_RemovesUnnamedGamesOlderThanADayButKeepsTheLeaderboard()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var old = await StartAsync(client);
        await StartedAgoAsync(factory, old.Id, TimeSpan.FromDays(2).TotalSeconds);
        var named = await ArrangeNamedGameAsync(factory, "Keeper", 50, 90_000);

        // Act
        await StartAsync(client);

        // Assert
        var ids = await factory.WithDbAsync(db => db.QuizGames.Select(g => g.Id).ToListAsync());
        Assert.DoesNotContain(old.Id, ids);
        Assert.Contains(named, ids);
        Assert.Equal(2, ids.Count);
    }

    [Fact]
    public async Task Start_MoreThanTheHourlyLimit_Returns429()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        for (var i = 0; i < QuizRules.GamesPerHour; i++) await client.PostAsync(Games, null);

        // Act
        var response = await client.PostAsync(Games, null);

        // Assert
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
    }

    // ---------- Finish ----------

    [Fact]
    public async Task Finish_AllCorrect_Returns200WithTheTimeMeasuredByTheServer()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var result = await PlayAsync(factory, client, wrong: 0, seconds: 90);

        // Assert
        Assert.Equal(50, result.Correct);
        Assert.Equal(50, result.Total);
        Assert.InRange(result.TimeMs, 90_000, 100_000);
        Assert.True(result.Qualifies);
    }

    [Fact]
    public async Task Finish_SomeWrong_CountsOnlyTheCorrectAnswers()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var result = await PlayAsync(factory, client, wrong: 3, seconds: 90);

        // Assert
        Assert.Equal(47, result.Correct);
    }

    [Fact]
    public async Task Finish_FasterThanAPersonCanClick_DoesNotQualifyForTheLeaderboard()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act: straight after Start.
        var result = await PlayAsync(factory, client, wrong: 0, seconds: 0);

        // Assert
        Assert.Equal(50, result.Correct);
        Assert.False(result.Qualifies);
    }

    [Fact]
    public async Task Finish_NotBetterThanTheTop10_DoesNotQualify()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        for (var i = 0; i < 10; i++) await ArrangeNamedGameAsync(factory, $"Player {i}", 50, 60_000);

        // Act
        var result = await PlayAsync(factory, client, wrong: 0, seconds: 90);

        // Assert
        Assert.False(result.Qualifies);
    }

    [Fact]
    public async Task Finish_Twice_Returns409AndKeepsTheFirstResult()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, 90);
        await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game, wrong: 5));

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game));

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var stored = await factory.WithDbAsync(db => db.QuizGames.AsNoTracking().SingleAsync(g => g.Id == game.Id));
        Assert.Equal(45, stored.Correct);
    }

    [Fact]
    public async Task Finish_UnknownGame_Returns404()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{Guid.NewGuid()}/finish", Answers(game));

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Finish_StartedMoreThanAnHourAgo_Returns404()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, TimeSpan.FromMinutes(61).TotalSeconds);

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game));

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData(49, null)]  // One answer missing.
    [InlineData(50, "XX")]  // Not a state.
    [InlineData(50, "DC")]  // On the map, but not a state.
    [InlineData(50, "oh")]  // Codes are upper case.
    public async Task Finish_InvalidAnswers_Returns400AndLeavesTheGameOpen(int count, string? replaceFirstWith)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        var answers = game.States.Take(count).ToList();
        if (replaceFirstWith is not null) answers[0] = replaceFirstWith;

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", new { answers });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Answers", await response.Content.ReadAsStringAsync());
        var stored = await factory.WithDbAsync(db => db.QuizGames.AsNoTracking().SingleAsync(g => g.Id == game.Id));
        Assert.Null(stored.FinishedAt);
    }

    // ---------- Name ----------

    [Fact]
    public async Task Name_QualifyingResult_Returns204AndPutsItOnTheLeaderboard()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, 90);
        await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game, wrong: 2));

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname = "Map fan" });

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var entry = Assert.Single(await client.GetFromJsonAsync<List<LeaderboardEntryDto>>(Leaderboard, Json.Options) ?? []);
        Assert.Equal(("Map fan", 48, 50), (entry.Nickname, entry.Correct, entry.Total));
        Assert.Equal(DateTimeKind.Utc, entry.FinishedAt.Kind);
    }

    [Fact]
    public async Task Name_Twice_Returns409AndKeepsTheFirstName()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, 90);
        await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game));
        await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname = "First" });

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname = "Second" });

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var stored = await factory.WithDbAsync(db => db.QuizGames.AsNoTracking().SingleAsync(g => g.Id == game.Id));
        Assert.Equal("First", stored.Nickname);
    }

    [Fact]
    public async Task Name_MoreThan15MinutesAfterFinishing_Returns409()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, 90);
        await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game));
        await factory.WithDbAsync(async db =>
        {
            var stored = await db.QuizGames.SingleAsync(g => g.Id == game.Id);
            stored.FinishedAt = DateTime.UtcNow.AddMinutes(-16);
            return await db.SaveChangesAsync();
        });

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname = "Too late" });

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Name_GameNotFinished_Returns409()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname = "Early" });

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Theory]
    [InlineData("ab")]                       // Too short.
    [InlineData("A name that is far too long")]
    [InlineData(" Space")]                   // Space at the start.
    [InlineData("<b>Bold</b>")]
    [InlineData("Line\nbreak")]
    public async Task Name_InvalidNickname_Returns400(string nickname)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        var game = await StartAsync(client);
        await StartedAgoAsync(factory, game.Id, 90);
        await client.PostAsJsonAsync($"{Games}/{game.Id}/finish", Answers(game));

        // Act
        var response = await client.PostAsJsonAsync($"{Games}/{game.Id}/name", new { nickname });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Nickname", await response.Content.ReadAsStringAsync());
    }

    // ---------- Leaderboard ----------

    [Fact]
    public async Task Leaderboard_RanksMostCorrectFirstThenFastest_AndShowsOnlyTheTop10()
    {
        // Arrange: 12 results; "Slow but perfect" beats every result with a miss.
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        await ArrangeNamedGameAsync(factory, "Fast with a miss", 49, 40_000);
        await ArrangeNamedGameAsync(factory, "Slow but perfect", 50, 300_000);
        await ArrangeNamedGameAsync(factory, "Fast and perfect", 50, 60_000);
        for (var i = 0; i < 9; i++) await ArrangeNamedGameAsync(factory, $"Player {i}", 40 - i, 100_000);

        // Act
        var entries = await client.GetFromJsonAsync<List<LeaderboardEntryDto>>(Leaderboard, Json.Options) ?? [];

        // Assert
        Assert.Equal(10, entries.Count);
        Assert.Equal(["Fast and perfect", "Slow but perfect", "Fast with a miss"], entries.Take(3).Select(e => e.Nickname));
        Assert.Equal("Player 6", entries[^1].Nickname);
    }

    [Fact]
    public async Task RemoveFromLeaderboard_Anonymous_Returns401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var id = await ArrangeNamedGameAsync(factory, "Rude name", 50, 90_000);
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        // Act
        var asAnonymous = await anonymous.DeleteAsync($"{Leaderboard}/{id}");
        var asGuest = await guest.DeleteAsync($"{Leaderboard}/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, asAnonymous.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, asGuest.StatusCode);
        Assert.True(await factory.WithDbAsync(db => db.QuizGames.AnyAsync(g => g.Id == id)));
    }

    [Fact]
    public async Task RemoveFromLeaderboard_AsEditor_Returns204AndRemovesTheResult()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var id = await ArrangeNamedGameAsync(factory, "Rude name", 50, 90_000);
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.DeleteAsync($"{Leaderboard}/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.False(await factory.WithDbAsync(db => db.QuizGames.AnyAsync(g => g.Id == id)));
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"{Leaderboard}/{id}")).StatusCode);
    }
}
