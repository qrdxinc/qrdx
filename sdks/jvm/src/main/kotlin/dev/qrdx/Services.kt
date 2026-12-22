package dev.qrdx

import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.util.UUID

// One class per tag of the API. Every method blocks until the API answers;
// call them from a background thread (Kotlin: withContext(Dispatchers.IO),
// Java: an Executor or CompletableFuture.supplyAsync).

/** Dynamic codes: `client.codes()`. */
public class CodesService internal constructor(
    private val transport: Transport,
) {
    /** One page of codes (`GET /codes`). */
    @JvmOverloads
    public fun list(params: CodeListParams = CodeListParams()): Page<Code> =
        transport.page(listRequest(params), Code.serializer())

    /** Every code matching [params], a page at a time ([CodeListParams.limit] codes a page, 100 by default). */
    @JvmOverloads
    public fun iterate(params: CodeListParams = CodeListParams()): Pager<Code> {
        val pageSize = params.limit ?: ITERATE_PAGE_SIZE
        return Pager.offsets(params.offset ?: 0) { offset -> list(params.copy(limit = pageSize, offset = offset)) }
    }

    private fun listRequest(params: CodeListParams) =
        ApiRequest(
            "GET",
            listOf("codes"),
            query("status" to params.status, "q" to params.q, "limit" to params.limit, "offset" to params.offset),
        )

    /**
     * Creates a dynamic code (`POST /codes`); its `shortLink` is what the QR
     * code encodes. Each call sends an `Idempotency-Key` ([idempotencyKey], or
     * a new UUID), so a retry after a timeout returns the code the first try
     * made instead of a second one.
     */
    @JvmOverloads
    public fun create(
        input: CodeInput,
        idempotencyKey: String? = null,
    ): Code = transport.data(createRequest(input.toJson(), idempotencyKey, minimal = false), Code.serializer())

    /** Creates up to 1,000 codes in one request, all or nothing (Pro); the answer keeps their order. */
    @JvmOverloads
    public fun createMany(
        inputs: List<CodeInput>,
        idempotencyKey: String? = null,
    ): List<Code> =
        transport.data(
            createRequest(batch(inputs, "createMany"), idempotencyKey, minimal = false),
            ListSerializer(Code.serializer()),
        )

    /**
     * [createMany] with `Prefer: return=minimal`: each code comes back as a
     * [CodeSummary] (id, links, destination, title, status, creation time)
     * instead of a full [Code], so a large batch answers faster and stays
     * under the 4 MB a response can carry. [get] returns a code in full.
     */
    @JvmOverloads
    public fun createManyMinimal(
        inputs: List<CodeInput>,
        idempotencyKey: String? = null,
    ): List<CodeSummary> =
        transport.data(
            createRequest(batch(inputs, "createManyMinimal"), idempotencyKey, minimal = true),
            ListSerializer(CodeSummary.serializer()),
        )

    private fun batch(
        inputs: List<CodeInput>,
        method: String,
    ): JsonArray {
        require(inputs.isNotEmpty()) { "$method needs at least one code" }
        return JsonArray(inputs.map { it.toJson() })
    }

    private fun createRequest(
        body: JsonElement,
        idempotencyKey: String?,
        minimal: Boolean,
    ): ApiRequest {
        val headers = linkedMapOf("Idempotency-Key" to (idempotencyKey ?: UUID.randomUUID().toString()))
        if (minimal) headers["Prefer"] = "return=minimal"
        return ApiRequest("POST", listOf("codes"), body = body, headers = headers, retrySafe = true)
    }

    public fun get(id: String): Code =
        transport.data(ApiRequest("GET", listOf("codes", segment(id))), Code.serializer())

    /** Changes a code (`PATCH /codes/{id}`); only the fields set in [update] are sent. */
    public fun update(
        id: String,
        update: CodeUpdate,
    ): Code = transport.data(ApiRequest("PATCH", listOf("codes", segment(id)), body = update.fields), Code.serializer())

    public fun delete(id: String): Deleted =
        transport.data(ApiRequest("DELETE", listOf("codes", segment(id))), Deleted.serializer())

    /**
     * Scan analytics (`GET /codes/{id}/scans`) for a [range] ([ScanRange]);
     * [limit] > 0 (up to 500) adds that many individual scans, older than [before].
     */
    @JvmOverloads
    public fun scans(
        id: String,
        range: String? = null,
        limit: Int? = null,
        before: String? = null,
    ): ScanAnalytics =
        transport.data(
            ApiRequest(
                "GET",
                listOf("codes", segment(id), "scans"),
                query(
                    "range" to range,
                    "limit" to limit,
                    "before" to before,
                ),
            ),
            ScanAnalytics.serializer(),
        )

    /** Every individual scan in [range], newest first, [pageSize] (1 to 500) at a time, following `nextBefore`. */
    @JvmOverloads
    public fun scanEvents(
        id: String,
        range: String? = null,
        pageSize: Int = SCAN_PAGE_SIZE,
    ): Pager<ScanEvent> {
        segment(id)
        require(pageSize in 1..SCAN_PAGE_SIZE) { "pageSize is 1 to $SCAN_PAGE_SIZE" }
        return Pager {
            iterator {
                var before: String? = null
                do {
                    val result = scans(id, range, pageSize, before)
                    yield(result.events.orEmpty())
                    before = result.nextBefore
                } while (before != null && result.events.orEmpty().isNotEmpty())
            }
        }
    }

    /**
     * The workspace's live codes that won't work for someone scanning them, the
     * worst and most scanned first (`GET /health`), from QRdx's last checks: the
     * request never visits a destination. [type] ([HealthIssueType]) and
     * [severity] ([HealthSeverity]) filter the issues; [limit] is 1 to 500 (100
     * by default).
     */
    @JvmOverloads
    public fun health(
        type: String? = null,
        severity: String? = null,
        limit: Int? = null,
    ): HealthReport =
        transport.data(
            ApiRequest(
                "GET",
                listOf("health"),
                query(
                    "type" to type,
                    "severity" to severity,
                    "limit" to limit,
                ),
            ),
            HealthReport.serializer(),
        )

    private companion object {
        const val ITERATE_PAGE_SIZE = 100
        const val SCAN_PAGE_SIZE = 500
    }
}

/** Old paths on a code's custom domain that also open it: `client.aliases()`. */
public class AliasesService internal constructor(
    private val transport: Transport,
) {
    /** A code's aliases, oldest first. */
    public fun list(codeId: String): List<PathAlias> =
        transport.data(
            ApiRequest("GET", listOf("codes", segment(codeId), "aliases")),
            ListSerializer(PathAlias.serializer()),
        )

    /**
     * Adds an old path (`/r/abc`) or a whole old link on the code's domain;
     * adding one the code already has returns it, so a retry is safe.
     */
    public fun add(
        codeId: String,
        path: String,
    ): PathAlias =
        transport.data(
            ApiRequest(
                "POST",
                listOf("codes", segment(codeId), "aliases"),
                body =
                    jsonObjectOf("path" to JsonPrimitive(path)),
                retrySafe = true,
            ),
            PathAlias.serializer(),
        )

    public fun delete(
        codeId: String,
        aliasId: String,
    ): Deleted =
        transport.data(
            ApiRequest("DELETE", listOf("codes", segment(codeId), "aliases", segment(aliasId))),
            Deleted.serializer(),
        )
}

/** Conversions after a scan: `client.conversions()`. */
public class ConversionsService internal constructor(
    private val transport: Transport,
) {
    /**
     * Records a conversion (`POST /conversions`). It sends the key when the
     * client has one (needed with [ConversionParams.code]); a browser can
     * report by `sid` without one. It is retried only with your own
     * [ConversionParams.id], which makes a repeat return the first.
     */
    public fun create(params: ConversionParams): Conversion =
        transport.json(
            ApiRequest(
                "POST",
                listOf("conversions"),
                body = params.toJson(),
                auth = Auth.OPTIONAL,
                retrySafe = params.id != null,
            ),
            Conversion.serializer(),
        )
}

/** Webhook subscriptions: `client.hooks()`. */
public class HooksService internal constructor(
    private val transport: Transport,
) {
    public fun list(): List<Hook> =
        transport.data(ApiRequest("GET", listOf("hooks")), ListSerializer(Hook.serializer()))

    /** Subscribes [targetUrl] to [events] ([HookEvent]); the answer has the signing secret, shown once. */
    public fun create(
        targetUrl: String,
        events: List<String>,
    ): CreatedHook {
        require(events.isNotEmpty()) { "a hook needs at least one event, such as ${HookEvent.SCAN_CREATED}" }
        val body =
            buildJsonObject {
                put("target_url", targetUrl)
                put("events", JsonArray(events.map(::JsonPrimitive)))
            }
        return transport.json(
            ApiRequest("POST", listOf("hooks"), body = body, retrySafe = false),
            CreatedHook.serializer(),
        )
    }

    public fun create(
        targetUrl: String,
        vararg events: String,
    ): CreatedHook = create(targetUrl, events.toList())

    public fun get(id: String): Hook =
        transport.data(ApiRequest("GET", listOf("hooks", segment(id))), Hook.serializer())

    public fun delete(id: String) {
        transport.nothing(ApiRequest("DELETE", listOf("hooks", segment(id))))
    }

    /** Payloads shaped like real deliveries of [event], newest first: recent data, or a fixed example. */
    public fun samples(event: String): List<WebhookEvent> =
        transport.json(
            ApiRequest("GET", listOf("hooks", "sample"), query("event" to event)),
            ListSerializer(WebhookEvent.serializer()),
        )

    /** Sample payloads for a named Zapier or Make trigger. */
    public fun triggerSamples(trigger: String): List<WebhookEvent> =
        transport.json(
            ApiRequest("GET", listOf("hooks", "triggers", segment(trigger))),
            ListSerializer(WebhookEvent.serializer()),
        )

    /** Subscribes [targetUrl] to one named trigger; the answer has the signing secret, shown once. */
    public fun subscribeTrigger(
        trigger: String,
        targetUrl: String,
    ): CreatedHook {
        require(targetUrl.isNotEmpty()) { "a trigger subscription needs a target URL" }
        val body = buildJsonObject { put("target_url", targetUrl) }
        return transport.json(
            ApiRequest("POST", listOf("hooks", "triggers", segment(trigger)), body = body, retrySafe = false),
            CreatedHook.serializer(),
        )
    }

    public fun unsubscribeTrigger(
        trigger: String,
        id: String,
    ) {
        transport.nothing(ApiRequest("DELETE", listOf("hooks", "triggers", segment(trigger), segment(id))))
    }
}

/** Zapier and Make actions: `client.actions()`. */
public class ActionsService internal constructor(
    private val transport: Transport,
) {
    /** Runs one named action (`POST /actions/{action}`). */
    public fun run(
        action: String,
        body: JsonObject,
    ): JsonObject =
        transport.data(
            ApiRequest("POST", listOf("actions", segment(action)), body = body, retrySafe = false),
            JsonObject.serializer(),
        )
}

/** Saved themes: `client.themes()`. */
public class ThemesService internal constructor(
    private val transport: Transport,
) {
    public fun list(): List<Theme> =
        transport.data(ApiRequest("GET", listOf("themes")), ListSerializer(Theme.serializer()))

    public fun get(id: String): Theme =
        transport.data(ApiRequest("GET", listOf("themes", segment(id))), Theme.serializer())

    public fun brandKit(): BrandKit = transport.data(ApiRequest("GET", listOf("brand-kit")), BrandKit.serializer())
}

/** Barcodes: images from the public API, and saved barcodes: `client.barcodes()`. */
public class BarcodesService internal constructor(
    private val transport: Transport,
) {
    /** A barcode image (`GET /barcode`); never sends the key. */
    public fun render(params: BarcodeRenderParams): Image =
        transport.image(
            ApiRequest(
                "GET",
                listOf("barcode"),
                query(
                    "format" to params.format,
                    "data" to params.data,
                    "type" to params.type,
                    "fg" to params.fg,
                    "bg" to params.bg,
                    "scale" to params.scale,
                    "height" to params.height?.let { jsonNumber(it) },
                    "quietZone" to params.quietZone,
                    "text" to params.text,
                    "rotate" to params.rotate,
                ),
                auth = Auth.NONE,
            ),
        )

    /** The same image with the parameters in a JSON body (`POST /barcode`), for long values; never sends the key. */
    public fun renderPost(params: BarcodeRenderParams): Image =
        transport.image(
            ApiRequest(
                "POST",
                listOf("barcode"),
                body =
                    jsonObjectOf(
                        "format" to JsonPrimitive(params.format),
                        "data" to JsonPrimitive(params.data),
                        "type" to params.type?.let(::JsonPrimitive),
                        "fg" to params.fg?.let(::JsonPrimitive),
                        "bg" to params.bg?.let(::JsonPrimitive),
                        "scale" to params.scale?.let(::JsonPrimitive),
                        "height" to params.height?.let { jsonNumber(it) },
                        "quietZone" to params.quietZone?.let(::JsonPrimitive),
                        "text" to params.text?.let(::JsonPrimitive),
                        "rotate" to params.rotate?.let(::JsonPrimitive),
                    ),
                auth = Auth.NONE,
                retrySafe = true,
            ),
        )

    /** One page of saved barcodes (`GET /barcodes`). */
    @JvmOverloads
    public fun list(params: BarcodeListParams = BarcodeListParams()): Page<Barcode> =
        transport.page(
            ApiRequest(
                "GET",
                listOf("barcodes"),
                query(
                    "status" to params.status,
                    "q" to params.q,
                    "format" to params.format,
                    "folderId" to params.folderId,
                    "limit" to params.limit,
                    "offset" to params.offset,
                ),
            ),
            Barcode.serializer(),
        )

    /** Every saved barcode matching [params], a page at a time (100 a page by default). */
    @JvmOverloads
    public fun iterate(params: BarcodeListParams = BarcodeListParams()): Pager<Barcode> {
        val pageSize = params.limit ?: ITERATE_PAGE_SIZE
        return Pager.offsets(params.offset ?: 0) { offset -> list(params.copy(limit = pageSize, offset = offset)) }
    }

    /** Saves a barcode (`POST /barcodes`). Not retried after a 5xx or a dropped connection: it could save twice. */
    public fun create(input: BarcodeInput): Barcode =
        transport.data(
            ApiRequest("POST", listOf("barcodes"), body = input.toJson(), retrySafe = false),
            Barcode.serializer(),
        )

    public fun get(id: String): Barcode =
        transport.data(ApiRequest("GET", listOf("barcodes", segment(id))), Barcode.serializer())

    public fun update(
        id: String,
        update: BarcodeUpdate,
    ): Barcode =
        transport.data(ApiRequest("PATCH", listOf("barcodes", segment(id)), body = update.fields), Barcode.serializer())

    /** Moves a barcode to the trash. */
    public fun delete(id: String): BarcodeDeleted =
        transport.data(ApiRequest("DELETE", listOf("barcodes", segment(id))), BarcodeDeleted.serializer())

    /** A saved barcode's image (`GET /barcodes/{id}/image`): [type] ([BarcodeImageType]) and [scale] (1 to 10). */
    @JvmOverloads
    public fun image(
        id: String,
        type: String? = null,
        scale: Int? = null,
    ): Image =
        transport.image(
            ApiRequest(
                "GET",
                listOf("barcodes", segment(id), "image"),
                query(
                    "type" to type,
                    "scale" to scale,
                ),
            ),
        )

    private companion object {
        const val ITERATE_PAGE_SIZE = 100
    }
}

/** Published community items (frames, themes, collections…): `client.community()`. Never sends the key. */
public class CommunityService internal constructor(
    private val transport: Transport,
) {
    @JvmOverloads
    public fun list(params: CommunityListParams = CommunityListParams()): Page<CommunityItem> =
        transport.page(
            ApiRequest(
                "GET",
                listOf("community", "items"),
                query(
                    "type" to params.type,
                    "q" to params.q,
                    "tag" to params.tag,
                    "limit" to params.limit,
                    "offset" to params.offset,
                ),
                auth = Auth.NONE,
            ),
            CommunityItem.serializer(),
        )

    /** Every item matching [params], a page at a time (50 a page by default, the API's most). */
    @JvmOverloads
    public fun iterate(params: CommunityListParams = CommunityListParams()): Pager<CommunityItem> {
        val pageSize = params.limit ?: ITERATE_PAGE_SIZE
        return Pager.offsets(params.offset ?: 0) { offset -> list(params.copy(limit = pageSize, offset = offset)) }
    }

    /** An item with its design, by id (`frame:wifi-card`). */
    public fun get(id: String): CommunityItemDetail =
        transport.data(
            ApiRequest("GET", listOf("community", "items", segment(id)), auth = Auth.NONE),
            CommunityItemDetail.serializer(),
        )

    private companion object {
        const val ITERATE_PAGE_SIZE = 50
    }
}

/**
 * AI art (`POST /art`): `client.art()`. A call can take over a minute, so it
 * waits up to 90 seconds for the answer. A failed call uses no credit, so a
 * 5xx is retried.
 */
public class ArtService internal constructor(
    private val transport: Transport,
) {
    /** The art as JSON: the image as a data: URL, and the allowance left. */
    public fun create(params: ArtParams): ArtResult = transport.json(request(params, null), ArtResult.serializer())

    /** The art as PNG bytes. */
    public fun createPng(params: ArtParams): Image = transport.image(request(params, "png"))

    private fun request(
        params: ArtParams,
        format: String?,
    ) = ApiRequest(
        "POST",
        listOf("art"),
        query("format" to format),
        body = params.toJson(),
        retrySafe = true,
        readTimeoutMillis = ART_TIMEOUT_MILLIS,
    )

    private companion object {
        const val ART_TIMEOUT_MILLIS = 90_000L
    }
}

internal fun JsonObject.withDefaults(defaults: Map<String, JsonPrimitive>): JsonObject {
    val merged = LinkedHashMap<String, JsonElement>()
    for ((key, value) in defaults) if (key !in this) merged[key] = value
    merged.putAll(this)
    return JsonObject(merged)
}
