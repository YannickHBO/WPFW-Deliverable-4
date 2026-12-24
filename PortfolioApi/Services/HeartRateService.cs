using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Services;

public class HeartRateService(PortfolioDbContext db, IOptions<HeartRateOptions> defaults) : IHeartRateService
{
    // A handful of rows: read once per request, as the activities and plans ask for it per run.
    private HeartRateHistory? history;

    public async Task<HeartRateHistory> HistoryAsync() =>
        history ??= new HeartRateHistory(defaults.Value, await db.HeartRatePeriods.AsNoTracking().ToListAsync());

    public async Task<HeartRateSettingsDto> GetAsync()
    {
        var current = await HistoryAsync();
        return new HeartRateSettingsDto(
            current.Defaults.Rest,
            current.Defaults.Max,
            current.Periods.Select(p => new HeartRatePeriodDto(p.From, p.RestBpm, p.MaxBpm)).ToList());
    }

    public async Task<bool> SetAsync(DateOnly from, int restBpm, int maxBpm)
    {
        if (maxBpm - restBpm < HeartRateRules.MinReserve) return false;

        var period = await db.HeartRatePeriods.SingleOrDefaultAsync(p => p.From == from);
        if (period is null) db.HeartRatePeriods.Add(period = new HeartRatePeriod { From = from });
        period.RestBpm = restBpm;
        period.MaxBpm = maxBpm;
        await db.SaveChangesAsync();
        history = null;
        return true;
    }

    public async Task<bool> DeleteAsync(DateOnly from)
    {
        var deleted = await db.HeartRatePeriods.Where(p => p.From == from).ExecuteDeleteAsync() > 0;
        history = null;
        return deleted;
    }
}
