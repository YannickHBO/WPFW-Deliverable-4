namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: one of my Garmin activities, read from its FIT file (see Activities/ActivityImporter.cs). The file
/// itself is not stored: it holds my user profile and the watch's serial number.
/// </summary>
public class Activity
{
    public int Id { get; set; }

    /// <summary>When the activity started (UTC).</summary>
    public DateTime StartTime { get; set; }

    /// <summary>The watch's local time minus UTC at the start, in minutes (60 in Dutch winter time).</summary>
    public int UtcOffsetMinutes { get; set; }

    /// <summary>The sport as the watch names it, in snake_case: "running", "hiking", "fitness_equipment".</summary>
    public string Sport { get; set; } = string.Empty;

    /// <summary>The watch's sub-sport, such as "treadmill" or "trail"; null when the file has none.</summary>
    public string? SubSport { get; set; }

    /// <summary>
    /// Indoors, by the watch's sport or because the GPS stayed in one spot (see ActivityRules.IsIndoor). An indoor
    /// activity has no positions, speeds or distances along the way stored at all.
    /// </summary>
    public bool IsIndoor { get; set; }

    /// <summary>My own title; null = a title made from sport and distance.</summary>
    public string? Title { get; set; }

    /// <summary>Time with the timer running, in seconds (pauses left out).</summary>
    public double TimerSeconds { get; set; }

    /// <summary>From start to finish, in seconds (pauses included).</summary>
    public double ElapsedSeconds { get; set; }

    /// <summary>The distance as the watch measured it, in metres.</summary>
    public double DistanceM { get; set; }

    /// <summary>The real distance when the watch was wrong (a treadmill run with GPS on), in metres.</summary>
    public double? CorrectedDistanceM { get; set; }

    public int? AvgHr { get; set; }

    public int? MaxHr { get; set; }

    /// <summary>Metres climbed, as the watch measured it.</summary>
    public int? AscentM { get; set; }

    /// <summary>True when positions are left after the privacy zone was cut out, so there is a route to draw.</summary>
    public bool HasRoute { get; set; }

    /// <summary>Published by an editor. Nothing is on the public pages until it is published.</summary>
    public bool IsPublished { get; set; }

    /// <summary>
    /// What the run was for: one of Pfitzinger's run types (see Activities/RunTypes.cs), set by me. Null = not set
    /// yet; the pages then show a guess (RunTypes.Estimate). Only runs have one.
    /// </summary>
    public string? Purpose { get; set; }

    /// <summary>
    /// The plan day this run was for, set by me: then the day's run type is its purpose, and it is graded against the
    /// day's session together with the other runs of that day. Null = not part of a plan (an extra easy run, say).
    /// </summary>
    public int? PlanDayId { get; set; }

    public PlanDay? PlanDay { get; set; }

    /// <summary>SHA-256 of the FIT file, in hexadecimal: the same file can't be uploaded twice.</summary>
    public string FileHash { get; set; } = string.Empty;

    /// <summary>When the file was uploaded (UTC).</summary>
    public DateTime ImportedAt { get; set; }

    public ActivityStream? Stream { get; set; }

    public List<ActivityLap> Laps { get; set; } = [];

    public List<BestEffort> BestEfforts { get; set; } = [];
}

/// <summary>
/// EF Core entity: the per-second measurements of one activity, in one compressed column instead of a row per second
/// (see Activities/ActivityStreamCodec.cs). Points inside the privacy zone are not in it.
/// </summary>
public class ActivityStream
{
    /// <summary>Also the primary key: one stream per activity.</summary>
    public int ActivityId { get; set; }

    /// <summary>The layout of Data, so a later version can add a column without rewriting old activities.</summary>
    public int FormatVersion { get; set; }

    /// <summary>The number of measurements in Data.</summary>
    public int PointCount { get; set; }

    /// <summary>Gzip-compressed JSON with one array per measurement (see ActivityStreamCodec).</summary>
    public byte[] Data { get; set; } = [];
}

/// <summary>EF Core entity: one lap as the watch recorded it (by default one per km).</summary>
public class ActivityLap
{
    public int Id { get; set; }

    public int ActivityId { get; set; }

    /// <summary>Position in the activity, from 0.</summary>
    public int Index { get; set; }

    /// <summary>Seconds after the activity's start.</summary>
    public double StartSeconds { get; set; }

    public double TimerSeconds { get; set; }

    public double DistanceM { get; set; }

    public int? AvgHr { get; set; }
}

/// <summary>
/// EF Core entity: the fastest stretch of one distance within one run (see Activities/BestEfforts.cs). Worked out
/// from all measurements, before the privacy zone is cut out.
/// </summary>
public class BestEffort
{
    public int Id { get; set; }

    public int ActivityId { get; set; }

    /// <summary>The distance in metres, one of ActivityRules.BestEffortDistances.</summary>
    public int DistanceM { get; set; }

    public double Seconds { get; set; }

    /// <summary>Where the stretch starts, in seconds after the activity's start.</summary>
    public double StartSeconds { get; set; }
}
