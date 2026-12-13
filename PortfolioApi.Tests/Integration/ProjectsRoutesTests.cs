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
/// (401 without sign-in, 403 as Gast). Writes check the effect in the database.
/// </summary>
public class ProjectsRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private static object ValidBody(string title = "Test project") => new
    {
        title,
        description = "Made by a test.",
        category = "Testing",
        date = "2026-11-27",
        tags = new[] { "xUnit", "C#" }
    };

    private Task<int> ArrangeProjectAsync() => factory.WithDbAsync(async db =>
    {
        var project = new Project
        {
            Title = "Existing project", Description = "Arranged by a test.", Category = "Testing",
            Date = new DateOnly(2020, 1, 1), Tags = ["Old"]
        };
        db.Projects.Add(project);
        await db.SaveChangesAsync();
        return project.Id;
    });

    private Task<Project?> FindProjectAsync(int id) =>
        factory.WithDbAsync(db => db.Projects.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id));

    private Task<int> CountProjectsAsync() => factory.WithDbAsync(db => db.Projects.CountAsync());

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
        Assert.Equal($"Changed by {role}", (await FindProjectAsync(id))!.Title);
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
    }
}
