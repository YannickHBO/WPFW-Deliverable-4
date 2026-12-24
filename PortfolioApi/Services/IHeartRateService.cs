using PortfolioApi.Activities;
using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>My resting and maximum heart rate over time (see HeartRatePeriod).</summary>
public interface IHeartRateService
{
    /// <summary>The values per date, for zones, bands and grades. Read once per request.</summary>
    Task<HeartRateHistory> HistoryAsync();

    Task<HeartRateSettingsDto> GetAsync();

    /// <summary>Sets the values from this date on: a new period, or new values for the one on that date.</summary>
    /// <returns>False when the reserve (max − rest) is too small.</returns>
    Task<bool> SetAsync(DateOnly from, int restBpm, int maxBpm);

    /// <summary>Removes the period of this date; the one before it counts again. False when there is none.</summary>
    Task<bool> DeleteAsync(DateOnly from);
}
