using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>The contact form via HTTP. A fake takes the place of Resend, so no real mail is sent.</summary>
public class ContactRoutesTests
{
    private static object Message(string email = "visitor@example.test", string leaveEmpty = "") =>
        new { name = "Visitor", email, message = "Hello!", leaveEmpty };

    [Fact]
    public async Task Send_ValidMessage_Returns204AndMailsTheOwnerWithTheVisitorAsReplyAddress()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", Message());

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var mail = JsonDocument.Parse(Assert.Single(factory.SentMails)).RootElement;
        Assert.Equal("owner@example.test", mail.GetProperty("to").GetString());
        Assert.Equal("visitor@example.test", mail.GetProperty("reply_to").GetString());
        Assert.Contains("Hello!", mail.GetProperty("text").GetString());
    }

    [Fact]
    public async Task Send_InvalidEmail_Returns400AndSendsNothing()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", Message(email: "no-address"));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(factory.SentMails);
    }

    [Fact]
    public async Task Send_InvisibleFieldFilledIn_Returns204ButSendsNothing()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", Message(leaveEmpty: "http://spam.example"));

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(factory.SentMails);
    }

    [Fact]
    public async Task Send_MoreThanTenInAnHour_Returns429AndSendsNoMore()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = factory.CreateBrowserClient();
        for (var i = 0; i < 10; i++) await client.PostAsJsonAsync("/api/contact", Message());

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", Message());

        // Assert
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal(10, factory.SentMails.Count);
    }
}
