using System.ComponentModel.DataAnnotations;

namespace PortfolioApi.Dtos;

/// <summary>
/// What the API returns for a blog post. Images are in gallery order. CommitSha and CommitUrl are only
/// set for the first posts of this site, which are git commits; they are null for every other post.
/// TitleNl and ContentNl: the Dutch version, null where there is none.
/// </summary>
public record BlogPostDto(
    int Id,
    string Title,
    string Content,
    DateTime PublishedDate,
    IReadOnlyList<BlogPostImageDto> Images,
    string? CommitSha,
    string? CommitUrl,
    string? TitleNl,
    string? ContentNl);

/// <summary>
/// Request body for POST /api/blogposts. Images are optional; their order is the gallery order, and ImageRules
/// checks their addresses. PublishedDate is nullable so that [Required] can see a missing date (see ProjectDtos.cs).
/// TitleNl and ContentNl are optional, each on its own: the site shows the English one where there is no Dutch one.
/// </summary>
public record CreateBlogPostDto(
    [Required, StringLength(150, MinimumLength = 1)] string Title,
    [Required, MinLength(1)] string Content,
    [Required] DateTime? PublishedDate,
    [MaxLength(ImageRules.MaxImages)] List<BlogPostImageDto>? Images = null,
    [StringLength(150)] string? TitleNl = null,
    string? ContentNl = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ImageRules.Validate(Images?.Select(i => i?.Url), "photo", "post");
}

/// <summary>Request body for PUT /api/blogposts/{id}. The images sent here replace the existing ones.</summary>
public record UpdateBlogPostDto(
    [Required, StringLength(150, MinimumLength = 1)] string Title,
    [Required, MinLength(1)] string Content,
    [Required] DateTime? PublishedDate,
    [MaxLength(ImageRules.MaxImages)] List<BlogPostImageDto>? Images = null,
    [StringLength(150)] string? TitleNl = null,
    string? ContentNl = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ImageRules.Validate(Images?.Select(i => i?.Url), "photo", "post");
}

/// <summary>An image in a blog post, used for both input and output. Alt text is required (WCAG 1.1.1).</summary>
public record BlogPostImageDto(
    [Required, StringLength(300, MinimumLength = 1)] string Url,
    [Required, StringLength(300, MinimumLength = 1)] string Alt);
