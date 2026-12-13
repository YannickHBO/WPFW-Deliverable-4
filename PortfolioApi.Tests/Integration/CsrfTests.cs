using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Another site can make the browser send the cookies of a signed-in user, but it can't read the CSRF token.
/// So a write with cookies but without a valid token must be refused.
/// </summary>
public class CsrfTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private static HttpRequestMessage PostWithToken(string url, string token, object? body = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = JsonContent.Create(body) };
        request.Headers.Add(Csrf.HeaderName, token);
        return request;
    }

    [Theory]
    [InlineData("")]
    [InlineData("made-up-token")]
    public async Task Create_AsEditorWithoutValidCsrfToken_Returns400AndStoresNothing(string token)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var before = await factory.WithDbAsync(db => db.Projects.CountAsync());
        var project = new { title = "Forged", description = "From another site", category = "Test", date = "2026-12-13" };

        // Act
        var response = await client.SendAsync(PostWithToken("/api/projects", token, project));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(before, await factory.WithDbAsync(db => db.Projects.CountAsync()));
    }

    [Fact]
    public async Task Logout_WithoutValidCsrfToken_Returns400AndStaysSignedIn()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Guest);

        // Act
        var response = await client.SendAsync(PostWithToken("/api/auth/logout", ""));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
    }
}
