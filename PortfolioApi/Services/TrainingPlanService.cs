using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Services;

/// <summary>My training plans: the book's sessions only leave the API for editors.</summary>
public class TrainingPlanService(PortfolioDbContext db) : ITrainingPlanService
{
    public async Task<IReadOnlyList<TrainingPlanSummaryDto>> ListAsync(bool asEditor)
    {
        var plans = await db.TrainingPlans
            .AsNoTracking()
            .Where(p => asEditor || p.IsPublished)
            .OrderByDescending(p => p.StartDate)
            .Select(p => new { p.Id, p.Name, p.StartDate, p.IsPublished, LastDay = p.Days.Max(d => (int?)d.DayIndex) ?? 0 })
            .ToListAsync();
        return plans.Select(p => Summary(p.Id, p.Name, p.StartDate, p.IsPublished, p.LastDay)).ToList();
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
                asEditor ? d.KmMax : null))
            .ToList();
        return new TrainingPlanDto(Summary(plan.Id, plan.Name, plan.StartDate, plan.IsPublished,
            plan.Days.Max(d => (int?)d.DayIndex) ?? 0), days);
    }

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
        return (Summary(plan.Id, plan.Name, plan.StartDate, plan.IsPublished, days.Max(d => d.DayIndex)), []);
    }

    public async Task<bool> UpdateAsync(int id, string name, DateOnly startDate, bool isPublished) =>
        await db.TrainingPlans
            .Where(p => p.Id == id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(p => p.Name, name.Trim())
                .SetProperty(p => p.StartDate, startDate)
                .SetProperty(p => p.IsPublished, isPublished)) > 0;

    public async Task<bool> DeleteAsync(int id) =>
        // The days go along with it (cascade, see PortfolioDbContext).
        await db.TrainingPlans.Where(p => p.Id == id).ExecuteDeleteAsync() > 0;

    private static TrainingPlanSummaryDto Summary(int id, string name, DateOnly start, bool isPublished, int lastDay) =>
        new(id, name, start, start.AddDays(lastDay), lastDay / 7 + 1, isPublished);
}
