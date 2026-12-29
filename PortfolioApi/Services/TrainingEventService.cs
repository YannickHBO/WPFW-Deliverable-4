using Microsoft.EntityFrameworkCore;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Services;

public class TrainingEventService(PortfolioDbContext db) : ITrainingEventService
{
    public async Task<IReadOnlyList<TrainingEventDto>> BetweenAsync(DateOnly first, DateOnly last, bool asEditor) =>
        await db.TrainingEvents
            .AsNoTracking()
            .Where(e => e.From <= last && e.To >= first && (asEditor || e.IsPublished))
            .OrderBy(e => e.From)
            .ThenBy(e => e.Id)
            .Select(e => new TrainingEventDto(e.Id, e.Kind, e.InjuryType, e.From, e.To, asEditor ? e.Note : null, e.IsPublished))
            .ToListAsync();

    public async Task<TrainingEventDto> CreateAsync(string kind, string? injuryType, DateOnly from, DateOnly to, string? note, bool isPublished)
    {
        var entity = new TrainingEvent { Kind = kind, InjuryType = injuryType, From = from, To = to, Note = Clean(note), IsPublished = isPublished };
        db.TrainingEvents.Add(entity);
        await db.SaveChangesAsync();
        return new TrainingEventDto(entity.Id, entity.Kind, entity.InjuryType, entity.From, entity.To, entity.Note, entity.IsPublished);
    }

    public async Task<bool> UpdateAsync(int id, string kind, string? injuryType, DateOnly from, DateOnly to, string? note, bool isPublished)
    {
        var clean = Clean(note);
        return await db.TrainingEvents
            .Where(e => e.Id == id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(e => e.Kind, kind)
                .SetProperty(e => e.InjuryType, injuryType)
                .SetProperty(e => e.From, from)
                .SetProperty(e => e.To, to)
                .SetProperty(e => e.Note, clean)
                .SetProperty(e => e.IsPublished, isPublished)) > 0;
    }

    public async Task<bool> DeleteAsync(int id) =>
        await db.TrainingEvents.Where(e => e.Id == id).ExecuteDeleteAsync() > 0;

    private static string? Clean(string? note) => string.IsNullOrWhiteSpace(note) ? null : note.Trim();
}
