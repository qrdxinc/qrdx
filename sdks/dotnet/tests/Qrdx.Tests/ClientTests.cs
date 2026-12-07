using System.Net;
using System.Text.Json.Nodes;
using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>Which calls send the key, pagination, cancellation and timeouts, render defaults and the client's settings.</summary>
public sealed class ClientTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public static TheoryData<string> Operations() => Calls.Operations();

    [Theory]
    [MemberData(nameof(Operations))]
    public async Task Without_a_key_a_call_that_needs_one_fails_before_sending(string operationId)
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock, apiKey: "");
        var security = OpenApi.Document[operationId].Security;

        if (security == "required")
        {
            await Assert.ThrowsAsync<MissingApiKeyException>(() => Calls.ByOperation[operationId](client, Ct));
            Assert.Empty(mock.Requests);
        }
        else
        {
            await Calls.ByOperation[operationId](client, Ct);
            Assert.Null(Assert.Single(mock.Requests).Header("Authorization"));
        }
    }

    [Theory]
    [MemberData(nameof(Operations))]
    public async Task With_a_key_only_the_calls_that_take_one_send_it(string operationId)
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await Calls.ByOperation[operationId](client, Ct);

        var sent = Assert.Single(mock.Requests).Header("Authorization");
        Assert.Equal(OpenApi.Document[operationId].Security == "none" ? null : "Bearer qrdx_test_key", sent);
    }

    [Fact]
    public async Task A_render_with_an_uploaded_logo_sends_the_key()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);
        using var keyless = MockApi.Client(mock, apiKey: "");

        await client.RenderAsync("https://qrdx.dev", new RenderOptions { LogoFileId = "abcdefghij0123456789" }, Ct);
        await client.RenderAsync("https://qrdx.dev", new RenderOptions { Style = new Style { LogoFileId = "abcdefghij0123456789" } }, Ct);
        await Assert.ThrowsAsync<MissingApiKeyException>(() => keyless.RenderAsync("https://qrdx.dev", new RenderOptions { LogoFileId = "abcdefghij0123456789" }, Ct));

        Assert.All(mock.Requests, request => Assert.Equal("Bearer qrdx_test_key", request.Header("Authorization")));
        Assert.Equal(2, mock.Requests.Count);
    }

    [Fact]
    public async Task Render_fills_the_engines_defaults_and_your_fields_win()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await client.RenderAsync("https://qrdx.dev", cancellationToken: Ct);
        await client.RenderAsync("https://qrdx.dev", new RenderOptions { Style = new Style { BodyPattern = BodyPattern.Square, Margin = 4, FgColor = "#1d4ed8" } }, Ct);
        await client.RenderAsync("https://qrdx.dev", new RenderOptions { Style = new Style { FgColor = "#1d4ed8" }, EngineDefaults = false }, Ct);
        await client.RenderAsync("https://qrdx.dev", new RenderOptions { EngineDefaults = false }, Ct);

        var styles = mock.Requests.Select(request => request.QueryValue("style")).ToList();
        Assert.Equal("""{"bodyPattern":"circle","cornerEyePattern":"gear","cornerEyeDotPattern":"circle","level":"Q","margin":0}""", styles[0]);
        Assert.Equal("""{"fgColor":"#1d4ed8","bodyPattern":"square","cornerEyePattern":"gear","cornerEyeDotPattern":"circle","level":"Q","margin":4}""", styles[1]);
        Assert.Equal("""{"fgColor":"#1d4ed8"}""", styles[2]);
        Assert.Null(styles[3]);
        Assert.All(mock.Requests, request => Assert.Equal("svg", request.QueryValue("format")));
    }

    [Fact]
    public async Task Render_with_an_item_sends_only_your_fields_because_style_wins_over_it()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await client.RenderAsync("https://qrdx.dev", new RenderOptions { Item = "theme:bistro-ink" }, Ct);
        await client.RenderAsync("https://qrdx.dev", new RenderOptions { Item = "theme:bistro-ink", Style = new Style { Margin = 2 } }, Ct);

        Assert.Null(mock.Requests[0].QueryValue("style"));
        Assert.Equal("theme:bistro-ink", mock.Requests[0].QueryValue("item"));
        Assert.Equal("""{"margin":2}""", mock.Requests[1].QueryValue("style"));
    }

    [Theory]
    [InlineData("svg", "image/svg+xml")]
    [InlineData("png", "image/png")]
    [InlineData("webp", "image/webp")]
    [InlineData("gif", "image/gif")]
    [InlineData("bmp", "image/bmp")]
    [InlineData("ico", "image/vnd.microsoft.icon")]
    [InlineData("tiff", "image/tiff")]
    [InlineData("tiff-cmyk", "image/tiff")]
    [InlineData("eps", "application/postscript")]
    public async Task Render_returns_the_bytes_and_content_type_of_each_format(string format, string contentType)
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var image = await client.RenderAsync("https://qrdx.dev", new RenderOptions { Format = format, Size = 1024, Frame = "banner-bottom", FrameText = "Menu", LogoIcon = "wifi" }, Ct);

        Assert.Equal(contentType, image.ContentType);
        Assert.NotEmpty(image.Bytes);
        var request = Assert.Single(mock.Requests);
        Assert.Equal("1024", request.QueryValue("size"));
        Assert.Equal("banner-bottom", request.QueryValue("frame"));
    }

    [Fact]
    public async Task An_image_saves_to_a_file()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);
        var path = Path.Combine(Path.GetTempPath(), $"qrdx-{Guid.NewGuid():N}.svg");

        var image = await client.RenderAsync("https://qrdx.dev", cancellationToken: Ct);
        await image.SaveAsync(path, Ct);

        try
        {
            Assert.Equal(image.Bytes, File.ReadAllBytes(path));
        }
        finally
        {
            File.Delete(path);
        }
    }

    [Fact]
    public async Task List_all_walks_the_pages_and_fetches_nothing_until_asked()
    {
        var mock = new MockApi();
        mock.Enqueue(HttpStatusCode.OK, Page(["a", "b"], total: 5, limit: 2, offset: 0))
            .Enqueue(HttpStatusCode.OK, Page(["c", "d"], total: 5, limit: 2, offset: 2))
            .Enqueue(HttpStatusCode.OK, Page(["e"], total: 5, limit: 2, offset: 4));
        using var client = MockApi.Client(mock);

        var codes = client.Codes.ListAllAsync(new CodeListOptions { Limit = 2, Status = CodeListStatus.All }, Ct);
        Assert.Empty(mock.Requests);

        var ids = new List<string>();
        await foreach (var code in codes)
        {
            ids.Add(code.Id);
        }

        string[] expectedIds = ["a", "b", "c", "d", "e"];
        string?[] expectedOffsets = ["0", "2", "4"];
        Assert.Equal(expectedIds, ids);
        Assert.Equal(expectedOffsets, mock.Requests.Select(request => request.QueryValue("offset")));
        Assert.All(mock.Requests, request => Assert.Equal("all", request.QueryValue("status")));
    }

    [Fact]
    public async Task List_all_stops_on_an_empty_page_and_when_you_stop()
    {
        var mock = new MockApi();
        mock.Enqueue(HttpStatusCode.OK, Page(["a", "b"], total: 10, limit: 2, offset: 0))
            .Enqueue(HttpStatusCode.OK, Page([], total: 10, limit: 2, offset: 2));
        using var client = MockApi.Client(mock);

        var all = new List<string>();
        await foreach (var code in client.Codes.ListAllAsync(new CodeListOptions { Limit = 2 }, Ct))
        {
            all.Add(code.Id);
        }

        await foreach (var code in client.Codes.ListAllAsync(cancellationToken: Ct))
        {
            break;
        }

        string[] expected = ["a", "b"];
        Assert.Equal(expected, all);
        Assert.Equal(3, mock.Requests.Count);
        Assert.Equal("100", mock.Requests[2].QueryValue("limit"));
    }

    [Fact]
    public async Task Barcodes_and_community_page_with_their_own_sizes()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await foreach (var barcode in client.Barcodes.ListAllAsync(cancellationToken: Ct))
        {
            Assert.NotNull(barcode.Id);
        }

        await foreach (var item in client.Community.ListAllAsync(cancellationToken: Ct))
        {
            Assert.NotNull(item.Id);
        }

        Assert.Equal("100", mock.Requests[0].QueryValue("limit"));
        Assert.Equal("50", mock.Requests[1].QueryValue("limit"));
    }

    [Fact]
    public async Task Scan_events_follow_next_before()
    {
        // The document's example has totals only, so each page gets two scans
        var analytics = JsonNode.Parse(OpenApi.Document.At("/paths/~1codes~1{id}~1scans/get/responses/200/content/application~1json/examples/analytics/value").GetRawText())!;
        var oneScan = new JsonObject
        {
            ["scannedAt"] = "2026-12-02T10:00:00.000Z",
            ["country"] = "DE",
            ["region"] = null,
            ["city"] = "Berlin",
            ["deviceType"] = "mobile",
            ["os"] = "iOS",
            ["browser"] = "Safari",
            ["referer"] = null,
            ["source"] = "qr",
            ["latitude"] = null,
            ["longitude"] = null,
            ["locationAccuracyM"] = null,
            ["locationSource"] = null,
        };
        analytics["data"]!["events"] = new JsonArray(oneScan.DeepClone(), oneScan.DeepClone());
        var first = analytics.DeepClone();
        first["data"]!["nextBefore"] = "2026-12-01T00:00:00.000Z";
        var last = analytics.DeepClone();
        last["data"]!["nextBefore"] = null;
        var mock = new MockApi().Enqueue(HttpStatusCode.OK, first.ToJsonString()).Enqueue(HttpStatusCode.OK, last.ToJsonString());
        using var client = MockApi.Client(mock);

        var count = 0;
        await foreach (var scan in client.Codes.ScanEventsAsync("cmc1code", ScanRange.Last7Days, 2, Ct))
        {
            count++;
        }

        var perPage = analytics["data"]!["events"]!.AsArray().Count;
        Assert.Equal(perPage * 2, count);
        Assert.Null(mock.Requests[0].QueryValue("before"));
        Assert.Equal("2026-12-01T00:00:00.000Z", mock.Requests[1].QueryValue("before"));
        Assert.All(mock.Requests, request => Assert.Equal("2", request.QueryValue("limit")));
    }

    [Fact]
    public async Task A_cancelled_token_stops_before_sending()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);
        var cancelled = new CancellationToken(canceled: true);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => client.Codes.ListAsync(cancellationToken: cancelled));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(async () =>
        {
            await foreach (var code in client.Codes.ListAllAsync(cancellationToken: cancelled))
            {
                Assert.Fail($"read {code.Id}");
            }
        });

        Assert.Empty(mock.Requests);
    }

    [Fact]
    public async Task Cancelling_during_a_request_or_a_retry_wait_throws_cancelled_not_a_connection_error()
    {
        var waiting = new MockApi { BeforeAnswer = (_, token) => Task.Delay(Timeout.Infinite, token) };
        using var client = MockApi.Client(waiting);
        using var soon = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        soon.CancelAfter(TimeSpan.FromMilliseconds(100));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => client.MeAsync(soon.Token));

        var limited = new MockApi().Enqueue((HttpStatusCode)429, """{"code":"RATE_LIMITED","message":"Slow down","status":429}""", new Dictionary<string, string> { ["Retry-After"] = "30" });
        using var slowClock = MockApi.Client(limited, time: TimeProvider.System);
        using var later = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        later.CancelAfter(TimeSpan.FromMilliseconds(100));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => slowClock.MeAsync(later.Token));
        Assert.Single(limited.Requests);
    }

    [Fact]
    public async Task A_timeout_is_retried_when_safe_then_reported_as_a_connection_error()
    {
        var mock = new MockApi { BeforeAnswer = (_, token) => Task.Delay(Timeout.Infinite, token) };
        using var client = MockApi.Client(mock, timeout: TimeSpan.FromMilliseconds(50));

        var error = await Assert.ThrowsAsync<QrdxConnectionException>(() => client.Codes.GetAsync("cmc1code", Ct));
        await Assert.ThrowsAsync<QrdxConnectionException>(() => Calls.ByOperation["createBarcode"](client, Ct));

        Assert.IsType<TimeoutException>(error.InnerException);
        Assert.Equal(4, mock.Requests.Count);
    }

    [Fact]
    public async Task One_client_serves_many_calls_at_once()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var calls = Enumerable.Range(0, 40).Select(i => i % 2 == 0 ? (Task)client.Codes.GetAsync($"code{i}", Ct) : client.RenderAsync($"https://qrdx.dev/{i}", cancellationToken: Ct));
        await Task.WhenAll(calls);

        Assert.Equal(40, mock.Requests.Count);
    }

    [Fact]
    public async Task The_client_never_disposes_an_http_client_it_was_given()
    {
        var mock = new MockApi();
        using var http = new HttpClient(mock);
        var client = new QrdxClient(new QrdxClientOptions { ApiKey = "qrdx_test_key", BaseUrl = new Uri(MockApi.BaseUrl), HttpClient = http });
        client.Dispose();

        using var again = new QrdxClient(new QrdxClientOptions { ApiKey = "qrdx_test_key", BaseUrl = new Uri(MockApi.BaseUrl), HttpClient = http });
        await again.MeAsync(Ct);

        Assert.Single(mock.Requests);
    }

    [Fact]
    public async Task The_user_agent_names_the_library_and_your_app()
    {
        var mock = new MockApi();
        using var client = new QrdxClient(new QrdxClientOptions { ApiKey = "qrdx_test_key", BaseUrl = new Uri(MockApi.BaseUrl + "/"), HttpClient = new HttpClient(mock), UserAgent = "menu-app/2.1" });

        await client.MeAsync(Ct);

        Assert.StartsWith($"menu-app/2.1 qrdx-dotnet/{QrdxClient.Version} dotnet/", Assert.Single(mock.Requests).Header("User-Agent"), StringComparison.Ordinal);
        Assert.Equal(new Uri(MockApi.BaseUrl), client.BaseUrl);
    }

    [Fact]
    public void Settings_are_checked_and_copied()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new QrdxClient(new QrdxClientOptions { MaxRetries = -1 }));
        Assert.Throws<ArgumentOutOfRangeException>(() => new QrdxClient(new QrdxClientOptions { Timeout = TimeSpan.Zero }));
        Assert.Throws<ArgumentException>(() => new QrdxClient(new QrdxClientOptions { BaseUrl = new Uri("ftp://example.com/") }));
        Assert.Throws<ArgumentNullException>(() => new QrdxClient((QrdxClientOptions)null!));

        var options = new QrdxClientOptions { ApiKey = "qrdx_a", BaseUrl = new Uri("https://one.example/v1") };
        using var client = new QrdxClient(options);
        options.BaseUrl = new Uri("https://two.example/v1");
        Assert.Equal("https://one.example/v1", client.BaseUrl.AbsoluteUri);
        Assert.Equal("https://api.qrdx.dev/v1", new QrdxClient(new QrdxClientOptions { ApiKey = "qrdx_a" }).BaseUrl.AbsoluteUri);
    }

    [Fact]
    public void The_version_is_the_packages()
    {
        var project = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "src", "Qrdx", "Qrdx.csproj"));

        Assert.Contains($"<Version>{QrdxClient.Version}</Version>", project, StringComparison.Ordinal);
    }

    private static string Page(string[] ids, int total, int limit, int offset)
    {
        var template = OpenApi.Document.At("/paths/~1codes/get/responses/200/content/application~1json/examples/page/value/data/0").GetRawText();
        var data = new JsonArray();
        foreach (var id in ids)
        {
            var code = JsonNode.Parse(template)!;
            code["id"] = id;
            data.Add(code);
        }

        return new JsonObject { ["data"] = data, ["pagination"] = new JsonObject { ["total"] = total, ["limit"] = limit, ["offset"] = offset } }.ToJsonString();
    }
}
