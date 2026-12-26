using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Uploading a photo for a blog post and looking at it, via HTTP. Uploading needs Editor or Admin (401 without
/// sign-in, 403 as Gast); looking is public.
/// </summary>
public class PhotosRoutesTests(PortfolioApiFactory factory) : IClassFixture<PortfolioApiFactory>
{
    private const string Photos = "/api/photos";

    private static MultipartFormDataContent Form(byte[] file, string contentType = "image/jpeg")
    {
        var content = new ByteArrayContent(file);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        return new MultipartFormDataContent { { content, "file", "photo.jpg" } };
    }

    private Task<int> CountPhotosAsync() => factory.WithDbAsync(db => db.Photos.CountAsync());

    [Fact]
    public async Task Upload_AsEditor_Returns201AndServesThePhotoWithoutItsLocation()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.PostAsync(Photos, Form(JpegFiles.Photo()));

        // Assert: an address on this site with the size, and at that address the JPEG without the metadata.
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var photo = await response.ReadAsync<PhotoDto>();
        Assert.StartsWith("/api/photos/", photo.Url);
        Assert.Equal((400, 300), (photo.Width, photo.Height));
        Assert.Equal(photo.Url, response.Headers.Location?.OriginalString);

        var served = await factory.CreateBrowserClient().GetAsync(photo.Url);
        Assert.Equal(HttpStatusCode.OK, served.StatusCode);
        Assert.Equal("image/jpeg", served.Content.Headers.ContentType?.MediaType);
        var bytes = await served.Content.ReadAsByteArrayAsync();
        Assert.False(JpegFiles.Contains(bytes, JpegFiles.Location));
        Assert.False(JpegFiles.Contains(bytes, JpegFiles.Comment));
        Assert.Equal(JpegFiles.ScanData, bytes[^JpegFiles.ScanData.Length..]);
    }

    [Fact]
    public async Task Get_StoredPhoto_MayBeKeptByTheBrowser()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Admin);
        var photo = await (await client.PostAsync(Photos, Form(JpegFiles.Photo()))).ReadAsync<PhotoDto>();

        // Act
        var response = await factory.CreateBrowserClient().GetAsync(photo.Url);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.Public);
        Assert.Equal(TimeSpan.FromDays(365), response.Headers.CacheControl?.MaxAge);
    }

    [Fact]
    public async Task Upload_AddressCanBeUsedInABlogPost()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var photo = await (await client.PostAsync(Photos, Form(JpegFiles.Photo()))).ReadAsync<PhotoDto>();

        // Act
        var response = await client.PostAsJsonAsync("/api/blogposts", new
        {
            title = "From my phone",
            content = "Written by a test.",
            publishedDate = "2026-12-26T12:00:00",
            images = new[] { new { url = photo.Url, alt = "A test photo" } }
        });

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var post = await response.ReadAsync<BlogPostDto>();
        Assert.Equal(photo.Url, Assert.Single(post.Images).Url);
    }

    [Fact]
    public async Task Upload_NotAJpeg_Returns400AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);
        var before = await CountPhotosAsync();

        // Act: a PNG, even when it says it is a JPEG.
        var response = await client.PostAsync(Photos, Form([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(before, await CountPhotosAsync());
    }

    [Fact]
    public async Task Upload_WithoutFile_Returns400()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Editor);

        // Act
        var response = await client.PostAsync(Photos, new MultipartFormDataContent { { new StringContent("x"), "other" } });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Upload_Anonymous_Returns401AndStoresNothing()
    {
        // Arrange
        var client = factory.CreateBrowserClient();
        var before = await CountPhotosAsync();

        // Act
        var response = await client.PostAsync(Photos, Form(JpegFiles.Photo()));

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(before, await CountPhotosAsync());
    }

    [Fact]
    public async Task Upload_AsGuest_Returns403AndStoresNothing()
    {
        // Arrange
        var client = await factory.CreateClientAsync(RoleNames.Guest);
        var before = await CountPhotosAsync();

        // Act
        var response = await client.PostAsync(Photos, Form(JpegFiles.Photo()));

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(before, await CountPhotosAsync());
    }

    [Fact]
    public async Task Get_UnknownPhoto_Returns404()
    {
        // Act
        var response = await factory.CreateBrowserClient().GetAsync($"{Photos}/{Guid.NewGuid()}");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
