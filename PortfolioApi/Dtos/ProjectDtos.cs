using System.ComponentModel.DataAnnotations;
using PortfolioApi.Localization;

namespace PortfolioApi.Dtos;

/// <summary>
/// What the API returns for a project. A project is open source only when it has a public GitHubUrl;
/// without one it is treated as closed source. Images are the screenshots, in gallery order. TryItUrl: where the
/// project can be tried out, such as "/play/us-states"; null when it can't. TitleNl and DescriptionNl: the Dutch
/// version, null where there is none.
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
    IReadOnlyList<ProjectImageDto> Images,
    string? TryItUrl,
    string? TitleNl,
    string? DescriptionNl);

/// <summary>
/// Request body for POST /api/projects. No Id: the database generates it. Date is nullable so that
/// [Required] can see a missing date; a plain DateOnly would silently become 0001-01-01. Images are optional;
/// their order is the gallery order. TryItUrl is a page on this site ("/play/...") or a full https address.
/// TitleNl and DescriptionNl are optional, each on its own: the site shows the English one where there is no Dutch one.
/// </summary>
public record CreateProjectDto(
    [Required, StringLength(100, MinimumLength = 1)] string Title,
    [Required, StringLength(2000, MinimumLength = 1)] string Description,
    [Required, StringLength(50, MinimumLength = 1)] string Category,
    [Url, StringLength(300)] string? GitHubUrl,
    [Required] DateOnly? Date,
    List<string>? Tags = null,
    bool InProgress = false,
    [MaxLength(ImageRules.MaxImages)] List<ProjectImageDto>? Images = null,
    [StringLength(300)] string? TryItUrl = null,
    [StringLength(100)] string? TitleNl = null,
    [StringLength(2000)] string? DescriptionNl = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ProjectTagRules.Validate(Tags)
            .Concat(ImageRules.Validate(Images?.Select(i => i?.Url), "screenshot", "project"))
            .Concat(ImageRules.ValidatePairs(Images?.Select(i => i?.IsAfter ?? false)))
            .Concat(ProjectTagRules.ValidateTryItUrl(TryItUrl));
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
    [MaxLength(ImageRules.MaxImages)] List<ProjectImageDto>? Images = null,
    [StringLength(300)] string? TryItUrl = null,
    [StringLength(100)] string? TitleNl = null,
    [StringLength(2000)] string? DescriptionNl = null) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        ProjectTagRules.Validate(Tags)
            .Concat(ImageRules.Validate(Images?.Select(i => i?.Url), "screenshot", "project"))
            .Concat(ImageRules.ValidatePairs(Images?.Select(i => i?.IsAfter ?? false)))
            .Concat(ProjectTagRules.ValidateTryItUrl(TryItUrl));
}

/// <summary>
/// A screenshot of a project, used for both input and output. Alt text is required (WCAG 1.1.1). IsAfter: the after
/// version of the screenshot before it, shown together as a before/after slider.
/// </summary>
public record ProjectImageDto(
    [Required, StringLength(300, MinimumLength = 1)] string Url,
    [Required, StringLength(300, MinimumLength = 1)] string Alt,
    bool IsAfter = false);

/// <summary>
/// Business rules for project tags: at most 3, each 1–30 characters, no duplicates. And for the "Try it" link.
/// </summary>
public static class ProjectTagRules
{
    public const int MaxTags = 3;
    public const int MaxTagLength = 30;

    public static IEnumerable<ValidationResult> Validate(List<string>? tags)
    {
        if (tags is null) yield break;

        string[] member = [nameof(CreateProjectDto.Tags)];

        if (tags.Count > MaxTags)
            yield return new ValidationResult(Language.Pick($"A project can have at most {MaxTags} tags.", $"Een project heeft hoogstens {MaxTags} tags."), member);

        if (tags.Any(tag => string.IsNullOrWhiteSpace(tag) || tag.Trim().Length > MaxTagLength))
            yield return new ValidationResult(Language.Pick($"Each tag must be 1 to {MaxTagLength} characters.", $"Elke tag heeft 1 tot en met {MaxTagLength} tekens."), member);

        if (tags.Select(tag => tag?.Trim().ToLowerInvariant()).Distinct().Count() != tags.Count)
            yield return new ValidationResult(Language.Pick("Tags must be unique.", "Elke tag mag maar één keer voorkomen."), member);
    }

    /// <summary>The same rule as for image addresses: on this site or https, without spaces.</summary>
    public static IEnumerable<ValidationResult> ValidateTryItUrl(string? url)
    {
        if (!string.IsNullOrEmpty(url) && !ImageRules.IsAllowedAddress(url))
            yield return new ValidationResult(ImageRules.AddressMessage, [nameof(CreateProjectDto.TryItUrl)]);
    }
}
