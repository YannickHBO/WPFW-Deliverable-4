namespace PortfolioApi.Models;

/// <summary>EF Core entity. Never exposed directly by the API — see Dtos/ProjectDtos.cs.</summary>
public class Project
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    /// <summary>
    /// The Dutch title and description, both optional: the site shows the English one where there is no Dutch one.
    /// Category and tags have no Dutch version: they are terms that are used in English in Dutch too.
    /// </summary>
    public string? TitleNl { get; set; }
    public string? DescriptionNl { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? GitHubUrl { get; set; }

    /// <summary>Where the project can be tried out: a page on this site ("/play/...") or a full https address.</summary>
    public string? TryItUrl { get; set; }
    public DateOnly Date { get; set; }

    /// <summary>True while I'm still working on the project.</summary>
    public bool InProgress { get; set; }

    /// <summary>Skills or programming languages used (max 3). Stored by EF Core as a JSON array column.</summary>
    public List<string> Tags { get; set; } = [];

    /// <summary>Optional screenshots shown with the project (one-to-many).</summary>
    public List<ProjectImage> Images { get; set; } = [];
}
