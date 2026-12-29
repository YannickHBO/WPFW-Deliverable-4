using System.Text.RegularExpressions;
using Dynastream.Fit;
using DateTime = System.DateTime;
using Language = PortfolioApi.Localization.Language; // The FIT SDK has a Language of its own.

namespace PortfolioApi.Activities;

/// <summary>What the API reads from a FIT file. The user profile, the device info and the rest are not read.</summary>
public sealed record FitActivity(
    DateTime StartTime,
    int UtcOffsetMinutes,
    string Sport,
    string? SubSport,
    double TimerSeconds,
    double ElapsedSeconds,
    double DistanceM,
    int? AvgHr,
    int? MaxHr,
    int? AscentM,
    IReadOnlyList<TrackPoint> Points,
    IReadOnlyList<FitLap> Laps);

/// <param name="StartSeconds">After the activity's start.</param>
public sealed record FitLap(double StartSeconds, double TimerSeconds, double DistanceM, int? AvgHr);

/// <summary>The file is no FIT activity or can't be read; the message says why, for the person who uploaded it.</summary>
public class InvalidFitFileException(string message) : Exception(message);

/// <summary>Reads a FIT file (Garmin's format) with Garmin's own FIT SDK. Everything happens in memory.</summary>
public static partial class FitReader
{
    /// <summary>Positions in a FIT file are "semicircles": 2^31 of them make 180 degrees.</summary>
    private const double DegreesPerSemicircle = 180.0 / 2147483648.0;

    /// <exception cref="InvalidFitFileException">The file is no FIT file, is damaged or is no activity.</exception>
    public static FitActivity Read(byte[] file)
    {
        using var stream = new MemoryStream(file, writable: false);
        var decoder = new Decode();

        FitMessages messages;
        try
        {
            if (!decoder.IsFIT(stream)) throw new InvalidFitFileException(Language.Pick("This is not a FIT file.", "Dit is geen FIT-bestand."));
            stream.Position = 0;
            if (!decoder.CheckIntegrity(stream))
                throw new InvalidFitFileException(Language.Pick("The FIT file is damaged: its checksum doesn't match.",
                    "Het FIT-bestand is beschadigd: de controlesom klopt niet."));
            stream.Position = 0;

            var listener = new FitListener();
            decoder.MesgEvent += listener.OnMesg;
            decoder.Read(stream);
            messages = listener.FitMessages;
        }
        catch (FitException)
        {
            throw new InvalidFitFileException(Language.Pick("The FIT file could not be read.", "Het FIT-bestand kon niet worden gelezen."));
        }

        if (messages.FileIdMesgs.FirstOrDefault()?.GetType() != Dynastream.Fit.File.Activity)
            throw new InvalidFitFileException(Language.Pick("This FIT file is no activity (it may be a course, settings or daily monitoring).",
                "Dit FIT-bestand is geen activiteit (misschien een parcours, instellingen of dagelijkse metingen)."));
        var session = messages.SessionMesgs.FirstOrDefault()
            ?? throw new InvalidFitFileException(Language.Pick("This FIT file has no summary of the activity.",
                "Dit FIT-bestand heeft geen samenvatting van de activiteit."));
        if (session.GetStartTime() is not { } start)
            throw new InvalidFitFileException(Language.Pick("This FIT file has no start time.", "Dit FIT-bestand heeft geen starttijd."));

        var startTime = Utc(start);
        var points = messages.RecordMesgs
            .Where(r => r.GetTimestamp() is not null)
            .Select(r => ToPoint(r, startTime))
            .OrderBy(p => p.Seconds)
            .ToList();
        var laps = messages.LapMesgs
            .Where(l => l.GetStartTime() is not null)
            .Select(l => new FitLap(
                (Utc(l.GetStartTime()) - startTime).TotalSeconds,
                l.GetTotalTimerTime() ?? 0,
                l.GetTotalDistance() ?? 0,
                l.GetAvgHeartRate()))
            .OrderBy(l => l.StartSeconds)
            .ToList();

        return new FitActivity(
            startTime,
            UtcOffsetMinutes(messages.ActivityMesgs.FirstOrDefault()),
            SnakeCase(session.GetSport()?.ToString() ?? "generic"),
            session.GetSubSport() is { } sub and not SubSport.Generic ? SnakeCase(sub.ToString()) : null,
            session.GetTotalTimerTime() ?? 0,
            session.GetTotalElapsedTime() ?? 0,
            session.GetTotalDistance() ?? 0,
            session.GetAvgHeartRate(),
            session.GetMaxHeartRate(),
            session.GetTotalAscent(),
            points,
            laps);
    }

    private static TrackPoint ToPoint(RecordMesg record, DateTime startTime)
    {
        var (latitude, longitude) = Degrees(record.GetPositionLat(), record.GetPositionLong());
        return new TrackPoint(
            (Utc(record.GetTimestamp()) - startTime).TotalSeconds,
            latitude,
            longitude,
            record.GetDistance(),
            record.GetHeartRate(),
            record.GetCadence(),
            record.GetEnhancedAltitude() ?? record.GetAltitude(),
            record.GetEnhancedSpeed() ?? record.GetSpeed());
    }

    private static (double?, double?) Degrees(int? latitude, int? longitude)
    {
        if (latitude is null || longitude is null) return (null, null);
        var lat = latitude.Value * DegreesPerSemicircle;
        var lon = longitude.Value * DegreesPerSemicircle;
        return Math.Abs(lat) <= 90 && Math.Abs(lon) <= 180 ? (lat, lon) : (null, null);
    }

    /// <summary>The watch's local time minus UTC, rounded to a quarter of an hour; 0 when the file doesn't say.</summary>
    private static int UtcOffsetMinutes(ActivityMesg? activity)
    {
        if (activity?.GetLocalTimestamp() is not { } local || activity.GetTimestamp() is not { } utc) return 0;
        var minutes = ((long)local - utc.GetTimeStamp()) / 60.0;
        var rounded = (int)Math.Round(minutes / 15) * 15;
        return Math.Abs(rounded) <= 14 * 60 ? rounded : 0;
    }

    private static DateTime Utc(Dynastream.Fit.DateTime time) => DateTime.SpecifyKind(time.GetDateTime(), DateTimeKind.Utc);

    /// <summary>"FitnessEquipment" → "fitness_equipment", "EBikeFitness" → "e_bike_fitness".</summary>
    private static string SnakeCase(string name) => WordStart().Replace(name, "_$1$2").ToLowerInvariant();

    [GeneratedRegex("(?<=[a-z0-9])([A-Z])|(?<=[A-Z])([A-Z])(?=[a-z])")]
    private static partial Regex WordStart();
}
