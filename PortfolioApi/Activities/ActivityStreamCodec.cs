using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PortfolioApi.Activities;

/// <summary>
/// The per-second measurements of an activity as columns: all heart rates together, all distances together. Columns
/// compress far better than one object per second, and a column that is empty (an indoor activity has no positions)
/// is left out. A missing value within a column is null.
/// </summary>
public sealed class StreamColumns
{
    /// <summary>Seconds after the activity's start.</summary>
    public required double[] Seconds { get; init; }
    public double?[]? Distance { get; init; }
    public double?[]? Latitude { get; init; }
    public double?[]? Longitude { get; init; }
    public double?[]? HeartRate { get; init; }
    public double?[]? Cadence { get; init; }
    public double?[]? Altitude { get; init; }
    public double?[]? Speed { get; init; }
}

/// <summary>
/// Turns the measurements into the Data column of ActivityStream and back: gzip-compressed JSON, so the API can later
/// send it to the browser as it is (with Content-Encoding: gzip). About 55 KB per hour of running.
/// </summary>
public static class ActivityStreamCodec
{
    /// <summary>The layout written by Encode; stored in ActivityStream.FormatVersion.</summary>
    public const int FormatVersion = 1;

    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    /// <param name="withPositions">
    /// False for an indoor activity: then positions, speed, altitude and the watch's distance are left out, because
    /// indoors they come from a wandering GPS and mean nothing.
    /// </param>
    public static byte[] Encode(IReadOnlyList<TrackPoint> points, bool withPositions)
    {
        // Rounded to what still means something: 0.1 m, about 1 m for a position, 0.01 m/s.
        var columns = new StreamColumns
        {
            Seconds = points.Select(p => Math.Round(p.Seconds, 1)).ToArray(),
            Distance = withPositions ? Column(points, p => p.Distance, 1) : null,
            Latitude = withPositions ? Column(points, p => p.Latitude, 5) : null,
            Longitude = withPositions ? Column(points, p => p.Longitude, 5) : null,
            HeartRate = Column(points, p => p.HeartRate, 0),
            Cadence = Column(points, p => p.Cadence, 0),
            Altitude = withPositions ? Column(points, p => p.Altitude, 1) : null,
            Speed = withPositions ? Column(points, p => p.Speed, 2) : null
        };

        using var output = new MemoryStream();
        using (var gzip = new GZipStream(output, CompressionLevel.SmallestSize))
            JsonSerializer.Serialize(gzip, columns, Options);
        return output.ToArray();
    }

    public static StreamColumns Decode(byte[] data)
    {
        using var gzip = new GZipStream(new MemoryStream(data), CompressionMode.Decompress);
        return JsonSerializer.Deserialize<StreamColumns>(gzip, Options)
            ?? throw new InvalidDataException("The stream is empty.");
    }

    /// <summary>One column, or null when no point has a value for it.</summary>
    private static double?[]? Column(IReadOnlyList<TrackPoint> points, Func<TrackPoint, double?> value, int decimals)
    {
        var column = points.Select(p => value(p) is { } v ? Math.Round(v, decimals) : (double?)null).ToArray();
        return column.Any(v => v is not null) ? column : null;
    }
}
