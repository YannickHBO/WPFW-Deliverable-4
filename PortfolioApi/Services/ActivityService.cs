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
