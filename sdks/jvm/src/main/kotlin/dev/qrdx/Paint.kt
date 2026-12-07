package dev.qrdx

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.put

/**
 * A colour in a [Style]: a CSS colour string, a solid colour, a gradient, an
 * image fill or a palette (the ColorConfig schema at https://qrdx.dev/openapi.json).
 *
 * Kotlin: `Paint.Color("#1d4ed8")`, `Paint.LinearGradient(listOf(GradientStop("#1d4ed8", 0.0), …), angle = 45.0)`.
 * Java: `Paint.color("#1d4ed8")`, `Paint.linearGradient(45, GradientStop.of("#1d4ed8", 0), …)`.
 * Read one with `when` (Kotlin) or `instanceof` (Java); a paint type this
 * version doesn't know arrives as [Unknown] and is sent back unchanged.
 */
@Serializable(with = PaintSerializer::class)
public sealed interface Paint {
    /** A CSS colour string, such as `#1d4ed8` or `rgb(29 78 216)`. */
    public data class Color(
        val value: String,
    ) : Paint

    /** One colour, as an object (`{"type": "solid"}`). */
    public data class Solid(
        val color: String,
    ) : Paint

    /** A linear gradient; [angle] in degrees, 0 runs left to right. */
    public data class LinearGradient
        @JvmOverloads
        constructor(
            val stops: List<GradientStop>,
            val angle: Double? = null,
        ) : Paint

    /** A radial gradient. */
    public data class RadialGradient(
        val stops: List<GradientStop>,
    ) : Paint

    /** An angular (conic) gradient, swept around the centre from [angle] degrees. */
    public data class AngularGradient
        @JvmOverloads
        constructor(
            val stops: List<GradientStop>,
            val angle: Double? = null,
        ) : Paint

    /**
     * A picture as the fill: [src] is a base64 `data:image/…` URL (PNG, JPEG,
     * WebP or GIF, at most 1.5 MB); links aren't accepted. [fit] is `cover`,
     * `contain` or `tile`.
     */
    public data class ImageFill
        @JvmOverloads
        constructor(
            val src: String,
            val fit: String? = null,
            val scale: Double? = null,
            val position: String? = null,
            val opacity: Double? = null,
            val underlay: String? = null,
        ) : Paint

    /** Two to eight colours spread across the dots (fgColor only); [mode] is `groups`, `modules`, `rows` or `tones`. */
    public data class Palette
        @JvmOverloads
        constructor(
            val colors: List<String>,
            val mode: String? = null,
            val seed: Int? = null,
        ) : Paint

    /** A paint this version doesn't know, kept as its JSON (plain values: usually a Map). */
    public data class Unknown(
        val json: Any?,
    ) : Paint

    public companion object {
        @JvmStatic
        public fun color(value: String): Paint = Color(value)

        @JvmStatic
        public fun solid(color: String): Paint = Solid(color)

        @JvmStatic
        public fun linearGradient(
            angle: Double,
            vararg stops: GradientStop,
        ): Paint = LinearGradient(stops.toList(), angle)

        @JvmStatic
        public fun radialGradient(vararg stops: GradientStop): Paint = RadialGradient(stops.toList())

        @JvmStatic
        public fun angularGradient(
            angle: Double,
            vararg stops: GradientStop,
        ): Paint = AngularGradient(stops.toList(), angle)

        @JvmStatic
        public fun palette(vararg colors: String): Paint = Palette(colors.toList())
    }
}

/** A gradient colour at an [offset] from 0 to 100. */
@Serializable
public data class GradientStop(
    val color: String,
    val offset: Double,
) {
    public companion object {
        @JvmStatic
        public fun of(
            color: String,
            offset: Double,
        ): GradientStop = GradientStop(color, offset)
    }
}

internal object PaintSerializer : KSerializer<Paint> {
    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor

    override fun deserialize(decoder: Decoder): Paint = paintOf((decoder as JsonDecoder).decodeJsonElement())

    override fun serialize(
        encoder: Encoder,
        value: Paint,
    ) {
        (encoder as JsonEncoder).encodeJsonElement(paintJson(value))
    }
}

private fun stopsJson(stops: List<GradientStop>): JsonElement =
    normalizeNumbers(QrdxJson.encodeToJsonElement(STOPS, stops))

internal fun paintJson(paint: Paint): JsonElement =
    when (paint) {
        is Paint.Color -> {
            JsonPrimitive(paint.value)
        }

        is Paint.Solid -> {
            buildJsonObject {
                put("type", "solid")
                put("color", paint.color)
            }
        }

        is Paint.LinearGradient -> {
            buildJsonObject {
                put("type", "linear")
                put("stops", stopsJson(paint.stops))
                paint.angle?.let { put("angle", jsonNumber(it)) }
            }
        }

        is Paint.RadialGradient -> {
            buildJsonObject {
                put("type", "radial")
                put("stops", stopsJson(paint.stops))
            }
        }

        is Paint.AngularGradient -> {
            buildJsonObject {
                put("type", "angular")
                put("stops", stopsJson(paint.stops))
                paint.angle?.let { put("angle", jsonNumber(it)) }
            }
        }

        is Paint.ImageFill -> {
            buildJsonObject {
                put("type", "image")
                put("src", paint.src)
                paint.fit?.let { put("fit", it) }
                paint.scale?.let { put("scale", jsonNumber(it)) }
                paint.position?.let { put("position", it) }
                paint.opacity?.let { put("opacity", jsonNumber(it)) }
                paint.underlay?.let { put("underlay", it) }
            }
        }

        is Paint.Palette -> {
            buildJsonObject {
                put("type", "palette")
                put("colors", jsonOf(paint.colors))
                paint.mode?.let { put("mode", it) }
                paint.seed?.let { put("seed", it) }
            }
        }

        is Paint.Unknown -> {
            jsonOf(paint.json)
        }
    }

internal fun paintOf(element: JsonElement): Paint {
    if (element is JsonPrimitive && element.isString) return Paint.Color(element.content)
    val json = element as? JsonObject ?: return Paint.Unknown(element.toPlain())
    val type = (json["type"] as? JsonPrimitive)?.contentOrNull
    return try {
        when (type) {
            "solid" -> {
                Paint.Solid(json.string("color"))
            }

            "linear" -> {
                Paint.LinearGradient(json.stops(), json.double("angle"))
            }

            "radial" -> {
                Paint.RadialGradient(json.stops())
            }

            "angular" -> {
                Paint.AngularGradient(json.stops(), json.double("angle"))
            }

            "image" -> {
                Paint.ImageFill(
                    json.string("src"),
                    json.optionalString("fit"),
                    json.double("scale"),
                    json.optionalString("position"),
                    json.double("opacity"),
                    json.optionalString("underlay"),
                )
            }

            "palette" -> {
                Paint.Palette(
                    QrdxJson.decodeFromJsonElement(ListSerializer(String.serializer()), json.getValue("colors")),
                    json.optionalString("mode"),
                    json.double("seed")?.toInt(),
                )
            }

            else -> {
                Paint.Unknown(json.toPlainMap())
            }
        }
    } catch (_: IllegalArgumentException) {
        // A known type with a shape this version can't read: kept as it came
        Paint.Unknown(json.toPlainMap())
    } catch (_: NoSuchElementException) {
        Paint.Unknown(json.toPlainMap())
    }
}

private fun JsonObject.string(key: String): String = requireNotNull(optionalString(key)) { "$key is missing" }

private fun JsonObject.optionalString(key: String): String? =
    (this[key] as? JsonPrimitive)
        ?.takeIf {
            it.isString
        }?.content

private fun JsonObject.double(key: String): Double? =
    (this[key] as? JsonPrimitive)
        ?.takeUnless {
            it.isString
        }?.content
        ?.toDoubleOrNull()

private fun JsonObject.stops(): List<GradientStop> = QrdxJson.decodeFromJsonElement(STOPS, getValue("stops"))

private val STOPS = ListSerializer(GradientStop.serializer())
