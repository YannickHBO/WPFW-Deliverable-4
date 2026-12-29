using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Mappings;

/// <summary>Converts between the Project/ProjectImage entities and their DTOs.</summary>
public static class ProjectMappings
{
    public static ProjectDto ToDto(this Project project) =>
        new(project.Id, project.Title, project.Description, project.Category, project.GitHubUrl, project.Date,
            project.InProgress, project.Tags.ToList(),
            project.Images
                .OrderBy(image => image.SortOrder)
                .Select(image => new ProjectImageDto(image.Url, image.Alt, image.IsAfter))
                .ToList(),
            project.TryItUrl, project.TitleNl, project.DescriptionNl);

    public static Project ToEntity(this CreateProjectDto dto) => new()
    {
        Title = dto.Title,
        Description = dto.Description,
        TitleNl = EmptyToNull(dto.TitleNl),
        DescriptionNl = EmptyToNull(dto.DescriptionNl),
        Category = dto.Category,
        GitHubUrl = dto.GitHubUrl,
        TryItUrl = EmptyToNull(dto.TryItUrl),
        Date = dto.Date!.Value, // [Required], so never null here
        InProgress = dto.InProgress,
        Tags = CleanTags(dto.Tags),
        Images = ToImageEntities(dto.Images)
    };

    /// <remarks>The project's images must be loaded (Include) so the old ones can be replaced.</remarks>
    public static void ApplyTo(this UpdateProjectDto dto, Project project)
    {
        project.Title = dto.Title;
        project.Description = dto.Description;
        project.TitleNl = EmptyToNull(dto.TitleNl);
        project.DescriptionNl = EmptyToNull(dto.DescriptionNl);
        project.Category = dto.Category;
        project.GitHubUrl = dto.GitHubUrl;
        project.TryItUrl = EmptyToNull(dto.TryItUrl);
        project.Date = dto.Date!.Value;
        project.InProgress = dto.InProgress;
        project.Tags = CleanTags(dto.Tags);
        project.Images.Clear();
        project.Images.AddRange(ToImageEntities(dto.Images));
    }

    private static string? EmptyToNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;

    private static List<string> CleanTags(IEnumerable<string>? tags) =>
        (tags ?? []).Select(tag => tag.Trim()).ToList();

    private static List<ProjectImage> ToImageEntities(IEnumerable<ProjectImageDto>? images) =>
        (images ?? [])
            .Select((image, index) => new ProjectImage
            {
                Url = image.Url, Alt = image.Alt, SortOrder = index, IsAfter = image.IsAfter
            })
            .ToList();
}
