namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: something in my life that explains the training around it, such as a holiday or an injury. It
/// belongs to dates, not to a plan: every plan with those days shows it. Private until I publish it, like the runs.
/// </summary>
public class TrainingEvent
{
    public int Id { get; set; }

    /// <summary>One of TrainingEventRules.Kinds.</summary>
    public string Kind { get; set; } = string.Empty;

    /// <summary>For an injury: one of TrainingEventRules.InjuryTypes, or null when I didn't say. Null for other kinds.</summary>
    public string? InjuryType { get; set; }

    /// <summary>The first day.</summary>
    public DateOnly From { get; set; }

    /// <summary>The last day; the same as From for a one-day event.</summary>
    public DateOnly To { get; set; }

    /// <summary>My own words ("left calf"). Editors only, also when the event is published.</summary>
    public string? Note { get; set; }

    public bool IsPublished { get; set; }
}
