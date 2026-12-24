using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Services;

/// <summary>My training plans: the book's sessions only leave the API for editors.</summary>
public class TrainingPlanService(PortfolioDbContext db, IHeartRateService heartRates, ITrainingEventService events,
    TimeProvider time) : ITrainingPlanService
{
    public async Task<IReadOnlyList<TrainingPlanSummaryDto>> ListAsync(bool asEditor)
    {
        var plans = await db.TrainingPlans
            .AsNoTracking()
            .Where(p => asEditor || p.IsPublished)
            .OrderByDescending(p => p.StartDate)
            .Select(p => new { p.Id, p.Name, p.StartDate, p.IsPublished, LastDay = p.Days.Max(d => (int?)d.DayIndex) ?? 0 })
            .ToListAsync();

        // Every finished plan with its score, to compare them: the one to beat. Visitors only get published plans.
        var summaries = new List<TrainingPlanSummaryDto>();
        foreach (var p in plans)
        {
            PlanScore? score = null;
            if (IsFinished(p.StartDate.AddDays(p.LastDay)))
            {
                var plan = await db.TrainingPlans.AsNoTracking().Include(x => x.Days).SingleAsync(x => x.Id == p.Id);
                score = await ScoreAsync(plan, asEditor);
            }
            summaries.Add(Summary(p.Id, p.Name, p.StartDate, p.IsPublished, p.LastDay, score));
        }
        return summaries;
    }

    public async Task<TrainingPlanDto?> GetAsync(int id, bool asEditor)
    {
        var plan = await db.TrainingPlans
            .AsNoTracking()
            .Include(p => p.Days)
            .SingleOrDefaultAsync(p => p.Id == id && (asEditor || p.IsPublished));
        if (plan is null) return null;

        var days = plan.Days
            .OrderBy(d => d.DayIndex)
            .Select(d => new PlanDayDto(
                plan.StartDate.AddDays(d.DayIndex),
                d.Week,
                d.RunType,
                asEditor ? d.Session : null,
                asEditor ? d.KmMin : null,
                asEditor ? d.KmMax : null,
                d.Block,
                asEditor ? d.Note : null))
            .ToList();
        var (assigned, unassigned) = await RunsAsync(plan, withStreams: true, asEditor);
        // Every run with the heart rate of its own date: the resting heart rate drops over a plan.
        var heartRate = await heartRates.HistoryAsync();
        var suggestions = asEditor ? Suggest(plan, assigned, unassigned, heartRate) : [];
        // A run day's runs share one grade; a run on a rest day, or without a day, has its own.
        var grades = assigned
            .Where(a => PlanMatching.IsRunDay(a.PlanDay))
            .GroupBy(a => a.PlanDayId!.Value)
            .SelectMany(g =>
            {
                var grade = PlanMatching.Grade(g.ToList(), g.First().PlanDay, null, heartRate.For(g.First()));
                return g.Select(a => (a.Id, grade));
            })
            .Concat(assigned.Where(a => !PlanMatching.IsRunDay(a.PlanDay)).Concat(unassigned).Select(a => (a.Id,
                PlanMatching.Grade([a], null, RunTypes.PurposeOf(a, heartRate.For(a)), heartRate.For(a)))))
            .ToDictionary(v => v.Id, v => v.Item2);

        var runs = assigned.Concat(unassigned)
            .OrderBy(a => a.StartTime)
            .Select(a => new PlanRunDto(
                a.Id,
                ActivityAnalysis.LocalDate(a),
                a.PlanDay is { } day ? plan.StartDate.AddDays(day.DayIndex) : null,
                suggestions.TryGetValue(a.Id, out var suggested) ? plan.StartDate.AddDays(suggested.DayIndex) : null,
                ActivityAnalysis.Distance(a),
                a.TimerSeconds,
                RunTypes.PurposeOf(a, heartRate.For(a))!,
                a.IsPublished,
                grades[a.Id]))
            .ToList();

        // The bands from the plan's start, and again from every heart-rate change during the plan.
        var lastDay = plan.Days.Max(d => (int?)d.DayIndex) ?? 0;
        var endDate = plan.StartDate.AddDays(lastDay);
        var bandSets = heartRate.Periods
            .Select(p => p.From)
            .Where(from => from > plan.StartDate && from <= endDate)
            .Prepend(plan.StartDate)
            .Select(from => new HeartRateBandSetDto(from, Bands(heartRate.For(from))))
            .ToList();

        // Editors already have every run and grade; visitors only got the published runs, and the score counts all.
        PlanScore? score = !IsFinished(endDate) ? null
            : asEditor ? await ScoreAsync(plan, assigned, a => grades[a.Id], asEditor: true)
            : await ScoreAsync(plan, asEditor: false);
        return new TrainingPlanDto(Summary(plan.Id, plan.Name, plan.StartDate, plan.IsPublished, lastDay, score),
            days, runs, bandSets, await events.BetweenAsync(plan.StartDate, endDate, asEditor));
    }

    /// <summary>A plan is over the day after race day.</summary>
    private bool IsFinished(DateOnly endDate) => endDate < DateOnly.FromDateTime(time.GetLocalNow().DateTime);

    /// <summary>
    /// The score of a finished plan, from all its runs, also unpublished ones: publishing the plan publishes its score.
    /// The tags come from the events visitors may see, so an unpublished injury stays private.
    /// </summary>
    private async Task<PlanScore> ScoreAsync(TrainingPlan plan, bool asEditor)
    {
        var (assigned, _) = await RunsAsync(plan, withStreams: true, asEditor: true);
        var heartRate = await heartRates.HistoryAsync();
        return await ScoreAsync(plan, assigned, a => SessionGrade(assigned, a, heartRate), asEditor);
    }

    /// <param name="gradeOf">The grade a run shares with its run day.</param>
    private async Task<PlanScore> ScoreAsync(TrainingPlan plan, List<Activity> assigned, Func<Activity, RunGrade?> gradeOf,
        bool asEditor)
    {
        var sessions = assigned
            .Where(a => PlanMatching.IsRunDay(a.PlanDay))
            .GroupBy(a => a.PlanDayId!.Value)
            .ToDictionary(g => g.Key, g => (g.Sum(a => ActivityAnalysis.Distance(a) ?? 0) / 1000, gradeOf(g.First())));
        var endDate = plan.StartDate.AddDays(plan.Days.Max(d => (int?)d.DayIndex) ?? 0);
        var during = await events.BetweenAsync(plan.StartDate, endDate, asEditor);
        return PlanScoring.Score(plan.Days, sessions, during.Select(e => e.Kind));
    }

    /// <summary>The grade of the run day this run is on, all its runs together.</summary>
    private static RunGrade? SessionGrade(List<Activity> assigned, Activity run, HeartRateHistory heartRate) =>
        PlanMatching.Grade(assigned.Where(a => a.PlanDayId == run.PlanDayId).ToList(), run.PlanDay, null, heartRate.For(run));

    public async Task<int?> AcceptSuggestionsAsync(int id)
    {
        var plan = await db.TrainingPlans.AsNoTracking().Include(p => p.Days).SingleOrDefaultAsync(p => p.Id == id);
        if (plan is null) return null;

        var (assigned, unassigned) = await RunsAsync(plan, withStreams: false, asEditor: true);
        var suggestions = Suggest(plan, assigned, unassigned, await heartRates.HistoryAsync());
        var ids = suggestions.Keys.ToList();
        var runs = await db.Activities.Where(a => ids.Contains(a.Id)).ToListAsync();
        foreach (var run in runs)
        {
            run.PlanDayId = suggestions[run.Id].Id;
            run.Purpose = suggestions[run.Id].RunType;
        }
        await db.SaveChangesAsync();
        return runs.Count;
    }

    /// <summary>
    /// The runs on this plan's days, and the runs without a day within its dates (by the watch's local date). Visitors
    /// only get published ones.
    /// </summary>
    private async Task<(List<Activity> Assigned, List<Activity> Unassigned)> RunsAsync(TrainingPlan plan, bool withStreams,
        bool asEditor)
    {
        var first = plan.StartDate;
        var last = plan.StartDate.AddDays(plan.Days.Max(d => (int?)d.DayIndex) ?? 0);
        // The local date can be a day off from UTC; the exact filter follows in memory.
        var from = first.AddDays(-1).ToDateTime(TimeOnly.MinValue);
        var to = last.AddDays(2).ToDateTime(TimeOnly.MinValue);

        IQueryable<Activity> query = db.Activities.AsNoTracking().Include(a => a.PlanDay);
        if (withStreams) query = query.Include(a => a.Stream);
        var runs = await query
            .Where(a => a.Sport == "running" && (asEditor || a.IsPublished))
            .Where(a => a.PlanDay!.TrainingPlanId == plan.Id
                        || (a.PlanDayId == null && a.StartTime >= from && a.StartTime < to))
            .ToListAsync();

        var assigned = runs.Where(a => a.PlanDayId is not null).ToList();
        var unassigned = runs
            .Where(a => a.PlanDayId is null)
            .Where(a => ActivityAnalysis.LocalDate(a) >= first && ActivityAnalysis.LocalDate(a) <= last)
            .ToList();
        return (assigned, unassigned);
    }

    private static Dictionary<int, PlanDay> Suggest(TrainingPlan plan, List<Activity> assigned, List<Activity> unassigned,
        HeartRateHistory heartRate) =>
        PlanMatching.Suggest(plan, unassigned, assigned, a => RunTypes.PurposeOf(a, heartRate.For(a))!);

    /// <summary>The band of each run type that has one, from easy to hard.</summary>
    private static List<HeartRateBandDto> Bands(HeartRateOptions heartRate) => RunTypes.All
        .Where(t => t.MaxShare is not null)
        .Select(t => new HeartRateBandDto(t.Code, t.MinBpm(heartRate), t.MaxBpm(heartRate)!.Value))
        .ToList();

    public async Task<(TrainingPlanSummaryDto? Plan, IReadOnlyList<string> Errors)> CreateAsync(string name,
        DateOnly startDate, IReadOnlyList<PlanDayLineDto> lines)
    {
        var (days, errors) = TrainingPlanRules.ToDays(lines);
        if (errors.Count > 0) return (null, errors);

        var plan = new TrainingPlan
        {
            Name = name.Trim(),
            StartDate = startDate,
            CreatedAt = DateTime.UtcNow,
            Days = days
        };
        db.TrainingPlans.Add(plan);
        await db.SaveChangesAsync();
        return (Summary(plan.Id, plan.Name, plan.StartDate, plan.IsPublished, days.Max(d => d.DayIndex), null), []);
    }

    public async Task<bool> UpdateAsync(int id, string name, DateOnly startDate, bool isPublished) =>
        await db.TrainingPlans
            .Where(p => p.Id == id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(p => p.Name, name.Trim())
                .SetProperty(p => p.StartDate, startDate)
                .SetProperty(p => p.IsPublished, isPublished)) > 0;

    public async Task<bool> SetDayNoteAsync(int id, DateOnly date, string? note)
    {
        var start = await db.TrainingPlans.Where(p => p.Id == id).Select(p => (DateOnly?)p.StartDate).SingleOrDefaultAsync();
        if (start is null) return false;
        var text = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        return await db.PlanDays
            .Where(d => d.TrainingPlanId == id && d.DayIndex == date.DayNumber - start.Value.DayNumber)
            .ExecuteUpdateAsync(set => set.SetProperty(d => d.Note, text)) > 0;
    }

    public async Task<bool> DeleteAsync(int id) =>
        // The days go along with it (cascade, see PortfolioDbContext).
        await db.TrainingPlans.Where(p => p.Id == id).ExecuteDeleteAsync() > 0;

    private static TrainingPlanSummaryDto Summary(int id, string name, DateOnly start, bool isPublished, int lastDay,
        PlanScore? score) =>
        new(id, name, start, start.AddDays(lastDay), lastDay / 7 + 1, isPublished, score);
}
