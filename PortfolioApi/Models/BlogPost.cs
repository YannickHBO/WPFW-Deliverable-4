namespace PortfolioApi.Models;

/// <summary>EF Core entity. Never exposed directly by the API — see Dtos/BlogPostDtos.cs.</summary>
public class BlogPost
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;

    /// <summary>
    /// The Dutch title and text, both optional: the site shows the English one where there is no Dutch one.
    /// </summary>
    public string? TitleNl { get; set; }
    public string? ContentNl { get; set; }
    public DateTime PublishedDate { get; set; }

    /// <summary>
    /// The full git commit SHA (40 characters) for the first posts of this site, which are commits from
    /// the repository; null for every other post. Only set by the seed data, never by the API's
    /// create/update routes.
    /// </summary>
    public string? CommitSha { get; set; }

    /// <summary>Optional photos shown with the post (one-to-many).</summary>
    public List<BlogPostImage> Images { get; set; } = [];
}
