package dev.qrdx

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttp
import okhttp3.OkHttpClient
import java.io.Closeable
import java.time.Duration
import java.util.concurrent.TimeUnit
import kotlin.random.Random

/**
 * The QRdx REST API (https://api.qrdx.dev/v1). Thread-safe: make one and share it.
 *
 * Java:
 * ```java
 * QrdxClient client = QrdxClient.builder().apiKey("qrdx_…").build();
 * Code code = client.codes().create(CodeInput.builder("https://example.com").build());
 * ```
 * Kotlin:
 * ```kotlin
 * val client = QrdxClient { apiKey("qrdx_…") }
 * val code = client.codes.create(CodeInput("https://example.com"))
 * ```
 * Without `apiKey(…)` the key comes from the `QRDX_API_KEY` environment
 * variable. Calls that need a key throw [MissingApiKeyException] before
 * sending anything when there is none; `render`, `barcodes().render…` and
 * `community()` never send it.
 *
 * Failed calls throw a [QrdxException]: an [ApiException] subclass for each
 * error status, [ConnectionException] when the API can't be reached. A 429 is
 * retried after its `Retry-After` (up to [Builder.maxRetryWait]); 5xx answers
 * and dropped connections are retried where repeating is safe, with backoff.
 */
public class QrdxClient private constructor(
    builder: Builder,
) : Closeable {
    private val ownsHttpClient = builder.httpClient == null
    private val http: OkHttpClient =
        builder.httpClient ?: OkHttpClient
            .Builder()
            .connectTimeout(builder.timeoutMillis, TimeUnit.MILLISECONDS)
            .readTimeout(builder.timeoutMillis, TimeUnit.MILLISECONDS)
            .writeTimeout(builder.timeoutMillis, TimeUnit.MILLISECONDS)
            .build()
    private val transport: Transport

    init {
        val environment = builder.environment
        val key = builder.apiKey ?: environment("QRDX_API_KEY")
        val base = builder.baseUrl ?: environment("QRDX_BASE_URL")?.takeIf { it.isNotBlank() } ?: DEFAULT_BASE_URL
        val headers = linkedMapOf("User-Agent" to USER_AGENT)
        headers.putAll(builder.headers)
        transport =
            Transport(
                apiKey = key?.takeIf { it.isNotEmpty() },
                baseUrl = parseBaseUrl(base),
                // OkHttp would resend a request after some connection
                // failures, a POST included; the retry rules decide here
                // what is safe to repeat. The derived client shares the
                // pool and threads.
                http = http.newBuilder().retryOnConnectionFailure(false).build(),
                maxRetries = builder.maxRetries,
                maxRetryWaitSeconds = builder.maxRetryWaitMillis / Transport.MILLIS,
                headers = headers,
                sleep = builder.sleep,
                random = builder.random,
            )
    }

    /** Dynamic codes: list, create, update, delete, scans. */
    @get:JvmName("codes")
    public val codes: CodesService = CodesService(transport)

    /** Old paths on a code's custom domain. */
    @get:JvmName("aliases")
    public val aliases: AliasesService = AliasesService(transport)

    @get:JvmName("conversions")
    public val conversions: ConversionsService = ConversionsService(transport)

    /** Webhook subscriptions. */
    @get:JvmName("hooks")
    public val hooks: HooksService = HooksService(transport)

    /** Zapier and Make actions. */
    @get:JvmName("actions")
    public val actions: ActionsService = ActionsService(transport)

    @get:JvmName("themes")
    public val themes: ThemesService = ThemesService(transport)

    @get:JvmName("barcodes")
    public val barcodes: BarcodesService = BarcodesService(transport)

    @get:JvmName("community")
    public val community: CommunityService = CommunityService(transport)

    @get:JvmName("art")
    public val art: ArtService = ArtService(transport)

    /** The user behind the key (`GET /me`). */
    public fun me(): Profile = transport.data(ApiRequest("GET", listOf("me")), Profile.serializer())

    /**
     * A QR code image of [data] (`GET /qr`), as bytes and their content type.
     * It sends no API key unless [RenderParams.logoFileId] is set: the
     * endpoint limits by IP, and a key would only expose it.
     *
     * By default the engine's defaults fill what the style leaves out, so the
     * image matches what QRdx's editor and libraries draw
     * ([RenderParams.engineDefaults]); not with [RenderParams.item], whose own
     * design they would replace.
     */
    @JvmOverloads
    public fun render(
        data: String,
        params: RenderParams = RenderParams(),
    ): Image {
        require(data.isNotEmpty()) { "render needs data to encode" }
        var style = params.style?.json ?: JsonObject(emptyMap())
        if (params.engineDefaults && params.item == null) style = style.withDefaults(ENGINE_DEFAULTS)
        val query =
            query(
                "data" to data,
                "format" to params.format,
                "size" to params.size,
                "style" to style.takeIf { it.isNotEmpty() }?.let { normalizeNumbers(it).toString() },
                "item" to params.item,
                "frame" to params.frame,
                "frameText" to params.frameText,
                "logoIcon" to params.logoIcon,
                "logoFileId" to params.logoFileId,
            )
        val auth = if (params.logoFileId != null) Auth.REQUIRED else Auth.NONE
        return transport.image(ApiRequest("GET", listOf("qr"), query, auth = auth))
    }

    /** Lets go of the HTTP client's threads and connections, when this client made it. */
    override fun close() {
        if (ownsHttpClient) {
            http.dispatcher.executorService.shutdown()
            http.connectionPool.evictAll()
        }
    }

    /** Settings for a [QrdxClient]. */
    public class Builder internal constructor() {
        internal var apiKey: String? = null
        internal var baseUrl: String? = null
        internal var maxRetries: Int = DEFAULT_MAX_RETRIES
        internal var maxRetryWaitMillis: Long = DEFAULT_MAX_RETRY_WAIT_MILLIS
        internal var timeoutMillis: Long = DEFAULT_TIMEOUT_MILLIS
        internal var httpClient: OkHttpClient? = null
        internal val headers = LinkedHashMap<String, String>()

        // For tests
        internal var environment: (String) -> String? = System::getenv
        internal var sleep: (Long) -> Unit = Thread::sleep
        internal var random: () -> Double = { Random.nextDouble() }

        /** The API key (`qrdx_…`). Null, the default, reads `QRDX_API_KEY`; an empty string means none. */
        public fun apiKey(apiKey: String?): Builder = apply { this.apiKey = apiKey }

        /** The API's address, `https://api.qrdx.dev/v1` (or `QRDX_BASE_URL`) by default. */
        public fun baseUrl(baseUrl: String): Builder =
            apply {
                parseBaseUrl(baseUrl) // checked now, not on the first call
                this.baseUrl = baseUrl
            }

        /** How often a failed call is tried again (2 by default; 0 turns retries off). */
        public fun maxRetries(maxRetries: Int): Builder =
            apply {
                require(maxRetries >= 0) { "maxRetries is 0 or more" }
                this.maxRetries = maxRetries
            }

        /**
         * The longest `Retry-After` waited out (60 seconds by default); a
         * longer one throws [RateLimitException] at once.
         */
        public fun maxRetryWait(
            amount: Long,
            unit: TimeUnit,
        ): Builder =
            apply {
                require(amount >= 0) { "maxRetryWait is 0 or more" }
                maxRetryWaitMillis = unit.toMillis(amount)
            }

        /** [maxRetryWait] as a Duration (Android API 26, or core library desugaring). */
        public fun maxRetryWait(wait: Duration): Builder = maxRetryWait(wait.toMillis(), TimeUnit.MILLISECONDS)

        /**
         * How long to wait to connect, and between bytes when sending and
         * reading (60 seconds by default). Art waits at least 90 seconds for
         * its answer. Ignored with [httpClient].
         */
        public fun timeout(
            amount: Long,
            unit: TimeUnit,
        ): Builder =
            apply {
                require(amount >= 0) { "timeout is 0 or more" }
                timeoutMillis = unit.toMillis(amount)
            }

        /** [timeout] as a Duration (Android API 26, or core library desugaring). */
        public fun timeout(timeout: Duration): Builder = timeout(timeout.toMillis(), TimeUnit.MILLISECONDS)

        /** Your own OkHttpClient (its connection pool, proxy, interceptors and timeouts). */
        public fun httpClient(httpClient: OkHttpClient): Builder = apply { this.httpClient = httpClient }

        /** A header added to every request, such as your own `User-Agent`. */
        public fun header(
            name: String,
            value: String,
        ): Builder = apply { headers[name] = value }

        public fun build(): QrdxClient = QrdxClient(this)
    }

    public companion object {
        public const val VERSION: String = "0.0.1"
        public const val DEFAULT_BASE_URL: String = "https://api.qrdx.dev/v1"
        internal const val DEFAULT_MAX_RETRIES = 2
        internal const val DEFAULT_MAX_RETRY_WAIT_MILLIS = 60_000L
        internal const val DEFAULT_TIMEOUT_MILLIS = 60_000L
        internal val USER_AGENT = "qrdx-jvm/$VERSION okhttp/${OkHttp.VERSION} java/${System.getProperty(
            "java.version",
        )}"

        // What the engine draws when a design leaves these out. GET /qr's own
        // defaults differ (square shapes, margin 4), so render() sends them
        // to draw the same code.
        internal val ENGINE_DEFAULTS =
            mapOf(
                "bodyPattern" to JsonPrimitive("circle"),
                "cornerEyePattern" to JsonPrimitive("gear"),
                "cornerEyeDotPattern" to JsonPrimitive("circle"),
                "margin" to JsonPrimitive(0),
                "level" to JsonPrimitive("Q"),
            )

        @JvmStatic
        public fun builder(): Builder = Builder()

        /** A client with the defaults: the key from `QRDX_API_KEY`. */
        @JvmStatic
        public fun create(): QrdxClient = Builder().build()

        /** Kotlin: `QrdxClient { apiKey("qrdx_…"); maxRetries(3) }`, or `QrdxClient()` for the defaults. */
        @JvmSynthetic
        public operator fun invoke(block: Builder.() -> Unit = {}): QrdxClient = Builder().apply(block).build()

        internal fun parseBaseUrl(value: String): HttpUrl =
            try {
                value.trimEnd('/').toHttpUrl()
            } catch (error: IllegalArgumentException) {
                throw IllegalArgumentException("baseUrl isn't an http(s) URL: $value", error)
            }
    }
}
