using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace Qrdx.Http;

/// <summary>An answer, read in full.</summary>
internal sealed record ApiResponse(
    HttpStatusCode Status,
    string? ReasonPhrase,
    byte[] Body,
    string? ContentType,
    IReadOnlyDictionary<string, string> Headers);

/// <summary>
/// Sends requests for every service: the key, the user agent, per-attempt timeouts, retries and errors.
/// Its settings never change after construction, so one transport serves any number of threads.
/// </summary>
internal sealed class ApiTransport
{
    // Retried when the request is safe to repeat (a 429 always is)
    private static readonly HashSet<HttpStatusCode> RetryStatuses =
    [
        HttpStatusCode.InternalServerError,
        HttpStatusCode.BadGateway,
        HttpStatusCode.ServiceUnavailable,
        HttpStatusCode.GatewayTimeout,
    ];

    private readonly HttpClient _http;
    private readonly string? _apiKey;
    private readonly string _baseUrl;
    private readonly string _userAgent;
    private readonly int _maxRetries;
    private readonly TimeSpan _maxRetryWait;
    private readonly TimeSpan _timeout;
    private readonly TimeProvider _time;

    public ApiTransport(HttpClient http, string? apiKey, string baseUrl, string userAgent, int maxRetries, TimeSpan maxRetryWait, TimeSpan timeout, TimeProvider time)
    {
        _http = http;
        _apiKey = apiKey;
        _baseUrl = baseUrl;
        _userAgent = userAgent;
        _maxRetries = maxRetries;
        _maxRetryWait = maxRetryWait;
        _timeout = timeout;
        _time = time;
    }

    public bool HasApiKey => _apiKey is not null;

    public string BaseUrl => _baseUrl;

    public TimeProvider Time => _time;

    public async Task<T> SendAsync<T>(ApiRequest request, JsonTypeInfo<T> answer, CancellationToken cancellationToken)
    {
        var response = await SendAsync(request, cancellationToken).ConfigureAwait(false);
        return Decode(response, answer, request);
    }

    public async Task<QrdxImage> SendForImageAsync(ApiRequest request, CancellationToken cancellationToken)
    {
        var response = await SendAsync(request, cancellationToken).ConfigureAwait(false);
        return new QrdxImage(response.Body, response.ContentType ?? "application/octet-stream");
    }

    public async Task<ApiResponse> SendAsync(ApiRequest request, CancellationToken cancellationToken)
    {
        var useKey = request.Key switch
        {
            KeyUse.Required => _apiKey ?? throw new MissingApiKeyException(),
            KeyUse.Optional => _apiKey,
            _ => null,
        };
        var url = _baseUrl + request.Path + request.Query;
        var timeout = request.MinimumTimeout is { } minimum && minimum > _timeout ? minimum : _timeout;

        for (var attempt = 0; ; attempt++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            ApiResponse? response = null;
            Exception? failure = null;
            try
            {
                response = await SendOnceAsync(request, url, useKey, timeout, cancellationToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (OperationCanceledException error)
            {
                // Our per-attempt timeout, or the HttpClient's own
                failure = new TimeoutException($"No answer within {timeout.TotalSeconds.ToString(CultureInfo.InvariantCulture)} s.", error);
            }
            catch (HttpRequestException error)
            {
                failure = error;
            }
            catch (IOException error)
            {
                failure = error;
            }

            if (response is { Status: < HttpStatusCode.BadRequest })
            {
                return response;
            }

            var delay = RetryDelay(request, attempt, response);
            if (delay is null)
            {
                throw failure is not null
                    ? new QrdxConnectionException($"{request.Method} {url}: {failure.Message}", failure)
                    : ErrorFor(response!);
            }

#if NET
            await Task.Delay(delay.Value, _time, cancellationToken).ConfigureAwait(false);
#else
            await _time.Delay(delay.Value, cancellationToken).ConfigureAwait(false);
#endif
        }
    }

    private async Task<ApiResponse> SendOnceAsync(ApiRequest request, string url, string? apiKey, TimeSpan timeout, CancellationToken cancellationToken)
    {
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        if (timeout != Timeout.InfiniteTimeSpan)
        {
            deadline.CancelAfter(timeout);
        }

        using var message = new HttpRequestMessage(request.Method, url);
        message.Headers.TryAddWithoutValidation("User-Agent", _userAgent);
        message.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        message.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("*/*", 0.5));
        if (apiKey is not null)
        {
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        }

        foreach (var header in request.Headers)
        {
            message.Headers.TryAddWithoutValidation(header.Key, header.Value);
        }

        if (request.Body is not null)
        {
            message.Content = new ByteArrayContent(request.Body);
            message.Content.Headers.ContentType = new MediaTypeHeaderValue("application/json") { CharSet = "utf-8" };
        }

        using var answer = await _http.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, deadline.Token).ConfigureAwait(false);
#if NET
        var body = await answer.Content.ReadAsByteArrayAsync(deadline.Token).ConfigureAwait(false);
#else
        // On .NET Framework an answer with no body (a 204 from a custom handler, say) can have no Content
        var body = answer.Content is null ? Array.Empty<byte>() : await answer.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
        deadline.Token.ThrowIfCancellationRequested();
#endif
        return new ApiResponse(answer.StatusCode, answer.ReasonPhrase, body, answer.Content?.Headers.ContentType?.MediaType, HeadersOf(answer));
    }

    /// <summary>How long to wait before the next attempt, or null to stop.</summary>
    internal TimeSpan? RetryDelay(ApiRequest request, int attempt, ApiResponse? response)
    {
        if (attempt >= _maxRetries)
        {
            return null;
        }

        var backoff = TimeSpan.FromSeconds(Math.Min(Math.Pow(2, attempt), 8) * (1 + Jitter.Next() * 0.25));
        if (response is null)
        {
            return request.RetrySafe ? backoff : null;
        }

        var after = ParseRetryAfter(response.Headers.TryGetValue("Retry-After", out var value) ? value : null);
        if (response.Status == (HttpStatusCode)429)
        {
            // A wait past the cap (a daily quota) is the caller's to decide on: throw at once
            return after is null ? backoff : after <= _maxRetryWait ? after : null;
        }

        if (RetryStatuses.Contains(response.Status) && request.RetrySafe)
        {
            return after is null ? backoff : after <= _maxRetryWait ? after : _maxRetryWait;
        }

        return null;
    }

    /// <summary><c>Retry-After</c> in seconds or as an HTTP date.</summary>
    internal TimeSpan? ParseRetryAfter(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        if (double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var seconds) && !double.IsNaN(seconds) && !double.IsInfinity(seconds))
        {
            return TimeSpan.FromSeconds(Math.Max(0, Math.Min(seconds, TimeSpan.MaxValue.TotalSeconds - 1)));
        }

        if (DateTimeOffset.TryParseExact(value!.Trim(), "r", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var when))
        {
            var wait = when - _time.GetUtcNow();
            return wait > TimeSpan.Zero ? wait : TimeSpan.Zero;
        }

        return null;
    }

    internal QrdxApiException ErrorFor(ApiResponse response)
    {
        var text = Encoding.UTF8.GetString(response.Body);
        string? code = null;
        string? message = null;
        try
        {
            using var document = JsonDocument.Parse(response.Body);
            var root = document.RootElement;
            if (root.ValueKind == JsonValueKind.Object)
            {
                code = StringProperty(root, "code") ?? StringProperty(root, "error");
                message = StringProperty(root, "message") ?? StringProperty(root, "error_description");
            }
        }
        catch (JsonException)
        {
            // Not JSON (a proxy's HTML page, say): the status says enough
        }

        code ??= "UNKNOWN";
        message ??= response.ReasonPhrase ?? $"HTTP {(int)response.Status}";
        var retryAfter = ParseRetryAfter(response.Headers.TryGetValue("Retry-After", out var value) ? value : null);
        var status = response.Status;
        return (int)status switch
        {
            400 => new BadRequestException(status, code, message, text, response.Headers, retryAfter),
            401 => new UnauthorizedException(status, code, message, text, response.Headers, retryAfter),
            402 => new PaymentRequiredException(status, code, message, text, response.Headers, retryAfter),
            403 => new ForbiddenException(status, code, message, text, response.Headers, retryAfter),
            404 => new NotFoundException(status, code, message, text, response.Headers, retryAfter),
            409 => new ConflictException(status, code, message, text, response.Headers, retryAfter),
            413 => new PayloadTooLargeException(status, code, message, text, response.Headers, retryAfter),
            415 => new UnsupportedMediaTypeException(status, code, message, text, response.Headers, retryAfter),
            422 => new UnprocessableEntityException(status, code, message, text, response.Headers, retryAfter),
            429 => new RateLimitedException(status, code, message, text, response.Headers, retryAfter),
            >= 500 => new ServerException(status, code, message, text, response.Headers, retryAfter),
            _ => new QrdxApiException(status, code, message, text, response.Headers, retryAfter),
        };
    }

    private static T Decode<T>(ApiResponse response, JsonTypeInfo<T> answer, ApiRequest request)
    {
        try
        {
            return JsonSerializer.Deserialize(response.Body, answer)
                ?? throw new JsonException("The answer is null.");
        }
        catch (JsonException error)
        {
            throw new QrdxDecodeException(
                $"{request.Method} {request.Path} answered {(int)response.Status} with a body this version can't read as {typeof(T).Name}: {error.Message}",
                Encoding.UTF8.GetString(response.Body),
                error);
        }
    }

    private static string? StringProperty(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static Dictionary<string, string> HeadersOf(HttpResponseMessage answer)
    {
        var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var contentHeaders = answer.Content?.Headers ?? Enumerable.Empty<KeyValuePair<string, IEnumerable<string>>>();
        foreach (var header in answer.Headers.Concat(contentHeaders))
        {
            headers[header.Key] = string.Join(", ", header.Value);
        }

        return headers;
    }
}

/// <summary>Jitter for backoff, safe across threads.</summary>
internal static class Jitter
{
#if NET
    public static double Next() => Random.Shared.NextDouble();
#else
    private static readonly Random Shared = new();

    public static double Next()
    {
        lock (Shared)
        {
            return Shared.NextDouble();
        }
    }
#endif
}
