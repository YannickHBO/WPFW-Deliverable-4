using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The five project routes via HTTP. Reading is public; writing needs Editor or Admin
/// (401 without sign-in, 403 as Gast). Writes check the effect in the database, screenshots included.
/// </summary>
public class ProjectsRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private static object ValidBody(string title = "Test project") => new
    {
        title,
        description = "Made by a test.",
        category = "Testing",
        date = "2026-11-27",
        tags = new[] { "xUnit", "C#" },
        images = new[]
        {
            new { url = "/images/projects/first.png", alt = "First screenshot" },
            new { url = "https://example.com/second.png", alt = "Second screenshot" }
        }
    };

    private static object BodyWithImages(params object[] images) => new
    {
        title = "Test project",
        description = "Made by a test.",
        category = "Testing",
        date = "2026-11-27",
        images
    };

    private Task<int> ArrangeProjectAsync() => factory.WithDbAsync(async db =>
    {
        var project = new Project
        {
            Title = "Existing project", Description = "Arranged by a test.", Category = "Testing",
            Date = new DateOnly(2020, 1, 1), Tags = ["Old"],
            Images = [new ProjectImage { Url = "/images/projects/old.png", Alt = "Old", SortOrder = 0 }]
        };
        db.Projects.Add(project);
        await db.SaveChangesAsync();
        return project.Id;
    });

    private Task<Project?> FindProjectAsync(int id) =>
        factory.WithDbAsync(db => db.Projects.AsNoTracking().Include(p => p.Images).FirstOrDefaultAsync(p => p.Id == id));

    private Task<int> CountProjectsAsync() => factory.WithDbAsync(db => db.Projects.CountAsync());

    private static string[] UrlsInOrder(Project project) =>
        project.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).ToArray();

    private static HttpRequestMessage WriteRequest(string method, int id) => method switch
    {
        "POST" => new(HttpMethod.Post, "/api/projects") { Content = JsonContent.Create(ValidBody()) },
        "PUT" => new(HttpMethod.Put, $"/api/projects/{id}") { Content = JsonContent.Create(ValidBody("Changed")) },
        _ => new(HttpMethod.Delete, $"/api/projects/{id}")
    };

    // ---------- GET ----------

    [Fact]
    public async Task GetAll_Anonymous_Returns200WithTheProjects()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/projects");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var projects = await response.ReadAsync<List<ProjectDto>>();
        Assert.Contains(projects, p => p.Id == 1 && p.Title == "Movie Database");
    }

    [Fact]
    public async Task GetById_ExistingId_Returns200WithThatProject()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/projects/1");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var project = await response.ReadAsync<ProjectDto>();
        Assert.Equal("Movie Database", project.Title);
    }

    [Fact]
    public async Task GetById_ProjectWithScreenshots_Returns200WithThemInGalleryOrder()
    {
        // Arrange: stored in reverse, so the order can only come from SortOrder.
        var id = await factory.WithDbAsync(async db =>
        {
            var project = new Project
            {
                Title = "With screenshots", Description = "Arranged by a test.", Category = "Testing",
                Date = new DateOnly(2020, 1, 1),
                Images =
                [
                    new ProjectImage { Url = "/images/projects/b.png", Alt = "B", SortOrder = 1 },
                    new ProjectImage { Url = "/images/projects/a.png", Alt = "A", SortOrder = 0 }
                ]
            };
            db.Projects.Add(project);
            await db.SaveChangesAsync();
            return project.Id;
        });
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync($"/api/projects/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var project = await response.ReadAsync<ProjectDto>();
        Assert.Equal(["/images/projects/a.png", "/images/projects/b.png"], project.Images.Select(i => i.Url));
        Assert.Equal("A", project.Images[0].Alt);
    }

    [Fact]
    public async Task GetById_UnknownId_Returns404()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/projects/99999");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // ---------- Refused writes (POST, PUT, DELETE) ----------

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task Write_Anonymous_Returns401AndChangesNothing(string method)
    {
        // Arrange
        var id = await ArrangeProjectAsync();
        var countBefore = await CountProjectsAsync();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.SendAsync(WriteRequest(method, id));

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(countBefore, await CountProjectsAsync());
        Assert.Equal("Existing project", (await FindProjectAsync(id))!.Title);
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task Write_AsGuest_Returns403AndChangesNothing(string method)
    {
        // Arrange
        var id = await ArrangeProjectAsync();
        var countBefore = await CountProjectsAsync();
        var client = await factory.CreateClientAsync(RoleNames.Guest);

        // Act
        var response = await client.SendAsync(WriteRequest(method, id));

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(countBefore, await CountProjectsAsync());
        Assert.Equal("Existing project", (await FindProjectAsync(id))!.Title);
    }

    // ---------- POST ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Create_AsEditorOrAdmin_Returns201AndStoresTheProject(string role)
    {
        // Arrange
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", ValidBody($"Created by {role}"));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<ProjectDto>();
        Assert.Equal($"Created by {role}", created.Title);
        var stored = await FindProjectAsync(created.Id);
        Assert.Equal($"Created by {role}", stored!.Title);
        Assert.Equal(["xUnit", "C#"], stored.Tags);
        Assert.Equal(["/images/projects/first.png", "https://example.com/second.png"], UrlsInOrder(stored));
        Assert.Equal(2, created.Images.Count);
    }

    [Fact]
    public async Task Create_AsEditorWithInvalidBody_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var invalid = new { title = "", description = "x", category = "x" }; // Empty title, no date.

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", invalid);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Title", body);
        Assert.Contains("Date", body);
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Theory]
    [InlineData("images/projects/no-slash.png")] // Not on this site and not https.
    [InlineData("http://example.com/plain-http.png")]
    [InlineData("//example.com/other-site.png")] // The browser reads this as another site.
    [InlineData("/\\example.com/other-site.png")] // Also another site: browsers treat \ as /.
    [InlineData("javascript:alert(1)")]
    [InlineData("/images/projects/with space.png")]
    public async Task Create_AsEditorWithInvalidScreenshotAddress_Returns400AndStoresNothing(string url)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", BodyWithImages(new { url, alt = "Screenshot" }));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images[0].Url", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Fact]
    public async Task Create_AsEditorWithABeforeAfterPair_StoresWhichScreenshotIsTheAfterOne()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var body = BodyWithImages(
            new { url = "/images/projects/before.png", alt = "Before" },
            new { url = "/images/projects/after.png", alt = "After", isAfter = true },
            new { url = "/images/projects/alone.png", alt = "Alone" });

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<ProjectDto>();
        Assert.Equal([false, true, false], created.Images.Select(i => i.IsAfter));
        var stored = await FindProjectAsync(created.Id);
        Assert.Equal([false, true, false], stored!.Images.OrderBy(i => i.SortOrder).Select(i => i.IsAfter));
    }

    [Theory]
    [InlineData(true, false, false, 0)] // The first screenshot has nothing before it.
    [InlineData(false, true, true, 2)] // The third would pair with an after screenshot.
    public async Task Create_AsEditorWithAnAfterScreenshotWithoutABefore_Returns400AndStoresNothing(
        bool first, bool second, bool third, int wrong)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var body = BodyWithImages(
            new { url = "/images/projects/1.png", alt = "One", isAfter = first },
            new { url = "/images/projects/2.png", alt = "Two", isAfter = second },
            new { url = "/images/projects/3.png", alt = "Three", isAfter = third });

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains($"Images[{wrong}].IsAfter", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Fact]
    public async Task Create_AsEditorWithoutScreenshotDescription_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();

        // Act
        var response = await client.PostAsJsonAsync("/api/projects",
            BodyWithImages(new { url = "/images/projects/a.png", alt = "" }));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images[0].Alt", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Fact]
    public async Task Create_AsEditorWithTheSameScreenshotTwice_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var body = BodyWithImages(
            new { url = "/images/projects/same.png", alt = "Same" },
            new { url = "/images/projects/same.png", alt = "Same again" });

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images[1].Url", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Fact]
    public async Task Create_AsEditorWithMoreThanTenScreenshots_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var images = Enumerable.Range(1, 11)
            .Select(n => (object)new { url = $"/images/projects/{n}.png", alt = $"Screenshot {n}" })
            .ToArray();

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", BodyWithImages(images));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    [Theory]
    [InlineData("/play/us-states")]
    [InlineData("https://example.com/demo")]
    public async Task Create_AsEditorWithTryItLink_Returns201AndStoresTheLink(string tryItUrl)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var body = new { title = "Playable", description = "Made by a test.", category = "Testing", date = "2026-12-23", tryItUrl };

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<ProjectDto>();
        Assert.Equal(tryItUrl, created.TryItUrl);
        Assert.Equal(tryItUrl, (await FindProjectAsync(created.Id))!.TryItUrl);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("//example.com/other-site")]
    [InlineData("play/us-states")]
    public async Task Create_AsEditorWithInvalidTryItLink_Returns400AndStoresNothing(string tryItUrl)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var body = new { title = "Playable", description = "Made by a test.", category = "Testing", date = "2026-12-23", tryItUrl };

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("TryItUrl", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    // ---------- PUT ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Update_AsEditorOrAdmin_Returns200AndStoresTheChanges(string role)
    {
        // Arrange
        var id = await ArrangeProjectAsync();
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.PutAsJsonAsync($"/api/projects/{id}", ValidBody($"Changed by {role}"));

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal($"Changed by {role}", (await response.ReadAsync<ProjectDto>()).Title);
        var stored = await FindProjectAsync(id);
        Assert.Equal($"Changed by {role}", stored!.Title);
        // The old screenshot is replaced by the two in the request.
        Assert.Equal(["/images/projects/first.png", "https://example.com/second.png"], UrlsInOrder(stored));
    }

    [Fact]
    public async Task Update_AsEditorUnknownId_Returns404()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.PutAsJsonAsync("/api/projects/99999", ValidBody());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // ---------- Dutch version ----------

    [Fact]
    public async Task GetById_SeededProject_HasItsDutchVersion()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var project = await (await client.GetAsync("/api/projects/8")).ReadAsync<ProjectDto>();

        // Assert
        Assert.Equal("Topografiequiz", project.TitleNl);
        Assert.StartsWith("Een simpele topografiequiz", project.DescriptionNl);
    }

    [Fact]
    public async Task Create_AsEditorWithOnlyADutchDescription_StoresItAndNoDutchTitle()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var body = new
        {
            title = "Test project", description = "Made by a test.", category = "Testing", date = "2026-11-27",
            descriptionNl = "Gemaakt door een test."
        };

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<ProjectDto>();
        Assert.Null(created.TitleNl); // Each Dutch field is optional on its own.
        var stored = await FindProjectAsync(created.Id);
        Assert.Equal("Gemaakt door een test.", stored!.DescriptionNl);
        Assert.Null(stored.TitleNl);
    }

    [Fact]
    public async Task Create_AsEditorWithTooLongDutchDescription_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountProjectsAsync();
        var body = new
        {
            title = "Test project", description = "Made by a test.", category = "Testing", date = "2026-11-27",
            descriptionNl = new string('a', 2001)
        };

        // Act
        var response = await client.PostAsJsonAsync("/api/projects", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("DescriptionNl", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountProjectsAsync());
    }

    // ---------- DELETE ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Delete_AsEditorOrAdmin_Returns204AndRemovesTheProject(string role)
    {
        // Arrange
        var id = await ArrangeProjectAsync();
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.DeleteAsync($"/api/projects/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await FindProjectAsync(id));
        Assert.False(await factory.WithDbAsync(db => db.ProjectImages.AnyAsync(i => i.ProjectId == id)));
    }
}
