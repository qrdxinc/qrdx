using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Qrdx.Tests.Support;

/// <summary>A request the mock received, after it passed every check.</summary>
internal sealed record RecordedRequest(
    string OperationId,
    string Method,
    string Path,
    IReadOnlyList<KeyValuePair<string, string>> Query,
    IReadOnlyDictionary<string, string> Headers,
    string? Body)
{
    public string? QueryValue(string name) => Query.Where(pair => pair.Key == name).Select(pair => pair.Value).FirstOrDefault();

    public string? Header(string name) => Headers.TryGetValue(name, out var value) ? value : null;

    public JsonNode? Json => Body is null ? null : JsonNode.Parse(Body);
}

/// <summary>The mock's checks failed: the client sent something the API would refuse.</summary>
internal sealed class MockApiException(string message) : Exception(message);

/// <summary>
/// The QRdx API, mocked from apps/app/public/openapi.json. Every request is checked against the
/// document: its operation, path and query parameters (types, enums, patterns, unknown names), header
/// parameters, JSON body (against its schema, with <c>GET /qr</c>'s <c>style</c> against <c>Style</c>)
/// and the key rules. It answers with the operation's documented example, or with what a test queued.
/// </summary>
internal sealed class MockApi : HttpMessageHandler
{
    public const string BaseUrl = "https://mock.qrdx.test/v1";

    private static readonly byte[] PngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D];

    private static readonly string[] SuccessStatuses = ["201", "200", "204"];

    private static readonly string[] Unions = ["anyOf", "oneOf"];

    private readonly object _gate = new();
    private readonly List<RecordedRequest> _requests = [];
    private readonly Queue<Func<RecordedRequest, HttpResponseMessage>> _queued = new();

    private static OpenApi Document => OpenApi.Document;

    public IReadOnlyList<RecordedRequest> Requests
    {
        get
        {
            lock (_gate)
            {
                return [.. _requests];
            }
        }
    }

    /// <summary>Runs before each answer (after the checks): a test can wait, fail or watch the token here.</summary>
    public Func<RecordedRequest, CancellationToken, Task>? BeforeAnswer { get; set; }

    public static QrdxClient Client(MockApi mock, string? apiKey = "qrdx_test_key", int maxRetries = 2, TimeProvider? time = null, TimeSpan? timeout = null) =>
        new(new QrdxClientOptions
        {
            ApiKey = apiKey,
            BaseUrl = new Uri(BaseUrl),
            HttpClient = new HttpClient(mock),
            MaxRetries = maxRetries,
            TimeProvider = time ?? new InstantTime(),
            Timeout = timeout ?? TimeSpan.FromSeconds(60),
        });

    /// <summary>The next answer, whatever the request.</summary>
    public MockApi Enqueue(HttpStatusCode status, string? json = null, IDictionary<string, string>? headers = null)
    {
        Enqueue(_ => Answer(status, json, headers));
        return this;
    }

    public MockApi Enqueue(Func<RecordedRequest, HttpResponseMessage> answer)
    {
        lock (_gate)
        {
            _queued.Enqueue(answer);
        }

        return this;
    }

    public static HttpResponseMessage Answer(HttpStatusCode status, string? json, IDictionary<string, string>? headers = null)
    {
        var response = new HttpResponseMessage(status);
        if (json is not null)
        {
            response.Content = new StringContent(json, Encoding.UTF8, "application/json");
        }

        foreach (var header in headers ?? new Dictionary<string, string>())
        {
            response.Headers.TryAddWithoutValidation(header.Key, header.Value);
        }

        return response;
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var recorded = await Check(request).ConfigureAwait(false);
        lock (_gate)
        {
            _requests.Add(recorded);
        }

        if (BeforeAnswer is { } before)
        {
            await before(recorded, cancellationToken).ConfigureAwait(false);
        }

        Func<RecordedRequest, HttpResponseMessage>? queued = null;
        lock (_gate)
        {
            if (_queued.Count > 0)
            {
                queued = _queued.Dequeue();
            }
        }

        return queued is not null ? queued(recorded) : Example(Document[recorded.OperationId], recorded);
    }

    private static async Task<RecordedRequest> Check(HttpRequestMessage request)
    {
        var url = request.RequestUri ?? throw new MockApiException("No URL.");
        var full = url.GetLeftPart(UriPartial.Path);
        if (!full.StartsWith(BaseUrl + "/", StringComparison.Ordinal))
        {
            throw new MockApiException($"{full} isn't under {BaseUrl}.");
        }

        var path = url.AbsolutePath.Substring("/v1".Length);
        var method = request.Method.Method;
        var match = Document.Match(method, path) ?? throw new MockApiException($"No operation for {method} {path}.");
        var (operation, pathValues) = match;
        var query = ParseQuery(url.Query);
        var headers = request.Headers.Concat(request.Content?.Headers ?? Enumerable.Empty<KeyValuePair<string, IEnumerable<string>>>())
            .ToDictionary(header => header.Key, header => string.Join(header.Key == "User-Agent" ? " " : ", ", header.Value), StringComparer.OrdinalIgnoreCase);
        var body = request.Content is null ? null : await request.Content.ReadAsStringAsync().ConfigureAwait(false);
        var recorded = new RecordedRequest(operation.Id, method, path, query, headers, body);
        var problems = new List<string>();

        foreach (var parameter in operation.Parameters.Select(Document.Resolve))
        {
            var name = parameter.GetProperty("name").GetString()!;
            var where = parameter.GetProperty("in").GetString()!;
            var required = parameter.TryGetProperty("required", out var flag) && flag.GetBoolean();
            var schema = parameter.GetProperty("schema");
            string? value = where switch
            {
                "path" => pathValues.TryGetValue(name, out var segment) ? segment : null,
                "query" => recorded.QueryValue(name),
                "header" => recorded.Header(name),
                _ => throw new MockApiException($"Parameter {name} is in {where}, which the mock doesn't check."),
            };
            if (value is null)
            {
                if (required)
                {
                    problems.Add($"{where} parameter {name} is required");
                }

                continue;
            }

            if (Document.Check(schema, Coerce(value, schema)) is { } problem)
            {
                problems.Add($"{where} parameter {name}={value}: {problem}");
            }

            // GET /qr's style is a design: check it as one
            if (operation.Id == "getQrImage" && name == "style")
            {
                try
                {
                    using var style = JsonDocument.Parse(value);
                    if (Document.Check(Document.Schema("Style"), style.RootElement) is { } styleProblem)
                    {
                        problems.Add($"style: {styleProblem}");
                    }
                }
                catch (JsonException error)
                {
                    problems.Add($"style isn't JSON: {error.Message}");
                }
            }
        }

        var declared = operation.Parameters.Select(Document.Resolve).Where(p => p.GetProperty("in").GetString() == "query").Select(p => p.GetProperty("name").GetString()).ToHashSet();
        foreach (var group in query.GroupBy(pair => pair.Key))
        {
            if (!declared.Contains(group.Key))
            {
                problems.Add($"query parameter {group.Key} isn't in the document");
            }

            if (group.Count() > 1)
            {
                problems.Add($"query parameter {group.Key} is repeated");
            }
        }

        if (operation.RequestBody is { } requestBody)
        {
            var required = requestBody.TryGetProperty("required", out var flag) && flag.GetBoolean();
            if (body is null)
            {
                if (required)
                {
                    problems.Add("the body is required");
                }
            }
            else
            {
                if (request.Content!.Headers.ContentType?.MediaType != "application/json")
                {
                    problems.Add($"the body's content type is {request.Content.Headers.ContentType}, not application/json");
                }

                try
                {
                    using var json = JsonDocument.Parse(body);
                    var schema = requestBody.GetProperty("content").GetProperty("application/json").GetProperty("schema");
                    if (Document.Check(schema, json.RootElement) is { } problem)
                    {
                        problems.Add($"body: {problem}");
                    }
                }
                catch (JsonException error)
                {
                    problems.Add($"the body isn't JSON: {error.Message}");
                }
            }
        }
        else if (!string.IsNullOrEmpty(body))
        {
            problems.Add($"{operation.Id} takes no body");
        }

        // The key rules: none on security: [] (GET /qr takes one only with logoFileId, as a parameter or
        // in style, which "needs Authorization from the workspace that owns the file"), optional where {} is listed
        var authorization = recorded.Header("Authorization");
        var uploadedLogo = recorded.QueryValue("logoFileId") is not null
            || (recorded.QueryValue("style") is { } styleText && JsonNode.Parse(styleText)?["logoFileId"] is not null);
        var security = operation.Id == "getQrImage" && uploadedLogo ? "required" : operation.Security;
        if (authorization is not null && !authorization.StartsWith("Bearer qrdx_", StringComparison.Ordinal))
        {
            problems.Add($"Authorization is \"{authorization}\", not a Bearer key");
        }

        if (security == "none" && authorization is not null)
        {
            problems.Add($"{operation.Id} sends no key, but Authorization was sent");
        }

        if (security == "required" && authorization is null)
        {
            problems.Add($"{operation.Id} needs a key, and none was sent");
        }

        if (problems.Count > 0)
        {
            throw new MockApiException($"{method} {path}{url.Query}: " + string.Join(" | ", problems));
        }

        return recorded;
    }

    /// <summary>A query or header value as the JSON its schema describes (numbers and booleans aren't strings).</summary>
    private static JsonElement Coerce(string value, JsonElement schema)
    {
        var types = Types(schema).ToList();
        string json;
        if (types.Contains("integer") && long.TryParse(value, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var whole))
        {
            json = whole.ToString(CultureInfo.InvariantCulture);
        }
        else if (types.Contains("number") && double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var number))
        {
            json = number.ToString("R", CultureInfo.InvariantCulture);
        }
        else if (types.Contains("boolean") && value is "true" or "false")
        {
            json = value;
        }
        else
        {
            json = JsonSerializer.Serialize(value);
        }

        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static IEnumerable<string> Types(JsonElement schema)
    {
        if (schema.TryGetProperty("type", out var type))
        {
            if (type.ValueKind == JsonValueKind.String)
            {
                yield return type.GetString()!;
            }
            else
            {
                foreach (var item in type.EnumerateArray())
                {
                    yield return item.GetString()!;
                }
            }
        }

        foreach (var keyword in Unions)
        {
            if (schema.TryGetProperty(keyword, out var options))
            {
                foreach (var option in options.EnumerateArray().SelectMany(Types))
                {
                    yield return option;
                }
            }
        }
    }

    private static List<KeyValuePair<string, string>> ParseQuery(string query)
    {
        var pairs = new List<KeyValuePair<string, string>>();
        foreach (var part in query.TrimStart('?').Split(['&'], StringSplitOptions.RemoveEmptyEntries))
        {
            var equals = part.IndexOf('=');
            var name = equals < 0 ? part : part.Substring(0, equals);
            var value = equals < 0 ? "" : part.Substring(equals + 1);
            pairs.Add(new(Uri.UnescapeDataString(name.Replace('+', ' ')), Uri.UnescapeDataString(value.Replace('+', ' '))));
        }

        return pairs;
    }

    /// <summary>The operation's documented success example, in the content type the request asked for.</summary>
    private static HttpResponseMessage Example(Operation operation, RecordedRequest request)
    {
        var responses = operation.Node.GetProperty("responses");
        var status = SuccessStatuses.First(code => responses.TryGetProperty(code, out _));
        if (operation.Id == "addCodeAlias")
        {
            status = "200";
        }

        var response = Document.Resolve(responses.GetProperty(status));
        var answer = new HttpResponseMessage((HttpStatusCode)int.Parse(status, CultureInfo.InvariantCulture));
        if (!response.TryGetProperty("content", out var content))
        {
            return answer;
        }

        var mediaType = MediaType(operation, request);
        if (!content.TryGetProperty(mediaType, out var media))
        {
            throw new MockApiException($"{operation.Id} doesn't answer {mediaType}.");
        }

        if (mediaType != "application/json")
        {
            var bytes = media.TryGetProperty("example", out var example)
                ? Encoding.UTF8.GetBytes(example.GetString()!)
                : mediaType == "image/png" ? PngBytes : Encoding.ASCII.GetBytes($"fake {mediaType}");
            answer.Content = new ByteArrayContent(bytes);
            answer.Content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
            return answer;
        }

        var name = operation.Id switch
        {
            // Prefer: return=minimal answers with a CodeSummary example
            "createCodes" => (request.Json is JsonArray ? "several" : "one") + (request.Header("Prefer") == "return=minimal" ? "Minimal" : ""),
            "getHookSamples" => request.QueryValue("event"),
            "deleteBarcode" => "trashed",
            _ => null,
        };
        var examples = media.GetProperty("examples");
        var chosen = name is null ? examples.EnumerateObject().First().Value : examples.GetProperty(name);
        answer.Content = new StringContent(chosen.GetProperty("value").GetRawText(), Encoding.UTF8, "application/json");
        return answer;
    }

    private static string MediaType(Operation operation, RecordedRequest request)
    {
        string? format = operation.Id switch
        {
            "getQrImage" => request.QueryValue("format") ?? "svg",
            "getBarcodeImage" or "getSavedBarcodeImage" => request.QueryValue("type") ?? "svg",
            "createBarcodeImage" => request.Json?["type"]?.GetValue<string>() ?? "svg",
            "createArt" => request.QueryValue("format") == "png" ? "png" : null,
            _ => null,
        };
        return format switch
        {
            null => "application/json",
            "svg" => "image/svg+xml",
            "png" => "image/png",
            "jpg" => "image/jpeg",
            "ico" => "image/vnd.microsoft.icon",
            "tiff" or "tiff-cmyk" => "image/tiff",
            "eps" => "application/postscript",
            "pdf" => "application/pdf",
            _ => "image/" + format,
        };
    }
}

/// <summary>A clock whose waits end at once; it records each wait it was asked for.</summary>
internal sealed class InstantTime : TimeProvider
{
    private readonly object _gate = new();
    private readonly List<TimeSpan> _waits = [];

    public DateTimeOffset Now { get; set; } = new(2026, 12, 7, 12, 0, 0, TimeSpan.Zero);

    public IReadOnlyList<TimeSpan> Waits
    {
        get
        {
            lock (_gate)
            {
                return [.. _waits];
            }
        }
    }

    public override DateTimeOffset GetUtcNow() => Now;

    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        if (dueTime != Timeout.InfiniteTimeSpan)
        {
            lock (_gate)
            {
                _waits.Add(dueTime);
            }

            // A moment later, so the caller has stored the timer before its callback runs
            _ = Task.Delay(1).ContinueWith(_ => callback(state), TaskScheduler.Default);
        }

        return new NoTimer();
    }

    private sealed class NoTimer : ITimer
    {
        public bool Change(TimeSpan dueTime, TimeSpan period) => true;

        public void Dispose()
        {
        }

        public ValueTask DisposeAsync() => default;
    }
}
