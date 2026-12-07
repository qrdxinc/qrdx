package dev.qrdx

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/**
 * A QR code's design, as the QRdx editor saves it and the API takes it (the
 * Style schema at https://qrdx.dev/openapi.json): a code's `style`, a theme,
 * or the `style` of a render. Properties left out take QRdx's defaults.
 *
 * A style keeps every property it was given, including ones this version has
 * no getter for, so a theme's style passed to `codes().create(…)` arrives
 * unchanged. Pattern names, levels and the like are strings, so values the
 * API adds later read and send without an update.
 *
 * Java: `Style.builder().bodyPattern("circle").fgColor(Paint.color("#1d4ed8")).build()`.
 * Kotlin: `Style { bodyPattern("circle"); fgColor(Paint.Color("#1d4ed8")) }`.
 */
@Serializable(with = StyleSerializer::class)
public class Style private constructor(
    internal val json: JsonObject,
) {
    /** The drawing's width in pixels. */
    public val size: Double? get() = number("size")

    public val bgColor: Paint? get() = paint("bgColor")
    public val fgColor: Paint? get() = paint("fgColor")

    /** The corner eyes' frames. */
    public val eyeColor: Paint? get() = paint("eyeColor")

    /** The corner eyes' centres. */
    public val dotColor: Paint? get() = paint("dotColor")

    /** The data modules' shape: `circle`, `square`, `rounded`, `diamond`… */
    public val bodyPattern: String? get() = string("bodyPattern")

    /** The eyes' frame: `square`, `rounded`, `gear`, `circle`… */
    public val cornerEyePattern: String? get() = string("cornerEyePattern")

    /** The eyes' centre: `square`, `rounded`, `circle`… */
    public val cornerEyeDotPattern: String? get() = string("cornerEyeDotPattern")

    /** Error correction: `L`, `M`, `Q` or `H`. */
    public val level: String? get() = string("level")

    /** The quiet zone, in modules. */
    public val margin: Double? get() = number("margin")
    public val frame: Frame? get() = decode("frame", Frame.serializer())
    public val showLogo: Boolean? get() = boolean("showLogo")

    /** A logo as an image URL or a data: URL. */
    public val customLogo: String? get() = string("customLogo")
    public val art: StyleArt? get() = decode("art", StyleArt.serializer())
    public val eyeColors: EyeColors? get() = decode("eyeColors", EyeColors.serializer())

    /** The data modules' size, 0.5 to 1. */
    public val moduleScale: Double? get() = number("moduleScale")

    /** Raise error correction to H when the logo covers more than 7% of the code. */
    public val autoLevel: Boolean? get() = boolean("autoLevel")

    /** The code's outline: `square`, `circle` or `heart`. */
    public val shape: String? get() = string("shape")
    public val silhouette: Silhouette? get() = decode("silhouette", Silhouette.serializer())
    public val logoOptions: LogoOptions? get() = decode("logoOptions", LogoOptions.serializer())
    public val eyeShapes: EyeShapes? get() = decode("eyeShapes", EyeShapes.serializer())

    /** Where the eyes' gradients run: `corner` or `code`. */
    public val eyeGradient: String? get() = string("eyeGradient")

    /** The background's corner radius as a share of the code's width, 0 to 0.5. */
    public val bgRadius: Double? get() = number("bgRadius")

    /** A solid colour outside the rounded background. */
    public val backdrop: String? get() = string("backdrop")
    public val halo: Halo? get() = decode("halo", Halo.serializer())
    public val shadow: Shadow? get() = decode("shadow", Shadow.serializer())

    /** `flat`, `gloss`, `clay`, `keycap`, `studs` or `blocks`. */
    public val finish: String? get() = string("finish")

    /** A logo QRdx draws, by name (`wifi`, `github:white`); codes and community items take it. */
    public val logoIcon: String? get() = string("logoIcon")

    /** A logo uploaded to the workspace, by file id; codes take it. */
    public val logoFileId: String? get() = string("logoFileId")

    /** The property [key] as a plain value (String, Long, Double, Boolean, List, Map), or null. */
    public operator fun get(key: String): Any? = json[key]?.toPlain()

    /** The property names this style sets. */
    public val keys: Set<String> get() = json.keys

    public fun isEmpty(): Boolean = json.isEmpty()

    /** The style as plain values (String, Long, Double, Boolean, List, Map). */
    public fun toMap(): Map<String, Any?> = json.toPlainMap()

    /** The style as the API's JSON. */
    public fun toJson(): String = json.toString()

    public fun toBuilder(): Builder = Builder(LinkedHashMap(json))

    override fun equals(other: Any?): Boolean = other is Style && other.json == json

    override fun hashCode(): Int = json.hashCode()

    override fun toString(): String = "Style($json)"

    private fun string(key: String): String? = (json[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun number(key: String): Double? = (json[key] as? JsonPrimitive)?.takeUnless { it.isString }?.doubleOrNull

    private fun boolean(key: String): Boolean? =
        (json[key] as? JsonPrimitive)?.takeUnless { it.isString }?.booleanOrNull

    private fun paint(key: String): Paint? = json[key]?.takeUnless { it == JsonNull }?.let { paintOf(it) }

    private fun <T> decode(
        key: String,
        serializer: KSerializer<T>,
    ): T? {
        val value = json[key]?.takeUnless { it == JsonNull } ?: return null
        return try {
            QrdxJson.decodeFromJsonElement(serializer, value)
        } catch (error: SerializationException) {
            throw QrdxException(
                "style.$key isn't what this version reads (style[\"$key\"] has it as sent): $value",
                error,
            )
        }
    }

    /** Builds a [Style]. Each setter takes null to leave the property out. */
    public class Builder internal constructor(
        private val values: LinkedHashMap<String, JsonElement>,
    ) {
        public fun size(size: Double?): Builder = put("size", size?.let { jsonNumber(it) })

        public fun bgColor(paint: Paint?): Builder = put("bgColor", paint?.let { paintJson(it) })

        public fun fgColor(paint: Paint?): Builder = put("fgColor", paint?.let { paintJson(it) })

        public fun eyeColor(paint: Paint?): Builder = put("eyeColor", paint?.let { paintJson(it) })

        public fun dotColor(paint: Paint?): Builder = put("dotColor", paint?.let { paintJson(it) })

        public fun bodyPattern(pattern: String?): Builder = put("bodyPattern", pattern?.let(::JsonPrimitive))

        public fun cornerEyePattern(pattern: String?): Builder = put("cornerEyePattern", pattern?.let(::JsonPrimitive))

        public fun cornerEyeDotPattern(pattern: String?): Builder =
            put("cornerEyeDotPattern", pattern?.let(::JsonPrimitive))

        public fun level(level: String?): Builder = put("level", level?.let(::JsonPrimitive))

        public fun margin(margin: Double?): Builder = put("margin", margin?.let { jsonNumber(it) })

        public fun frame(frame: Frame?): Builder = put("frame", frame?.let { encode(Frame.serializer(), it) })

        public fun showLogo(showLogo: Boolean?): Builder = put("showLogo", showLogo?.let(::JsonPrimitive))

        public fun customLogo(url: String?): Builder = put("customLogo", url?.let(::JsonPrimitive))

        public fun art(art: StyleArt?): Builder = put("art", art?.let { encode(StyleArt.serializer(), it) })

        public fun eyeColors(eyeColors: EyeColors?): Builder =
            put(
                "eyeColors",
                eyeColors?.let {
                    encode(EyeColors.serializer(), it)
                },
            )

        public fun moduleScale(scale: Double?): Builder = put("moduleScale", scale?.let { jsonNumber(it) })

        public fun autoLevel(autoLevel: Boolean?): Builder = put("autoLevel", autoLevel?.let(::JsonPrimitive))

        public fun shape(shape: String?): Builder = put("shape", shape?.let(::JsonPrimitive))

        public fun silhouette(silhouette: Silhouette?): Builder =
            put("silhouette", silhouette?.let { encode(Silhouette.serializer(), it) })

        public fun logoOptions(options: LogoOptions?): Builder =
            put(
                "logoOptions",
                options?.let {
                    encode(LogoOptions.serializer(), it)
                },
            )

        public fun eyeShapes(eyeShapes: EyeShapes?): Builder =
            put(
                "eyeShapes",
                eyeShapes?.let {
                    encode(EyeShapes.serializer(), it)
                },
            )

        public fun eyeGradient(eyeGradient: String?): Builder = put("eyeGradient", eyeGradient?.let(::JsonPrimitive))

        public fun bgRadius(radius: Double?): Builder = put("bgRadius", radius?.let { jsonNumber(it) })

        public fun backdrop(color: String?): Builder = put("backdrop", color?.let(::JsonPrimitive))

        public fun halo(halo: Halo?): Builder = put("halo", halo?.let { encode(Halo.serializer(), it) })

        public fun shadow(shadow: Shadow?): Builder = put("shadow", shadow?.let { encode(Shadow.serializer(), it) })

        public fun finish(finish: String?): Builder = put("finish", finish?.let(::JsonPrimitive))

        public fun logoIcon(icon: String?): Builder = put("logoIcon", icon?.let(::JsonPrimitive))

        public fun logoFileId(fileId: String?): Builder = put("logoFileId", fileId?.let(::JsonPrimitive))

        /**
         * Sets any property, typed or not, from a plain value (String, Number,
         * Boolean, List, Map) or a [Paint]; null leaves it out.
         */
        public fun set(
            key: String,
            value: Any?,
        ): Builder = put(key, value?.let { if (it is Paint) paintJson(it) else jsonOf(it) })

        public fun remove(key: String): Builder = put(key, null)

        public fun build(): Style = Style(JsonObject(LinkedHashMap(values)))

        private fun put(
            key: String,
            value: JsonElement?,
        ): Builder =
            apply {
                if (value == null) values.remove(key) else values[key] = normalizeNumbers(value)
            }

        private fun <T> encode(
            serializer: KSerializer<T>,
            value: T,
        ): JsonElement = QrdxJson.encodeToJsonElement(serializer, value)
    }

    public companion object {
        @JvmStatic
        public fun builder(): Builder = Builder(LinkedHashMap())

        /** A style from plain values, as [toMap] returns them (or parsed from your own JSON). */
        @JvmStatic
        public fun fromMap(map: Map<String, Any?>): Style = Style(jsonOf(map) as JsonObject)

        /** A style from the API's JSON, such as a design saved from the editor. */
        @JvmStatic
        public fun fromJson(json: String): Style {
            val element = QrdxJson.parseToJsonElement(json)
            require(element is JsonObject) { "a style is a JSON object" }
            return Style(element)
        }

        /** Kotlin: `Style { bodyPattern("circle") }`. */
        @JvmSynthetic
        public operator fun invoke(block: Builder.() -> Unit): Style = builder().apply(block).build()

        internal fun of(json: JsonObject): Style = Style(json)
    }
}

internal object StyleSerializer : KSerializer<Style> {
    override val descriptor: SerialDescriptor = JsonObject.serializer().descriptor

    override fun deserialize(decoder: Decoder): Style {
        val element = (decoder as JsonDecoder).decodeJsonElement()
        if (element !is JsonObject) throw SerializationException("a style is a JSON object, not $element")
        return Style.of(element)
    }

    override fun serialize(
        encoder: Encoder,
        value: Style,
    ) {
        (encoder as JsonEncoder).encodeJsonElement(value.json)
    }
}

/**
 * A frame around the code: one of the built-in [style]s (`banner-bottom`,
 * `polaroid`, `ticket`… in the Style schema's list), or `custom` with a frame
 * spec in [spec] (the FrameSpec schema, as plain values). [text] and
 * [secondaryText] are up to 24 characters; [fontScale] is 0.5 to 1.5.
 */
@Serializable
public data class Frame
    @JvmOverloads
    constructor(
        val style: String,
        val text: String? = null,
        val color: String? = null,
        val textColor: String? = null,
        val secondaryText: String? = null,
        val secondaryColor: String? = null,
        val fontScale: Double? = null,
        @Serializable(with = PlainMapSerializer::class)
        val spec: Map<String, Any?>? = null,
    )

/** Logo [size] (share of the code's width, 0.1 to 0.3), clear space in modules, position (0 to 1) and [shape]. */
@Serializable
public data class LogoOptions
    @JvmOverloads
    constructor(
        val size: Double? = null,
        val padding: Double? = null,
        val x: Double? = null,
        val y: Double? = null,
        val shape: String? = null,
        val plate: String? = null,
    )

/** Each eye's colours, over [Style.eyeColor] and [Style.dotColor]. */
@Serializable
public data class EyeColors
    @JvmOverloads
    constructor(
        val topLeft: EyePaints? = null,
        val topRight: EyePaints? = null,
        val bottomLeft: EyePaints? = null,
    )

/** One eye's frame ([outer]) and centre ([inner]) colour. */
@Serializable
public data class EyePaints
    @JvmOverloads
    constructor(
        val outer: Paint? = null,
        val inner: Paint? = null,
    )

/** Each eye's shapes, over [Style.cornerEyePattern] and [Style.cornerEyeDotPattern]. */
@Serializable
public data class EyeShapes
    @JvmOverloads
    constructor(
        val topLeft: EyeShape? = null,
        val topRight: EyeShape? = null,
        val bottomLeft: EyeShape? = null,
    )

/** One eye's frame ([outer], a corner eye pattern) and centre ([inner], a corner eye dot pattern). */
@Serializable
public data class EyeShape
    @JvmOverloads
    constructor(
        val outer: String? = null,
        val inner: String? = null,
    )

/** A light rim around the dark modules and eyes; [width] in modules, 0.1 to 0.5. */
@Serializable
public data class Halo
    @JvmOverloads
    constructor(
        val color: String? = null,
        val width: Double? = null,
    )

/** A copy of the dark modules under them: [opacity] 0.1 to 1, [dx] and [dy] −0.3 to 0.3 modules. */
@Serializable
public data class Shadow
    @JvmOverloads
    constructor(
        val color: String? = null,
        val opacity: Double? = null,
        val dx: Double? = null,
        val dy: Double? = null,
    )

/**
 * A shape of your own the code is filled into: a grid [width] × [height]
 * cells (8 to 64), [cells] row by row, `1` inside the shape and `0` outside.
 */
@OptIn(ExperimentalSerializationApi::class)
@Serializable
public data class Silhouette(
    val width: Int,
    val height: Int,
    val cells: String,
) {
    @EncodeDefault
    @SerialName("type")
    private val type: String = "silhouette"
}

/** Logo QR or Image QR (halftone) art: [mode] `logo` or `halftone`, from [image]. */
@Serializable
public data class StyleArt
    @JvmOverloads
    constructor(
        val mode: String,
        val image: Image,
        val intensity: Double? = null,
        val variant: String? = null,
        val matchEyes: Boolean? = null,
    ) {
        /** The art's source pixels: [width] × [height] (1 to 192) and their [data]. */
        @Serializable
        public data class Image(
            val width: Int,
            val height: Int,
            val data: String,
        )
    }
