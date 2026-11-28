using System.Net;
using System.Net.Http.Json;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>Registration and login via HTTP, with the real Identity configuration.</summary>
public class AuthRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private static string NewEmail() => $"{Guid.NewGuid():N}@example.test";

    [Fact]
    public async Task Register_ValidEmailAndPassword_Returns201AndGivesOnlyTheRoleGast()
    {
        // Arrange
        var client = factory.CreateBrowserClient();
        var email = NewEmail();

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/register", new { email, password = PortfolioApiFactory.TestPassword });

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal([RoleNames.Guest], (await response.ReadAsync<UserDto>()).Roles);
        var rolesInDatabase = await factory.WithUserManagerAsync(async users =>
            await users.GetRolesAsync((await users.FindByEmailAsync(email))!));
        Assert.Equal([RoleNames.Guest], rolesInDatabase);
    }

    [Fact]
    public async Task Register_WeakPassword_Returns400AndCreatesNoAccount()
    {
        // Arrange
        var client = factory.CreateBrowserClient();
        var email = NewEmail();

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/register", new { email, password = "weak" });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Null(await factory.WithUserManagerAsync(users => users.FindByEmailAsync(email)));
    }

    [Fact]
    public async Task Login_CorrectPassword_Returns200AndAnAuthenticationCookie()
    {
        // Arrange: a client that doesn't swallow the cookie, so the Set-Cookie header can be read.
        var user = await factory.CreateUserAsync();
        var client = factory.CreateBrowserClient(handleCookies: false);

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/login", new { user.Email, user.Password });

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith("PortfolioAuth="));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Login_WrongPassword_Returns401WithoutCookie()
    {
        // Arrange
        var user = await factory.CreateUserAsync();
        var client = factory.CreateBrowserClient(handleCookies: false);

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/login", new { user.Email, password = "Wrong-Password1" });

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Login_AfterThreeWrongPasswords_IsLockedOutEvenWithTheRightPassword()
    {
        // Arrange
        var user = await factory.CreateUserAsync();
        var client = factory.CreateBrowserClient();
        for (var attempt = 0; attempt < 3; attempt++)
            await client.PostAsJsonAsync("/api/auth/login", new { user.Email, password = "Wrong-Password1" });

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/login", new { user.Email, user.Password });

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_AfterRoleChange_OldCookieReturns401AndNewLoginHasTheNewRole()
    {
        // Arrange: signed in as Gast, then made Editor the way the SQL script does it (role + new stamp).
        var user = await factory.CreateUserAsync();
        var client = factory.CreateBrowserClient();
        await PortfolioApiFactory.SignInAsync(client, user);
        await factory.WithUserManagerAsync(async users =>
        {
            var stored = (await users.FindByIdAsync(user.Id))!;
            await users.AddToRoleAsync(stored, RoleNames.Editor);
            return await users.UpdateSecurityStampAsync(stored);
        });

        // Act
        var withOldCookie = await client.GetAsync("/api/auth/me");
        await PortfolioApiFactory.SignInAsync(client, user);
        var afterNewLogin = await client.GetAsync("/api/auth/me");

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, withOldCookie.StatusCode);
        Assert.Equal(HttpStatusCode.OK, afterNewLogin.StatusCode);
        Assert.Contains(RoleNames.Editor, (await afterNewLogin.ReadAsync<UserDto>()).Roles);
    }
}
