package dev.qrdx

import kotlinx.serialization.KSerializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.longOrNull
import java.math.BigDecimal
import java.math.BigInteger
import java.util.Collections

// The API adds fields over time: unknown ones are skipped, and a missing
// nullable field reads as null
internal val QrdxJson: Json =
    Json {
        ignoreUnknownKeys = true
        explicitNulls = false
    }

/** JSON as plain Java values: String, Long, Double, Boolean, List, Map or null. */
internal fun JsonElement.toPlain(): Any? =
    when (this) {
        JsonNull -> null
        is JsonPrimitive -> if (isString) content else booleanOrNull ?: longOrNull ?: doubleOrNull ?: content
        is JsonArray -> Collections.unmodifiableList(map { it.toPlain() })
        is JsonObject -> Collections.unmodifiableMap(LinkedHashMap(mapValues { it.value.toPlain() }))
    }

internal fun JsonObject.toPlainMap(): Map<String, Any?> {
    @Suppress("UNCHECKED_CAST")
    return toPlain() as Map<String, Any?>
}

/** A plain value (as [toPlain] returns, or any Number, array or JsonElement) as JSON. */
internal fun jsonOf(value: Any?): JsonElement =
    when (value) {
        null -> JsonNull
        is JsonElement -> value
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Double -> jsonNumber(value)
        is Float -> jsonNumber(value.toDouble())
        is BigDecimal -> JsonPrimitive(value)
        is BigInteger -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value.toLong())
        is Map<*, *> -> JsonObject(value.entries.associate { (key, item) -> key.toString() to jsonOf(item) })
        is Iterable<*> -> JsonArray(value.map { jsonOf(it) })
        is Array<*> -> JsonArray(value.map { jsonOf(it) })
        else -> throw IllegalArgumentException("can't send a ${value::class.java.name} as JSON")
    }

/** A double as JSON, written as an integer when it is one (0, not 0.0), as JavaScript writes it. */
internal fun jsonNumber(value: Double): JsonPrimitive {
    require(value.isFinite()) { "JSON has no $value" }
    return if (value == Math.rint(value) && Math.abs(value) < MAX_SAFE_INTEGER) {
        JsonPrimitive(value.toLong())
    } else {
        JsonPrimitive(value)
    }
}

private const val MAX_SAFE_INTEGER = 9.007199254740992E15

/** [element] with every whole double written as an integer. */
internal fun normalizeNumbers(element: JsonElement): JsonElement =
    when (element) {
        is JsonObject -> JsonObject(element.mapValues { normalizeNumbers(it.value) })
        is JsonArray -> JsonArray(element.map { normalizeNumbers(it) })
        is JsonPrimitive -> {
            val number = if (element.isString) null else element.doubleOrNull
            if (number != null && element.longOrNull == null && number.isFinite()) jsonNumber(number) else element
        }
    }

/** Reads and writes any JSON value as plain Java values ([toPlain]). */
internal object PlainValueSerializer : KSerializer<Any?> {
    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor

    override fun deserialize(decoder: Decoder): Any? = (decoder as JsonDecoder).decodeJsonElement().toPlain()

    override fun serialize(
        encoder: Encoder,
        value: Any?,
    ) {
        (encoder as JsonEncoder).encodeJsonElement(jsonOf(value))
    }
}

/** Reads and writes a JSON object as a plain Map ([toPlain]). */
internal object PlainMapSerializer : KSerializer<Map<String, Any?>> {
    override val descriptor: SerialDescriptor = JsonObject.serializer().descriptor

    override fun deserialize(decoder: Decoder): Map<String, Any?> {
        val element = (decoder as JsonDecoder).decodeJsonElement()
        return (element as? JsonObject)?.toPlainMap() ?: emptyMap()
    }

    override fun serialize(
        encoder: Encoder,
        value: Map<String, Any?>,
    ) {
        (encoder as JsonEncoder).encodeJsonElement(jsonOf(value))
    }
}
