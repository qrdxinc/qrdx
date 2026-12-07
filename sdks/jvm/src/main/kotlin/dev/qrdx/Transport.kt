package dev.qrdx

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Headers
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.io.InterruptedIOException
import java.util.concurrent.TimeUnit
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong

/** Whether a call sends the API key. */
internal enum class Auth {
    /** Fails before sending when the client has no key. */
    REQUIRED,

    /** Sends the key when the client has one. */
    OPTIONAL,

    /** Never sends it, even when the client has one. */
    NONE,
}

/** One API call: what to send. */
internal class ApiRequest(
    val method: String,
    val path: List<String>,
    val query: List<Pair<String, String>> = emptyList(),
    val body: JsonElement? = null,
    val headers: Map<String, String> = emptyMap(),
    val auth: Auth = Auth.REQUIRED,
    // Whether a 5xx or a dropped connection may be retried (a 429 always may)
    val retrySafe: Boolean = method == "GET" || method == "PATCH" || method == "DELETE",
    val readTimeoutMillis: Long? = null,
) {
    val name: String get() = "$method /${path.joinToString("/")}"
}

/** A response, read in full. */
internal class Answer(
    val status: Int,
    val reason: String,
    val headers: Headers,
    val bytes: ByteArray,
) {
    val contentType: String get() = headers["Content-Type"] ?: "application/octet-stream"
}

/** Query parameters with the nulls left out; booleans as true/false. */
internal fun query(vararg pairs: Pair<String, Any?>): List<Pair<String, String>> =
    pairs.mapNotNull { (name, value) -> value?.let { name to it.toString() } }

/** An id as a path segment (OkHttp escapes it). */
internal fun segment(value: String): String {
    require(value.isNotEmpty()) { "an id can't be empty" }
    return value
}

internal class Transport(
    private val apiKey: String?,
    private val baseUrl: HttpUrl,
    private val http: OkHttpClient,
    private val maxRetries: Int,
    private val maxRetryWaitSeconds: Double,
    private val headers: Map<String, String>,
    private val sleep: (Long) -> Unit,
    private val random: () -> Double,
) {
    private val slowClients = HashMap<Long, OkHttpClient>()

    fun send(request: ApiRequest): Answer {
        val built = build(request)
        val client = clientFor(request)
        var attempt = 0
        while (true) {
            val answer =
                try {
                    client.newCall(built).execute().use { response ->
                        Answer(response.code, response.message, response.headers, response.body.bytes())
                    }
                } catch (error: IOException) {
                    val interrupted = error is InterruptedIOException && Thread.currentThread().isInterrupted
                    val delay = if (interrupted) null else retryDelay(request, attempt, null)
                    if (delay == null) {
                        throw ConnectionException(
                            "${request.name}: ${error.message ?: error.javaClass.simpleName}",
                            error,
                        )
                    }
                    pause(delay)
                    attempt++
                    continue
                }
            if (answer.status < BAD_REQUEST) return answer
            val delay = retryDelay(request, attempt, answer) ?: throw errorFor(answer)
            pause(delay)
            attempt++
        }
    }

    private fun build(request: ApiRequest): Request {
        val url =
            baseUrl.newBuilder().run {
                for (segment in request.path) addPathSegment(segment)
                for ((name, value) in request.query) addQueryParameter(name, value)
                build()
            }
        val builder = Request.Builder().url(url)
        for ((name, value) in headers) builder.header(name, value)
        for ((name, value) in request.headers) builder.header(name, value)
        if (request.auth != Auth.NONE) {
            if (apiKey != null) {
                builder.header("Authorization", "Bearer $apiKey")
            } else if (request.auth == Auth.REQUIRED) {
                throw MissingApiKeyException(
                    "${request.name} needs an API key: pass apiKey(…) to the client builder or set QRDX_API_KEY.",
                )
            }
        }
        val body = request.body?.let { normalizeNumbers(it).toString().toByteArray().toRequestBody(JSON) }
        builder.method(request.method, body)
        return builder.build()
    }

    private fun clientFor(request: ApiRequest): OkHttpClient {
        val wanted = request.readTimeoutMillis ?: return http
        val current = http.readTimeoutMillis.toLong()
        if (current == 0L || current >= wanted) return http
        return synchronized(slowClients) {
            slowClients.getOrPut(wanted) { http.newBuilder().readTimeout(wanted, TimeUnit.MILLISECONDS).build() }
        }
    }

    /** Milliseconds to wait before retrying, or null to stop. */
    private fun retryDelay(
        request: ApiRequest,
        attempt: Int,
        answer: Answer?,
    ): Long? {
        if (attempt >= maxRetries) return null
        val backoff = min(2.0.pow(attempt), MAX_BACKOFF) * (1 + random() * JITTER)
        val seconds =
            when {
                answer == null -> {
                    if (request.retrySafe) backoff else null
                }

                answer.status == TOO_MANY_REQUESTS -> {
                    val after = retryAfterSeconds(answer.headers)
                    when {
                        after == null -> backoff
                        after <= maxRetryWaitSeconds -> after
                        else -> null
                    }
                }

                answer.status in RETRY_STATUSES && request.retrySafe -> {
                    retryAfterSeconds(answer.headers)?.let { min(it, maxRetryWaitSeconds) } ?: backoff
                }

                else -> {
                    null
                }
            }
        return seconds?.let { (it * MILLIS).roundToLong() }
    }

    private fun pause(millis: Long) {
        try {
            sleep(millis)
        } catch (error: InterruptedException) {
            Thread.currentThread().interrupt()
            throw QrdxException("Interrupted while waiting to retry", error)
        }
    }

    internal companion object {
        val JSON = "application/json".toMediaType()
        const val BAD_REQUEST = 400
        const val TOO_MANY_REQUESTS = 429
        val RETRY_STATUSES = setOf(500, 502, 503, 504)
        const val MAX_BACKOFF = 8.0
        const val JITTER = 0.25
        const val MILLIS = 1000.0
        private val SECONDS = Regex("""\s*\d+(\.\d+)?\s*""")

        /** `Retry-After` in seconds, from a number or an HTTP date. */
        fun retryAfterSeconds(headers: Headers): Double? {
            val value = headers["Retry-After"] ?: return null
            if (SECONDS.matches(value)) return value.trim().toDouble()
            val date = headers.getDate("Retry-After") ?: return null
            return maxOf(0.0, (date.time - System.currentTimeMillis()) / MILLIS)
        }

        fun errorFor(answer: Answer): ApiException {
            val body =
                try {
                    (QrdxJson.parseToJsonElement(answer.bytes.decodeToString()) as? JsonObject)?.toPlainMap()
                } catch (_: SerializationException) {
                    null
                } ?: emptyMap()
            val code = text(body["code"]) ?: text(body["error"]) ?: "UNKNOWN"
            val message =
                text(body["message"]) ?: text(body["error_description"])
                    ?: answer.reason.ifEmpty { "HTTP ${answer.status}" }
            val headers = answer.headers.toMultimap()
            return apiException(answer.status, code, message, body, headers, retryAfterSeconds(answer.headers))
        }

        private fun text(value: Any?): String? = value?.toString()?.takeIf { it.isNotEmpty() }
    }
}

// Reading answers

private fun parse(
    request: ApiRequest,
    answer: Answer,
): JsonElement =
    try {
        QrdxJson.parseToJsonElement(answer.bytes.decodeToString())
    } catch (error: SerializationException) {
        throw QrdxException("${request.name} answered ${answer.status} with a body that isn't JSON", error)
    }

internal fun <T> decode(
    request: ApiRequest,
    serializer: KSerializer<T>,
    element: JsonElement,
): T =
    try {
        QrdxJson.decodeFromJsonElement(serializer, element)
    } catch (error: SerializationException) {
        throw QrdxException("Couldn't read the answer to ${request.name}: ${error.message}", error)
    } catch (error: IllegalArgumentException) {
        throw QrdxException("Couldn't read the answer to ${request.name}: ${error.message}", error)
    }

/** The whole JSON body as [serializer]. */
internal fun <T> Transport.json(
    request: ApiRequest,
    serializer: KSerializer<T>,
): T = decode(request, serializer, parse(request, send(request)))

/** The body's `data` as [serializer]. */
internal fun <T> Transport.data(
    request: ApiRequest,
    serializer: KSerializer<T>,
): T {
    val body = parse(request, send(request))
    val data =
        (body as? JsonObject)?.get("data")
            ?: throw QrdxException("${request.name} answered without a data field")
    return decode(request, serializer, data)
}

/** A list page: `data` and `pagination`. */
internal fun <T> Transport.page(
    request: ApiRequest,
    serializer: KSerializer<T>,
): Page<T> {
    val body = parse(request, send(request))
    try {
        val pagination = body.jsonObject.getValue("pagination").jsonObject
        val data = decode(request, ListSerializer(serializer), body.jsonObject.getValue("data").jsonArray)
        return Page(data, pagination.int("total"), pagination.int("limit"), pagination.int("offset"))
    } catch (error: IllegalArgumentException) {
        throw QrdxException("${request.name} answered without data and pagination", error)
    } catch (error: NoSuchElementException) {
        throw QrdxException("${request.name} answered without data and pagination", error)
    }
}

private fun JsonObject.int(key: String): Int = getValue(key).jsonPrimitive.content.toInt()

internal fun Transport.image(request: ApiRequest): Image {
    val answer = send(request)
    return Image(answer.bytes, answer.contentType)
}

internal fun Transport.nothing(request: ApiRequest) {
    send(request)
}
