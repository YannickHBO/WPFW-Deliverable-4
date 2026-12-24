using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// My resting and maximum heart rate from a date on (/api/heart-rate). What it changes in the grades and bands is
/// tested with the plans (PlanRunsTests).
/// </summary>
public class HeartRateTests
{
    private const string HeartRate = "/api/heart-rate";

    [Fact]
    public async Task SetGetDelete_OnePeriodPerDate_TheSettingsStayTheDefault()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act: set, then change the same date.
        var first = await editor.PutAsJsonAsync($"{HeartRate}/2026-03-01", new { restBpm = 45, maxBpm = 184 });
        var changed = await editor.PutAsJsonAsync($"{HeartRate}/2026-03-01", new { restBpm = 44, maxBpm = 186 });
        var settings = await editor.GetFromJsonAsync<HeartRateSettingsDto>(HeartRate, Json.Options);
        var deleted = await editor.DeleteAsync($"{HeartRate}/2026-03-01");
        var again = await editor.DeleteAsync($"{HeartRate}/2026-03-01");

        // Assert
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (first.StatusCode, changed.StatusCode));
        Assert.Equal((49, 184), (settings!.DefaultRestBpm, settings.DefaultMaxBpm));
        Assert.Equal(new HeartRatePeriodDto(new DateOnly(2026, 3, 1), 44, 186), Assert.Single(settings.Periods));
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound), (deleted.StatusCode, again.StatusCode));
    }

    [Theory]
    [InlineData(20, 184)]  // Resting heart rate too low.
    [InlineData(45, 300)]  // Max out of range.
    [InlineData(100, 150)] // A reserve of 50: no room for the zones.
    public async Task Set_ImpossibleValues_Returns400(int rest, int max)
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await editor.PutAsJsonAsync($"{HeartRate}/2026-03-01", new { restBpm = rest, maxBpm = max });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await factory.WithDbAsync(db => db.HeartRatePeriods.CountAsync()));
    }

    [Fact]
    public async Task Everything_Anonymous401_AsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        foreach (var (client, expected) in new[] { (anonymous, HttpStatusCode.Unauthorized), (guest, HttpStatusCode.Forbidden) })
        {
            // Act
            var get = await client.GetAsync(HeartRate);
            var set = await client.PutAsJsonAsync($"{HeartRate}/2026-03-01", new { restBpm = 45, maxBpm = 184 });
            var delete = await client.DeleteAsync($"{HeartRate}/2026-03-01");

            // Assert
            Assert.Equal((expected, expected, expected), (get.StatusCode, set.StatusCode, delete.StatusCode));
        }
        Assert.Equal(0, await factory.WithDbAsync(db => db.HeartRatePeriods.CountAsync()));
    }
}
