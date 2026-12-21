package dev.qrdx

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.math.BigDecimal

// What calls take. Kotlin builds them with named arguments
// (`CodeInput("https://example.com", title = "Menu")`); Java with builders
// (`CodeInput.builder("https://example.com").title("Menu").build()`). Updates
// tell "leave alone" from "clear", so they are built with builders only.

/** `render(…)` (`GET /qr`). */
public data class RenderParams(
    /** The design. Without [item], the engine's defaults fill what it leaves out (see [engineDefaults]). */
    val style: Style? = null,
    /** `svg` (the API's default), `png`, `webp`… ([ImageFormat]). */
    val format: String? = null,
    /** Width in pixels, 64 to 2048 (the API's default is 512). */
    val size: Int? = null,
    /** A community frame or theme to draw with, by id (`frame:wifi-card`); [style] goes over it. */
    val item: String? = null,
    /** A built-in frame style, such as `banner-bottom`. */
    val frame: String? = null,
    /** The frame's label, up to 24 characters. */
    val frameText: String? = null,
    /** A logo QRdx draws, by name (`wifi`, `github:white`). */
    val logoIcon: String? = null,
    /** A logo uploaded to the workspace, by file id; only this sends the API key. */
    val logoFileId: String? = null,
    /**
     * Fill the engine's defaults (circle dots, gear eyes, circle eye centres,
     * margin 0, level Q) into what [style] leaves out, so the image matches
     * what the QRdx editor and libraries draw. `GET /qr` alone draws squares
     * with a margin of 4. Ignored with [item], whose own design would lose to them.
     */
    val engineDefaults: Boolean = true,
) {
    public class Builder internal constructor() {
        private var params = RenderParams()

        public fun style(style: Style?): Builder = apply { params = params.copy(style = style) }

        public fun format(format: String?): Builder = apply { params = params.copy(format = format) }

        public fun size(size: Int?): Builder = apply { params = params.copy(size = size) }

        public fun item(item: String?): Builder = apply { params = params.copy(item = item) }

        public fun frame(frame: String?): Builder = apply { params = params.copy(frame = frame) }

        public fun frameText(text: String?): Builder = apply { params = params.copy(frameText = text) }

        public fun logoIcon(icon: String?): Builder = apply { params = params.copy(logoIcon = icon) }

        public fun logoFileId(fileId: String?): Builder = apply { params = params.copy(logoFileId = fileId) }

        public fun engineDefaults(engineDefaults: Boolean): Builder =
            apply {
                params =
                    params.copy(engineDefaults = engineDefaults)
            }

        public fun build(): RenderParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/** Filters for `codes().list(…)` and `codes().iterate(…)`. */
public data class CodeListParams(
    /** `active` (the API's default), `archived` or `all` ([CodeStatus]). */
    val status: String? = null,
    /** Search in titles, back-halves and destinations. */
    val q: String? = null,
    /** Page size, 1 to 100 (the API's default is 50; `iterate` uses 100). */
    val limit: Int? = null,
    val offset: Int? = null,
) {
    public class Builder internal constructor() {
        private var params = CodeListParams()

        public fun status(status: String?): Builder = apply { params = params.copy(status = status) }

        public fun q(q: String?): Builder = apply { params = params.copy(q = q) }

        public fun limit(limit: Int?): Builder = apply { params = params.copy(limit = limit) }

        public fun offset(offset: Int?): Builder = apply { params = params.copy(offset = offset) }

        public fun build(): CodeListParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/** A new dynamic code (`codes().create(…)`, `codes().createMany(…)`). */
public data class CodeInput
    @JvmOverloads
    constructor(
        /** Where a scan sends people: a full http(s) URL, up to 2,048 characters. */
        val destinationUrl: String,
        /** A name for the dashboard, up to 100 characters. */
        val title: String? = null,
        /** The design; `logoIcon` and `logoFileId` work here too. */
        val style: Style? = null,
        /** A verified custom domain of the workspace (Pro). */
        val domainId: String? = null,
        /** A back-half of your own, such as `spring-menu` (Pro and Business). */
        val slug: String? = null,
        /** The card chat and social apps show when the short link is shared. */
        val linkPreview: LinkPreview? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "destinationUrl" to JsonPrimitive(destinationUrl),
                "title" to title?.let(::JsonPrimitive),
                "style" to style?.json,
                "domainId" to domainId?.let(::JsonPrimitive),
                "slug" to slug?.let(::JsonPrimitive),
                "linkPreview" to linkPreview?.toJson(),
            )

        public class Builder internal constructor(
            destinationUrl: String,
        ) {
            private var input = CodeInput(destinationUrl)

            public fun title(title: String?): Builder = apply { input = input.copy(title = title) }

            public fun style(style: Style?): Builder = apply { input = input.copy(style = style) }

            public fun domainId(domainId: String?): Builder = apply { input = input.copy(domainId = domainId) }

            public fun slug(slug: String?): Builder = apply { input = input.copy(slug = slug) }

            public fun linkPreview(linkPreview: LinkPreview?): Builder =
                apply { input = input.copy(linkPreview = linkPreview) }

            public fun build(): CodeInput = input
        }

        public companion object {
            @JvmStatic
            public fun builder(destinationUrl: String): Builder = Builder(destinationUrl)
        }
    }

/**
 * Changes to a code (`codes().update(…)`): only what you set is sent. Passing
 * null to [Builder.title], [Builder.domainId] or [Builder.linkPreview] clears the field.
 *
 * Java: `CodeUpdate.builder().destinationUrl("https://example.com/new").build()`.
 * Kotlin: `CodeUpdate { destinationUrl("https://example.com/new"); title(null) }`.
 */
public class CodeUpdate private constructor(
    internal val fields: JsonObject,
) {
    /** The fields this update sends, as plain values. */
    public fun toMap(): Map<String, Any?> = fields.toPlainMap()

    override fun equals(other: Any?): Boolean = other is CodeUpdate && other.fields == fields

    override fun hashCode(): Int = fields.hashCode()

    override fun toString(): String = "CodeUpdate($fields)"

    public class Builder internal constructor() {
        private val fields = LinkedHashMap<String, JsonElement>()

        public fun destinationUrl(url: String): Builder = put("destinationUrl", JsonPrimitive(url))

        /** Null clears the title. */
        public fun title(title: String?): Builder = put("title", title?.let(::JsonPrimitive) ?: JsonNull)

        public fun style(style: Style): Builder = put("style", style.json)

        /** Null moves the code back to the qrdx.dev short link. */
        public fun domainId(domainId: String?): Builder = put("domainId", domainId?.let(::JsonPrimitive) ?: JsonNull)

        public fun slug(slug: String): Builder = put("slug", JsonPrimitive(slug))

        /** The card chat and social apps show for the short link; it replaces the whole card. Null removes it. */
        public fun linkPreview(linkPreview: LinkPreview?): Builder =
            put("linkPreview", linkPreview?.toJson() ?: JsonNull)

        /** True archives the code (it stops redirecting and frees a plan slot); false restores it. */
        public fun archived(archived: Boolean): Builder = put("archived", JsonPrimitive(archived))

        /** `redirect` (send [destinationUrl] with it) or `page` (send [pageId] or [page]); see [CodeKind]. */
        public fun kind(kind: String): Builder = put("kind", JsonPrimitive(kind))

        /** With `kind("page")`: one of the workspace's hosted pages. */
        public fun pageId(pageId: String): Builder = put("pageId", JsonPrimitive(pageId))

        /** With `kind("page")`: a new hosted page from a template. */
        public fun page(page: HostedPage): Builder = put("page", page.toJson())

        /** Ask scanners for their precise location (Pro and Business). */
        public fun preciseLocation(preciseLocation: Boolean): Builder =
            put("preciseLocation", JsonPrimitive(preciseLocation))

        /** Any field, from a plain value; for fields this version doesn't name. Null sends null. */
        public fun set(
            key: String,
            value: Any?,
        ): Builder = put(key, jsonOf(value))

        public fun build(): CodeUpdate {
            require(fields.isNotEmpty()) { "an update needs at least one field to change" }
            return CodeUpdate(JsonObject(LinkedHashMap(fields)))
        }

        private fun put(
            key: String,
            value: JsonElement,
        ): Builder = apply { fields[key] = value }
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()

        /** Kotlin: `CodeUpdate { title(null) }`. */
        @JvmSynthetic
        public operator fun invoke(block: Builder.() -> Unit): CodeUpdate = builder().apply(block).build()
    }
}

/**
 * A new hosted page from a template, for [CodeUpdate.Builder.page]: a page
 * [type] such as `links` or `business`, one of its templates ([variantId];
 * null takes the first), a [title], and [content] (`{ version, theme, blocks }`
 * as plain values; null takes the template's).
 */
public data class HostedPage
    @JvmOverloads
    constructor(
        val type: String,
        val variantId: String? = null,
        val title: String? = null,
        val content: Map<String, Any?>? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "type" to JsonPrimitive(type),
                "variantId" to variantId?.let(::JsonPrimitive),
                "title" to title?.let(::JsonPrimitive),
                "content" to content?.let { jsonOf(it) },
            )
    }

/**
 * A conversion (`conversions().create(…)`): send [sid] (the `qrdx_sid` the
 * short link added to your page's URL), or [code] (a code id, with a key).
 * [id] is your own id for it: a repeat returns the first one, and makes the
 * call safe to retry. [value] is an amount with up to 2 decimals, sent as a
 * string so no float rounding creeps in.
 */
public data class ConversionParams(
    val sid: String? = null,
    val code: String? = null,
    /** What happened, such as `purchase` or `signup` (the API's default is `conversion`). */
    val name: String? = null,
    val value: String? = null,
    /** ISO 4217, such as `EUR`. */
    val currency: String? = null,
    val id: String? = null,
    /** Up to your own keys, each a string, number, boolean or null. */
    val metadata: Map<String, Any?>? = null,
) {
    internal fun toJson(): JsonObject =
        jsonObjectOf(
            "sid" to sid?.let(::JsonPrimitive),
            "code" to code?.let(::JsonPrimitive),
            "name" to name?.let(::JsonPrimitive),
            "value" to value?.let(::JsonPrimitive),
            "currency" to currency?.let(::JsonPrimitive),
            "id" to id?.let(::JsonPrimitive),
            "metadata" to metadata?.let { jsonOf(it) },
        )

    public class Builder internal constructor() {
        private var params = ConversionParams()

        public fun sid(sid: String?): Builder = apply { params = params.copy(sid = sid) }

        public fun code(code: String?): Builder = apply { params = params.copy(code = code) }

        public fun name(name: String?): Builder = apply { params = params.copy(name = name) }

        public fun value(value: String?): Builder = apply { params = params.copy(value = value) }

        public fun value(value: BigDecimal?): Builder = value(value?.toPlainString())

        public fun value(value: Long): Builder = value(value.toString())

        public fun currency(currency: String?): Builder = apply { params = params.copy(currency = currency) }

        public fun id(id: String?): Builder = apply { params = params.copy(id = id) }

        public fun metadata(metadata: Map<String, Any?>?): Builder = apply { params = params.copy(metadata = metadata) }

        public fun build(): ConversionParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/** `barcodes().render(…)` and `barcodes().renderPost(…)` (`GET` and `POST /barcode`). */
public data class BarcodeRenderParams
    @JvmOverloads
    constructor(
        /** The symbology ([BarcodeFormat]). */
        val format: String,
        /** The value to draw, up to 1,000 characters. */
        val data: String,
        /** The file type, `svg` by default ([BarcodeImageType]). */
        val type: String? = null,
        /** Bars, as #rrggbb. */
        val fg: String? = null,
        /** Background, as #rrggbb. */
        val bg: String? = null,
        /** Pixels per module in raster images, 1 to 10. */
        val scale: Int? = null,
        /** Bar height of linear barcodes in millimetres, 5 to 60. */
        val height: Double? = null,
        /** Blank margin in modules, 0 to 20. */
        val quietZone: Int? = null,
        /** The digits or text under linear barcodes. */
        val text: Boolean? = null,
        /** 0, 90, 180 or 270 degrees, clockwise. */
        val rotate: Int? = null,
    ) {
        public class Builder internal constructor(
            format: String,
            data: String,
        ) {
            private var params = BarcodeRenderParams(format, data)

            public fun type(type: String?): Builder = apply { params = params.copy(type = type) }

            public fun fg(color: String?): Builder = apply { params = params.copy(fg = color) }

            public fun bg(color: String?): Builder = apply { params = params.copy(bg = color) }

            public fun scale(scale: Int?): Builder = apply { params = params.copy(scale = scale) }

            public fun height(height: Double?): Builder = apply { params = params.copy(height = height) }

            public fun quietZone(quietZone: Int?): Builder = apply { params = params.copy(quietZone = quietZone) }

            public fun text(text: Boolean?): Builder = apply { params = params.copy(text = text) }

            public fun rotate(rotate: Int?): Builder = apply { params = params.copy(rotate = rotate) }

            public fun build(): BarcodeRenderParams = params
        }

        public companion object {
            @JvmStatic
            public fun builder(
                format: String,
                data: String,
            ): Builder = Builder(format, data)
        }
    }

/** Filters for `barcodes().list(…)` and `barcodes().iterate(…)`. */
public data class BarcodeListParams(
    /** `active` (the API's default) or `trash`. */
    val status: String? = null,
    val q: String? = null,
    /** Only this symbology ([BarcodeFormat]). */
    val format: String? = null,
    val folderId: String? = null,
    /** Page size, 1 to 100 (the API's default is 50; `iterate` uses 100). */
    val limit: Int? = null,
    val offset: Int? = null,
) {
    public class Builder internal constructor() {
        private var params = BarcodeListParams()

        public fun status(status: String?): Builder = apply { params = params.copy(status = status) }

        public fun q(q: String?): Builder = apply { params = params.copy(q = q) }

        public fun format(format: String?): Builder = apply { params = params.copy(format = format) }

        public fun folderId(folderId: String?): Builder = apply { params = params.copy(folderId = folderId) }

        public fun limit(limit: Int?): Builder = apply { params = params.copy(limit = limit) }

        public fun offset(offset: Int?): Builder = apply { params = params.copy(offset = offset) }

        public fun build(): BarcodeListParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/** How a saved barcode is drawn, for create and update; what you leave out takes the defaults. */
public data class BarcodeOptionsInput
    @JvmOverloads
    constructor(
        val foreground: String? = null,
        val background: String? = null,
        val showText: Boolean? = null,
        /** 5 to 60. */
        val barHeightMm: Double? = null,
        /** 0 to 20. */
        val quietZone: Int? = null,
        /** 1 to 10. */
        val scale: Int? = null,
        /** 0, 90, 180 or 270. */
        val rotation: Int? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "foreground" to foreground?.let(::JsonPrimitive),
                "background" to background?.let(::JsonPrimitive),
                "showText" to showText?.let(::JsonPrimitive),
                "barHeightMm" to barHeightMm?.let { jsonNumber(it) },
                "quietZone" to quietZone?.let(::JsonPrimitive),
                "scale" to scale?.let(::JsonPrimitive),
                "rotation" to rotation?.let(::JsonPrimitive),
            )
    }

/** A new saved barcode (`barcodes().create(…)`). */
public data class BarcodeInput
    @JvmOverloads
    constructor(
        /** The symbology ([BarcodeFormat]). */
        val format: String,
        /** The value, up to 1,000 characters. */
        val value: String,
        /** A name to find it by, up to 100 characters. */
        val title: String? = null,
        val options: BarcodeOptionsInput? = null,
        /** A folder of the workspace (the codes' folders). */
        val folderId: String? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "format" to JsonPrimitive(format),
                "value" to JsonPrimitive(value),
                "title" to title?.let(::JsonPrimitive),
                "options" to options?.toJson(),
                "folderId" to folderId?.let(::JsonPrimitive),
            )
    }

/**
 * Changes to a saved barcode (`barcodes().update(…)`): only what you set is
 * sent. Null [Builder.title] or [Builder.folderId] clears the field.
 */
public class BarcodeUpdate private constructor(
    internal val fields: JsonObject,
) {
    public fun toMap(): Map<String, Any?> = fields.toPlainMap()

    override fun equals(other: Any?): Boolean = other is BarcodeUpdate && other.fields == fields

    override fun hashCode(): Int = fields.hashCode()

    override fun toString(): String = "BarcodeUpdate($fields)"

    public class Builder internal constructor() {
        private val fields = LinkedHashMap<String, JsonElement>()

        public fun title(title: String?): Builder = put("title", title?.let(::JsonPrimitive) ?: JsonNull)

        public fun format(format: String): Builder = put("format", JsonPrimitive(format))

        public fun value(value: String): Builder = put("value", JsonPrimitive(value))

        public fun options(options: BarcodeOptionsInput): Builder = put("options", options.toJson())

        public fun folderId(folderId: String?): Builder = put("folderId", folderId?.let(::JsonPrimitive) ?: JsonNull)

        public fun set(
            key: String,
            value: Any?,
        ): Builder = put(key, jsonOf(value))

        public fun build(): BarcodeUpdate {
            require(fields.isNotEmpty()) { "an update needs at least one field to change" }
            return BarcodeUpdate(JsonObject(LinkedHashMap(fields)))
        }

        private fun put(
            key: String,
            value: JsonElement,
        ): Builder = apply { fields[key] = value }
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()

        /** Kotlin: `BarcodeUpdate { title("Shelf label") }`. */
        @JvmSynthetic
        public operator fun invoke(block: Builder.() -> Unit): BarcodeUpdate = builder().apply(block).build()
    }
}

/** Filters for `community().list(…)` and `community().iterate(…)`. */
public data class CommunityListParams(
    /** `frame`, `theme`, `collection`, `page-template` or `kit` ([CommunityItemType]). */
    val type: String? = null,
    val q: String? = null,
    val tag: String? = null,
    /** Page size, 1 to 50 (the API's default is 20; `iterate` uses 50). */
    val limit: Int? = null,
    val offset: Int? = null,
) {
    public class Builder internal constructor() {
        private var params = CommunityListParams()

        public fun type(type: String?): Builder = apply { params = params.copy(type = type) }

        public fun q(q: String?): Builder = apply { params = params.copy(q = q) }

        public fun tag(tag: String?): Builder = apply { params = params.copy(tag = tag) }

        public fun limit(limit: Int?): Builder = apply { params = params.copy(limit = limit) }

        public fun offset(offset: Int?): Builder = apply { params = params.copy(offset = offset) }

        public fun build(): CommunityListParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/**
 * AI art (`art().create(…)`): send [text] (what the code encodes, up to 300
 * characters) or [code] (one of the workspace's dynamic codes, by id).
 */
public data class ArtParams(
    val text: String? = null,
    val code: String? = null,
    /** The artwork, in plain words; left out, QRdx writes one. */
    val prompt: String? = null,
    val negativePrompt: String? = null,
    /** How plainly the code shows, 0 to 100 (the API's default is 50). */
    val visibility: Int? = null,
    /** How freely the model paints, 0 to 100 (the API's default is 45). */
    val creativity: Int? = null,
    /** Send an earlier image's seed for a similar one. */
    val seed: Long? = null,
    /** A reference image as a data: URL. */
    val reference: String? = null,
    /** `code`, `scene` or `photo`. */
    val mode: String? = null,
    /** `watercolor`, `anime`, `pixel-art`… */
    val style: String? = null,
    /** With `mode("photo")`: the photo as a data: URL. */
    val photo: String? = null,
) {
    internal fun toJson(): JsonObject {
        require(text != null || code != null) { "art needs text or code" }
        return jsonObjectOf(
            "text" to text?.let(::JsonPrimitive),
            "code" to code?.let(::JsonPrimitive),
            "prompt" to prompt?.let(::JsonPrimitive),
            "negativePrompt" to negativePrompt?.let(::JsonPrimitive),
            "visibility" to visibility?.let(::JsonPrimitive),
            "creativity" to creativity?.let(::JsonPrimitive),
            "seed" to seed?.let(::JsonPrimitive),
            "reference" to reference?.let(::JsonPrimitive),
            "mode" to mode?.let(::JsonPrimitive),
            "style" to style?.let(::JsonPrimitive),
            "photo" to photo?.let(::JsonPrimitive),
        )
    }

    public class Builder internal constructor() {
        private var params = ArtParams()

        public fun text(text: String?): Builder = apply { params = params.copy(text = text) }

        public fun code(code: String?): Builder = apply { params = params.copy(code = code) }

        public fun prompt(prompt: String?): Builder = apply { params = params.copy(prompt = prompt) }

        public fun negativePrompt(prompt: String?): Builder = apply { params = params.copy(negativePrompt = prompt) }

        public fun visibility(visibility: Int?): Builder = apply { params = params.copy(visibility = visibility) }

        public fun creativity(creativity: Int?): Builder = apply { params = params.copy(creativity = creativity) }

        public fun seed(seed: Long?): Builder = apply { params = params.copy(seed = seed) }

        public fun reference(reference: String?): Builder = apply { params = params.copy(reference = reference) }

        public fun mode(mode: String?): Builder = apply { params = params.copy(mode = mode) }

        public fun style(style: String?): Builder = apply { params = params.copy(style = style) }

        public fun photo(photo: String?): Builder = apply { params = params.copy(photo = photo) }

        public fun build(): ArtParams = params
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder()
    }
}

/** A JSON object of the pairs whose value isn't null. */
internal fun jsonObjectOf(vararg pairs: Pair<String, JsonElement?>): JsonObject {
    val map = LinkedHashMap<String, JsonElement>()
    for ((key, value) in pairs) if (value != null) map[key] = value
    return JsonObject(map)
}
