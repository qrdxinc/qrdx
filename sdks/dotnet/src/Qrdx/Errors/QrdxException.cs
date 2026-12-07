using System.Net;
using System.Text.Json;

namespace Qrdx;

/// <summary>The base of every exception this library throws (argument mistakes throw <see cref="ArgumentException"/>).</summary>
public class QrdxException : Exception
{
    /// <summary>An exception with no message.</summary>
    public QrdxException()
    {
    }

    /// <summary>An exception with a message.</summary>
    /// <param name="message">What went wrong.</param>
    public QrdxException(string message)
        : base(message)
    {
    }

    /// <summary>An exception with a message and its cause.</summary>
    /// <param name="message">What went wrong.</param>
    /// <param name="innerException">The cause.</param>
    public QrdxException(string message, Exception? innerException)
        : base(message, innerException)
    {
    }
}

/// <summary>
/// The API answered with an error. <see cref="Code"/> is the API's stable error code (such as
/// <c>VALIDATION_ERROR</c> or <c>RATE_LIMITED</c>, listed at https://qrdx.dev/docs/developers/errors);
/// <see cref="Exception.Message"/> is written for people and may be reworded.
/// </summary>
public class QrdxApiException : QrdxException
{
    /// <summary>An API error.</summary>
    /// <param name="statusCode">The HTTP status.</param>
    /// <param name="code">The API's error code.</param>
    /// <param name="message">The API's message.</param>
    /// <param name="body">The response body as text.</param>
    /// <param name="headers">The response headers.</param>
    /// <param name="retryAfter">The wait <c>Retry-After</c> asked for.</param>
    public QrdxApiException(
        HttpStatusCode statusCode,
        string code,
        string message,
        string body,
        IReadOnlyDictionary<string, string> headers,
        TimeSpan? retryAfter)
        : base(message)
    {
        StatusCode = statusCode;
        Code = code;
        Body = body;
        Headers = headers;
        RetryAfter = retryAfter;
        Details = ReadDetails(body);
    }

    /// <summary>The HTTP status.</summary>
    public HttpStatusCode StatusCode { get; }

    /// <summary>The API's error code, such as <c>NOT_FOUND</c>; <c>UNKNOWN</c> when the body has none.</summary>
    public string Code { get; }

    /// <summary>The response body as text.</summary>
    public string Body { get; }

    /// <summary>The error's <c>data</c>, such as <c>details</c> for a validation error, when it has one.</summary>
    public JsonElement? Details { get; }

    /// <summary>The response headers (and content headers), comma-joined per name.</summary>
    public IReadOnlyDictionary<string, string> Headers { get; }

    /// <summary>The wait <c>Retry-After</c> asked for, when it was sent.</summary>
    public TimeSpan? RetryAfter { get; }

    /// <inheritdoc/>
    public override string ToString() => $"{(int)StatusCode} {Code}: {base.ToString()}";

    private static JsonElement? ReadDetails(string body)
    {
        try
        {
            using var document = JsonDocument.Parse(body);
            return document.RootElement.ValueKind == JsonValueKind.Object
                && document.RootElement.TryGetProperty("data", out var data)
                ? data.Clone()
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}

/// <summary>400: <c>VALIDATION_ERROR</c>, <c>INVALID_SLUG</c>, <c>DOMAIN_NOT_VERIFIED</c> and the like.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class BadRequestException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>401: <c>UNAUTHORIZED</c> (no key) or <c>INVALID_TOKEN</c> (unknown, revoked or expired).</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class UnauthorizedException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>402: <c>PLAN_REQUIRED</c>, <c>LIMIT_REACHED</c>, <c>CODE_FROZEN</c> or <c>AI_ART_CREDITS_EXHAUSTED</c>.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class PaymentRequiredException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>403: <c>INSUFFICIENT_SCOPE</c>, <c>FORBIDDEN</c> and the like.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class ForbiddenException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>404: <c>NOT_FOUND</c> or <c>INVALID_SID</c>.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class NotFoundException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>409: <c>SLUG_TAKEN</c>, <c>NO_CUSTOM_DOMAIN</c>, <c>PATH_ALIAS_TAKEN</c> or <c>PATH_ALIAS_LIMIT</c>.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class ConflictException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>413: <c>PAYLOAD_TOO_LARGE</c> or <c>AI_ART_IMAGE_TOO_LARGE</c>.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class PayloadTooLargeException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>415: <c>UNSUPPORTED_MEDIA_TYPE</c>.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class UnsupportedMediaTypeException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>422: <c>UNSAFE_DESTINATION</c> (the destination URL is flagged).</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class UnprocessableEntityException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>429: <c>RATE_LIMITED</c> and the AI art limits. <see cref="QrdxApiException.RetryAfter"/> says when to try again.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class RateLimitedException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>5xx: <c>INTERNAL_ERROR</c>, <c>UNAVAILABLE</c>, the AI art failures and the like.</summary>
/// <inheritdoc cref="QrdxApiException(HttpStatusCode, string, string, string, IReadOnlyDictionary{string, string}, TimeSpan?)"/>
public sealed class ServerException(HttpStatusCode statusCode, string code, string message, string body, IReadOnlyDictionary<string, string> headers, TimeSpan? retryAfter)
    : QrdxApiException(statusCode, code, message, body, headers, retryAfter);

/// <summary>The call needs an API key and the client has none: set <see cref="QrdxClientOptions.ApiKey"/> or <c>QRDX_API_KEY</c>. Thrown before any request is sent.</summary>
public sealed class MissingApiKeyException : QrdxException
{
    /// <summary>The exception, with its standard message.</summary>
    public MissingApiKeyException()
        : base("This call needs an API key: set QrdxClientOptions.ApiKey, pass one to new QrdxClient(apiKey), or set QRDX_API_KEY.")
    {
    }
}

/// <summary>The API couldn't be reached: a network error or a timeout, after any retries. <see cref="Exception.InnerException"/> is the cause.</summary>
public sealed class QrdxConnectionException : QrdxException
{
    /// <summary>The exception.</summary>
    /// <param name="message">What failed.</param>
    /// <param name="innerException">The network error or <see cref="TimeoutException"/>.</param>
    public QrdxConnectionException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}

/// <summary>A success answer couldn't be read into its model: the API sent something this version doesn't expect.</summary>
public sealed class QrdxDecodeException : QrdxException
{
    /// <summary>The exception.</summary>
    /// <param name="message">What couldn't be read.</param>
    /// <param name="body">The response body.</param>
    /// <param name="innerException">The JSON error.</param>
    public QrdxDecodeException(string message, string body, Exception? innerException)
        : base(message, innerException)
    {
        Body = body;
    }

    /// <summary>The response body.</summary>
    public string Body { get; }
}
