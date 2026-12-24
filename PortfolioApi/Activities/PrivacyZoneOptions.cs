namespace PortfolioApi.Activities;

/// <summary>
/// The circle around my home that is cut out of every route before anything is stored. The values come from
/// user-secrets or the host's settings (PrivacyZone__CentreLatitude and so on), never from git or the frontend.
/// The centre is not my home but a point about 200 m away from it, so a circle fitted to the cut ends of the routes
/// doesn't point at the address. Without valid values, uploads are refused (see IsValid).
/// </summary>
public class PrivacyZoneOptions
{
    public const string SectionName = "PrivacyZone";

    /// <summary>The smallest radius accepted: a smaller zone hides too little.</summary>
    public const double MinRadiusMetres = 300;

    public double? CentreLatitude { get; set; }

    public double? CentreLongitude { get; set; }

    public double? RadiusMetres { get; set; }

    /// <summary>
    /// After leaving the zone (and before entering it), every route also loses a random 0 m up to this distance, so the
    /// cut ends don't lie on one circle.
    /// </summary>
    public double ExtraCutMetres { get; set; } = 200;

    /// <summary>All values present and sensible. When false, nothing may be stored (fail closed).</summary>
    public bool IsValid =>
        CentreLatitude is >= -90 and <= 90
        && CentreLongitude is >= -180 and <= 180
        && RadiusMetres >= MinRadiusMetres
        && ExtraCutMetres >= 0;
}
