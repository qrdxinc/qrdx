package dev.qrdx

import java.io.IOException
import java.time.Duration
import kotlin.math.roundToLong

/**
 * The root of every exception this library throws. Each is unchecked, so Java
 * callers catch what they handle and Kotlin callers see nothing new.
 */
public open class QrdxException(
    message: String,
    cause: Throwable? = null,
) : RuntimeException(message, cause)

/** The call needs an API key and the client has none: pass `apiKey(…)` or set `QRDX_API_KEY`. */
public class MissingApiKeyException(
    message: String,
) : QrdxException(message)

/** The API couldn't be reached (a network error or a timeout), after any retries. */
public class ConnectionException(
    message: String,
    cause: IOException,
) : QrdxException(message, cause)

/**
 * The QRdx API answered with an error.
 *
 * [status] is the HTTP status and [code] the API's stable error code
 * (`VALIDATION_ERROR`, `RATE_LIMITED`…, listed at
 * https://qrdx.dev/docs/developers/errors). [errorMessage] is written for
 * people and may be reworded; [message] is `"<status> <code>: <errorMessage>"`.
 * [body] is the whole error response as plain values (its `data` holds details
 * such as `data.details` for validation errors), [headers] the response
 * headers with lowercase names, and [retryAfterSeconds] what `Retry-After`
 * asked for, when it was sent.
 */
public open class ApiException(
    public val status: Int,
    public val code: String,
    public val errorMessage: String,
    public val body: Map<String, Any?>,
    public val headers: Map<String, List<String>>,
    public val retryAfterSeconds: Double?,
) : QrdxException("$status $code: $errorMessage") {
    /** [retryAfterSeconds] as a Duration (Android API 26, or core library desugaring). */
    public val retryAfter: Duration?
        get() = retryAfterSeconds?.let { Duration.ofMillis((it * MILLIS).roundToLong()) }

    /** The first value of the response header [name] (any case), or null. */
    public fun header(name: String): String? = headers[name.lowercase()]?.firstOrNull()

    internal companion object {
        const val MILLIS = 1000.0
    }
}

/** 400: `VALIDATION_ERROR`, `INVALID_SLUG`, `DOMAIN_NOT_VERIFIED` and the like. */
public class BadRequestException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 401: `UNAUTHORIZED` (no key) or `INVALID_TOKEN` (unknown, revoked or expired). */
public class AuthenticationException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 402: `PLAN_REQUIRED`, `LIMIT_REACHED`, `CODE_FROZEN` or `AI_ART_CREDITS_EXHAUSTED`. */
public class PaymentRequiredException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 403: `INSUFFICIENT_SCOPE`, `FORBIDDEN` and the like. */
public class PermissionDeniedException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 404: `NOT_FOUND` or `INVALID_SID`. */
public class NotFoundException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 409: `SLUG_TAKEN`, `NO_CUSTOM_DOMAIN`, `PATH_ALIAS_TAKEN` or `PATH_ALIAS_LIMIT`. */
public class ConflictException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 413: `PAYLOAD_TOO_LARGE` or `AI_ART_IMAGE_TOO_LARGE`. */
public class PayloadTooLargeException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 415: `UNSUPPORTED_MEDIA_TYPE`. */
public class UnsupportedMediaTypeException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 422: `UNSAFE_DESTINATION` (the destination URL is flagged). */
public class UnprocessableEntityException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 429: `RATE_LIMITED` and the AI art limits; [retryAfterSeconds] says when to try again. */
public class RateLimitException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** 5xx: `INTERNAL_ERROR`, `UNAVAILABLE`, the AI art failures and the like. */
public class InternalServerException internal constructor(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
) : ApiException(status, code, message, body, headers, retryAfterSeconds)

/** A webhook delivery's signature header is missing, malformed, too old or doesn't match. */
public class InvalidSignatureException(
    message: String,
) : QrdxException(message)

internal fun apiException(
    status: Int,
    code: String,
    message: String,
    body: Map<String, Any?>,
    headers: Map<String, List<String>>,
    retryAfterSeconds: Double?,
): ApiException =
    when (status) {
        400 -> BadRequestException(status, code, message, body, headers, retryAfterSeconds)
        401 -> AuthenticationException(status, code, message, body, headers, retryAfterSeconds)
        402 -> PaymentRequiredException(status, code, message, body, headers, retryAfterSeconds)
        403 -> PermissionDeniedException(status, code, message, body, headers, retryAfterSeconds)
        404 -> NotFoundException(status, code, message, body, headers, retryAfterSeconds)
        409 -> ConflictException(status, code, message, body, headers, retryAfterSeconds)
        413 -> PayloadTooLargeException(status, code, message, body, headers, retryAfterSeconds)
        415 -> UnsupportedMediaTypeException(status, code, message, body, headers, retryAfterSeconds)
        422 -> UnprocessableEntityException(status, code, message, body, headers, retryAfterSeconds)
        429 -> RateLimitException(status, code, message, body, headers, retryAfterSeconds)
        in 500..599 -> InternalServerException(status, code, message, body, headers, retryAfterSeconds)
        else -> ApiException(status, code, message, body, headers, retryAfterSeconds)
    }
