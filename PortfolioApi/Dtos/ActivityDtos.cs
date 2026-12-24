namespace PortfolioApi.Dtos;

/// <summary>
/// An activity as the API returns it after an upload. Its start time goes to editors only; the public pages will show
/// the day part, never the clock time.
/// </summary>
/// <param name="PointCount">The measurements stored, after the privacy zone was cut out.</param>
/// <param name="BestEffortCount">The best efforts found (running outdoors only).</param>
public record ActivityUploadDto(
    int Id,
    DateTime StartTime,
    string Sport,
    string? SubSport,
    bool IsIndoor,
    double DistanceM,
    double TimerSeconds,
    bool HasRoute,
    int PointCount,
    int BestEffortCount);
