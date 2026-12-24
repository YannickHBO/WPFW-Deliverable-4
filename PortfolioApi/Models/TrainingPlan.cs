namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: a training plan I follow, from a book, laid on the calendar from its start date. The sessions are
/// the book's text: only editors get them; visitors only see the run type per day.
/// </summary>
public class TrainingPlan
{
    public int Id { get; set; }

    /// <summary>"Spring 2026": my own name for this round of the plan.</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>The Monday of the first week. Changing it moves the whole plan.</summary>
    public DateOnly StartDate { get; set; }

    /// <summary>Nothing is public until I publish it, like the activities.</summary>
    public bool IsPublished { get; set; }

    /// <summary>When the plan was imported (UTC).</summary>
    public DateTime CreatedAt { get; set; }

    public List<PlanDay> Days { get; set; } = [];
}

/// <summary>EF Core entity: one day of a training plan.</summary>
public class PlanDay
{
    public int Id { get; set; }

    public int TrainingPlanId { get; set; }

    /// <summary>Days after the plan's start date: 0 is the first Monday. The date follows from it.</summary>
    public int DayIndex { get; set; }

    /// <summary>The book's week number, counting down to the race; 0 is the race week.</summary>
    public int Week { get; set; }

    /// <summary>One of RunTypes.All, or "rest".</summary>
    public string RunType { get; set; } = string.Empty;

    /// <summary>The session as the book writes it. Editors only: it is the book's text.</summary>
    public string? Session { get; set; }

    /// <summary>The distance the session asks for, in km; null for rest days.</summary>
    public double? KmMin { get; set; }

    public double? KmMax { get; set; }

    /// <summary>
    /// The block of weeks this day is in, as the book splits the plan ("Endurance"): the calendar shows one block at
    /// a time. Null when the file has no blocks; then the calendar shows the whole plan.
    /// </summary>
    public string? Block { get; set; }

    /// <summary>My own note on the day ("legs heavy after the long run"). Private: only editors get it.</summary>
    public string? Note { get; set; }
}
