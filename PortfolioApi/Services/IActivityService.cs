using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>My Garmin activities: uploading FIT files, with the privacy zone cut out before anything is stored.</summary>
public interface IActivityService
{
    /// <summary>Reads a FIT file and stores the activity. The file itself is not stored.</summary>
    Task<ActivityUploadResult> UploadAsync(byte[] file);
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
