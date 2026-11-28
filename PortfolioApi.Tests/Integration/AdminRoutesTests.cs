using System.Net;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Security of the admin routes: only an Admin may list users, make a Gast an Editor or start the commit sync.
/// Editor is the highest role that is not Admin, so if Editor is refused, Gast is too.
/// </summary>
public class AdminRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private Task<IList<string>> RolesOfAsync(string userId) => factory.WithUserManagerAsync(async users =>
        await users.GetRolesAsync((await users.FindByIdAsync(userId))!));

    [Theory]
    [InlineData(null, "GET", "/api/admin/users", HttpStatusCode.Unauthorized)]
    [InlineData(RoleNames.Editor, "GET", "/api/admin/users", HttpStatusCode.Forbidden)]
    [InlineData(null, "POST", "/api/admin/users/{guestId}/editor", HttpStatusCode.Unauthorized)]
    [InlineData(RoleNames.Editor, "POST", "/api/admin/users/{guestId}/editor", HttpStatusCode.Forbidden)]
    [InlineData(null, "POST", "/api/admin/sync-commits", HttpStatusCode.Unauthorized)]
    [InlineData(RoleNames.Editor, "POST", "/api/admin/sync-commits", HttpStatusCode.Forbidden)]
    public async Task AdminRoute_NotAdmin_IsRefusedAndChangesNothing(string? role, string method, string url, HttpStatusCode expected)
    {
        // Arrange
        var guest = await factory.CreateUserAsync();
        var client = await factory.CreateClientAsync(role);
        var request = new HttpRequestMessage(new HttpMethod(method), url.Replace("{guestId}", guest.Id));

        // Act
        var response = await client.SendAsync(request);

        // Assert
        Assert.Equal(expected, response.StatusCode);
        Assert.Equal([RoleNames.Guest], await RolesOfAsync(guest.Id));
    }

    [Fact]
    public async Task GrantEditor_AsAdminForAGuest_Returns200AndTheGuestMustSignInAgain()
    {
        // Arrange: the guest is signed in before the change.
        var guest = await factory.CreateUserAsync();
        var guestClient = factory.CreateBrowserClient();
        await PortfolioApiFactory.SignInAsync(guestClient, guest);
        var adminClient = await factory.CreateClientAsync(RoleNames.Admin);

        // Act
        var response = await adminClient.PostAsync($"/api/admin/users/{guest.Id}/editor", null);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains(RoleNames.Editor, (await response.ReadAsync<UserDto>()).Roles);
        Assert.Contains(RoleNames.Editor, await RolesOfAsync(guest.Id));
        Assert.Equal(HttpStatusCode.Unauthorized, (await guestClient.GetAsync("/api/auth/me")).StatusCode);
    }
}
