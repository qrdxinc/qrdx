package dev.qrdx

import kotlinx.serialization.SerializationException
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.nio.CharBuffer
import java.nio.charset.CodingErrorAction
import java.security.MessageDigest
import java.time.Duration
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlin.math.abs

/**
 * Checks that a webhook delivery came from QRdx
 * (https://qrdx.dev/docs/webhooks#verify-signatures).
 *
 * Each delivery carries `X-QRdx-Signature: t=<timestamp>,v1=<hex>`, where
 * `v1` is the HMAC-SHA256 of `<timestamp>.<raw body>` with the endpoint's
 * signing secret. The check reads the header exactly as QRdx's own does: any
 * `v1` in it may match, `t` is digits only, and a malformed header is refused
 * with [InvalidSignatureException], never another exception. Signatures are
 * compared in constant time.
 *
 * Pass the raw body, before any JSON parsing: bytes as they arrived, or the
 * body as a string.
 */
public object Webhooks {
    public const val SIGNATURE_HEADER: String = "X-QRdx-Signature"

    /** Deliveries older or newer than this are refused: five minutes. */
    public const val DEFAULT_TOLERANCE_SECONDS: Long = 300

    /**
     * Throws [InvalidSignatureException] unless [header] signs [payload] with
     * [secret], within [tolerance] of now (null: five minutes).
     */
    @JvmStatic
    @JvmOverloads
    public fun verify(
        payload: ByteArray,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ) {
        check(payload, header, secret, seconds(tolerance), System.currentTimeMillis())
    }

    /** [verify] for a body you have as a string (signed as its UTF-8 bytes). */
    @JvmStatic
    @JvmOverloads
    public fun verify(
        payload: String,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ) {
        verify(utf8(payload), header, secret, tolerance)
    }

    /** [verify] as a boolean. */
    @JvmStatic
    @JvmOverloads
    public fun isValid(
        payload: ByteArray,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ): Boolean =
        try {
            verify(payload, header, secret, tolerance)
            true
        } catch (_: InvalidSignatureException) {
            false
        }

    @JvmStatic
    @JvmOverloads
    public fun isValid(
        payload: String,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ): Boolean = isValid(utf8(payload), header, secret, tolerance)

    /** Verifies the delivery, then returns its body as a [WebhookEvent]. */
    @JvmStatic
    @JvmOverloads
    public fun constructEvent(
        payload: ByteArray,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ): WebhookEvent {
        verify(payload, header, secret, tolerance)
        return event(payload)
    }

    @JvmStatic
    @JvmOverloads
    public fun constructEvent(
        payload: String,
        header: String?,
        secret: String,
        tolerance: Duration? = null,
    ): WebhookEvent = constructEvent(utf8(payload), header, secret, tolerance)

    /** A signature header for [payload] at [timestampSeconds], as QRdx sends it: for your own tests. */
    @JvmStatic
    public fun sign(
        payload: ByteArray,
        secret: String,
        timestampSeconds: Long,
    ): String = "t=$timestampSeconds,v1=${signature(payload, secret, timestampSeconds.toString())}"

    @JvmStatic
    public fun sign(
        payload: String,
        secret: String,
        timestampSeconds: Long,
    ): String = sign(utf8(payload), secret, timestampSeconds)

    /** [sign] at the current time. */
    @JvmStatic
    public fun sign(
        payload: String,
        secret: String,
    ): String = sign(utf8(payload), secret, System.currentTimeMillis() / MILLIS)

    @JvmStatic
    public fun sign(
        payload: ByteArray,
        secret: String,
    ): String = sign(payload, secret, System.currentTimeMillis() / MILLIS)

    internal fun check(
        payload: ByteArray,
        header: String?,
        secret: String,
        toleranceSeconds: Double,
        nowMillis: Long,
    ) {
        if (secret.isEmpty()) throw InvalidSignatureException("no signing secret given")
        if (header.isNullOrEmpty()) throw InvalidSignatureException("no $SIGNATURE_HEADER header")
        var timestamp: Double? = null
        var signed = false
        val received = ArrayList<String>()
        for (part in header.split(',')) {
            val (key, value) = keyAndValue(jsTrim(part))
            if (key == "t" && !value.isNullOrEmpty() && value.all { it in '0'..'9' }) timestamp = value.toDouble()
            if (key == "v1" && !value.isNullOrEmpty()) {
                signed = true
                // Only a 64-character v1 can equal the hex HMAC; skipping the
                // rest gives the same answer and keeps a huge header from
                // filling memory
                if (value.length == HEX_LENGTH) received.add(value)
            }
        }
        if (timestamp == null) throw InvalidSignatureException("$SIGNATURE_HEADER has no timestamp")
        if (!signed) throw InvalidSignatureException("$SIGNATURE_HEADER has no v1 signature")
        if (abs(nowMillis / MILLIS.toDouble() - timestamp) > toleranceSeconds) {
            throw InvalidSignatureException("the timestamp is outside the tolerance (check the server's clock)")
        }
        val expected = utf8(signature(payload, secret, jsNumber(timestamp)))
        if (received.none { MessageDigest.isEqual(utf8(it), expected) }) {
            throw InvalidSignatureException("the signature doesn't match (hash the raw body, with the current secret)")
        }
    }

    private fun event(payload: ByteArray): WebhookEvent =
        try {
            QrdxJson.decodeFromString(WebhookEvent.serializer(), payload.decodeToString())
        } catch (error: SerializationException) {
            throw QrdxException("The delivery is signed, but its body isn't a webhook event: ${error.message}", error)
        } catch (error: IllegalArgumentException) {
            throw QrdxException("The delivery is signed, but its body isn't a webhook event: ${error.message}", error)
        }

    private fun seconds(tolerance: Duration?): Double =
        if (tolerance == null) {
            DEFAULT_TOLERANCE_SECONDS.toDouble()
        } else {
            tolerance.seconds + tolerance.nano / NANOS
        }

    /** The hex HMAC-SHA256 of `<timestamp>.<payload>`. */
    private fun signature(
        payload: ByteArray,
        secret: String,
        timestamp: String,
    ): String {
        if (secret.isEmpty()) throw InvalidSignatureException("no signing secret given")
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(utf8(secret), "HmacSHA256"))
        mac.update(utf8("$timestamp."))
        val digest = mac.doFinal(payload)
        val hex = StringBuilder(HEX_LENGTH)
        for (byte in digest) {
            val value = byte.toInt() and BYTE_MASK
            hex.append(HEX[value ushr NIBBLE]).append(HEX[value and NIBBLE_MASK])
        }
        return hex.toString()
    }

    // JavaScript's `part.split("=", 2)`: the text before the first "=" and
    // between the first and a second one
    private fun keyAndValue(part: String): Pair<String, String?> {
        val first = part.indexOf('=')
        if (first < 0) return part to null
        val second = part.indexOf('=', first + 1)
        return part.substring(0, first) to part.substring(first + 1, if (second < 0) part.length else second)
    }

    // JavaScript's String.prototype.trim(): its white space and line terminators
    private fun jsTrim(text: String): String {
        var start = 0
        var end = text.length
        while (start < end && isJsSpace(text[start])) start++
        while (end > start && isJsSpace(text[end - 1])) end--
        return text.substring(start, end)
    }

    private fun isJsSpace(char: Char): Boolean =
        when (char) {
            '\t', '\n', '\u000B', '\u000C', '\r', ' ', ' ', ' ', ' ', ' ', ' ', ' ', '　', '﻿' -> true
            else -> char in ' '..' '
        }

    // How JavaScript writes the number `${timestamp}`: digits for an integer
    // below 1e21 (the shortest that reads back the same, then zeros), and
    // exponent notation from there
    internal fun jsNumber(value: Double): String {
        if (value < SAFE_INTEGER) return value.toLong().toString()
        val exact = BigDecimal(value)
        var digits = exact
        for (precision in 1..MAX_DIGITS) {
            digits = exact.round(MathContext(precision, RoundingMode.HALF_EVEN))
            if (digits.toDouble() == value) break
        }
        if (value < 1e21) return digits.toBigInteger().toString()
        val unscaled = digits.unscaledValue().toString().trimEnd('0')
        val exponent = digits.precision() - digits.scale() - 1
        val mantissa = if (unscaled.length == 1) unscaled else unscaled[0] + "." + unscaled.substring(1)
        return "${mantissa}e+$exponent"
    }

    // UTF-8 as Node writes it: a lone surrogate becomes U+FFFD
    internal fun utf8(text: String): ByteArray {
        val encoder =
            Charsets.UTF_8
                .newEncoder()
                .onMalformedInput(CodingErrorAction.REPLACE)
                .onUnmappableCharacter(CodingErrorAction.REPLACE)
                .replaceWith(REPLACEMENT)
        val buffer = encoder.encode(CharBuffer.wrap(text))
        return ByteArray(buffer.remaining()).also { buffer.get(it) }
    }

    private const val MILLIS = 1000L
    private const val NANOS = 1e9
    private const val HEX_LENGTH = 64
    private const val BYTE_MASK = 0xff
    private const val NIBBLE = 4
    private const val NIBBLE_MASK = 0x0f
    private const val MAX_DIGITS = 17
    private const val SAFE_INTEGER = 9.007199254740992E15
    private const val HEX = "0123456789abcdef"
    private val REPLACEMENT = byteArrayOf(0xEF.toByte(), 0xBF.toByte(), 0xBD.toByte())
}
