using System.Diagnostics.CodeAnalysis;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;

namespace PortfolioApi.Demo;

/// <summary>
/// The demo's own texts (DemoData: plan names, sessions, notes) in Dutch for a Dutch visitor. The demo stores them in
/// English: the grading reads the sessions ("at marathon pace"), so they are only translated on the way out. A text a
/// visitor typed comes back as it is.
/// </summary>
public static class DemoDutch
{
    private static readonly Dictionary<string, string> Texts = new()
    {
        [DemoData.PlanName] = "4 weken naar een halve marathon",
        [DemoData.PastPlanName] = "4 weken naar een 10 km",

        ["Half marathon"] = "Halve marathon",
        ["10K"] = "10 km",
        ["Easy 6 km"] = "Rustig 6 km",
        ["Easy 7 km"] = "Rustig 7 km",
        ["Easy 8 km"] = "Rustig 8 km",
        ["Easy 10 km"] = "Rustig 10 km",
        ["Easy 7 km with 6 short sprints"] = "Rustig 7 km met 6 korte sprints",
        ["Easy 10 km with 8 short sprints"] = "Rustig 10 km met 8 korte sprints",
        ["Recovery: 5 km, very easy"] = "Herstel: 5 km, heel rustig",
        ["Recovery: 6 km, very easy"] = "Herstel: 6 km, heel rustig",
        ["Recovery 4 km with 4 short sprints"] = "Herstel 4 km met 4 korte sprints",
        ["Recovery 5 km with 4 short sprints"] = "Herstel 5 km met 4 korte sprints",
        ["Recovery 6 km with 6 short sprints"] = "Herstel 6 km met 6 korte sprints",
        ["Mid-long: 10 km"] = "Middellang: 10 km",
        ["Mid-long: 14 km"] = "Middellang: 14 km",
        ["Mid-long: 15 km"] = "Middellang: 15 km",
        ["Long run: 12 km"] = "Lange duurloop: 12 km",
        ["Long run: 14 km"] = "Lange duurloop: 14 km",
        ["Long run: 18 km"] = "Lange duurloop: 18 km",
        ["Long run: 20 km"] = "Lange duurloop: 20 km",
        ["Tempo: 8 km with 15 minutes at tempo pace"] = "Tempo: 8 km, waarvan 15 minuten op tempo",
        ["Tempo: 8 km with 20 minutes at tempo pace"] = "Tempo: 8 km, waarvan 20 minuten op tempo",
        ["Tempo: 10 km with 20 minutes at tempo pace"] = "Tempo: 10 km, waarvan 20 minuten op tempo",
        ["Tempo: 11 km with 25 minutes at tempo pace"] = "Tempo: 11 km, waarvan 25 minuten op tempo",
        ["Intervals: 9 km with 4 × 1 km fast"] = "Intervallen: 9 km met 4 × 1 km snel",
        ["Intervals: 12 km with 5 × 1 km fast"] = "Intervallen: 12 km met 5 × 1 km snel",
        ["Race pace: 14 km with 40 minutes at marathon pace"] = "Racetempo: 14 km, waarvan 40 minuten op marathontempo",
        ["Rehearsal: 7 km with 10 minutes at race pace"] = "Generale repetitie: 7 km, waarvan 10 minuten op racetempo",
        ["Rehearsal: 10 km with 15 minutes at race pace"] = "Generale repetitie: 10 km, waarvan 15 minuten op racetempo",

        ["A sore calf"] = "Een pijnlijke kuit",
        ["A cold"] = "Een verkoudheid",
        ["Too warm. Held marathon pace for 25 minutes, then eased off."] =
            "Te warm. 25 minuten marathontempo volgehouden, daarna rustiger aan gedaan.",
        ["Still a bit ill. Stopped at 12 km."] = "Nog wat ziek. Gestopt bij 12 km."
    };

    /// <summary>The demo's text in the language of the request; any other text as it is.</summary>
    [return: NotNullIfNotNull(nameof(text))]
    public static string? Text(string? text) =>
        text is not null && Language.IsDutch && Texts.TryGetValue(text, out var dutch) ? dutch : text;

    public static TrainingPlanSummaryDto Localize(TrainingPlanSummaryDto plan) => plan with { Name = Text(plan.Name) };

    public static TrainingPlanDto Localize(TrainingPlanDto plan) => !Language.IsDutch ? plan : plan with
    {
        Summary = Localize(plan.Summary),
        Days = plan.Days.Select(day => day with { Session = Text(day.Session), Note = Text(day.Note) }).ToList(),
        Events = plan.Events.Select(e => e with { Note = Text(e.Note) }).ToList()
    };
}
