#:project ../PortfolioApi/PortfolioApi.csproj

// Gets my activities out of a Garmin data export (the zip from Garmin's "Export Your Data"), for the upload page:
//
//   dotnet run -c Release scripts/garmin-export.cs -- "<export>.zip" "<folder>"
//
// (Release, so it also works while the API runs: that one locks the Debug build.)
//
// - Copies only the activity files (about 400) to the folder, named by start time and sport. The export also holds
//   some 15,000 other FIT files (daily monitoring, settings), which are skipped. The profile, health and account
//   folders of the export are never opened.
// - Writes corrections.csv to the same folder: the real distance of every treadmill run that I recorded as a normal
//   run with GPS on. The watch only measured a few hundred metres for those; the distance I entered afterwards is in
//   Garmin Connect's activity summaries. Of those summaries only the start time and the distance are read.
//
// The folder must lie outside the repository: FIT files contain my profile and my home. Nothing is sent anywhere.

using System.IO.Compression;
using System.Text.Json;
using PortfolioApi.Activities;

if (args.Length != 2)
{
    Console.Error.WriteLine("Use: dotnet run -c Release scripts/garmin-export.cs -- \"<export>.zip\" \"<folder>\"");
    return 1;
}

var exportPath = Path.GetFullPath(args[0]);
var output = Path.GetFullPath(args[1]);
for (var folder = new DirectoryInfo(output); folder is not null; folder = folder.Parent)
{
    if (Directory.Exists(Path.Combine(folder.FullName, ".git")))
    {
        Console.Error.WriteLine($"{output} lies inside a Git repository. Choose a folder outside it.");
        return 1;
    }
}
Directory.CreateDirectory(output);

using var export = ZipFile.OpenRead(exportPath);

// 1. The activity files. They sit in zips inside the export.
var indoorRuns = new List<(DateTime Start, double DistanceM)>();
var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
int written = 0, skipped = 0;
foreach (var part in export.Entries.Where(e => e.FullName.Contains("DI-Connect-Uploaded-Files") && e.Name.EndsWith(".zip")))
{
    using var partStream = new MemoryStream();
    using (var source = part.Open()) source.CopyTo(partStream);
    using var files = new ZipArchive(partStream);

    foreach (var entry in files.Entries.Where(e => e.Name.EndsWith(".fit", StringComparison.OrdinalIgnoreCase)))
    {
        using var fileStream = new MemoryStream();
        using (var source = entry.Open()) source.CopyTo(fileStream);
        var bytes = fileStream.ToArray();

        FitActivity fit;
        try { fit = FitReader.Read(bytes); }
        catch (InvalidFitFileException) { skipped++; continue; }

        // Named by start time (UTC) and sport; the export's own names contain my e-mail address.
        var name = $"{fit.StartTime:yyyy-MM-dd_HHmmss}_{fit.Sport}";
        var unique = name;
        for (var n = 2; !names.Add(unique); n++) unique = $"{name}_{n}";
        File.WriteAllBytes(Path.Combine(output, unique + ".fit"), bytes);
        written++;

        var indoor = ActivityRules.IsIndoorSport(fit.Sport, fit.SubSport) || PrivacyCut.StaysInOneSpot(fit.Points);
        if (fit.Sport == "running" && indoor && fit.SubSport != ActivityRules.TreadmillSubSport)
            indoorRuns.Add((fit.StartTime, fit.DistanceM));
    }
}

// 2. The distances from Garmin Connect: start time in milliseconds since 1970, distance in centimetres.
var summaries = new List<(DateTime Start, double DistanceM)>();
foreach (var entry in export.Entries.Where(e =>
             e.FullName.Contains("DI-Connect-Fitness") && e.Name.EndsWith("_summarizedActivities.json")))
{
    using var stream = entry.Open();
    using var json = JsonDocument.Parse(stream);
    foreach (var block in json.RootElement.EnumerateArray())
    {
        if (!block.TryGetProperty("summarizedActivitiesExport", out var list)) continue;
        foreach (var summary in list.EnumerateArray())
        {
            if (summary.TryGetProperty("beginTimestamp", out var begin) && begin.TryGetInt64(out var ms)
                && summary.TryGetProperty("distance", out var distance) && distance.TryGetDouble(out var cm))
                summaries.Add((DateTime.UnixEpoch.AddMilliseconds(ms), cm / 100));
        }
    }
}

// 3. A line for every indoor run whose distance in Garmin Connect is more than 100 m above the watch's.
var lines = new List<string> { "start_time_utc,distance_km" };
var unmatched = 0;
foreach (var run in indoorRuns.OrderBy(r => r.Start))
{
    var summary = summaries
        .Where(s => Math.Abs((s.Start - run.Start).TotalSeconds) <= ActivityRules.StartTimeMatchSeconds)
        .OrderBy(s => Math.Abs((s.Start - run.Start).TotalSeconds))
        .Select(s => ((DateTime, double)?)s)
        .FirstOrDefault();
    if (summary is null) { unmatched++; continue; }
    if (summary.Value.Item2 - run.DistanceM > 100)
        lines.Add(FormattableString.Invariant($"{run.Start:yyyy-MM-ddTHH:mm:ssZ},{summary.Value.Item2 / 1000:F2}"));
}
File.WriteAllLines(Path.Combine(output, "corrections.csv"), lines);

Console.WriteLine($"{written} activity files written to {output} ({skipped} other FIT files skipped).");
Console.WriteLine($"{indoorRuns.Count} treadmill runs recorded with GPS on; {lines.Count - 1} with a distance from Garmin Connect in corrections.csv"
                  + (unmatched > 0 ? $", {unmatched} without a summary." : "."));
return 0;
