using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Tests.Support;
using Sport = Dynastream.Fit.Sport;

namespace PortfolioApi.Tests.Integration;

/// <summary>
/// The public pages of my activities: what visitors may see, what editors may change. The files are synthetic (see
/// FitFiles); every test has its own database.
/// </summary>
public class ActivityPagesTests
{
    private const string Activities = "/api/activities";

    private static MultipartFormDataContent Form(byte[] file)
    {
        var content = new ByteArrayContent(file);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        return new MultipartFormDataContent { { content, "file", "activity.fit" } };
    }

    /// <summary>A run of 3 km at 4 m/s, starting 2 km east of the zone, so nothing is cut.</summary>
    private static byte[] OutdoorRun(double metresPerSecond = 4, int seconds = 750, DateTime? start = null)
    {
        var (lat, lon) = FitFiles.EastOfZone(2000);
        return FitFiles.Activity(FitFiles.East(lat, lon, metresPerSecond, seconds), start: start);
    }

    private static async Task<int> UploadAsync(HttpClient editor, byte[] file)
    {
        var response = await editor.PostAsync(Activities, Form(file));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.ReadAsync<ActivityUploadDto>()).Id;
    }

    /// <summary>A run, a ride (not a public sport) and a walk an editor hid.</summary>
    private static async Task<(int Run, int Ride, int HiddenWalk)> ArrangeThreeAsync(HttpClient editor)
    {
        var (lat, lon) = FitFiles.EastOfZone(2000);
        var run = await UploadAsync(editor, OutdoorRun());
        var ride = await UploadAsync(editor, FitFiles.Activity(FitFiles.East(lat, lon, 8, 600), Sport.Cycling,
            start: FitFiles.Start.AddHours(1)));
        var walk = await UploadAsync(editor, FitFiles.Activity(FitFiles.East(lat, lon, 1.4, 600), Sport.Walking,
            start: FitFiles.Start.AddHours(2)));
        Assert.Equal(HttpStatusCode.NoContent,
            (await editor.PutAsJsonAsync($"{Activities}/{walk}", new { title = (string?)null, isHidden = true })).StatusCode);
        return (run, ride, walk);
    }

    // ---------- What visitors see ----------

    [Fact]
    public async Task List_Anonymous_ShowsOnlyPublicSportsThatAreNotHidden()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var (run, _, _) = await ArrangeThreeAsync(editor);
        var anonymous = factory.CreateBrowserClient();

        // Act
        var list = await anonymous.GetFromJsonAsync<ActivityListDto>(Activities, Json.Options);

        // Assert
        var item = Assert.Single(list!.Items);
        Assert.Equal((run, true, false), (item.Id, item.IsPublic, item.IsHidden));
        Assert.Equal(1, list.TotalCount);
        Assert.Equal(["running"], list.Sports);
        Assert.Equal([2026], list.Years);
    }

    [Fact]
    public async Task List_AsEditor_ShowsEverythingWithFlags()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var (run, ride, walk) = await ArrangeThreeAsync(editor);

        // Act
        var list = await editor.GetFromJsonAsync<ActivityListDto>(Activities, Json.Options);

        // Assert: newest first.
        Assert.Equal([walk, ride, run], list!.Items.Select(a => a.Id));
        Assert.Equal([(false, true), (false, false), (true, false)], list.Items.Select(a => (a.IsPublic, a.IsHidden)));
        Assert.Equal(["cycling", "running", "walking"], list.Sports);
    }

    [Fact]
    public async Task List_GivesTheDateAndPartOfTheDay_NeverTheClockTime()
    {
        // Arrange: FitFiles.Start is 07:00 UTC, 09:00 in Dutch summer time.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, OutdoorRun());
        var anonymous = factory.CreateBrowserClient();

        // Act
        var list = await anonymous.GetStringAsync(Activities);
        var detail = await anonymous.GetStringAsync($"{Activities}/{id}");

        // Assert
        foreach (var json in new[] { list, detail })
        {
            Assert.Contains("\"date\":\"2026-06-01\"", json);
            Assert.Contains("\"dayPart\":\"morning\"", json);
            Assert.DoesNotContain("T07:", json);
            Assert.DoesNotContain("T09:", json);
            Assert.DoesNotContain("startTime", json, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task List_FiltersBySportAndYear_AndPages()
    {
        // Arrange: three runs on three days, and a walk.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var (lat, lon) = FitFiles.EastOfZone(2000);
        for (var day = 0; day < 3; day++) await UploadAsync(editor, OutdoorRun(start: FitFiles.Start.AddDays(day)));
        await UploadAsync(editor, FitFiles.Activity(FitFiles.East(lat, lon, 1.4, 600), Sport.Walking,
            start: FitFiles.Start.AddDays(5)));
        var anonymous = factory.CreateBrowserClient();

        // Act
        var page = await anonymous.GetFromJsonAsync<ActivityListDto>($"{Activities}?sport=running&skip=1&take=1", Json.Options);
        var otherYear = await anonymous.GetFromJsonAsync<ActivityListDto>($"{Activities}?year=2025", Json.Options);
        var tooMany = await anonymous.GetAsync($"{Activities}?take={ActivityRules.MaxPageSize + 1}");

        // Assert: the totals count every matching run, not only the page.
        var item = Assert.Single(page!.Items);
        Assert.Equal(new DateOnly(2026, 6, 2), item.Date);
        Assert.Equal(3, page.TotalCount);
        Assert.Equal(9000, page.TotalDistanceM, precision: 0);
        Assert.Equal(3 * 750, page.TotalSeconds, precision: 0);
        Assert.Equal(["running", "walking"], page.Sports);
        Assert.Empty(otherYear!.Items);
        Assert.Equal(HttpStatusCode.BadRequest, tooMany.StatusCode);
    }

    [Fact]
    public async Task List_TreadmillRunWithGpsOn_HasNoDistanceUntilItIsCorrected()
    {
        // Arrange: the watch measured a few hundred metres of wandering GPS.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var (lat, lon) = FitFiles.EastOfZone(3000);
        var id = await UploadAsync(editor, FitFiles.Activity(FitFiles.InOneSpot(lat, lon, 1800)));

        // Act
        var before = (await editor.GetFromJsonAsync<ActivityListDto>(Activities, Json.Options))!;
        await editor.PutAsJsonAsync($"{Activities}/{id}/corrected-distance", new { correctedDistanceM = 6000 });
        var after = (await editor.GetFromJsonAsync<ActivityListDto>(Activities, Json.Options))!;

        // Assert
        Assert.Equal((null, false), (before.Items[0].DistanceM, before.Items[0].DistanceIsCorrected));
        Assert.Equal(0, before.TotalDistanceM);
        Assert.Equal((6000, true), (after.Items[0].DistanceM, after.Items[0].DistanceIsCorrected));
        Assert.Equal(6000, after.TotalDistanceM);
    }

    [Fact]
    public async Task GetAndStreams_HiddenOrNotPublic_Return404ForVisitorsButNotForEditors()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var (_, ride, walk) = await ArrangeThreeAsync(editor);
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        foreach (var id in new[] { ride, walk, 999 })
        {
            // Act
            var statuses = new List<HttpStatusCode>();
            foreach (var client in new[] { anonymous, guest })
            {
                statuses.Add((await client.GetAsync($"{Activities}/{id}")).StatusCode);
                statuses.Add((await client.GetAsync($"{Activities}/{id}/streams")).StatusCode);
            }

            // Assert
            Assert.All(statuses, status => Assert.Equal(HttpStatusCode.NotFound, status));
        }
        Assert.Equal(HttpStatusCode.OK, (await editor.GetAsync($"{Activities}/{ride}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await editor.GetAsync($"{Activities}/{walk}/streams")).StatusCode);
    }

    // ---------- One activity ----------

    [Fact]
    public async Task Get_OutdoorRun_HasSplitsPerKilometreAndTimeInZones()
    {
        // Arrange: 3 km at 4 m/s (250 s per km), heart rate 150: zone 3 (144-156) for heart-rate reserve 184/49.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, OutdoorRun());
        var anonymous = factory.CreateBrowserClient();

        // Act
        var detail = (await anonymous.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{id}", Json.Options))!;

        // Assert
        Assert.Equal([1, 2, 3], detail.Splits.Select(s => s.Index));
        Assert.All(detail.Splits, s => Assert.Equal(250, s.Seconds, precision: 0));
        Assert.All(detail.Splits, s => Assert.Equal(150, s.AvgHr));
        Assert.Equal([0, 1, 2, 3, 4, 5], detail.Zones.Select(z => z.Zone));
        Assert.Equal(751, detail.Zones.Single(z => z.Zone == 3).Seconds, precision: 0);
        Assert.Equal(751, detail.Zones.Sum(z => z.Seconds), precision: 0);
        Assert.Equal((144, 157), (detail.Zones[3].MinBpm, detail.Zones[3].MaxBpm));
        Assert.Equal((null, 117), (detail.Zones[0].MinBpm, detail.Zones[0].MaxBpm));
        Assert.Equal((171, null), (detail.Zones[5].MinBpm, detail.Zones[5].MaxBpm));
        Assert.Equal(170, detail.MaxHr);
    }

    [Fact]
    public async Task Get_BestEfforts_MarkTheFastestVisibleRunAsRecord()
    {
        // Arrange: a fast run (4 m/s) and a slow one (3 m/s), both over 1 km.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var fast = await UploadAsync(editor, OutdoorRun(4, 750));
        var slow = await UploadAsync(editor, OutdoorRun(3, 1000, FitFiles.Start.AddDays(1)));

        async Task<bool> KilometreIsRecordAsync(int id) =>
            (await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{id}", Json.Options))!
            .BestEfforts.Single(b => b.DistanceM == 1000).IsRecord;

        // Act
        var before = (await KilometreIsRecordAsync(fast), await KilometreIsRecordAsync(slow));
        await editor.PutAsJsonAsync($"{Activities}/{fast}", new { title = (string?)null, isHidden = true });
        var afterHiding = (await KilometreIsRecordAsync(fast), await KilometreIsRecordAsync(slow));

        // Assert: a hidden run doesn't hold a record.
        Assert.Equal((true, false), before);
        Assert.Equal((false, true), afterHiding);
    }

    [Fact]
    public async Task Streams_AreSentGzippedAsStored_AndPlainWhenGzipIsNotAccepted()
    {
        // Arrange: a run from the zone's centre, so the stored stream has had the zone cut out.
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, FitFiles.Activity(FitFiles.East(FitFiles.ZoneLatitude, FitFiles.ZoneLongitude, 3.5, 857)));
        var anonymous = factory.CreateBrowserClient();
        var gzipped = new HttpRequestMessage(HttpMethod.Get, $"{Activities}/{id}/streams");
        gzipped.Headers.AcceptEncoding.Add(new StringWithQualityHeaderValue("gzip"));

        // Act
        var compressed = await anonymous.SendAsync(gzipped);
        var plain = await anonymous.GetAsync($"{Activities}/{id}/streams");

        // Assert
        Assert.Equal(HttpStatusCode.OK, compressed.StatusCode);
        Assert.Equal(["gzip"], compressed.Content.Headers.ContentEncoding);
        Assert.Equal("application/json", compressed.Content.Headers.ContentType?.MediaType);
        Assert.Empty(plain.Content.Headers.ContentEncoding);

        await using var gzip = new GZipStream(await compressed.Content.ReadAsStreamAsync(), CompressionMode.Decompress);
        var fromGzip = await JsonSerializer.DeserializeAsync<StreamColumns>(gzip, Json.Options);
        var fromPlain = await plain.ReadAsync<StreamColumns>();
        Assert.Equal(fromPlain.Seconds, fromGzip!.Seconds);
        Assert.All(fromPlain.Latitude!.Zip(fromPlain.Longitude!), p => Assert.True(
            Geo.Metres(p.First!.Value, p.Second!.Value, FitFiles.ZoneLatitude, FitFiles.ZoneLongitude) > FitFiles.ZoneRadius));
    }

    // ---------- What editors change ----------

    [Fact]
    public async Task Update_AsEditor_SetsATrimmedTitleAndEmptyGoesBackToTheAutomaticOne()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, OutdoorRun());
        string? TitleOf(ActivityDetailDto? detail) => detail!.Summary.Title;

        // Act
        var set = await editor.PutAsJsonAsync($"{Activities}/{id}", new { title = "  Along the beach ", isHidden = false });
        var afterSet = TitleOf(await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{id}", Json.Options));
        await editor.PutAsJsonAsync($"{Activities}/{id}", new { title = "   ", isHidden = false });
        var afterClear = TitleOf(await editor.GetFromJsonAsync<ActivityDetailDto>($"{Activities}/{id}", Json.Options));

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, set.StatusCode);
        Assert.Equal("Along the beach", afterSet);
        Assert.Null(afterClear);
    }

    [Fact]
    public async Task Update_InvalidBodyOrUnknownId_Returns400Or404()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, OutdoorRun());

        // Act
        var tooLong = await editor.PutAsJsonAsync($"{Activities}/{id}",
            new { title = new string('a', ActivityRules.MaxTitleLength + 1), isHidden = false });
        var noHidden = await editor.PutAsJsonAsync($"{Activities}/{id}", new { title = "Run" });
        var unknown = await editor.PutAsJsonAsync($"{Activities}/999", new { title = "Run", isHidden = false });

        // Assert
        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.NotFound),
            (tooLong.StatusCode, noHidden.StatusCode, unknown.StatusCode));
    }

    [Fact]
    public async Task Delete_AsEditor_RemovesEverythingAndTheFileCanBeUploadedAgain()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var file = OutdoorRun();
        var id = await UploadAsync(editor, file);

        // Act
        var deleted = await editor.DeleteAsync($"{Activities}/{id}");
        var again = await editor.DeleteAsync($"{Activities}/{id}");

        // Assert
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound), (deleted.StatusCode, again.StatusCode));
        var left = await factory.WithDbAsync(async db =>
            (await db.Activities.CountAsync(), await db.ActivityStreams.CountAsync(),
             await db.ActivityLaps.CountAsync(), await db.BestEfforts.CountAsync()));
        Assert.Equal((0, 0, 0, 0), left);
        Assert.Equal(HttpStatusCode.Created, (await editor.PostAsync(Activities, Form(file))).StatusCode);
    }

    [Fact]
    public async Task UpdateAndDelete_Anonymous_Return401AndAsGuest403()
    {
        // Arrange
        using var factory = new PortfolioApiFactory();
        var editor = await factory.CreateClientAsync(RoleNames.Editor);
        var id = await UploadAsync(editor, OutdoorRun());
        var anonymous = factory.CreateBrowserClient();
        var guest = await factory.CreateClientAsync(RoleNames.Guest);

        foreach (var (client, expected) in new[] { (anonymous, HttpStatusCode.Unauthorized), (guest, HttpStatusCode.Forbidden) })
        {
            // Act
            var update = await client.PutAsJsonAsync($"{Activities}/{id}", new { title = "Mine now", isHidden = true });
            var delete = await client.DeleteAsync($"{Activities}/{id}");

            // Assert
            Assert.Equal((expected, expected), (update.StatusCode, delete.StatusCode));
        }
        Assert.Equal(1, await factory.WithDbAsync(db => db.Activities.CountAsync(a => !a.IsHidden && a.Title == null)));
    }
}
