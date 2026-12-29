using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The five blog post routes via HTTP. Reading is public; writing needs Editor or Admin
/// (401 without sign-in, 403 as Gast). Writes check the effect in the database.
/// </summary>
public class BlogPostsRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private static object ValidBody(string title = "Test post") => new
    {
        title,
        content = "Written by a test.",
        publishedDate = "2026-11-27T12:00:00",
        images = new[] { new { url = "/images/blog/test.jpg", alt = "Test image" } }
    };

    private Task<int> ArrangePostAsync() => factory.WithDbAsync(async db =>
    {
        var post = new BlogPost
        {
            Title = "Existing post", Content = "Arranged by a test.", PublishedDate = new DateTime(2020, 1, 1),
            Images = [new BlogPostImage { Url = "/images/blog/old.jpg", Alt = "Old", SortOrder = 0 }]
        };
        db.BlogPosts.Add(post);
        await db.SaveChangesAsync();
        return post.Id;
    });

    private Task<BlogPost?> FindPostAsync(int id) => factory.WithDbAsync(db =>
        db.BlogPosts.AsNoTracking().Include(b => b.Images).FirstOrDefaultAsync(b => b.Id == id));

    private Task<int> CountPostsAsync() => factory.WithDbAsync(db => db.BlogPosts.CountAsync());

    private static HttpRequestMessage WriteRequest(string method, int id) => method switch
    {
        "POST" => new(HttpMethod.Post, "/api/blogposts") { Content = JsonContent.Create(ValidBody()) },
        "PUT" => new(HttpMethod.Put, $"/api/blogposts/{id}") { Content = JsonContent.Create(ValidBody("Changed")) },
        _ => new(HttpMethod.Delete, $"/api/blogposts/{id}")
    };

    // ---------- GET ----------

    [Fact]
    public async Task GetAll_Anonymous_Returns200WithThePosts()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/blogposts");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var posts = await response.ReadAsync<List<BlogPostDto>>();
        Assert.Contains(posts, p => p.Id == 1 && p.Title == "Climbing Mount Fuji");
    }

    [Fact]
    public async Task GetById_ExistingId_Returns200WithThatPostAndItsImages()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/blogposts/1");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var post = await response.ReadAsync<BlogPostDto>();
        Assert.Equal("Climbing Mount Fuji", post.Title);
        Assert.Equal(9, post.Images.Count);
    }

    [Fact]
    public async Task GetById_UnknownId_Returns404()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.GetAsync("/api/blogposts/99999");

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
        var id = await ArrangePostAsync();
        var countBefore = await CountPostsAsync();
        var client = factory.CreateBrowserClient();

        // Act
        var response = await client.SendAsync(WriteRequest(method, id));

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(countBefore, await CountPostsAsync());
        Assert.Equal("Existing post", (await FindPostAsync(id))!.Title);
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task Write_AsGuest_Returns403AndChangesNothing(string method)
    {
        // Arrange
        var id = await ArrangePostAsync();
        var countBefore = await CountPostsAsync();
        var client = await factory.CreateClientAsync(RoleNames.Guest);

        // Act
        var response = await client.SendAsync(WriteRequest(method, id));

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(countBefore, await CountPostsAsync());
        Assert.Equal("Existing post", (await FindPostAsync(id))!.Title);
    }

    // ---------- POST ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Create_AsEditorOrAdmin_Returns201AndStoresThePost(string role)
    {
        // Arrange
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.PostAsJsonAsync("/api/blogposts", ValidBody($"Written by {role}"));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsync<BlogPostDto>();
        Assert.Equal($"Written by {role}", created.Title);
        var stored = await FindPostAsync(created.Id);
        Assert.Equal($"Written by {role}", stored!.Title);
        Assert.Equal("/images/blog/test.jpg", Assert.Single(stored.Images).Url);
    }

    [Fact]
    public async Task Create_AsEditorWithInvalidBody_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountPostsAsync();
        var invalid = new { title = "No content", content = "" }; // Empty content, no date.

        // Act
        var response = await client.PostAsJsonAsync("/api/blogposts", invalid);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Content", body);
        Assert.Contains("PublishedDate", body);
        Assert.Equal(countBefore, await CountPostsAsync());
    }

    [Theory]
    [InlineData("//example.com/other-site.jpg")] // The browser reads this as another site.
    [InlineData("http://example.com/plain-http.jpg")]
    [InlineData("javascript:alert(1)")]
    public async Task Create_AsEditorWithInvalidPhotoAddress_Returns400AndStoresNothing(string url)
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountPostsAsync();
        var body = new
        {
            title = "Test post", content = "Written by a test.", publishedDate = "2026-11-27T12:00:00",
            images = new[] { new { url, alt = "Photo" } }
        };

        // Act
        var response = await client.PostAsJsonAsync("/api/blogposts", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images[0].Url", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountPostsAsync());
    }

    [Fact]
    public async Task Update_AsEditorWithTheSamePhotoTwice_Returns400AndChangesNothing()
    {
        // Arrange
        var id = await ArrangePostAsync();
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var body = new
        {
            title = "Changed", content = "Written by a test.", publishedDate = "2026-11-27T12:00:00",
            images = new[]
            {
                new { url = "/images/blog/same.jpg", alt = "Same" },
                new { url = "/images/blog/same.jpg", alt = "Same again" }
            }
        };

        // Act
        var response = await client.PutAsJsonAsync($"/api/blogposts/{id}", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Images[1].Url", await response.Content.ReadAsStringAsync());
        var stored = await FindPostAsync(id);
        Assert.Equal("Existing post", stored!.Title);
        Assert.Equal("/images/blog/old.jpg", Assert.Single(stored.Images).Url);
    }

    // ---------- PUT ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Update_AsEditorOrAdmin_Returns200AndStoresTheChanges(string role)
    {
        // Arrange
        var id = await ArrangePostAsync();
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.PutAsJsonAsync($"/api/blogposts/{id}", ValidBody($"Changed by {role}"));

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal($"Changed by {role}", (await response.ReadAsync<BlogPostDto>()).Title);
        var stored = await FindPostAsync(id);
        Assert.Equal($"Changed by {role}", stored!.Title);
        Assert.Equal("/images/blog/test.jpg", Assert.Single(stored.Images).Url); // Old image replaced.
    }

    [Fact]
    public async Task Update_AsEditorUnknownId_Returns404()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.PutAsJsonAsync("/api/blogposts/99999", ValidBody());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // ---------- Dutch version ----------

    [Fact]
    public async Task GetById_SeededPosts_HaveTheirDutchVersionExceptTheCommits()
    {
        // Arrange
        var client = factory.CreateBrowserClient();

        // Act
        var written = await (await client.GetAsync("/api/blogposts/1")).ReadAsync<BlogPostDto>();
        var commit = await (await client.GetAsync("/api/blogposts/2")).ReadAsync<BlogPostDto>();

        // Assert
        Assert.Equal("Mount Fuji beklommen", written.TitleNl);
        Assert.StartsWith("Mount Fuji beklommen via het Sengen-pad", written.ContentNl);
        Assert.Null(commit.TitleNl); // A commit message stays as I wrote it.
        Assert.Null(commit.ContentNl);
    }

    [Fact]
    public async Task Update_AsEditorWithDutchTextsThenWithout_StoresThemThenNoDutchVersion()
    {
        // Arrange
        var id = await ArrangePostAsync();
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var withDutch = new
        {
            title = "Changed", content = "Written by a test.", publishedDate = "2026-11-27T12:00:00",
            titleNl = "Gewijzigd", contentNl = "Geschreven door een test."
        };
        var emptyDutch = new
        {
            title = "Changed", content = "Written by a test.", publishedDate = "2026-11-27T12:00:00",
            titleNl = "", contentNl = "  "
        };

        // Act
        var first = await client.PutAsJsonAsync($"/api/blogposts/{id}", withDutch);
        var storedWithDutch = await FindPostAsync(id);
        var second = await client.PutAsJsonAsync($"/api/blogposts/{id}", emptyDutch);

        // Assert
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal("Gewijzigd", (await first.ReadAsync<BlogPostDto>()).TitleNl);
        Assert.Equal("Gewijzigd", storedWithDutch!.TitleNl);
        Assert.Equal("Geschreven door een test.", storedWithDutch.ContentNl);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var stored = await FindPostAsync(id);
        Assert.Null(stored!.TitleNl); // An empty field means: no Dutch version.
        Assert.Null(stored.ContentNl);
    }

    [Fact]
    public async Task Create_AsEditorWithTooLongDutchTitle_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var countBefore = await CountPostsAsync();
        var body = new
        {
            title = "Test post", content = "Written by a test.", publishedDate = "2026-11-27T12:00:00",
            titleNl = new string('a', 151)
        };

        // Act
        var response = await client.PostAsJsonAsync("/api/blogposts", body);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("TitleNl", await response.Content.ReadAsStringAsync());
        Assert.Equal(countBefore, await CountPostsAsync());
    }

    // ---------- DELETE ----------

    [Theory]
    [InlineData(RoleNames.Editor)]
    [InlineData(RoleNames.Admin)]
    public async Task Delete_AsEditorOrAdmin_Returns204AndRemovesThePost(string role)
    {
        // Arrange
        var id = await ArrangePostAsync();
        var client = await factory.CreateClientAsync(role);

        // Act
        var response = await client.DeleteAsync($"/api/blogposts/{id}");

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await FindPostAsync(id));
    }
}
