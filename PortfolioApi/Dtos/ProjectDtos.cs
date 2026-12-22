using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace PortfolioApi.Dtos;

/// <summary>
/// What the API returns for a project. A project is open source only when it has a public GitHubUrl;
/// without one it is treated as closed source. Images are the screenshots, in gallery order.
/// </summary>
public record ProjectDto(
    int Id,
    string Title,
    string Description,
    string Category,
    string? GitHubUrl,
    DateOnly Date,
    bool InProgress,
    IReadOnlyList<string> Tags,
    IReadOnlyList<ProjectImageDto> Images);

/// <summary>
/// Request body for POST /api/projects. No Id: the database generates it. Date is nullable so that
/// [Required] can see a missing date; a plain DateOnly would silently become 0001-01-01. Images are optional;
/// their order is the gallery order.
/// </summary>
public record CreateProjectDto(
    [Required, StringLength(100, MinimumLength = 1)] string Title,
    [Required, StringLength(2000, MinimumLength = 1)] string Description,
    [Required, StringLength(50, MinimumLength = 1)] string Category,
    [Url, StringLength(300)] string? GitHubUrl,
    [Required] DateOnly? Date,
    List<string>? Tags = null,
    bool InProgress = false,
    [MaxLength(ProjectImageRules.MaxImages)] List<ProjectImageDto>? Images = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ProjectTagRules.Validate(Tags).Concat(ProjectImageRules.Validate(Images));
}

/// <summary>
/// Request body for PUT /api/projects/{id}. The Id comes from the route; Tags and Images replace the existing ones.
/// </summary>
public record UpdateProjectDto(
    [Required, StringLength(100, MinimumLength = 1)] string Title,
    [Required, StringLength(2000, MinimumLength = 1)] string Description,
    [Required, StringLength(50, MinimumLength = 1)] string Category,
    [Url, StringLength(300)] string? GitHubUrl,
    [Required] DateOnly? Date,
    List<string>? Tags = null,
    bool InProgress = false,
    [MaxLength(ProjectImageRules.MaxImages)] List<ProjectImageDto>? Images = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ProjectTagRules.Validate(Tags).Concat(ProjectImageRules.Validate(Images));
}

/// <summary>A screenshot of a project, used for both input and output. Alt text is required (WCAG 1.1.1).</summary>
public record ProjectImageDto(
    [Required, StringLength(300, MinimumLength = 1)] string Url,
    [Required, StringLength(300, MinimumLength = 1)] string Alt);

/// <summary>Business rules for project tags: at most 3, each 1–30 characters, no duplicates.</summary>
public static class ProjectTagRules
{
    public const int MaxTags = 3;
    public const int MaxTagLength = 30;

    public static IEnumerable<ValidationResult> Validate(List<string>? tags)
    {
        if (tags is null) yield break;

        string[] member = [nameof(CreateProjectDto.Tags)];

        if (tags.Count > MaxTags)
            yield return new ValidationResult($"A project can have at most {MaxTags} tags.", member);

        if (tags.Any(tag => string.IsNullOrWhiteSpace(tag) || tag.Trim().Length > MaxTagLength))
            yield return new ValidationResult($"Each tag must be 1 to {MaxTagLength} characters.", member);

        if (tags.Select(tag => tag?.Trim().ToLowerInvariant()).Distinct().Count() != tags.Count)
            yield return new ValidationResult("Tags must be unique.", member);
    }
}

/// <summary>
/// Business rules for project screenshots: at most 10, each address on this site ("/images/...") or a full https
/// address, and no screenshot twice. "//" or "/\" at the start is refused: the browser would read it as another site.
/// </summary>
public static partial class ProjectImageRules
{
    public const int MaxImages = 10;

    [GeneratedRegex(@"^(/|https://)[^\s/\\]\S*$")]
    private static partial Regex AllowedUrl();

    public static IEnumerable<ValidationResult> Validate(List<ProjectImageDto>? images)
    {
        if (images is null) yield break;

        var seen = new HashSet<string>(StringComparer.Ordinal);
        for (var index = 0; index < images.Count; index++)
        {
            var url = images[index]?.Url;
            if (string.IsNullOrEmpty(url)) continue; // [Required] on ProjectImageDto reports this one.

            string[] member = [$"{nameof(CreateProjectDto.Images)}[{index}].{nameof(ProjectImageDto.Url)}"];

            if (!AllowedUrl().IsMatch(url))
                yield return new ValidationResult("The address must start with / or https:// and contain no spaces.", member);
            else if (!seen.Add(url))
                yield return new ValidationResult("This screenshot is already in the project.", member);
        }
    }
}
