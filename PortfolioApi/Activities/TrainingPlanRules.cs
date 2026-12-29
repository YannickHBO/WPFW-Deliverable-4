using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>What a training plan may be, and how the lines of its file become days on the calendar.</summary>
public static class TrainingPlanRules
{
    public const int MaxNameLength = 100;

    /// <summary>The book's longest session is about 110 characters.</summary>
    public const int MaxSessionLength = 300;

    /// <summary>The longest distance a day may ask for, in km: a marathon and a bit.</summary>
    public const double MaxKm = 100;

    /// <summary>Plans in the book run up to 24 weeks; 30 leaves room.</summary>
    public const int MaxWeeks = 30;

    public const int MaxDays = MaxWeeks * 7;

    /// <summary>A day's note: a few sentences.</summary>
    public const int MaxNoteLength = 500;

    /// <summary>"Threshold and endurance" is 23 characters.</summary>
    public const int MaxBlockLength = 40;

    /// <summary>The run type of a day without running.</summary>
    public const string Rest = "rest";

    /// <summary>The week label of the race week in the plan file; stored as week 0.</summary>
    public const string RaceWeek = "race";

    private static readonly string[] DayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    public static bool IsKnownRunType(string? code) => code == Rest || RunTypes.Find(code) is not null;

    /// <summary>
    /// Turns the lines into days. Weeks count down to the race (17, 16 ... 1, race), so the highest week comes first.
    /// </summary>
    /// <returns>The days, or the problems with the file (then the days are empty).</returns>
    public static (List<PlanDay> Days, List<string> Errors) ToDays(IReadOnlyList<PlanDayLineDto> lines)
    {
        var errors = new List<string>();
        var parsed = new List<(int Week, int Day, PlanDayLineDto Line)>();
        foreach (var (line, index) in lines.Select((line, index) => (line, index)))
        {
            var number = index + 1;
            int? week = line.Week == RaceWeek ? 0
                : int.TryParse(line.Week, out var value) && value is >= 1 and <= MaxWeeks ? value
                : null;
            var day = Array.IndexOf(DayNames, line.Day);
            if (week is null)
                errors.Add(Language.Pick($"Line {number}: the week is a number from 1 to {MaxWeeks}, or \"{RaceWeek}\".",
                    $"Regel {number}: de week is een getal van 1 tot en met {MaxWeeks}, of \"{RaceWeek}\"."));
            if (day < 0)
                errors.Add(Language.Pick($"Line {number}: the day is Mon, Tue, Wed, Thu, Fri, Sat or Sun.",
                    $"Regel {number}: de dag is Mon, Tue, Wed, Thu, Fri, Sat of Sun."));
            if (!IsKnownRunType(line.Type))
                errors.Add(Language.Pick($"Line {number}: \"{line.Type}\" is no run type.", $"Regel {number}: \"{line.Type}\" is geen soort loop."));
            if (line.KmMin > line.KmMax)
                errors.Add(Language.Pick($"Line {number}: the shortest distance is longer than the longest.",
                    $"Regel {number}: de kortste afstand is langer dan de langste."));
            if (week is not null && day >= 0) parsed.Add((week.Value, day, line));
        }

        foreach (var twice in parsed.GroupBy(p => (p.Week, p.Day)).Where(g => g.Count() > 1))
            errors.Add(Language.Pick($"{WeekName(twice.Key.Week)} {DayNames[twice.Key.Day]} is in the file more than once.",
                $"{WeekName(twice.Key.Week)} {DayNames[twice.Key.Day]} staat meer dan eens in het bestand."));

        // The race week (0) comes after week 1.
        var weeks = parsed.Select(p => p.Week).Distinct().OrderByDescending(week => week == 0 ? int.MinValue : week).ToList();
        var blocks = BlockPerWeek(parsed.Select(p => (p.Week, p.Line.Block)), weeks, errors);
        if (errors.Count > 0) return ([], errors);

        var order = weeks.Select((week, position) => (week, position)).ToDictionary(w => w.week, w => w.position);

        var days = parsed
            .Select(p => new PlanDay
            {
                DayIndex = order[p.Week] * 7 + p.Day,
                Week = p.Week,
                RunType = p.Line.Type!,
                Session = string.IsNullOrWhiteSpace(p.Line.Session) ? null : p.Line.Session.Trim(),
                KmMin = p.Line.KmMin,
                KmMax = p.Line.KmMax,
                Block = blocks.GetValueOrDefault(p.Week)
            })
            .OrderBy(d => d.DayIndex)
            .ToList();
        return (days, errors);
    }

    /// <summary>
    /// The block of each week: every week in one block, every block in one piece. A file without blocks is fine; a
    /// file with some weeks in a block needs all of them in one.
    /// </summary>
    private static Dictionary<int, string> BlockPerWeek(IEnumerable<(int Week, string? Block)> days, List<int> weeks,
        List<string> errors)
    {
        var named = days
            .Where(d => !string.IsNullOrWhiteSpace(d.Block))
            .GroupBy(d => d.Week)
            .ToDictionary(g => g.Key, g => g.Select(d => d.Block!.Trim()).Distinct().ToList());
        if (named.Count == 0) return [];

        foreach (var week in weeks)
        {
            if (!named.TryGetValue(week, out var names))
                errors.Add(Language.Pick($"{WeekName(week)} has no block.", $"{WeekName(week)} heeft geen blok."));
            else if (names.Count > 1)
                errors.Add(Language.Pick($"{WeekName(week)} is in more than one block.", $"{WeekName(week)} staat in meer dan één blok."));
        }
        if (errors.Count > 0) return [];

        var blocks = weeks.ToDictionary(week => week, week => named[week][0]);
        var seen = new HashSet<string>();
        string? previous = null;
        foreach (var block in weeks.Select(week => blocks[week]))
        {
            if (block != previous && !seen.Add(block)) errors.Add(Language.Pick($"The block \"{block}\" is split up.", $"Het blok \"{block}\" is opgesplitst."));
            previous = block;
        }
        return blocks;
    }

    /// <summary>"Week 17", or "Race week" ("Raceweek").</summary>
    public static string WeekName(int week) => week == 0 ? Language.Pick("Race week", "Raceweek") : $"Week {week}";
}
