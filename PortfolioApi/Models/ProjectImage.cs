namespace PortfolioApi.Models;

/// <summary>EF Core entity: one screenshot belonging to a project.</summary>
public class ProjectImage
{
    public int Id { get; set; }

    /// <summary>Foreign key to the project this screenshot belongs to.</summary>
    public int ProjectId { get; set; }
    public Project? Project { get; set; }

    /// <summary>Image location, e.g. "/images/projects/screenshot.png" (served by the frontend).</summary>
    public string Url { get; set; } = string.Empty;

    /// <summary>Alt text for screen readers (WCAG 1.1.1).</summary>
    public string Alt { get; set; } = string.Empty;

    /// <summary>Position in the project's gallery (0 = first).</summary>
    public int SortOrder { get; set; }

    /// <summary>
    /// The after version of the screenshot before it: the two are shown as one before/after slider. Never on the first
    /// screenshot, and never on two in a row (ImageRules.ValidatePairs).
    /// </summary>
    public bool IsAfter { get; set; }
}
