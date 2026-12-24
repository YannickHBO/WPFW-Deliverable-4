using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>My Garmin activities: uploading FIT files, with the privacy zone cut out before anything is stored.</summary>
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
}

/// <summary>What happened to an upload; Activity is only set when it was Stored.</summary>
public record ActivityUploadResult(ActivityUploadOutcome Outcome, ActivityUploadDto? Activity = null, string? Reason = null);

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
