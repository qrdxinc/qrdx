using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization.Metadata;
using Qrdx.Json;
using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>The models against the document: their JSON names, required and nullable fields, enums and examples.</summary>
public sealed class ModelsTests
{
    private const string Schemas = "/components/schemas/";

    // A model, the schema node it mirrors, and what may differ: names only the C# side has, and
    // names only the document has
    public static readonly TheoryData<string, string, string, string> Shapes = new()
    {
        { nameof(Code), Schemas + "Code", "", "" },
        { nameof(CodeSummary), Schemas + "CodeSummary", "", "" },
        { nameof(CodeDomain), Schemas + "Code/properties/domain/anyOf/0", "", "" },
        { nameof(LinkPreview), Schemas + "Code/properties/linkPreview/anyOf/0", "", "" },
        { nameof(AgeGate), Schemas + "Code/properties/ageGate/anyOf/0", "", "" },
        { nameof(AgeGateAge), Schemas + "Code/properties/ageGate/anyOf/0/properties/age/anyOf/0", "", "" },
        { nameof(AgeGateNotice), Schemas + "Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0", "", "" },
        { nameof(AgeGateCheckbox), Schemas + "Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/checkbox/anyOf/0", "", "" },
        { nameof(AgeGateLeave), Schemas + "Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/leave/anyOf/0", "", "" },
        { nameof(Style), Schemas + "Style", "logoIcon logoFileId", "" },
        { nameof(Frame), Schemas + "Style/properties/frame/oneOf/1", "", "" },
        { nameof(StyleArt), Schemas + "Style/properties/art", "", "" },
        { nameof(StyleArtImage), Schemas + "Style/properties/art/properties/image", "", "" },
        { nameof(EyeColors), Schemas + "EyeColors", "", "" },
        { nameof(EyePaints), Schemas + "EyeColors/properties/topLeft", "", "" },
        { nameof(EyeShapes), Schemas + "Style/properties/eyeShapes", "", "" },
        { nameof(EyeShape), Schemas + "Style/properties/eyeShapes/properties/topLeft", "", "" },
        { nameof(LogoOptions), Schemas + "Style/properties/logoOptions", "", "" },
        { nameof(Silhouette), Schemas + "Style/properties/silhouette", "", "" },
        { nameof(Halo), Schemas + "Style/properties/halo", "", "" },
        { nameof(Shadow), Schemas + "Style/properties/shadow", "", "" },
        { nameof(CodeInput), Schemas + "CodeInput", "", "" },
        { nameof(CodeUpdate), Schemas + "CodeUpdate", "", "" },
        { nameof(CodePage), Schemas + "CodeUpdate/properties/page", "", "" },
        { nameof(DeleteResult), "/paths/~1barcodes~1{id}/delete/responses/200/content/application~1json/schema/properties/data", "", "" },
        { nameof(ScanAnalytics), Schemas + "ScanAnalytics", "", "" },
        { nameof(ScanSeriesPoint), Schemas + "ScanAnalytics/properties/series/items", "", "" },
        { nameof(ScanCount), Schemas + "ScanAnalytics/properties/countries/items", "", "" },
        { nameof(ScanCity), Schemas + "ScanAnalytics/properties/cities/items", "", "" },
        { nameof(ScanSources), Schemas + "ScanAnalytics/properties/sources", "", "" },
        { nameof(PreciseLocations), Schemas + "ScanAnalytics/properties/preciseLocations/anyOf/0", "", "" },
        { nameof(LocationPoint), Schemas + "ScanAnalytics/properties/preciseLocations/anyOf/0/properties/points/items", "", "" },
        { nameof(ScanEvent), Schemas + "ScanAnalytics/properties/events/items", "", "" },
        { nameof(HealthReport), Schemas + "HealthReport", "", "" },
        { nameof(HealthSummary), Schemas + "HealthReport/properties/summary", "", "" },
        { nameof(HealthIssueCounts), Schemas + "HealthReport/properties/summary/properties/issues", "", "" },
        { nameof(HealthDestinations), Schemas + "HealthReport/properties/summary/properties/destinations", "", "" },
        { nameof(PausedCode), Schemas + "HealthReport/properties/paused/items", "", "" },
        { nameof(HealthIssue), Schemas + "HealthIssue", "", "" },
        { nameof(HealthIssueDetail), Schemas + "HealthIssue/properties/detail", "", "" },
        { nameof(HealthFix), Schemas + "HealthIssue/properties/fix", "", "" },
        { nameof(PathAlias), Schemas + "PathAlias", "", "" },
        { nameof(PathAliasInput), Schemas + "PathAliasInput", "", "" },
        { nameof(Conversion), "/paths/~1conversions/post/responses/201/content/application~1json/schema", "", "" },
        { nameof(ConversionInput), "/paths/~1conversions/post/requestBody/content/application~1json/schema", "", "" },
        { nameof(Hook), Schemas + "Hook", "", "" },
        { nameof(CreatedHook), "/paths/~1hooks/post/responses/201/content/application~1json/schema", "", "" },
        // POST /hooks also takes the URL as targetUrl, hookUrl, hook_url or url, and one event as event
        { nameof(HookInput), "/paths/~1hooks/post/requestBody/content/application~1json/schema", "", "targetUrl hookUrl hook_url url event" },
        { nameof(WebhookEvent), Schemas + "WebhookEvent", "", "" },
        { nameof(Profile), Schemas + "Profile", "", "" },
        { nameof(Theme), Schemas + "Theme", "", "" },
        { nameof(BrandKit), Schemas + "BrandKit", "", "" },
        { nameof(BrandKitColors), Schemas + "BrandKit/properties/colors", "", "" },
        { nameof(BrandKitLogo), Schemas + "BrandKit/properties/logos/items", "", "" },
        { nameof(Barcode), Schemas + "Barcode", "", "" },
        { nameof(BarcodeOptions), Schemas + "BarcodeOptions", "", "" },
        { nameof(BarcodeOptionsInput), "/paths/~1barcodes/post/requestBody/content/application~1json/schema/properties/options", "", "" },
        { nameof(BarcodeInput), "/paths/~1barcodes/post/requestBody/content/application~1json/schema", "", "" },
        { nameof(BarcodeUpdate), "/paths/~1barcodes~1{id}/patch/requestBody/content/application~1json/schema", "", "" },
        { nameof(BarcodeRenderRequest), "/paths/~1barcode/post/requestBody/content/application~1json/schema", "", "" },
        { nameof(CommunityItem), Schemas + "CommunityItem", "", "" },
        { nameof(CommunityItemDetail), Schemas + "CommunityItemDetail", "", "" },
        { nameof(CommunityCreator), Schemas + "CommunityItem/properties/creator", "", "" },
        // picture has no description in the document, as in the other SDKs
        { nameof(ArtRequest), "/paths/~1art/post/requestBody/content/application~1json/schema", "", "picture" },
        { nameof(ArtResult), "/paths/~1art/post/responses/200/content/application~1json/schema", "", "" },
        { nameof(ArtImage), Schemas + "AIArtImage", "", "" },
        { nameof(ArtCode), Schemas + "AIArtImage/properties/code/anyOf/0", "", "" },
        { nameof(ArtCredits), Schemas + "AIArtCredits", "", "" },
        { "ListEnvelope`1", "/paths/~1codes/get/responses/200/content/application~1json/schema", "notice", "" },
        { nameof(Pagination), "/paths/~1codes/get/responses/200/content/application~1json/schema/properties/pagination", "", "" },
    };

    // Responses are read strictly: a field the schema requires is required in C#, and one that can be
    // null (or left out) is nullable. Inputs only need their names to match.
    private static readonly HashSet<string> Answers =
    [
        nameof(Code), nameof(CodeDomain), nameof(DeleteResult), nameof(ScanAnalytics), nameof(ScanSeriesPoint), nameof(ScanCount),
        nameof(ScanCity), nameof(ScanSources), nameof(PreciseLocations), nameof(LocationPoint), nameof(ScanEvent), nameof(PathAlias),
        nameof(Conversion), nameof(Hook), nameof(CreatedHook), nameof(WebhookEvent), nameof(Profile), nameof(Theme),
        nameof(BrandKit), nameof(BrandKitColors), nameof(BrandKitLogo), nameof(Barcode),
        nameof(BarcodeOptions), nameof(CommunityItem), nameof(CommunityItemDetail), nameof(CommunityCreator), nameof(ArtResult),
        nameof(ArtImage), nameof(ArtCode), nameof(ArtCredits), "ListEnvelope`1", nameof(Pagination),
        nameof(HealthReport), nameof(HealthSummary), nameof(HealthIssueCounts), nameof(HealthDestinations), nameof(PausedCode),
        nameof(HealthIssue), nameof(HealthIssueDetail), nameof(HealthFix),
    ];

    private static readonly string[] CodeUpdateExamples = ["archive", "destination", "preciseLocation", "toPage", "toRedirect"];

    private static readonly string[] HookEvents = ["code.created", "code.updated", "form.submitted", "scan.created", "scan.milestone"];

    private static OpenApi Document => OpenApi.Document;

    [Theory]
    [MemberData(nameof(Shapes))]
    public void Each_model_has_its_schemas_properties(string model, string location, string onlyInCSharp, string onlyInDocument)
    {
        var info = TypeInfo(model);
        var schema = Document.Resolve(Document.At(location));
        var documented = PropertiesOf(schema).Keys.Except(Split(onlyInDocument)).OrderBy(name => name, StringComparer.Ordinal).ToList();
        var modelled = info.Properties.Select(property => property.Name).Except(Split(onlyInCSharp)).OrderBy(name => name, StringComparer.Ordinal).ToList();

        Assert.Equal(documented, modelled);
    }

    [Theory]
    [MemberData(nameof(Shapes))]
    public void Answers_require_what_the_schema_requires_and_allow_null_where_it_does(string model, string location, string onlyInCSharp, string onlyInDocument)
    {
        _ = onlyInCSharp;
        _ = onlyInDocument;
        if (!Answers.Contains(model))
        {
            return;
        }

        var schema = Document.Resolve(Document.At(location));
        var required = schema.TryGetProperty("required", out var list) ? list.EnumerateArray().Select(item => item.GetString()!).ToHashSet() : [];
        var properties = PropertiesOf(schema);
        var problems = new List<string>();
        foreach (var property in TypeInfo(model).Properties)
        {
            if (!properties.TryGetValue(property.Name, out var node))
            {
                continue;
            }

            var isRequired = required.Contains(property.Name);
            if (property.IsRequired != isRequired)
            {
                problems.Add($"{property.Name}: required is {property.IsRequired} in C#, {isRequired} in the document");
            }

            var nullable = property.IsSetNullable || Nullable.GetUnderlyingType(property.PropertyType) is not null;
            var expected = AllowsNull(node) || !isRequired;
            if (nullable != expected)
            {
                problems.Add($"{property.Name}: nullable is {nullable} in C#, should be {expected}");
            }
        }

        Assert.Empty(problems);
    }

    public static readonly TheoryData<Type, string> Enums = new()
    {
        { typeof(BodyPattern), Schemas + "Style/properties/bodyPattern" },
        { typeof(CornerEyePattern), Schemas + "Style/properties/cornerEyePattern" },
        { typeof(CornerEyeDotPattern), Schemas + "Style/properties/cornerEyeDotPattern" },
        { typeof(ErrorCorrectionLevel), Schemas + "Style/properties/level" },
        { typeof(CodeShape), Schemas + "Style/properties/shape" },
        { typeof(EyeGradient), Schemas + "Style/properties/eyeGradient" },
        { typeof(Finish), Schemas + "Style/properties/finish" },
        { typeof(LogoShape), Schemas + "Style/properties/logoOptions/properties/shape" },
        { typeof(StyleArtMode), Schemas + "Style/properties/art/properties/mode" },
        { typeof(StyleArtVariant), Schemas + "Style/properties/art/properties/variant" },
        { typeof(ImageFit), Schemas + "ColorConfig/anyOf/5/properties/fit" },
        { typeof(ImagePosition), Schemas + "ColorConfig/anyOf/5/properties/position" },
        { typeof(PaletteMode), Schemas + "PalettePaint/properties/mode" },
        { typeof(CodeStatus), Schemas + "Code/properties/status" },
        { typeof(CodeKind), Schemas + "Code/properties/kind" },
        { typeof(ScanRange), Schemas + "ScanAnalytics/properties/range" },
        { typeof(ScanInterval), Schemas + "ScanAnalytics/properties/interval" },
        { typeof(DeviceType), Schemas + "ScanAnalytics/properties/events/items/properties/deviceType/anyOf/0" },
        { typeof(ScanSource), Schemas + "ScanAnalytics/properties/events/items/properties/source" },
        { typeof(LocationSource), Schemas + "ScanAnalytics/properties/events/items/properties/locationSource/anyOf/0" },
        { typeof(HealthIssueType), Schemas + "HealthIssue/properties/type" },
        { typeof(HealthReason), Schemas + "HealthIssue/properties/reason" },
        { typeof(HealthSeverity), Schemas + "HealthIssue/properties/severity" },
        { typeof(HealthFixAction), Schemas + "HealthIssue/properties/fix/properties/action" },
        { typeof(HealthIssueType), "/paths/~1health/get/parameters/0/schema" },
        { typeof(HealthSeverity), "/paths/~1health/get/parameters/1/schema" },
        { typeof(HookEvent), Schemas + "Hook/properties/events/items" },
        { typeof(BarcodeFormat), Schemas + "Barcode/properties/format" },
        { typeof(CommunityItemType), Schemas + "CommunityItem/properties/type" },
        { typeof(ArtMode), Schemas + "AIArtImage/properties/mode" },
        { typeof(ArtBlend), Schemas + "AIArtImage/properties/blend" },
        { typeof(Plan), Schemas + "AIArtCredits/properties/plan" },
        { typeof(ArtStyle), "/paths/~1art/post/requestBody/content/application~1json/schema/properties/style" },
        { typeof(QrImageFormat), "/paths/~1qr/get/parameters/11/schema" },
        { typeof(CodeListStatus), "/paths/~1codes/get/parameters/0/schema" },
        { typeof(BarcodeImageType), "/paths/~1barcode/get/parameters/2/schema" },
        { typeof(BarcodeListStatus), "/paths/~1barcodes/get/parameters/0/schema" },
    };

    [Theory]
    [MemberData(nameof(Enums))]
    public void Each_enum_lists_the_documents_values(Type type, string location)
    {
        var documented = Document.At(location).GetProperty("enum").EnumerateArray().Select(value => value.GetString()!).OrderBy(value => value, StringComparer.Ordinal).ToList();
        var listed = type.GetProperties(BindingFlags.Public | BindingFlags.Static)
            .Where(property => property.PropertyType == type)
            .Select(property => property.GetValue(null)!.ToString()!)
            .OrderBy(value => value, StringComparer.Ordinal)
            .ToList();

        Assert.Equal(documented, listed);
    }

    [Fact]
    public void Frame_styles_are_the_built_in_ones_and_custom()
    {
        var builtIn = Document.At(Schemas + "Style/properties/frame/oneOf/0/properties/style/enum").EnumerateArray().Select(value => value.GetString()!);
        var listed = typeof(FrameStyle).GetProperties(BindingFlags.Public | BindingFlags.Static).Select(property => property.GetValue(null)!.ToString()!);

        Assert.Equal(builtIn.Append("custom").OrderBy(value => value, StringComparer.Ordinal), listed.OrderBy(value => value, StringComparer.Ordinal));
    }

    public static TheoryData<string, string> Examples()
    {
        var data = new TheoryData<string, string>();
        foreach (var (pointer, type) in ExampleTypes())
        {
            data.Add(pointer, type);
        }

        return data;
    }

    [Theory]
    [MemberData(nameof(Examples))]
    public void Each_example_reads_into_its_model_and_writes_back_the_same(string location, string model)
    {
        var example = Document.At(location);
        if (model.StartsWith(DataOf, StringComparison.Ordinal))
        {
            example = example.GetProperty("data");
            model = model.Substring(DataOf.Length);
        }

        var info = QrdxJsonContext.Default.Options.GetTypeInfo(ModelType(model));

        var read = JsonSerializer.Deserialize(example.GetRawText(), info);
        var written = JsonSerializer.Serialize(read, info);

        var expected = JsonNode.Parse(example.GetRawText());
        if (model == "DataEnvelope`1:CommunityItemDetail")
        {
            // Community.GetAsync returns the item; the notice is on Page<T>.Notice of a list
            expected!.AsObject().Remove("notice");
        }

        JsonAssert.Equivalent(expected, JsonNode.Parse(written));
    }

    [Fact]
    public void Every_json_example_in_the_document_is_read()
    {
        var all = new List<string>();
        foreach (var operation in Document.Operations)
        {
            var sections = new List<string> { operation.Pointer + "/requestBody" };
            sections.AddRange(operation.Node.GetProperty("responses").EnumerateObject()
                .Where(response => response.Name[0] == '2')
                .Select(response => operation.Pointer + "/responses/" + response.Name));
            foreach (var section in sections)
            {
                var node = TryAt(section);
                if (node is { } found && Document.Resolve(found).TryGetProperty("content", out var content) && content.TryGetProperty("application/json", out var json) && json.TryGetProperty("examples", out var examples))
                {
                    all.AddRange(examples.EnumerateObject().Select(example => $"{section}/content/application~1json/examples/{example.Name}/value"));
                }
            }
        }

        Assert.Equal(all.OrderBy(p => p, StringComparer.Ordinal), ExampleTypes().Select(pair => pair.Pointer).OrderBy(p => p, StringComparer.Ordinal));
    }

    [Fact]
    public void A_style_with_every_field_is_valid_and_writes_back_byte_for_byte()
    {
        var spec = JsonElement.Parse("""{"kind":"frame-spec","version":1,"artboard":{"width":100,"height":120},"qr":{"x":10,"y":10,"size":80},"colors":{"frame":"#111111"},"shapes":[],"labels":[]}""");
        var style = new Style
        {
            Size = 512,
            BgColor = new ImagePaint { Src = "data:image/png;base64,iVBORw0KGgo=", Fit = ImageFit.Tile, Scale = 0.5, Position = ImagePosition.TopLeft, Opacity = 0.8, Underlay = "#ffffff" },
            FgColor = new PalettePaint { Colors = ["#111111", "#222222", "#333333"], Mode = PaletteMode.Rows, Seed = 42 },
            EyeColor = new RadialGradient { Stops = [new("#000000", 0), new("#444444", 100)] },
            DotColor = new SolidColor("#ff0000"),
            BodyPattern = BodyPattern.ClassyRounded,
            CornerEyePattern = CornerEyePattern.Squircle,
            CornerEyeDotPattern = CornerEyeDotPattern.Flower,
            Level = ErrorCorrectionLevel.H,
            Margin = 2,
            Frame = new Frame { Style = FrameStyle.BannerTopBottom, Text = "Scan me", Color = "#000000", TextColor = "#ffffff", SecondaryText = "Menu", SecondaryColor = "#cccccc", FontScale = 1.2 },
            ShowLogo = true,
            CustomLogo = "data:image/png;base64,iVBORw0KGgo=",
            Art = new StyleArt { Mode = StyleArtMode.Halftone, Image = new StyleArtImage { Width = 1, Height = 1, Data = "AAAAAA==" }, Intensity = 0.6, Variant = StyleArtVariant.Mono, MatchEyes = false },
            EyeColors = new EyeColors
            {
                TopLeft = new EyePaints { Outer = new AngularGradient { Stops = [new("#000000", 0), new("#ffffff", 50)], Angle = 90 }, Inner = "#000000" },
                TopRight = new EyePaints { Outer = new LinearGradient { Stops = [new("#000000", 0), new("#ffffff", 100)], Angle = 45.5 } },
                BottomLeft = new EyePaints { Inner = new SolidColor("#123456") },
            },
            ModuleScale = 0.9,
            AutoLevel = true,
            Shape = CodeShape.Heart,
            Silhouette = new Silhouette { Width = 8, Height = 8, Cells = new string('1', 64) },
            LogoOptions = new LogoOptions { Size = 0.2, Padding = 1, X = 0.5, Y = 0.5, Shape = LogoShape.Rounded, Plate = "#ffffff" },
            EyeShapes = new EyeShapes { TopLeft = new EyeShape { Outer = CornerEyePattern.Leaf, Inner = CornerEyeDotPattern.Heart }, TopRight = new EyeShape { Outer = CornerEyePattern.Drop }, BottomLeft = new EyeShape { Inner = CornerEyeDotPattern.Star } },
            EyeGradient = EyeGradient.Code,
            BgRadius = 0.25,
            Backdrop = "#eeeeee",
            Halo = new Halo { Color = "#ffffff", Width = 0.3 },
            Shadow = new Shadow { Color = "#000000", Opacity = 0.4, Dx = 0.1, Dy = -0.1 },
            Finish = Finish.Gloss,
            LogoIcon = "wifi:black",
            LogoFileId = "abcdefghij0123456789",
        };

        var json = JsonSerializer.Serialize(style, QrdxJsonContext.Default.Style);
        var properties = JsonElement.Parse(json).EnumerateObject().Select(property => property.Name).ToList();
        var schemaProperties = PropertiesOf(Document.Schema("Style")).Keys.Concat(["logoIcon", "logoFileId"]);
        Assert.Equal(schemaProperties.OrderBy(name => name, StringComparer.Ordinal), properties.OrderBy(name => name, StringComparer.Ordinal));
        var problem = Document.Check(Document.At("/components/schemas/CodeInput/properties/style"), JsonElement.Parse(json));
        Assert.True(problem is null, problem);

        var again = JsonSerializer.Serialize(JsonSerializer.Deserialize(json, QrdxJsonContext.Default.Style), QrdxJsonContext.Default.Style);
        Assert.Equal(json, again);

        // A custom frame's spec is kept as JSON, as it was given
        var custom = style with { Frame = new Frame { Style = FrameStyle.Custom, Spec = spec } };
        var customJson = JsonSerializer.Serialize(custom, QrdxJsonContext.Default.Style);
        Assert.Contains("\"frame\":{\"style\":\"custom\",\"spec\":" + spec.GetRawText() + "}", customJson, StringComparison.Ordinal);
        Assert.Equal(customJson, JsonSerializer.Serialize(JsonSerializer.Deserialize(customJson, QrdxJsonContext.Default.Style), QrdxJsonContext.Default.Style));
    }

    [Fact]
    public void Values_and_paints_this_version_doesnt_know_read_and_write_back()
    {
        const string json = """{"fgColor":{"type":"mesh","points":[[0,0],[1,1]]},"bodyPattern":"future-dots","finish":"chrome"}""";

        var style = JsonSerializer.Deserialize(json, QrdxJsonContext.Default.Style)!;

        Assert.IsType<UnknownPaint>(style.FgColor);
        Assert.Equal("future-dots", style.BodyPattern!.Value.Value);
        Assert.Equal(json, JsonSerializer.Serialize(style, QrdxJsonContext.Default.Style));
    }

    [Fact]
    public void A_colour_string_reads_as_a_css_colour_and_writes_as_a_string()
    {
        var style = JsonSerializer.Deserialize("""{"fgColor":"#1d4ed8","bgColor":{"type":"solid","color":"#ffffff"}}""", QrdxJsonContext.Default.Style)!;

        Assert.Equal(new CssColor("#1d4ed8"), style.FgColor);
        Assert.Equal(new SolidColor("#ffffff"), style.BgColor);
        Assert.Equal("""{"bgColor":{"type":"solid","color":"#ffffff"},"fgColor":"#1d4ed8"}""", JsonSerializer.Serialize(style, QrdxJsonContext.Default.Style));
    }

    [Fact]
    public void A_missing_required_field_or_a_null_where_the_api_promises_a_value_fails_loudly()
    {
        Assert.ThrowsAny<JsonException>(() => JsonSerializer.Deserialize("""{"id":"x","name":"n","email":"e@example.com"}""", QrdxJsonContext.Default.DataEnvelopeProfile));
        Assert.ThrowsAny<JsonException>(() => JsonSerializer.Deserialize("""{"data":{"id":"x","name":null,"email":"e@example.com","image":null}}""", QrdxJsonContext.Default.DataEnvelopeProfile));
        Assert.ThrowsAny<JsonException>(() => JsonSerializer.Deserialize("""{"data":{"id":"x","email":"e@example.com","image":null}}""", QrdxJsonContext.Default.DataEnvelopeProfile));
    }

    // No call asks for one code with Prefer: return=minimal (CreateManyMinimalAsync takes a
    // list), so that example's data is read as the CodeSummary it holds
    private const string DataOf = "data of ";

    private static IEnumerable<(string Pointer, string Model)> ExampleTypes()
    {
        const string Json = "/content/application~1json/examples/";
        string Response(string path, string method, string status, string example) => $"/paths/{path}/{method}/responses/{status}{Json}{example}/value";
        string Request(string path, string method, string example) => $"/paths/{path}/{method}/requestBody{Json}{example}/value";

        yield return (Response("~1community~1items", "get", "200", "page"), "ListEnvelope`1:CommunityItem");
        yield return (Response("~1community~1items~1{id}", "get", "200", "item"), "DataEnvelope`1:CommunityItemDetail");
        yield return (Response("~1codes", "get", "200", "page"), "ListEnvelope`1:Code");
        yield return (Request("~1codes", "post", "one"), "CodeInput");
        yield return (Request("~1codes", "post", "several"), "IReadOnlyList`1:CodeInput");
        yield return (Response("~1codes", "post", "201", "one"), "DataEnvelope`1:Code");
        yield return (Response("~1codes", "post", "201", "several"), "DataEnvelope`1:IReadOnlyList`1:Code");
        yield return (Response("~1codes", "post", "201", "oneMinimal"), DataOf + nameof(CodeSummary));
        yield return (Response("~1codes", "post", "201", "severalMinimal"), "DataEnvelope`1:IReadOnlyList`1:CodeSummary");
        yield return (Response("~1codes~1{id}", "get", "200", "code"), "DataEnvelope`1:Code");
        foreach (var example in CodeUpdateExamples)
        {
            yield return (Request("~1codes~1{id}", "patch", example), "CodeUpdate");
        }

        yield return (Response("~1codes~1{id}", "patch", "200", "code"), "DataEnvelope`1:Code");
        yield return (Response("~1codes~1{id}", "delete", "200", "deleted"), "DataEnvelope`1:DeleteResult");
        yield return (Response("~1codes~1{id}~1scans", "get", "200", "analytics"), "DataEnvelope`1:ScanAnalytics");
        yield return (Response("~1health", "get", "200", "health"), "DataEnvelope`1:HealthReport");
        yield return (Response("~1codes~1{id}~1aliases", "get", "200", "aliases"), "DataEnvelope`1:IReadOnlyList`1:PathAlias");
        yield return (Request("~1codes~1{id}~1aliases", "post", "link"), "PathAliasInput");
        yield return (Request("~1codes~1{id}~1aliases", "post", "path"), "PathAliasInput");
        yield return (Response("~1codes~1{id}~1aliases", "post", "200", "alias"), "DataEnvelope`1:PathAlias");
        yield return (Response("~1codes~1{id}~1aliases", "post", "201", "alias"), "DataEnvelope`1:PathAlias");
        yield return (Response("~1codes~1{id}~1aliases~1{aliasId}", "delete", "200", "deleted"), "DataEnvelope`1:DeleteResult");
        yield return (Response("~1conversions", "post", "200", "duplicate"), "Conversion");
        yield return (Response("~1conversions", "post", "201", "recorded"), "Conversion");
        yield return (Response("~1hooks", "get", "200", "hooks"), "DataEnvelope`1:IReadOnlyList`1:Hook");
        yield return (Response("~1hooks", "post", "201", "created"), "CreatedHook");
        yield return (Response("~1hooks~1{id}", "get", "200", "hook"), "DataEnvelope`1:Hook");
        foreach (var hookEvent in HookEvents)
        {
            yield return (Response("~1hooks~1sample", "get", "200", hookEvent), "IReadOnlyList`1:WebhookEvent");
        }

        yield return (Response("~1hooks~1triggers~1{trigger}", "get", "200", "new_scan"), "IReadOnlyList`1:WebhookEvent");
        yield return (Response("~1hooks~1triggers~1{trigger}", "post", "201", "created"), "CreatedHook");
        yield return (Request("~1actions~1{action}", "post", "create"), nameof(ActionInput));
        yield return (Request("~1actions~1{action}", "post", "update"), nameof(ActionInput));
        yield return (Request("~1actions~1{action}", "post", "image"), nameof(ActionInput));
        yield return (Response("~1actions~1{action}", "post", "200", "updated"), "DataEnvelope`1:Code");
        yield return (Response("~1actions~1{action}", "post", "200", "image"), "DataEnvelope`1:JsonElement");
        yield return (Response("~1actions~1{action}", "post", "201", "created"), "DataEnvelope`1:Code");

        yield return (Response("~1me", "get", "200", "profile"), "DataEnvelope`1:Profile");
        yield return (Response("~1themes", "get", "200", "themes"), "DataEnvelope`1:IReadOnlyList`1:Theme");
        yield return (Response("~1themes~1{themeId}", "get", "200", "theme"), "DataEnvelope`1:Theme");
        yield return (Response("~1brand-kit", "get", "200", "brandKit"), "DataEnvelope`1:BrandKit");
        yield return (Request("~1barcode", "post", "gs1"), "BarcodeRenderRequest");
        yield return (Response("~1barcodes", "get", "200", "page"), "ListEnvelope`1:Barcode");
        yield return (Request("~1barcodes", "post", "ean"), "BarcodeInput");
        yield return (Request("~1barcodes", "post", "styled"), "BarcodeInput");
        yield return (Response("~1barcodes", "post", "201", "barcode"), "DataEnvelope`1:Barcode");
        yield return (Response("~1barcodes~1{id}", "get", "200", "barcode"), "DataEnvelope`1:Barcode");
        yield return (Request("~1barcodes~1{id}", "patch", "value"), "BarcodeUpdate");
        yield return (Response("~1barcodes~1{id}", "patch", "200", "barcode"), "DataEnvelope`1:Barcode");
        yield return (Response("~1barcodes~1{id}", "delete", "200", "permanent"), "DataEnvelope`1:DeleteResult");
        yield return (Response("~1barcodes~1{id}", "delete", "200", "trashed"), "DataEnvelope`1:DeleteResult");
        yield return (Request("~1art", "post", "code"), "ArtRequest");
        yield return (Request("~1art", "post", "text"), "ArtRequest");
        yield return (Response("~1art", "post", "200", "art"), "ArtResult");
    }

    /// <summary>A model by name: <c>DataEnvelope`1:IReadOnlyList`1:Code</c> is <c>DataEnvelope&lt;IReadOnlyList&lt;Code&gt;&gt;</c>.</summary>
    private static Type ModelType(string name)
    {
        var parts = name.Split(':');
        var type = Find(parts[parts.Length - 1]);
        for (var i = parts.Length - 2; i >= 0; i--)
        {
            type = Find(parts[i]).MakeGenericType(type);
        }

        return type;
    }

    private static Type Find(string name) => name switch
    {
        "IReadOnlyList`1" => typeof(IReadOnlyList<>),
        "JsonElement" => typeof(JsonElement),
        _ => typeof(QrdxClient).Assembly.GetTypes().Single(type => type.Name == name && (type.Namespace == "Qrdx" || type.Namespace == "Qrdx.Json")),
    };

    private static JsonTypeInfo TypeInfo(string model) =>
        QrdxJsonContext.Default.Options.GetTypeInfo(model == "ListEnvelope`1" ? typeof(ListEnvelope<CommunityItem>) : Find(model));

    private static Dictionary<string, JsonElement> PropertiesOf(JsonElement schema)
    {
        var properties = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        if (schema.TryGetProperty("properties", out var own))
        {
            foreach (var property in own.EnumerateObject())
            {
                properties[property.Name] = property.Value;
            }
        }

        if (schema.TryGetProperty("allOf", out var parts))
        {
            foreach (var part in parts.EnumerateArray())
            {
                foreach (var property in PropertiesOf(Document.Resolve(part)))
                {
                    properties[property.Key] = property.Value;
                }
            }
        }

        return properties;
    }

    private static bool AllowsNull(JsonElement schema)
    {
        schema = Document.Resolve(schema);
        if (schema.TryGetProperty("type", out var type))
        {
            return type.ValueKind == JsonValueKind.Array
                ? type.EnumerateArray().Any(item => item.GetString() == "null")
                : type.GetString() == "null";
        }

        return schema.TryGetProperty("anyOf", out var options) && options.EnumerateArray().Any(AllowsNull);
    }

    private static JsonElement? TryAt(string location)
    {
        try
        {
            return Document.At(location);
        }
        catch (KeyNotFoundException)
        {
            return null;
        }
    }

    private static string[] Split(string names) => names.Split([' '], StringSplitOptions.RemoveEmptyEntries);
}
