using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>
/// My Garmin activities: uploading FIT files, with the privacy zone cut out before anything is stored, and the public
/// pages.
/// </summary>
public interface IActivityService
{
    /// <summary>Reads a FIT file and stores the activity. The file itself is not stored.</summary>
    Task<ActivityUploadResult> UploadAsync(byte[] file);

    /// <summary>Indoor runs that still have the watch's distance, newest first (see ActivityRules.TreadmillSubSport).</summary>
    Task<IReadOnlyList<DistanceCorrectionCandidateDto>> GetCorrectionCandidatesAsync();

    /// <summary>Sets or (with null) removes the real distance of one activity. The watch's distance stays.</summary>
    /// <returns>False when there is no activity with this id.</returns>
    Task<bool> SetCorrectedDistanceAsync(int id, double? correctedDistanceM);

    /// <summary>The lines of the corrections file: each goes to the indoor activity that started within a minute of it.</summary>
    Task<DistanceCorrectionsResultDto> ApplyCorrectionsAsync(IReadOnlyList<DistanceCorrectionLineDto> lines);

    /// <summary>The overview, newest first. Visitors only get published activities of a public sport; editors get all.</summary>
    /// <param name="sport">Only this sport; null = all.</param>
    /// <param name="year">Only this year (by the watch's local date); null = all.</param>
    Task<ActivityListDto> ListAsync(string? sport, int? year, int skip, int take, bool asEditor);

    /// <summary>One activity with its splits, zones and best efforts; null when it doesn't exist or isn't public.</summary>
    Task<ActivityDetailDto?> GetAsync(int id, bool asEditor);

    /// <summary>The stored measurements as they are: gzip-compressed JSON. Null like GetAsync.</summary>
    Task<byte[]?> GetStreamAsync(int id, bool asEditor);

    /// <summary>My own title (null or empty = the automatic one) and whether it is published.</summary>
    /// <returns>False when there is no activity with this id.</returns>
    Task<bool> UpdateAsync(int id, string? title, bool isPublished);

    /// <summary>Publishes every activity of a public sport in the filter that isn't published yet.</summary>
    /// <returns>How many were published.</returns>
    Task<int> PublishAllAsync(string? sport, int? year);

    /// <summary>A run's purpose: one of RunTypes.All (checked by the controller), or null to go back to the guess.</summary>
    Task<SetPurposeOutcome> SetPurposeAsync(int id, string? purpose);

    /// <summary>
    /// Puts a run on a plan day (its run type becomes the run's purpose), or with a null plan takes it off its day.
    /// </summary>
    Task<SetPlanDayOutcome> SetPlanDayAsync(int id, int? planId, DateOnly? date);

    /// <summary>Deletes an activity with everything belonging to it. Its FIT file can then be uploaded again.</summary>
    /// <returns>False when there is no activity with this id.</returns>
    Task<bool> DeleteAsync(int id);
}

/// <summary>What happened to an upload; Activity is only set when it was Stored.</summary>
public record ActivityUploadResult(ActivityUploadOutcome Outcome, ActivityUploadDto? Activity = null, string? Reason = null);

public enum SetPurposeOutcome
{
    Saved,
    NotFound,
    /// <summary>Only runs have a purpose.</summary>
    NotARun
}

public enum SetPlanDayOutcome
{
    Saved,
    NotFound,
    /// <summary>Only runs go on a plan day.</summary>
    NotARun,
    /// <summary>The plan doesn't exist or has no day on this date.</summary>
    NoPlanDay,
    /// <summary>Rest days take no runs: a run on one is an extra run.</summary>
    RestDay
}

public enum ActivityUploadOutcome
{
    Stored,
    /// <summary>The file is no FIT activity or can't be read; Reason says why.</summary>
    Invalid,
    /// <summary>This exact file was uploaded before.</summary>
    Duplicate,
    /// <summary>The privacy zone isn't configured, so nothing may be stored.</summary>
    NoPrivacyZone,
    /// <summary>Too many uploads this hour.</summary>
    TooMany
}
