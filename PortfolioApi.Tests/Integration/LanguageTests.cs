using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PortfolioApi.Demo;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The API's messages follow Accept-Language, which the React app sends: Dutch for "nl", otherwise English. That holds
/// for its own messages, ASP.NET Core's (validation, "Not Found"), Identity's and the demo's texts.
/// </summary>
public class LanguageTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private HttpClient Client(string? acceptLanguage)
    {
        var client = factory.CreateBrowserClient();
        if (acceptLanguage is not null) client.DefaultRequestHeaders.AcceptLanguage.ParseAdd(acceptLanguage);
        return client;
    }

    private static async Task<JsonElement> ProblemAsync(HttpResponseMessage response) =>
        JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;

    private static List<string> Errors(JsonElement problem, string field) =>
        problem.GetProperty("errors").GetProperty(field).EnumerateArray().Select(e => e.GetString()!).ToList();

    private static readonly object InvalidMessage = new { name = "", email = "no-address", message = "Hello!", leaveEmpty = "" };

    [Fact]
    public async Task Validation_InDutch_ReturnsDutchMessagesAndTitle()
    {
        // Arrange
        var client = Client("nl");

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", InvalidMessage);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProblemAsync(response);
        Assert.Equal("Niet alle velden zijn goed ingevuld.", problem.GetProperty("title").GetString());
        Assert.Equal(["Dit veld is verplicht.", "Tussen 2 en 80 tekens."], Errors(problem, "Name"));
        Assert.Equal(["Vul een geldig e-mailadres in."], Errors(problem, "Email"));
    }

    [Fact]
    public async Task Validation_WithoutLanguage_ReturnsAspNetCoresOwnEnglishMessages()
    {
        // Arrange
        var client = Client(null);

        // Act
        var response = await client.PostAsJsonAsync("/api/contact", InvalidMessage);

        // Assert: word for word what the attributes say without the Dutch messages in between.
        var problem = await ProblemAsync(response);
        Assert.Equal("One or more validation errors occurred.", problem.GetProperty("title").GetString());
        Assert.Equal(
            [new RequiredAttribute().FormatErrorMessage("Name"), new StringLengthAttribute(80) { MinimumLength = 2 }.FormatErrorMessage("Name")],
            Errors(problem, "Name"));
        Assert.Equal(["Enter a valid e-mail address."], Errors(problem, "Email"));
    }

    [Theory]
    [InlineData("nl", "Onjuist e-mailadres of wachtwoord.")]
    [InlineData("nl-NL,nl;q=0.9,en;q=0.8", "Onjuist e-mailadres of wachtwoord.")]
    [InlineData("en", "Invalid e-mail or password.")]
    [InlineData("en-US,en;q=0.9,nl;q=0.8", "Invalid e-mail or password.")]
    [InlineData("de", "Invalid e-mail or password.")]
    [InlineData("nl;q=0", "Invalid e-mail or password.")]
    [InlineData("nl;q=0,en;q=0.5", "Invalid e-mail or password.")]
    public async Task OwnMessage_FollowsTheFirstLanguageAsked(string acceptLanguage, string expected)
    {
        // Arrange
        var client = Client(acceptLanguage);

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@example.test", password = "wrong" });

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(expected, (await ProblemAsync(response)).GetProperty("title").GetString());
    }

    [Fact]
    public async Task Register_WeakPasswordInDutch_ReturnsIdentitysRulesInDutch()
    {
        // Arrange
        var client = Client("nl");

        // Act
        var response = await client.PostAsJsonAsync("/api/auth/register", new { email = $"{Guid.NewGuid():N}@example.test", password = "weak" });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProblemAsync(response);
        Assert.Equal(["Het wachtwoord moet minstens 6 tekens hebben."], Errors(problem, "PasswordTooShort"));
        Assert.Equal(["Het wachtwoord moet minstens één hoofdletter ('A'-'Z') hebben."], Errors(problem, "PasswordRequiresUpper"));
    }

    [Fact]
    public async Task NotFound_InDutch_HasADutchTitle()
    {
        // Arrange
        var client = Client("nl");

        // Act
        var response = await client.GetAsync("/api/projects/99999");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("Niet gevonden", (await ProblemAsync(response)).GetProperty("title").GetString());
    }

    [Theory]
    [InlineData("nl", "4 weken naar een halve marathon", "Tempo: 11 km, waarvan 25 minuten op tempo", "Een verkoudheid")]
    [InlineData("en", DemoData.PlanName, "Tempo: 11 km with 25 minutes at tempo pace", "A cold")]
    public async Task DemoPlan_HasItsTextsInTheLanguageAsked(string acceptLanguage, string name, string session, string note)
    {
        // Arrange
        var client = Client(acceptLanguage);
        var start = (await client.GetFromJsonAsync<DemoStartDto>("/api/demo", Json.Options))!;

        // Act
        var response = await client.PostAsJsonAsync("/api/demo/plan", start.State);
        var plans = await client.PostAsJsonAsync("/api/demo/plans", start.State);

        // Assert
        var plan = await response.ReadAsync<TrainingPlanDto>();
        Assert.Equal(name, plan.Summary.Name);
        Assert.Contains(plan.Days, day => day.Session == session);
        Assert.Contains(plan.Events, e => e.Note == note);
        Assert.Contains(await plans.ReadAsync<List<TrainingPlanSummaryDto>>(), summary => summary.Name == name);
    }

    [Fact]
    public void DemoDutch_HasEveryTextOfTheDemo()
    {
        // Arrange
        string?[] texts =
        [
            DemoData.PlanName, DemoData.PastPlanName,
            .. DemoData.PlanLines.Select(line => line.Session), .. DemoData.PastPlanLines.Select(line => line.Session),
            .. DemoData.Events.Select(e => e.Note), .. DemoData.Notes.Select(note => note.Note)
        ];

        // Act
        Language.Set(true);
        var untranslated = texts.Where(text => text is not null && DemoDutch.Text(text) == text).ToList();
        Language.Set(false);

        // Assert
        Assert.Empty(untranslated);
    }
}
