package dev.qrdx

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory
import org.junit.jupiter.api.assertThrows
import java.time.Duration

/**
 * The webhook check against QRdx's own: src/test/resources/webhook-cases.json
 * is written by scripts/webhook-cases.ts, which runs each header through the
 * server's verifySignature (apps/app/lib/events/signature.ts) and signs with
 * Node's crypto.
 */
class WebhooksTest {
    private val fixture: JsonObject =
        Json.parseToJsonElement(javaClass.getResource("/webhook-cases.json")!!.readText()).jsonObject

    private val secret = "whsec_test_0123456789abcdef"
    private val timestamp = 1_765_000_000L
    private val body =
        """{"id":"evt_1","type":"scan.created","created_at":"2025-12-06T05:46:40.000Z","data":{"code_id":"abc123","country":"DE"}}"""
    private val nowMs = (timestamp + 10) * 1000

    private fun reason(
        header: String?,
        payload: String = body,
        key: String = secret,
        now: Long = nowMs,
    ): String? =
        try {
            Webhooks.check(Webhooks.utf8(payload), header, key, Webhooks.DEFAULT_TOLERANCE_SECONDS.toDouble(), now)
            null
        } catch (error: InvalidSignatureException) {
            error.message
        }

    @TestFactory
    fun `answers as the server does`(): List<DynamicTest> =
        fixture.getValue("cases").jsonArray.map { element ->
            val case = element.jsonObject
            val name = case.getValue("name").jsonPrimitive.content
            DynamicTest.dynamicTest(name) {
                val header =
                    case.getValue("header").jsonPrimitive.content +
                        (case["repeat"]?.jsonPrimitive?.content ?: "").repeat(case["times"]?.jsonPrimitive?.int ?: 0) +
                        (case["tail"]?.jsonPrimitive?.content ?: "")
                val valid =
                    try {
                        Webhooks.check(
                            Webhooks.utf8(case.getValue("body").jsonPrimitive.content),
                            header,
                            case.getValue("secret").jsonPrimitive.content,
                            case
                                .getValue("toleranceSeconds")
                                .jsonPrimitive.content
                                .toDouble(),
                            case.getValue("nowMs").jsonPrimitive.long,
                        )
                        true
                    } catch (_: InvalidSignatureException) {
                        false
                    }
                assertEquals(case.getValue("valid").jsonPrimitive.boolean, valid, name)
            }
        }

    @Test
    fun `the fixture has both answers`() {
        val answers =
            fixture.getValue("cases").jsonArray.map {
                it.jsonObject
                    .getValue("valid")
                    .jsonPrimitive.boolean
            }
        assertTrue(answers.count { it } >= 15)
        assertTrue(answers.count { !it } >= 25)
    }

    @Test
    fun `signs as Node's crypto does`() {
        for (vector in fixture.getValue("vectors").jsonArray.map { it.jsonObject }) {
            val key = vector.getValue("secret").jsonPrimitive.content
            val time = vector.getValue("timestamp").jsonPrimitive.long
            val text = vector.getValue("body").jsonPrimitive.content
            val expected = "t=$time,v1=${vector.getValue("signature").jsonPrimitive.content}"
            assertEquals(expected, Webhooks.sign(text, key, time))
            assertEquals(expected, Webhooks.sign(Webhooks.utf8(text), key, time))
            assertEquals(null, reason(expected, text, key, time * 1000))
        }
    }

    @Test
    fun `writes large timestamps as JavaScript does`() {
        for (number in fixture.getValue("numbers").jsonArray.map { it.jsonObject }) {
            val digits = number.getValue("digits").jsonPrimitive.content
            assertEquals(number.getValue("js").jsonPrimitive.content, Webhooks.jsNumber(digits.toDouble()), digits)
        }
    }

    @Test
    fun `says why`() {
        val good = Webhooks.sign(body, secret, timestamp)
        assertEquals(null, reason(good))
        assertEquals("no signing secret given", reason(good, key = ""))
        assertEquals("no X-QRdx-Signature header", reason(null))
        assertEquals("no X-QRdx-Signature header", reason(""))
        assertEquals("X-QRdx-Signature has no timestamp", reason("v1=${"0".repeat(64)}"))
        assertEquals("X-QRdx-Signature has no v1 signature", reason("t=$timestamp"))
        assertEquals(
            "the timestamp is outside the tolerance (check the server's clock)",
            reason(
                good,
                now =
                    nowMs + 3_600_000,
            ),
        )
        assertEquals(
            "the signature doesn't match (hash the raw body, with the current secret)",
            reason(good, payload = "$body "),
        )
        assertEquals(
            "the signature doesn't match (hash the raw body, with the current secret)",
            reason("t=$timestamp,v1=short"),
        )
    }

    @Test
    fun `verifies against the clock`() {
        val now = System.currentTimeMillis() / 1000
        val header = Webhooks.sign(body, secret)
        Webhooks.verify(body, header, secret)
        Webhooks.verify(body.toByteArray(), header, secret, Duration.ofSeconds(10))
        assertTrue(Webhooks.isValid(body, header, secret))
        val old = Webhooks.sign(body, secret, now - 400)
        assertFalse(Webhooks.isValid(body, old, secret))
        assertTrue(Webhooks.isValid(body, old, secret, Duration.ofMinutes(10)))
        assertThrows<InvalidSignatureException> { Webhooks.verify(body, old, secret) }
    }

    @Test
    fun `constructs the event`() {
        val header = Webhooks.sign(body, secret)
        val event = Webhooks.constructEvent(body, header, secret)
        assertEquals("evt_1", event.id)
        assertEquals(HookEvent.SCAN_CREATED, event.type)
        assertEquals(mapOf("code_id" to "abc123", "country" to "DE"), event.data)
        assertThrows<InvalidSignatureException> { Webhooks.constructEvent(body, header, "whsec_other") }

        val notAnEvent = "[1,2]"
        val error =
            assertThrows<QrdxException> {
                Webhooks.constructEvent(
                    notAnEvent,
                    Webhooks.sign(notAnEvent, secret),
                    secret,
                )
            }
        assertFalse(error is InvalidSignatureException)
    }

    @Test
    fun `bytes that aren't UTF-8 are signed and checked as bytes`() {
        val bytes = byteArrayOf(0xff.toByte(), 0xfe.toByte(), 0x00, 0x41)
        val header = Webhooks.sign(bytes, secret)
        Webhooks.verify(bytes, header, secret)
        assertFalse(Webhooks.isValid(byteArrayOf(0xff.toByte(), 0xfe.toByte(), 0x00, 0x42), header, secret))
    }

    @Test
    fun `the header name and tolerance`() {
        assertEquals("X-QRdx-Signature", Webhooks.SIGNATURE_HEADER)
        assertEquals(300L, Webhooks.DEFAULT_TOLERANCE_SECONDS)
    }
}
