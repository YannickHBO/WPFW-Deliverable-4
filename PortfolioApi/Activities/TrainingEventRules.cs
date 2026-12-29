using PortfolioApi.Localization;

namespace PortfolioApi.Activities;

/// <summary>What an event on the training calendar can be.</summary>
public static class TrainingEventRules
{
    public const string Holiday = "holiday";
    public const string Injury = "injury";
    public const string Illness = "illness";
    public const string Other = "other";

    /// <summary>In the order the calendar names them.</summary>
    public static readonly IReadOnlyList<string> Kinds = [Holiday, Injury, Illness, Other];

    /// <summary>The kinds that explain missed training: a finished plan gets them as tags with its score.</summary>
    public static readonly IReadOnlyList<string> TagKinds = [Injury, Illness, Holiday];

    public const int MaxKindLength = 20;
    public const int MaxNoteLength = 200;

    /// <summary>The longest event in days: a year.</summary>
    public const int MaxDays = 366;

    /// <summary>What is wrong with an event, per field: a known kind, and an end on or after the start, at most a year later.</summary>
    public static List<(string Field, string Message)> Problems(string? kind, DateOnly from, DateOnly to)
    {
        var problems = new List<(string, string)>();
        if (!Kinds.Contains(kind)) problems.Add(("Kind", Language.Pick($"Kind is one of: {string.Join(", ", Kinds)}.", $"Het soort is een van: {string.Join(", ", Kinds)}.")));
        if (to < from) problems.Add(("To", Language.Pick("The end can't be before the start.", "Het einde kan niet voor het begin liggen.")));
        else if (to.DayNumber - from.DayNumber + 1 > MaxDays) problems.Add(("To", Language.Pick("An event is at most a year long.", "Een gebeurtenis duurt hoogstens een jaar.")));
        return problems;
    }
}
