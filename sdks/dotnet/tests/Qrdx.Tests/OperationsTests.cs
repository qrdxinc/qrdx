using System.Globalization;
using System.Text.Json.Nodes;
using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>Every operation in apps/app/public/openapi.json, called through the client against the mock.</summary>
public sealed class OperationsTests
{
    // The 9 fields of a Prefer: return=minimal answer, in ordinal order
    private static readonly string[] SummaryFields = ["createdAt", "defaultShortLink", "destinationUrl", "id", "nfcLink", "shortLink", "slug", "status", "title"];

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public void The_document_has_36_operations_and_each_has_a_call()
    {
        var documented = OpenApi.Document.Operations.Select(operation => operation.Id).OrderBy(id => id, StringComparer.Ordinal).ToList();
        Assert.Equal(36, documented.Count);
        Assert.Equal(documented, Calls.ByOperation.Keys.OrderBy(id => id, StringComparer.Ordinal).ToList());
    }

    [Theory]
    [MemberData(nameof(Calls.Operations), MemberType = typeof(Calls))]
    public async Task Each_operation_passes_the_mocks_checks_and_reads_its_example(string operationId)
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var result = await Calls.ByOperation[operationId](client, Ct);

        var request = Assert.Single(mock.Requests);
        Assert.Equal(operationId, request.OperationId);
        if (operationId is not "deleteHook" and not "unsubscribeTrigger")
        {
            Assert.NotNull(result);
        }
    }

    [Fact]
    public async Task Render_returns_the_svg_example_and_its_content_type()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var image = await client.RenderAsync("https://qrdx.dev", cancellationToken: Ct);

        Assert.Equal("image/svg+xml", image.ContentType);
        Assert.StartsWith("<svg", image.Text, StringComparison.Ordinal);
        Assert.Equal(OpenApi.Document.At("/paths/~1qr/get/responses/200/content/image~1svg+xml/example").GetString(), image.Text);
    }

    [Fact]
    public async Task Create_reads_the_example_code_and_sends_camel_case_with_an_idempotency_key()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var code = await client.Codes.CreateAsync(
            new CodeInput
            {
                DestinationUrl = "https://example.com/menu",
                Title = "Menu",
                DomainId = "dom1",
                Style = new Style
                {
                    FgColor = new LinearGradient { Stops = [new("#1d4ed8", 0), new("#9333ea", 100)], Angle = 45 },
                    EyeShapes = new EyeShapes { TopLeft = new EyeShape { Outer = CornerEyePattern.Leaf } },
                    LogoIcon = "wifi",
                },
            },
            cancellationToken: Ct);

        var example = OpenApi.Document.At("/paths/~1codes/post/responses/201/content/application~1json/examples/one/value/data");
        Assert.Equal(example.GetProperty("id").GetString(), code.Id);
        Assert.Equal(example.GetProperty("shortLink").GetString(), code.ShortLink);
        Assert.Equal(example.GetProperty("scanCount").GetInt64(), code.ScanCount);

        var request = Assert.Single(mock.Requests);
        Assert.True(Guid.TryParse(request.Header("Idempotency-Key"), out _));
        Assert.Null(request.Header("Prefer"));
        var body = request.Json!.AsObject();
        Assert.Equal("https://example.com/menu", (string?)body["destinationUrl"]);
        Assert.Equal("dom1", (string?)body["domainId"]);
        Assert.False(body.ContainsKey("slug"));
        Assert.Equal("linear", (string?)body["style"]!["fgColor"]!["type"]);
        Assert.Equal(45, (double)body["style"]!["fgColor"]!["angle"]!);
        Assert.Equal("leaf", (string?)body["style"]!["eyeShapes"]!["topLeft"]!["outer"]);
        Assert.Equal("wifi", (string?)body["style"]!["logoIcon"]);
    }

    [Fact]
    public async Task Create_many_sends_an_array_and_returns_every_code()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var codes = await client.Codes.CreateManyAsync(
            [new CodeInput { DestinationUrl = "https://example.com/a" }, new CodeInput { DestinationUrl = "https://example.com/b" }],
            new CreateCodeOptions { IdempotencyKey = "batch-7" },
            Ct);

        var expected = OpenApi.Document.At("/paths/~1codes/post/responses/201/content/application~1json/examples/several/value/data").GetArrayLength();
        Assert.Equal(expected, codes.Count);
        var request = Assert.Single(mock.Requests);
        Assert.Equal("batch-7", request.Header("Idempotency-Key"));
        Assert.Equal(2, request.Json!.AsArray().Count);
    }

    [Fact]
    public async Task Create_many_minimal_asks_for_minimal_answers_and_reads_them()
    {
        // The mock answers with the document's severalMinimal example: what the server's
        // serializeMinimalCode writes, no style, scans or update time
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var codes = await client.Codes.CreateManyMinimalAsync([new CodeInput { DestinationUrl = "https://example.com/a" }], cancellationToken: Ct);

        var example = OpenApi.Document.At("/paths/~1codes/post/responses/201/content/application~1json/examples/severalMinimal/value/data/0");
        Assert.Equal(SummaryFields, example.EnumerateObject().Select(property => property.Name).OrderBy(name => name, StringComparer.Ordinal));
        var code = Assert.Single(codes);
        Assert.IsType<CodeSummary>(code);
        Assert.Equal(example.GetProperty("id").GetString(), code.Id);
        Assert.Equal(example.GetProperty("nfcLink").GetString(), code.NfcLink);
        Assert.Equal(DateTimeOffset.Parse(example.GetProperty("createdAt").GetString()!, CultureInfo.InvariantCulture), code.CreatedAt);
        Assert.Equal(CodeStatus.Active, code.Status);
        Assert.Equal("return=minimal", Assert.Single(mock.Requests).Header("Prefer"));
    }

    [Fact]
    public async Task Updates_send_only_what_was_set_and_null_clears()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate { Title = null, DomainId = "dom2", PreciseLocation = true }, Ct);
        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate
        {
            Kind = CodeKind.Page,
            Page = new CodePage { Type = "links", VariantId = null, Content = new JsonObject { ["version"] = 1 } },
        }, Ct);
        await client.Barcodes.UpdateAsync("bc1", new BarcodeUpdate { Title = "Milk", FolderId = null }, Ct);

        var requests = mock.Requests;
        Assert.Equal("""{"title":null,"domainId":"dom2","preciseLocation":true}""", requests[0].Body);
        Assert.Equal("""{"kind":"page","page":{"type":"links","variantId":null,"content":{"version":1}}}""", requests[1].Body);
        Assert.Equal("""{"title":"Milk","folderId":null}""", requests[2].Body);
    }

    [Fact]
    public async Task Age_gates_are_sent_on_create_and_update_and_null_removes_one()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);
        var gate = new AgeGate
        {
            Age = new AgeGateAge { Minimum = 21, Answer = AgeGateAge.BirthDate },
            Notice = new AgeGateNotice
            {
                Message = "Contains alcohol",
                Checkbox = new AgeGateCheckbox { Label = "I agree" },
                Leave = new AgeGateLeave { Label = "Back", Url = "https://example.com" },
            },
        };

        await client.Codes.CreateAsync(new CodeInput { DestinationUrl = "https://example.com", AgeGate = gate }, cancellationToken: Ct);
        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate { AgeGate = gate }, Ct);
        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate { AgeGate = null }, Ct);

        var requests = mock.Requests;
        const string Sent = """{"age":{"minimum":21,"answer":"birth-date"},"notice":{"message":"Contains alcohol","checkbox":{"label":"I agree"},"leave":{"label":"Back","url":"https://example.com"}}}""";
        Assert.Equal("""{"destinationUrl":"https://example.com","ageGate":""" + Sent + "}", requests[0].Body);
        Assert.Equal("""{"ageGate":""" + Sent + "}", requests[1].Body);
        Assert.Equal("""{"ageGate":null}""", requests[2].Body);
    }

    [Fact]
    public async Task Link_previews_are_sent_on_create_and_update_and_null_removes_one()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);
        var preview = new LinkPreview { Title = "Menu", Image = "https://example.com/card.png" };

        await client.Codes.CreateAsync(new CodeInput { DestinationUrl = "https://example.com", LinkPreview = preview }, cancellationToken: Ct);
        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate { LinkPreview = preview }, Ct);
        await client.Codes.UpdateAsync("cmc1code", new CodeUpdate { LinkPreview = null }, Ct);

        var requests = mock.Requests;
        Assert.Equal("""{"destinationUrl":"https://example.com","linkPreview":{"title":"Menu","image":"https://example.com/card.png"}}""", requests[0].Body);
        Assert.Equal("""{"linkPreview":{"title":"Menu","description":null,"image":"https://example.com/card.png"}}""", requests[1].Body);
        Assert.Equal("""{"linkPreview":null}""", requests[2].Body);
    }

    [Fact]
    public async Task An_update_with_nothing_to_change_fails_before_sending()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await Assert.ThrowsAsync<ArgumentException>(() => client.Codes.UpdateAsync("cmc1code", new CodeUpdate(), Ct));
        await Assert.ThrowsAsync<ArgumentException>(() => client.Barcodes.UpdateAsync("bc1", new BarcodeUpdate(), Ct));
        Assert.Empty(mock.Requests);
    }

    [Fact]
    public async Task Conversions_send_the_value_as_a_number_and_the_metadata_as_given()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var conversion = await Calls.ByOperation["createConversion"](client, Ct);

        Assert.IsType<Conversion>(conversion);
        var body = Assert.Single(mock.Requests).Body;
        Assert.Equal("""{"sid":"qs_abc123","name":"purchase","value":19.99,"currency":"EUR","id":"order-1042","metadata":{"plan":"pro","seats":3,"trial":false}}""", body);
    }

    [Fact]
    public async Task Hooks_are_created_with_snake_case_names_and_read_with_their_secret()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var hook = await client.Hooks.CreateAsync("https://example.com/hooks", [HookEvent.ScanCreated], Ct);

        var example = OpenApi.Document.At("/paths/~1hooks/post/responses/201/content/application~1json/examples/created/value");
        Assert.Equal(example.GetProperty("secret").GetString(), hook.Secret);
        Assert.Equal(example.GetProperty("target_url").GetString(), hook.TargetUrl);
        Assert.Equal("""{"target_url":"https://example.com/hooks","events":["scan.created"]}""", Assert.Single(mock.Requests).Body);
    }

    [Theory]
    [InlineData("scan.created")]
    [InlineData("scan.milestone")]
    [InlineData("code.created")]
    [InlineData("code.updated")]
    [InlineData("form.submitted")]
    public async Task Hook_samples_read_each_event(string hookEvent)
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var samples = await client.Hooks.SamplesAsync(hookEvent, Ct);

        Assert.NotEmpty(samples);
        Assert.All(samples, sample => Assert.Equal(hookEvent, sample.Type.Value));
    }

    [Fact]
    public async Task Barcode_renders_send_their_query_or_body()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var png = (QrdxImage)(await Calls.ByOperation["getBarcodeImage"](client, Ct))!;
        var svg = (QrdxImage)(await Calls.ByOperation["createBarcodeImage"](client, Ct))!;

        Assert.Equal("image/png", png.ContentType);
        Assert.Equal("image/svg+xml", svg.ContentType);
        var get = mock.Requests[0];
        Assert.Equal("ean13", get.QueryValue("format"));
        Assert.Equal("true", get.QueryValue("text"));
        Assert.Equal("90", get.QueryValue("rotate"));
        Assert.Equal("20.5", get.QueryValue("height"));
        Assert.Equal("""{"format":"gs1-128","data":"(01)09506000134352","text":false,"rotate":0}""", mock.Requests[1].Body);
    }

    [Fact]
    public async Task Deleting_a_barcode_says_whether_it_went_to_the_trash()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var deleted = await client.Barcodes.DeleteAsync("bc1", Ct);

        Assert.False(deleted.Deleted);
        Assert.True(deleted.Trashed);
    }

    [Fact]
    public async Task Art_as_png_asks_for_png_and_returns_the_bytes()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var image = await client.Art.CreatePngAsync(new ArtRequest { Code = "cmc1code", Mode = ArtMode.Code }, Ct);

        Assert.Equal("image/png", image.ContentType);
        Assert.Equal(0x89, image.Bytes[0]);
        Assert.Equal("png", Assert.Single(mock.Requests).QueryValue("format"));
    }

    [Fact]
    public async Task Art_without_text_or_code_fails_before_sending()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await Assert.ThrowsAsync<ArgumentException>(() => client.Art.CreateAsync(new ArtRequest { Prompt = "x" }, Ct));
        await Assert.ThrowsAsync<ArgumentException>(() => client.Conversions.CreateAsync(new ConversionInput { Name = "purchase" }, Ct));
        await Assert.ThrowsAsync<ArgumentException>(() => client.Hooks.CreateAsync("https://example.com", [], Ct));
        await Assert.ThrowsAsync<ArgumentException>(() => client.Codes.CreateManyAsync([], cancellationToken: Ct));
        await Assert.ThrowsAsync<ArgumentException>(() => client.Codes.GetAsync("", Ct));
        await Assert.ThrowsAsync<ArgumentNullException>(() => client.Codes.GetAsync(null!, Ct));
        Assert.Empty(mock.Requests);
    }

    [Fact]
    public async Task Ids_are_escaped_as_one_path_segment()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        await client.Community.GetAsync("theme:bistro-ink", Ct);

        Assert.Equal("/community/items/theme:bistro-ink", Assert.Single(mock.Requests).Path.Replace("%3A", ":"));
    }

    [Fact]
    public async Task Health_sends_its_filters_and_reads_the_typed_values()
    {
        var mock = new MockApi();
        using var client = MockApi.Client(mock);

        var report = await client.Codes.HealthAsync(new HealthOptions { Type = HealthIssueType.ScanLimit, Severity = HealthSeverity.Warning, Limit = 500 }, Ct);

        var request = Assert.Single(mock.Requests);
        Assert.Equal("scan-limit", request.QueryValue("type"));
        Assert.Equal("warning", request.QueryValue("severity"));
        Assert.Equal("500", request.QueryValue("limit"));
        var issue = Assert.Single(report.Issues);
        Assert.Equal(HealthReason.NotFound, issue.Reason);
        Assert.Equal(HealthSeverity.Critical, issue.Severity);
        Assert.Equal(HealthFixAction.EditDestination, issue.Fix.Action);
        Assert.Equal(404, issue.Detail.Status);
        Assert.Null(issue.Detail.Domain);
        Assert.True(report.Summary.Destinations.Available);
    }
}
