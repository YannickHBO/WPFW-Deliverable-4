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
    public const int MaxInjuryTypeLength = 20;

    /// <summary>
    /// A kind of injury and how long runners usually take to recover from it, in days from the first day of pain: from
    /// the shortest to the longest typical recovery.
    /// </summary>
    public sealed record InjuryType(string Key, int ShortestDays, int LongestDays);

    /// <summary>
    /// In the order the calendar names them. Muscle, tendon and overuse run from the first to the third quartile of the
    /// matching diagnoses among recreational runners in RUN CLEVER (Mulvad et al., 2018, table 2). A sprain runs from the
    /// shortest mean lay-off to the 4 weeks that 83 to 89% of sprains stay within (D'Hooghe et al., 2020). A bone stress
    /// injury runs from the quickest to the slowest pooled return to sport per bone (Hoenig et al., 2023).
    /// </summary>
    public static readonly IReadOnlyList<InjuryType> InjuryTypes =
    [
        new("muscle", 11, 70),   // calf strains: gastrocnemius Q1 10.5 days; soleus and gastrocnemius Q3 70
        new("tendon", 42, 207),  // Achilles and gluteus medius tendinopathy: Q1 42; Achilles Q3 207
        new("overuse", 28, 126), // runner's knee Q1 28 ... shin splints Q3 126; IT band and plantar fasciitis in between
        new("sprain", 7, 28),
        new("bone", 44, 127)     // posteromedial tibia 44 ... navicular 127
    ];

    /// <summary>
    /// An event's last day. An injury is always one day: hardly anyone knows the day one ends, and its type gives the
    /// usual recovery. Other events end on their last day, or are one day without one.
    /// </summary>
    public static DateOnly LastDay(string? kind, DateOnly from, DateOnly? to) => kind == Injury ? from : to ?? from;

    /// <summary>The injury type with this key, or null.</summary>
    public static InjuryType? InjuryTypeOf(string? key) => InjuryTypes.FirstOrDefault(t => t.Key == key);

    /// <summary>The longest event in days: a year.</summary>
    public const int MaxDays = 366;

    /// <summary>
    /// What is wrong with an event, per field: a known kind, a known injury type and only on an injury (none is fine),
    /// and an end on or after the start, at most a year later.
    /// </summary>
    public static List<(string Field, string Message)> Problems(string? kind, string? injuryType, DateOnly from, DateOnly to)
    {
        var problems = new List<(string, string)>();
        if (!Kinds.Contains(kind)) problems.Add(("Kind", Language.Pick($"Kind is one of: {string.Join(", ", Kinds)}.", $"Het soort is een van: {string.Join(", ", Kinds)}.")));
        else if (injuryType is not null && kind != Injury) problems.Add(("InjuryType", Language.Pick("Only an injury has a type.", "Alleen een blessure heeft een type.")));
        else if (injuryType is not null && InjuryTypeOf(injuryType) is null)
        {
            var keys = string.Join(", ", InjuryTypes.Select(t => t.Key));
            problems.Add(("InjuryType", Language.Pick($"The type is one of: {keys}.", $"Het type is een van: {keys}.")));
        }
        if (to < from) problems.Add(("To", Language.Pick("The end can't be before the start.", "Het einde kan niet voor het begin liggen.")));
        else if (to.DayNumber - from.DayNumber + 1 > MaxDays) problems.Add(("To", Language.Pick("An event is at most a year long.", "Een gebeurtenis duurt hoogstens een jaar.")));
        return problems;
    }
}
