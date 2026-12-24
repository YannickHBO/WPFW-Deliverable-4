using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Sport = Dynastream.Fit.Sport;
using SubSport = Dynastream.Fit.SubSport;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// Uploading my Garmin activities via HTTP. The files are synthetic (see FitFiles), with a privacy zone of 500 m around a
/// made-up spot. Every test has its own factory, so its own database.
/// </summary>
public class ActivitiesRoutesTests
{
    private const string Activities = "/api/activities";

    private static MultipartFormDataContent Form(byte[] file)
    {
        var content = new ByteArrayContent(file);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        return new MultipartFormDataContent { { content, "file", "activity.fit" } };
    }

    private static async Task<(PortfolioApiFactory Factory, HttpClient Editor)> EditorAsync(bool withPrivacyZone = true)
    {
        var factory = withPrivacyZone ? new PortfolioApiFactory() : new PortfolioApiFactoryWithoutPrivacyZone();
        return (factory, await factory.CreateClientAsync(RoleNames.Editor));
    }

    private static Task<Activity> StoredAsync(PortfolioApiFactory factory) =>
        factory.WithDbAsync(db => db.Activities.Include(a => a.Stream).Include(a => a.BestEfforts).Include(a => a.Laps).SingleAsync());

    private static Task<int> CountAsync(PortfolioApiFactory factory) => factory.WithDbAsync(db => db.Activities.CountAsync());

    private static double MetresFromZoneCentre(double latitude, double longitude) =>
        Geo.Metres(latitude, longitude, FitFiles.ZoneLatitude, FitFiles.ZoneLongitude);

    // ---------- Privacy ----------

    [Fact]
    public async Task Upload_RunFromHome_Returns201AndStoresNoPointInsideTheZone()
    {
        // Arrange: 3 km to the east, starting at the zone's centre, at 3.5 m/s.
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3.5, 857));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var dto = await response.ReadAsync<ActivityUploadDto>();
        Assert.Equal(("running", false, true), (dto.Sport, dto.IsIndoor, dto.HasRoute));

        var stored = await StoredAsync(factory);
        var columns = ActivityStreamCodec.Decode(stored.Stream!.Data);
        var distances = Enumerable.Range(0, columns.Seconds.Length)
            .Select(i => MetresFromZoneCentre(columns.Latitude![i]!.Value, columns.Longitude![i]!.Value))
            .ToList();
        Assert.All(distances, d => Assert.True(d > FitFiles.ZoneRadius, $"A stored point lies {d:F0} m from the centre."));
        // The cut ends somewhere between the zone's edge and the edge plus the random extra.
        Assert.InRange(distances.Min(), FitFiles.ZoneRadius, FitFiles.ZoneRadius + FitFiles.ZoneExtraCut + 5);
        Assert.Equal(columns.Seconds.Length, stored.Stream.PointCount);
        Assert.Equal(DateTimeKind.Utc, dto.StartTime.Kind);
        Assert.Equal(120, stored.UtcOffsetMinutes);
    }

    [Fact]
    public async Task Upload_RunThroughTheZone_LeavesAGapAndKeepsBothEnds()
    {
        // Arrange: from 2 km west of the centre to 2 km east of it.
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var (lat, lon) = FitFiles.EastOfZone(-2000);
        var file = FitFiles.Activity(FitFiles.East(lat, lon, 4, 1000));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var columns = ActivityStreamCodec.Decode((await StoredAsync(factory)).Stream!.Data);
        var longitudes = columns.Longitude!.Select(l => l!.Value).ToList();
        Assert.All(longitudes.Zip(columns.Latitude!), p =>
            Assert.True(MetresFromZoneCentre(p.Second!.Value, p.First) > FitFiles.ZoneRadius));
        Assert.Contains(longitudes, l => l < FitFiles.ZoneLongitude);
        Assert.Contains(longitudes, l => l > FitFiles.ZoneLongitude);
    }

    [Fact]
    public async Task Upload_RunFromHome_FindsBestEffortsInTheFullRunBeforeTheCut()
    {
        // Arrange: 1.2 km from the centre at exactly 4 m/s. After the cut only the last few hundred metres are left,
        // but the fastest kilometre (250 s) starts at the front door.
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 4, 300));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var efforts = (await StoredAsync(factory)).BestEfforts.OrderBy(b => b.DistanceM).ToList();
        Assert.Equal([400, 1000], efforts.Select(b => b.DistanceM));
        Assert.Equal(100, efforts[0].Seconds, precision: 1);
        Assert.Equal(250, efforts[1].Seconds, precision: 1);
    }

    [Fact]
    public async Task Upload_WithoutPrivacyZone_Returns503AndStoresNothing()
    {
        // Arrange
        var (factory, client) = await EditorAsync(withPrivacyZone: false);
        using var _ = factory;
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 600));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(0, await CountAsync(factory));
    }

    // ---------- Indoors ----------

    [Fact]
    public async Task Upload_TreadmillRunRecordedWithGpsOn_IsIndoorAndStoresNoPositions()
    {
        // Arrange: a "run" whose GPS stays within 10 m of a spot 3 km from the zone, so the zone doesn't hide it.
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var (lat, lon) = FitFiles.EastOfZone(3000);
        var file = FitFiles.Activity(FitFiles.InOneSpot(lat, lon, 1800));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var stored = await StoredAsync(factory);
        Assert.Equal((true, false), (stored.IsIndoor, stored.HasRoute));
        var columns = ActivityStreamCodec.Decode(stored.Stream!.Data);
        Assert.Null(columns.Latitude);
        Assert.Null(columns.Longitude);
        Assert.Null(columns.Distance);
        Assert.Null(columns.Speed);
        Assert.NotNull(columns.HeartRate);
        Assert.Equal(1801, columns.Seconds.Length); // Nothing cut: without positions there is nothing to hide.
        Assert.Empty(stored.BestEfforts);
    }

    [Fact]
    public async Task Upload_RunTaggedAsTreadmill_IsIndoor()
    {
        // Arrange: the watch knows it was on a treadmill; such files have no positions.
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var points = Enumerable.Range(0, 1201).Select(s => new TrackPoint(s, Distance: s * 3.0, HeartRate: 150)).ToList();
        var file = FitFiles.Activity(points, Sport.Running, SubSport.Treadmill);

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var stored = await StoredAsync(factory);
        Assert.Equal(("running", "treadmill", true), (stored.Sport, stored.SubSport, stored.IsIndoor));
        Assert.Equal(3600, stored.DistanceM, precision: 0);
        Assert.Empty(stored.BestEfforts);
    }

    // ---------- What may be uploaded ----------

    [Fact]
    public async Task Upload_SameFileTwice_Returns409AndStoresItOnce()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 600));
        await client.PostAsync(Activities, Form(file));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(1, await CountAsync(factory));
    }

    public static TheoryData<string, byte[]> BadFiles()
    {
        var good = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 600));
        var damaged = (byte[])good.Clone();
        damaged[good.Length / 2] ^= 0xFF;
        return new()
        {
            { "not a FIT file", "Hello, this is a text file."u8.ToArray() },
            { "damaged", damaged },
            { "no activity", FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 60), type: Dynastream.Fit.File.Settings) }
        };
    }

    [Theory]
    [MemberData(nameof(BadFiles))]
    public async Task Upload_FileThatIsNoFitActivity_Returns400AndStoresNothing(string kind, byte[] file)
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{kind}: {response.StatusCode}");
        Assert.Equal(0, await CountAsync(factory));
    }

    [Fact]
    public async Task Upload_FileOverTheLimit_Returns413()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;

        // Act
        var response = await client.PostAsync(Activities, Form(new byte[ActivityRules.MaxFileBytes + 1]));

        // Assert
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, response.StatusCode);
        Assert.Equal(0, await CountAsync(factory));
    }

    [Fact]
    public async Task Upload_WithoutFile_Returns400()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;

        // Act
        var response = await client.PostAsync(Activities, new MultipartFormDataContent { { new StringContent("x"), "other" } });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // ---------- Distance corrections ----------

    /// <summary>
    /// Three activities, one hour apart: a treadmill run recorded with GPS on (needs a distance), a run the watch
    /// tagged as treadmill (has the right distance) and an outdoor run.
    /// </summary>
    private static async Task<(int GpsTreadmill, int TaggedTreadmill, int Outdoor)> ArrangeThreeRunsAsync(
        PortfolioApiFactory factory, HttpClient client)
    {
        var (lat, lon) = FitFiles.EastOfZone(3000);
        var tagged = Enumerable.Range(0, 1201).Select(s => new TrackPoint(s, Distance: s * 3.0, HeartRate: 150)).ToList();
        await client.PostAsync(Activities, Form(FitFiles.Activity(FitFiles.InOneSpot(lat, lon, 1800))));
        await client.PostAsync(Activities, Form(FitFiles.Activity(tagged, Sport.Running, SubSport.Treadmill,
            start: FitFiles.Start.AddHours(1))));
        await client.PostAsync(Activities, Form(FitFiles.Activity(FitFiles.East(lat, lon, 3, 600),
            start: FitFiles.Start.AddHours(2))));

        var ids = await factory.WithDbAsync(db => db.Activities.OrderBy(a => a.StartTime).Select(a => a.Id).ToListAsync());
        return (ids[0], ids[1], ids[2]);
    }

    [Fact]
    public async Task GetCorrections_ListsOnlyTreadmillRunsRecordedWithGps_InLocalTime()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var (gpsTreadmill, _, _) = await ArrangeThreeRunsAsync(factory, client);

        // Act
        var candidates = await client.GetFromJsonAsync<List<DistanceCorrectionCandidateDto>>($"{Activities}/corrections", Json.Options);

        // Assert
        var run = Assert.Single(candidates ?? []);
        Assert.Equal(gpsTreadmill, run.Id);
        Assert.Equal(FitFiles.Start.AddHours(2), DateTime.SpecifyKind(run.LocalStartTime, DateTimeKind.Utc)); // Summer time.
        Assert.Equal(1800, run.TimerSeconds);
    }

    [Fact]
    public async Task ApplyCorrections_MatchesIndoorRunsByStartTimeWithinAMinute()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var (gpsTreadmill, _, outdoor) = await ArrangeThreeRunsAsync(factory, client);
        var lines = new object[]
        {
            new { startTime = FitFiles.Start.AddSeconds(30), distanceM = 8810 },  // The GPS treadmill run.
            new { startTime = FitFiles.Start.AddHours(2), distanceM = 5000 },     // Outdoor: keeps its own distance.
            new { startTime = FitFiles.Start.AddDays(1), distanceM = 7000 }       // No activity at that time.
        };

        // Act
        var response = await client.PostAsJsonAsync($"{Activities}/corrections", new { lines });

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.ReadAsync<DistanceCorrectionsResultDto>();
        Assert.Equal(1, result.Applied);
        Assert.Equal([FitFiles.Start.AddHours(2)], result.NotIndoor);
        Assert.Equal([FitFiles.Start.AddDays(1)], result.NotFound);
        var corrected = await factory.WithDbAsync(db => db.Activities.ToDictionaryAsync(a => a.Id, a => a.CorrectedDistanceM));
        Assert.Equal(8810, corrected[gpsTreadmill]);
        Assert.Null(corrected[outdoor]);
        Assert.Empty(await client.GetFromJsonAsync<List<DistanceCorrectionCandidateDto>>($"{Activities}/corrections", Json.Options) ?? []);
    }

    [Fact]
    public async Task SetCorrectedDistance_AsEditor_SetsItAndNullRemovesIt()
    {
        // Arrange
        var (factory, client) = await EditorAsync();
        using var _ = factory;
        var (gpsTreadmill, _, _) = await ArrangeThreeRunsAsync(factory, client);
        var url = $"{Activities}/{gpsTreadmill}/corrected-distance";

        // Act
        var set = await client.PutAsJsonAsync(url, new { correctedDistanceM = 10_000 });
        var afterSet = await factory.WithDbAsync(db => db.Activities.Where(a => a.Id == gpsTreadmill).Select(a => a.CorrectedDistanceM).SingleAsync());
        var cleared = await client.PutAsJsonAsync(url, new { correctedDistanceM = (double?)null });

        // Assert
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (set.StatusCode, cleared.StatusCode));
        Assert.Equal(10_000, afterSet);
        Assert.Null(await factory.WithDbAsync(db => db.Activities.Where(a => a.Id == gpsTreadmill).Select(a => a.CorrectedDistanceM).SingleAsync()));
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync($"{Activities}/999/corrected-distance", new { correctedDistanceM = 5000 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(url, new { correctedDistanceM = -5 })).StatusCode);
    }

    [Fact]
    public async Task CorrectionRoutes_Anonymous_Return401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);
        var body = new { lines = new[] { new { startTime = FitFiles.Start, distanceM = 5000 } } };

        foreach (var (client, expected) in new[] { (anonymous, HttpStatusCode.Unauthorized), (guest, HttpStatusCode.Forbidden) })
        {
            // Act
            var list = await client.GetAsync($"{Activities}/corrections");
            var apply = await client.PostAsJsonAsync($"{Activities}/corrections", body);
            var set = await client.PutAsJsonAsync($"{Activities}/1/corrected-distance", new { correctedDistanceM = 5000 });

            // Assert
            Assert.Equal((expected, expected, expected), (list.StatusCode, apply.StatusCode, set.StatusCode));
        }
    }

    // ---------- Who may upload ----------

    [Fact]
    public async Task Upload_Anonymous_Returns401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 600));

        // Act
        var asAnonymous = await anonymous.PostAsync(Activities, Form(file));
        var asGuest = await guest.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, asAnonymous.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, asGuest.StatusCode);
        Assert.Equal(0, await CountAsync(factory));
    }

    [Fact]
    public async Task Upload_AsAdmin_Returns201()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var client = await factory.CreateClientAsync(RoleNames.Admin);
        var file = FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3, 600));

        // Act
        var response = await client.PostAsync(Activities, Form(file));

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
