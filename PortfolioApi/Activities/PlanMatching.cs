using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>
/// Runs and plan days: which day a run was probably for, and the grade of a day's runs together. I confirm every
/// suggestion myself; a run I leave alone stays an extra run, graded on its own purpose.
/// </summary>
public static class PlanMatching
{
    /// <summary>A run counts towards a day at most this many days before or after it: plans move, but not far.</summary>
    private const int MaxShiftDays = 1;

    /// <summary>What a day further away costs, and what another kind of run costs; a suggestion costs at most MaxScore.</summary>
    private const double ShiftCost = 1;
    private const double OtherKindCost = 1.5;
    private const double MaxScore = 1.5;

    /// <summary>
    /// Run types that are the same kind of run for a suggestion: an easy run with strides is still an easy run, and the
    /// guess for an old run can't tell a long run from a medium-long one.
    /// </summary>
    public static string Kind(string runType) => runType switch
    {
        "recovery" or "recovery_speed" => "recovery",
        "general_aerobic" or "general_aerobic_speed" => "general_aerobic",
        "medium_long" or "long" => "long",
        "marathon_pace" or "dress_rehearsal" => "marathon_pace",
        "tune_up_race" or "race" => "race",
        _ => runType
    };

    /// <summary>
    /// A plan day for each run that isn't on one yet: the runs of one date go together (warm-up, workout, cool-down),
    /// to a day of the same date, or the day before or after when it is the same kind of run. Rest days are never
    /// suggested (I can still put a run there myself), and a day that already has runs of another date is taken. The
    /// best matches go first.
    /// </summary>
    /// <param name="unassigned">Runs without a plan day.</param>
    /// <param name="assigned">The runs already on one of these days, with their PlanDayId.</param>
    /// <param name="purpose">A run's own purpose (set or guessed).</param>
    /// <returns>Activity id → plan day.</returns>
    public static Dictionary<int, PlanDay> Suggest(TrainingPlan plan, IEnumerable<Activity> unassigned,
        IEnumerable<Activity> assigned, Func<Activity, string> purpose)
    {
        var assignedDates = assigned
            .GroupBy(a => a.PlanDayId!.Value)
            .ToDictionary(g => g.Key, g => g.Select(ActivityAnalysis.LocalDate).ToHashSet());
        var days = plan.Days.Where(d => d.RunType != TrainingPlanRules.Rest).ToList();

        var options = unassigned
            .GroupBy(ActivityAnalysis.LocalDate)
            .SelectMany(group =>
            {
                var kind = Kind(purpose(group.MaxBy(a => a.TimerSeconds)!));
                return days
                    .Select(day => (Group: group, Day: day, Shift: Math.Abs(plan.StartDate.AddDays(day.DayIndex).DayNumber - group.Key.DayNumber)))
                    .Where(o => o.Shift <= MaxShiftDays)
                    .Where(o => !assignedDates.TryGetValue(o.Day.Id, out var dates) || dates.All(d => d == group.Key))
                    .Select(o => (o.Group, o.Day, Score: o.Shift * ShiftCost + (Kind(o.Day.RunType) == kind ? 0 : OtherKindCost)))
                    .Where(o => o.Score <= MaxScore);
            })
            .OrderBy(o => o.Score)
            .ThenBy(o => o.Group.Key);

        var suggestions = new Dictionary<int, PlanDay>();
        var usedDates = new HashSet<DateOnly>();
        var usedDays = new HashSet<int>();
        foreach (var (group, day, _) in options)
        {
            if (usedDates.Contains(group.Key) || usedDays.Contains(day.Id)) continue;
            usedDates.Add(group.Key);
            usedDays.Add(day.Id);
            foreach (var run in group) suggestions[run.Id] = day;
        }
        return suggestions;
    }

    /// <summary>A plan day with a run type: its runs are one session. A run on a rest day is graded on its own.</summary>
    public static bool IsRunDay(PlanDay? day) => day is not null && day.RunType != TrainingPlanRules.Rest;

    /// <summary>
    /// The grade of the runs of one plan day together, against the day's run type and session; or of one run without a
    /// plan day, against its own purpose. The runs need their streams loaded.
    /// </summary>
    public static RunGrade? Grade(IReadOnlyCollection<Activity> runs, PlanDay? day, string? purpose, HeartRateOptions heartRate)
    {
        var runDay = IsRunDay(day) ? day : null;
        if (runs.Count == 0 || RunTypes.Find(runDay?.RunType ?? purpose) is not { } type) return null;
        return RunGrading.Grade(RunSession.From(runs), type, heartRate, runDay is null ? null : GradeTarget.FromPlanDay(runDay));
    }
}
