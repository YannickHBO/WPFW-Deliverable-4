using System.Security.Cryptography;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PortfolioApi.Activities;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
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
    IHeartRateService heartRates,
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
            return new(ActivityUploadOutcome.Invalid, Reason: Language.Pick("Reading the FIT file took too long.", "Het lezen van het FIT-bestand duurde te lang."));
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
        var visible = (await db.Activities.AsNoTracking().Include(a => a.PlanDay).OrderByDescending(a => a.StartTime).ToListAsync())
            .Where(a => asEditor || ActivityRules.IsPublic(a.Sport, a.IsPublished))
            .ToList();
        var matching = Matching(visible, sport, year);
        var heartRate = await heartRates.HistoryAsync();

        return new ActivityListDto(
            matching.Skip(skip).Take(take).Select(a => Summary(a, heartRate)).ToList(),
            matching.Count,
            matching.Sum(a => ActivityAnalysis.Distance(a) ?? 0),
            matching.Sum(a => a.TimerSeconds),
            visible.Select(a => ActivityAnalysis.LocalDate(a).Year).Distinct().OrderDescending().ToList(),
            visible.Select(a => a.Sport).Distinct().Order().ToList(),
            asEditor ? matching.Count(Publishable) : 0);
    }

    public async Task<int> PublishAllAsync(string? sport, int? year)
    {
        // The year is the local date, so the filter runs in memory, like the overview.
        var ids = Matching(await db.Activities.AsNoTracking().ToListAsync(), sport, year)
            .Where(Publishable)
            .Select(a => a.Id)
            .ToList();
        return ids.Count == 0
            ? 0
            : await db.Activities
                .Where(a => ids.Contains(a.Id))
                .ExecuteUpdateAsync(set => set.SetProperty(a => a.IsPublished, true));
    }

    public async Task<SetPurposeOutcome> SetPurposeAsync(int id, string? purpose)
    {
        var sport = await db.Activities.Where(a => a.Id == id).Select(a => a.Sport).SingleOrDefaultAsync();
        if (sport is null) return SetPurposeOutcome.NotFound;
        if (!RunTypes.HasPurpose(sport)) return SetPurposeOutcome.NotARun;

        await db.Activities
            .Where(a => a.Id == id)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.Purpose, purpose));
        return SetPurposeOutcome.Saved;
    }

    public async Task<SetPlanDayOutcome> SetPlanDayAsync(int id, int? planId, DateOnly? date)
    {
        var activity = await db.Activities.SingleOrDefaultAsync(a => a.Id == id);
        if (activity is null) return SetPlanDayOutcome.NotFound;
        if (!RunTypes.HasPurpose(activity.Sport)) return SetPlanDayOutcome.NotARun;

        if (planId is null || date is null)
        {
            activity.PlanDayId = null;
        }
        else
        {
            var start = await db.TrainingPlans.Where(p => p.Id == planId).Select(p => (DateOnly?)p.StartDate).SingleOrDefaultAsync();
            var index = date.Value.DayNumber - (start?.DayNumber ?? 0);
            var day = start is null ? null
                : await db.PlanDays.SingleOrDefaultAsync(d => d.TrainingPlanId == planId && d.DayIndex == index);
            if (day is null) return SetPlanDayOutcome.NoPlanDay;

            // The purpose stays when the run leaves the day again, or the plan is deleted. A rest day has none to give.
            activity.PlanDayId = day.Id;
            if (PlanMatching.IsRunDay(day)) activity.Purpose = day.RunType;
        }
        await db.SaveChangesAsync();
        return SetPlanDayOutcome.Saved;
    }

    private static List<Activity> Matching(IEnumerable<Activity> activities, string? sport, int? year) =>
        activities
            .Where(a => sport is null || a.Sport == sport)
            .Where(a => year is null || ActivityAnalysis.LocalDate(a).Year == year)
            .ToList();

    /// <summary>Not published yet, and of a sport the public pages show: publishing a ride would change nothing.</summary>
    private static bool Publishable(Activity a) => !a.IsPublished && ActivityRules.PublicSports.Contains(a.Sport);

    public async Task<ActivityDetailDto?> GetAsync(int id, bool asEditor)
    {
        var activity = await db.Activities
            .AsNoTracking()
            .Include(a => a.Stream)
            .Include(a => a.BestEfforts)
            .Include(a => a.PlanDay)
            .SingleOrDefaultAsync(a => a.Id == id);
        if (activity is null || !(asEditor || ActivityRules.IsPublic(activity.Sport, activity.IsPublished))) return null;

        var columns = activity.Stream is { } stream ? ActivityStreamCodec.Decode(stream.Data) : null;
        var splits = columns is not null && !activity.IsIndoor
            ? ActivityAnalysis.Splits(columns, activity.ElapsedSeconds, activity.DistanceM)
            : [];
        // The heart rate of the activity's own date: the resting heart rate drops with fitness.
        var heartRate = await heartRates.HistoryAsync();
        var onTheDay = heartRate.For(activity);
        var zones = columns?.HeartRate is not null ? ActivityAnalysis.ZoneTimes(columns, onTheDay) : [];
        // On a plan day, the day's runs are graded together: visitors only get the published ones. On a rest day each
        // run counts on its own.
        var session = PlanMatching.IsRunDay(activity.PlanDay) && activity.PlanDayId is { } dayId
            ? await db.Activities
                .AsNoTracking()
                .Include(a => a.Stream)
                .Where(a => a.PlanDayId == dayId && (a.Id == id || asEditor || a.IsPublished))
                .ToListAsync()
            : [activity];
        var grade = PlanMatching.Grade(session, activity.PlanDay, RunTypes.PurposeOf(activity, onTheDay), onTheDay);

        PlanLinkDto? plan = null;
        if (activity.PlanDay is { } day)
        {
            var start = await db.TrainingPlans
                .Where(p => p.Id == day.TrainingPlanId && (asEditor || p.IsPublished))
                .Select(p => (DateOnly?)p.StartDate)
                .SingleOrDefaultAsync();
            if (start is not null) plan = new PlanLinkDto(day.TrainingPlanId, start.Value.AddDays(day.DayIndex), day.Week);
        }

        // The fastest time per distance over all published activities.
        var distances = activity.BestEfforts.Select(b => b.DistanceM).ToList();
        var records = await db.BestEfforts
            .Where(b => distances.Contains(b.DistanceM) && db.Activities.Any(a => a.Id == b.ActivityId && a.IsPublished))
            .GroupBy(b => b.DistanceM)
            .Select(g => new { DistanceM = g.Key, Seconds = g.Min(b => b.Seconds) })
            .ToDictionaryAsync(r => r.DistanceM, r => r.Seconds);

        return new ActivityDetailDto(
            Summary(activity, heartRate),
            activity.MaxHr,
            activity.ElapsedSeconds,
            splits,
            zones,
            activity.BestEfforts
                .OrderBy(b => b.DistanceM)
                .Select(b => new BestEffortDto(b.DistanceM, b.Seconds,
                    activity.IsPublished && records.TryGetValue(b.DistanceM, out var best) && b.Seconds <= best))
                .ToList(),
            grade,
            plan);
    }

    public async Task<byte[]?> GetStreamAsync(int id, bool asEditor)
    {
        var found = await db.Activities
            .AsNoTracking()
            .Where(a => a.Id == id && a.Stream != null)
            .Select(a => new { a.Sport, a.IsPublished, a.Stream!.Data })
            .SingleOrDefaultAsync();
        return found is not null && (asEditor || ActivityRules.IsPublic(found.Sport, found.IsPublished)) ? found.Data : null;
    }

    public async Task<bool> UpdateAsync(int id, string? title, bool isPublished)
    {
        var ownTitle = string.IsNullOrWhiteSpace(title) ? null : title.Trim();
        return await db.Activities
            .Where(a => a.Id == id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(a => a.Title, ownTitle)
                .SetProperty(a => a.IsPublished, isPublished)) > 0;
    }

    public async Task<bool> DeleteAsync(int id) =>
        // The stream, laps and best efforts go along with it (cascade, see PortfolioDbContext).
        await db.Activities.Where(a => a.Id == id).ExecuteDeleteAsync() > 0;

    private static ActivitySummaryDto Summary(Activity a, HeartRateHistory heartRate) => new(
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
        a.IsPublished,
        ActivityRules.IsPublic(a.Sport, a.IsPublished),
        RunTypes.PurposeOf(a, heartRate.For(a)),
        RunTypes.PurposeIsEstimated(a));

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
