using System.Security.Cryptography;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;

namespace PortfolioApi.Services;

/// <summary>
/// Every activity takes the same path, whether it is a new run or one from the Garmin export, so the privacy rules
/// live in one place: read the FIT file, decide whether it was indoors, find the best efforts in the full data, cut
/// the privacy zone out, and only then store.
/// </summary>
/// <param name="limiter">One limit on uploads (see Program.cs).</param>
public class ActivityService(
    PortfolioDbContext db,
    IOptions<PrivacyZoneOptions> privacyZone,
    IOptions<HeartRateOptions> heartRate,
    [FromKeyedServices(ActivityRules.LimiterKey)] RateLimiter limiter) : IActivityService
{
    public async Task<ActivityUploadResult> UploadAsync(byte[] file)
    {
        // Fail closed: without a privacy zone, a full route could end up in the database.
        var zone = privacyZone.Value;
        if (!zone.IsValid) return new(ActivityUploadOutcome.NoPrivacyZone);

        using var permit = limiter.AttemptAcquire();
        if (!permit.IsAcquired) return new(ActivityUploadOutcome.TooMany);

        var hash = Convert.ToHexString(SHA256.HashData(file));
        if (await db.Activities.AnyAsync(a => a.FileHash == hash)) return new(ActivityUploadOutcome.Duplicate);

        FitActivity fit;
        try
        {
            // A FIT file is untrusted input: read on another thread, with a time limit.
            fit = await Task.Run(() => FitReader.Read(file)).WaitAsync(ActivityRules.ParseTimeout);
        }
        catch (InvalidFitFileException e)
        {
            return new(ActivityUploadOutcome.Invalid, Reason: e.Message);
        }
        catch (TimeoutException)
        {
            return new(ActivityUploadOutcome.Invalid, Reason: "Reading the FIT file took too long.");
        }

        var activity = Build(fit, hash, zone);
        db.Activities.Add(activity);
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // The same file, uploaded twice at the same moment: the unique index stopped the second one.
            db.ChangeTracker.Clear();
            if (await db.Activities.AnyAsync(a => a.FileHash == hash)) return new(ActivityUploadOutcome.Duplicate);
            throw;
        }

        return new(ActivityUploadOutcome.Stored, new ActivityUploadDto(
            activity.Id, DateTime.SpecifyKind(activity.StartTime, DateTimeKind.Utc), activity.Sport, activity.SubSport,
            activity.IsIndoor, activity.DistanceM, activity.TimerSeconds, activity.HasRoute,
            activity.Stream!.PointCount, activity.BestEfforts.Count));
    }

    public async Task<IReadOnlyList<DistanceCorrectionCandidateDto>> GetCorrectionCandidatesAsync()
    {
        var runs = await db.Activities
            .AsNoTracking()
            .Where(a => a.Sport == "running" && a.IsIndoor && a.SubSport != ActivityRules.TreadmillSubSport
                        && a.CorrectedDistanceM == null)
            .OrderByDescending(a => a.StartTime)
            .Select(a => new { a.Id, a.StartTime, a.UtcOffsetMinutes, a.TimerSeconds, a.AvgHr, a.DistanceM })
            .ToListAsync();

        return runs.Select(a => new DistanceCorrectionCandidateDto(
            a.Id, DateTime.SpecifyKind(a.StartTime.AddMinutes(a.UtcOffsetMinutes), DateTimeKind.Unspecified),
            a.TimerSeconds, a.AvgHr, a.DistanceM)).ToList();
    }

    public async Task<bool> SetCorrectedDistanceAsync(int id, double? correctedDistanceM) =>
        await db.Activities
            .Where(a => a.Id == id)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.CorrectedDistanceM, correctedDistanceM)) > 0;

    public async Task<DistanceCorrectionsResultDto> ApplyCorrectionsAsync(IReadOnlyList<DistanceCorrectionLineDto> lines)
    {
        // A few hundred activities at most: matching in memory is simpler than a query per line.
        var activities = await db.Activities.ToListAsync();
        var tolerance = TimeSpan.FromSeconds(ActivityRules.StartTimeMatchSeconds);
        var notFound = new List<DateTime>();
        var notIndoor = new List<DateTime>();
        var applied = 0;

        foreach (var line in lines)
        {
            var start = line.StartTime!.Value.ToUniversalTime(); // [Required], so never null here
            var match = activities
                .Where(a => (a.StartTime - start).Duration() <= tolerance)
                .MinBy(a => (a.StartTime - start).Duration());
            if (match is null) notFound.Add(start);
            else if (!match.IsIndoor) notIndoor.Add(start);
            else
            {
                match.CorrectedDistanceM = line.DistanceM;
                applied++;
            }
        }

        await db.SaveChangesAsync();
        return new DistanceCorrectionsResultDto(applied, notFound, notIndoor);
    }

    public async Task<ActivityListDto> ListAsync(string? sport, int? year, int skip, int take, bool asEditor)
    {
        // A few hundred activities, without their measurements: filtering in memory keeps the local date simple.
        var visible = (await db.Activities.AsNoTracking().OrderByDescending(a => a.StartTime).ToListAsync())
            .Where(a => asEditor || ActivityRules.IsPublic(a.Sport, a.IsHidden))
            .ToList();

        var matching = visible
            .Where(a => sport is null || a.Sport == sport)
            .Where(a => year is null || ActivityAnalysis.LocalDate(a).Year == year)
            .ToList();

        return new ActivityListDto(
            matching.Skip(skip).Take(take).Select(Summary).ToList(),
            matching.Count,
            matching.Sum(a => ActivityAnalysis.Distance(a) ?? 0),
            matching.Sum(a => a.TimerSeconds),
            visible.Select(a => ActivityAnalysis.LocalDate(a).Year).Distinct().OrderDescending().ToList(),
            visible.Select(a => a.Sport).Distinct().Order().ToList());
    }

    public async Task<ActivityDetailDto?> GetAsync(int id, bool asEditor)
    {
        var activity = await db.Activities
            .AsNoTracking()
            .Include(a => a.Stream)
            .Include(a => a.BestEfforts)
            .SingleOrDefaultAsync(a => a.Id == id);
        if (activity is null || !(asEditor || ActivityRules.IsPublic(activity.Sport, activity.IsHidden))) return null;

        var columns = activity.Stream is { } stream ? ActivityStreamCodec.Decode(stream.Data) : null;
        var splits = columns is not null && !activity.IsIndoor
            ? ActivityAnalysis.Splits(columns, activity.ElapsedSeconds, activity.DistanceM)
            : [];
        var zones = columns?.HeartRate is not null ? ActivityAnalysis.ZoneTimes(columns, heartRate.Value) : [];

        // The fastest time per distance over all activities that aren't hidden.
        var distances = activity.BestEfforts.Select(b => b.DistanceM).ToList();
        var records = await db.BestEfforts
            .Where(b => distances.Contains(b.DistanceM) && db.Activities.Any(a => a.Id == b.ActivityId && !a.IsHidden))
            .GroupBy(b => b.DistanceM)
            .Select(g => new { DistanceM = g.Key, Seconds = g.Min(b => b.Seconds) })
            .ToDictionaryAsync(r => r.DistanceM, r => r.Seconds);

        return new ActivityDetailDto(
            Summary(activity),
            activity.MaxHr,
            activity.ElapsedSeconds,
            splits,
            zones,
            activity.BestEfforts
                .OrderBy(b => b.DistanceM)
                .Select(b => new BestEffortDto(b.DistanceM, b.Seconds,
                    !activity.IsHidden && records.TryGetValue(b.DistanceM, out var best) && b.Seconds <= best))
                .ToList());
    }

    public async Task<byte[]?> GetStreamAsync(int id, bool asEditor)
    {
        var found = await db.Activities
            .AsNoTracking()
            .Where(a => a.Id == id && a.Stream != null)
            .Select(a => new { a.Sport, a.IsHidden, a.Stream!.Data })
            .SingleOrDefaultAsync();
        return found is not null && (asEditor || ActivityRules.IsPublic(found.Sport, found.IsHidden)) ? found.Data : null;
    }

    public async Task<bool> UpdateAsync(int id, string? title, bool isHidden)
    {
        var ownTitle = string.IsNullOrWhiteSpace(title) ? null : title.Trim();
        return await db.Activities
            .Where(a => a.Id == id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(a => a.Title, ownTitle)
                .SetProperty(a => a.IsHidden, isHidden)) > 0;
    }

    public async Task<bool> DeleteAsync(int id) =>
        // The stream, laps and best efforts go along with it (cascade, see PortfolioDbContext).
        await db.Activities.Where(a => a.Id == id).ExecuteDeleteAsync() > 0;

    private static ActivitySummaryDto Summary(Activity a) => new(
        a.Id,
        ActivityAnalysis.LocalDate(a),
        ActivityAnalysis.DayPart(a),
        a.Sport,
        a.SubSport,
        a.IsIndoor,
        a.Title,
        ActivityAnalysis.Distance(a),
        a.CorrectedDistanceM is not null,
        a.TimerSeconds,
        a.AvgHr,
        a.AscentM,
        a.HasRoute,
        a.IsHidden,
        ActivityRules.IsPublic(a.Sport, a.IsHidden));

    private static Activity Build(FitActivity fit, string hash, PrivacyZoneOptions zone)
    {
        var indoor = ActivityRules.IsIndoorSport(fit.Sport, fit.SubSport) || PrivacyCut.StaysInOneSpot(fit.Points);

        // Before the cut, from all measurements. Indoors the distance along the way comes from a wandering GPS.
        var bestEfforts = fit.Sport == "running" && !indoor ? BestEfforts.Find(fit.Points) : [];

        // Indoors no position is stored at all, so there is nothing to cut.
        var points = indoor ? fit.Points : PrivacyCut.Apply(fit.Points, zone, Random.Shared.NextDouble);

        return new Activity
        {
            StartTime = fit.StartTime,
            UtcOffsetMinutes = fit.UtcOffsetMinutes,
            Sport = fit.Sport,
            SubSport = fit.SubSport,
            IsIndoor = indoor,
            TimerSeconds = fit.TimerSeconds,
            ElapsedSeconds = fit.ElapsedSeconds,
            DistanceM = fit.DistanceM,
            AvgHr = fit.AvgHr,
            MaxHr = fit.MaxHr,
            AscentM = fit.AscentM,
            HasRoute = !indoor && points.Any(p => p.HasPosition),
            FileHash = hash,
            ImportedAt = DateTime.UtcNow,
            Stream = new ActivityStream
            {
                FormatVersion = ActivityStreamCodec.FormatVersion,
                PointCount = points.Count,
                Data = ActivityStreamCodec.Encode(points, withPositions: !indoor)
            },
            Laps = fit.Laps.Select((lap, index) => new ActivityLap
            {
                Index = index, StartSeconds = lap.StartSeconds, TimerSeconds = lap.TimerSeconds,
                DistanceM = lap.DistanceM, AvgHr = lap.AvgHr
            }).ToList(),
            BestEfforts = bestEfforts.Select(b => new BestEffort
            {
                DistanceM = b.DistanceM, Seconds = b.Seconds, StartSeconds = b.StartSeconds
            }).ToList()
        };
    }
}
