package dev.qrdx

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.SocketEffect
import okhttp3.OkHttp
import okhttp3.OkHttpClient
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertInstanceOf
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.io.TempDir
import java.io.File
import java.time.Duration
import java.time.ZoneOffset
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit

class BehaviourTest {
    private val mock = MockApi()
    private val waits = mutableListOf<Long>()

    // No jitter, and every wait recorded
    private val client =
        mock.client {
            sleep = { waits.add(it) }
            random = { 0.0 }
        }

    @AfterEach
    fun close() {
        mock.close()
    }

    private fun clean() = mock.assertClean()

    private val error429 = """{"code":"RATE_LIMITED","message":"Slow down","status":429}"""
    private val error503 = """{"code":"UNAVAILABLE","message":"Try again","status":503}"""

    @Nested
    inner class Retries {
        @Test
        fun `a 429 waits out Retry-After`() {
            mock.respond(429, error429, mapOf("Retry-After" to "2"))
            client.codes.list()
            assertEquals(listOf(2000L), waits)
            assertEquals(2, mock.calls.size)
            clean()
        }

        @Test
        fun `a 429 without Retry-After backs off`() {
            mock.respond(429, error429)
            mock.respond(429, error429)
            client.codes.list()
            assertEquals(listOf(1000L, 2000L), waits)
            clean()
        }

        @Test
        fun `a 429 is retried even where a 5xx isn't`() {
            mock.respond(429, error429, mapOf("Retry-After" to "1"))
            client.hooks.create("https://example.com/hook", HookEvent.SCAN_CREATED)
            assertEquals(2, mock.calls.size)
            clean()
        }

        @Test
        fun `a Retry-After past the cap throws at once`() {
            mock.respond(429, error429, mapOf("Retry-After" to "120"))
            val error = assertThrows<RateLimitException> { client.codes.list() }
            assertEquals(120.0, error.retryAfterSeconds)
            assertEquals(Duration.ofSeconds(120), error.retryAfter)
            assertEquals(1, mock.calls.size)
            assertTrue(waits.isEmpty())
            clean()
        }

        @Test
        fun `the cap is configurable`() {
            val longer =
                mock.client {
                    sleep = { waits.add(it) }
                    maxRetryWait(3, TimeUnit.MINUTES)
                }
            mock.respond(429, error429, mapOf("Retry-After" to "120"))
            longer.codes.list()
            assertEquals(listOf(120_000L), waits)
            clean()
        }

        @Test
        fun `an HTTP-date Retry-After is read`() {
            val inTen = ZonedDateTime.now(ZoneOffset.UTC).plusSeconds(10).format(DateTimeFormatter.RFC_1123_DATE_TIME)
            mock.respond(429, error429, mapOf("Retry-After" to inTen))
            client.codes.list()
            assertTrue(waits.single() in 8_000L..10_000L, "waited ${waits.single()} ms")
            clean()
        }

        @Test
        fun `a 503 on a GET is retried with backoff`() {
            mock.respond(503, error503)
            mock.respond(502, null)
            client.codes.get("cm5abc123")
            assertEquals(listOf(1000L, 2000L), waits)
            assertEquals(3, mock.calls.size)
            clean()
        }

        @Test
        fun `a 5xx's Retry-After is honoured up to the cap`() {
            mock.respond(500, error503, mapOf("Retry-After" to "5"))
            mock.respond(503, error503, mapOf("Retry-After" to "600"))
            client.codes.get("cm5abc123")
            assertEquals(listOf(5000L, 60_000L), waits)
            clean()
        }

        @Test
        fun `the backoff doubles up to 8 seconds, with up to 25 percent jitter`() {
            val jittery =
                mock.client {
                    sleep = { waits.add(it) }
                    random = { 1.0 }
                    maxRetries(5)
                }
            repeat(5) { mock.respond(503, error503) }
            jittery.codes.get("cm5abc123")
            assertEquals(listOf(1250L, 2500L, 5000L, 10_000L, 10_000L), waits)
            clean()
        }

        @Test
        fun `retries run out`() {
            repeat(3) { mock.respond(503, error503) }
            val error = assertThrows<InternalServerException> { client.codes.get("cm5abc123") }
            assertEquals(503, error.status)
            assertEquals(3, mock.calls.size)
            clean()
        }

        @Test
        fun `maxRetries 0 turns them off`() {
            val once = mock.client { maxRetries(0) }
            mock.respond(503, error503)
            assertThrows<InternalServerException> { once.codes.get("cm5abc123") }
            assertEquals(1, mock.calls.size)
            clean()
        }

        @Test
        fun `a 5xx on a call that could repeat itself isn't retried`() {
            mock.respond(503, error503)
            assertThrows<InternalServerException> { client.hooks.create("https://example.com/hook", HookEvent.SCAN_CREATED) }
            mock.respond(503, error503)
            assertThrows<InternalServerException> { client.barcodes.create(BarcodeInput(BarcodeFormat.EAN13, "4006381333931")) }
            mock.respond(503, error503)
            assertThrows<InternalServerException> { client.conversions.create(ConversionParams(sid = "sid_1")) }
            assertEquals(3, mock.calls.size)
            clean()
        }

        @Test
        fun `calls that are safe to repeat are retried after a 5xx`() {
            val safe: List<Pair<String, (QrdxClient) -> Any?>> =
                listOf(
                    "createCodes" to { it.codes.create(CodeInput("https://example.com")) },
                    "addCodeAlias" to { it.aliases.add("cm5abc123", "/r/abc") },
                    "createConversion" to { it.conversions.create(ConversionParams(sid = "sid_1", id = "order-1")) },
                    "createBarcodeImage" to { it.barcodes.renderPost(BarcodeRenderParams(BarcodeFormat.CODE128, "A")) },
                    "createArt" to { it.art.create(ArtParams(text = "https://qrdx.dev")) },
                    "updateCode" to { it.codes.update("cm5abc123", CodeUpdate { archived(true) }) },
                    "deleteCode" to { it.codes.delete("cm5abc123") },
                )
            for ((operationId, call) in safe) {
                mock.calls.clear()
                mock.respond(503, error503)
                call(client)
                assertEquals(listOf(operationId, operationId), mock.calls.map { it.operationId })
            }
            clean()
        }

        @Test
        fun `a retried create sends the same Idempotency-Key`() {
            mock.respond(503, error503)
            client.codes.create(CodeInput("https://example.com"))
            val keys = mock.calls.map { it.request.headers["Idempotency-Key"] }
            assertEquals(2, keys.size)
            assertEquals(keys[0], keys[1])
            assertEquals(keys[0]!!.length, 36)
            client.codes.create(CodeInput("https://example.com"))
            assertFalse(
                keys[0] ==
                    mock.calls
                        .last()
                        .request.headers["Idempotency-Key"],
                "each call has its own key",
            )
            clean()
        }

        @Test
        fun `a dropped connection is retried where safe`() {
            mock.respond { MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build() }
            val code = client.codes.get("cm5abc123")
            assertTrue(code.id.isNotEmpty())
            assertEquals(1, waits.size)
            clean()
        }

        @Test
        fun `a dropped connection on a call that could repeat itself throws ConnectionException`() {
            mock.respond { MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build() }
            val error = assertThrows<ConnectionException> { client.barcodes.create(BarcodeInput(BarcodeFormat.EAN13, "4006381333931")) }
            assertTrue(error.message!!.startsWith("POST /barcodes: "), error.message)
            assertInstanceOf(java.io.IOException::class.java, error.cause)
            assertTrue(waits.isEmpty())
            clean()
        }

        @Test
        fun `nothing listening throws ConnectionException after the retries`() {
            val port = java.net.ServerSocket(0).use { it.localPort }
            val nowhere =
                QrdxClient
                    .builder()
                    .apiKey("qrdx_test_key")
                    .baseUrl("http://127.0.0.1:$port/v1")
                    .apply { sleep = { waits.add(it) } }
                    .build()
            assertThrows<ConnectionException> { nowhere.codes.list() }
            assertEquals(2, waits.size)
        }

        @Test
        fun `an interrupt while waiting stops the retries`() {
            val interrupted =
                mock.client {
                    sleep = { throw InterruptedException("stop") }
                }
            mock.respond(503, error503)
            val error = assertThrows<QrdxException> { interrupted.codes.get("cm5abc123") }
            assertInstanceOf(InterruptedException::class.java, error.cause)
            assertTrue(Thread.interrupted(), "the interrupt flag is set again")
        }

        @Test
        fun `a 4xx other than 429 isn't retried`() {
            mock.respond(404, """{"code":"NOT_FOUND","message":"No code","status":404}""")
            assertThrows<NotFoundException> { client.codes.get("cm5abc123") }
            assertEquals(1, mock.calls.size)
            clean()
        }
    }

    @Nested
    inner class Errors {
        // Every documented error example of every operation, with one request each
        @TestFactory
        fun `documented errors`(): List<DynamicTest> =
            Spec
                .responseExamples()
                .filter { it.status.toInt() >= 400 }
                .map { example ->
                    DynamicTest.dynamicTest(example.toString()) {
                        MockApi().use { api ->
                            val once = api.client { maxRetries(0) }
                            api.respond(example.status.toInt(), example.value.toString(), mapOf("Retry-After" to "7"))
                            val error = assertThrows<ApiException> { Calls.operations.getValue(example.operation.id)(once) }
                            val body = example.value.jsonObject
                            assertEquals(example.status.toInt(), error.status)
                            assertEquals(body.getValue("code").jsonPrimitive.content, error.code)
                            assertEquals(body.getValue("message").jsonPrimitive.content, error.errorMessage)
                            assertEquals("${error.status} ${error.code}: ${error.errorMessage}", error.message)
                            assertEquals(Json.parseToJsonElement(example.value.toString()), jsonOf(error.body))
                            assertEquals("7", error.header("retry-after"))
                            assertEquals(7.0, error.retryAfterSeconds)
                            assertEquals(expectedClass(error.status), error.javaClass)
                            assertEquals(1, api.calls.size)
                        }
                    }
                }

        private fun expectedClass(status: Int): Class<out ApiException> =
            when (status) {
                400 -> BadRequestException::class.java
                401 -> AuthenticationException::class.java
                402 -> PaymentRequiredException::class.java
                403 -> PermissionDeniedException::class.java
                404 -> NotFoundException::class.java
                409 -> ConflictException::class.java
                413 -> PayloadTooLargeException::class.java
                415 -> UnsupportedMediaTypeException::class.java
                422 -> UnprocessableEntityException::class.java
                429 -> RateLimitException::class.java
                in 500..599 -> InternalServerException::class.java
                else -> ApiException::class.java
            }

        @Test
        fun `every error class is documented somewhere`() {
            val statuses =
                Spec
                    .responseExamples()
                    .map { it.status }
                    .filter { it.toInt() >= 400 }
                    .toSet()
            assertEquals(setOf("400", "401", "402", "403", "404", "409", "413", "415", "422", "429", "500", "502", "503", "504"), statuses)
        }

        @Test
        fun `an OAuth-shaped error`() {
            mock.respond(401, """{"error":"invalid_token","error_description":"The key was revoked"}""")
            val error = assertThrows<AuthenticationException> { client.me() }
            assertEquals("invalid_token", error.code)
            assertEquals("The key was revoked", error.errorMessage)
        }

        @Test
        fun `a body that isn't JSON`() {
            mock.respond {
                MockResponse
                    .Builder()
                    .code(502)
                    .body("<html>Bad gateway</html>")
                    .build()
            }
            val once = mock.client { maxRetries(0) }
            val error = assertThrows<InternalServerException> { once.codes.list() }
            assertEquals("UNKNOWN", error.code)
            assertEquals("Server Error", error.errorMessage)
            assertTrue(error.body.isEmpty())
        }

        @Test
        fun `a status with no class of its own`() {
            mock.respond(418, """{"code":"TEAPOT","message":"No","status":418}""")
            val error = assertThrows<ApiException> { client.codes.list() }
            assertEquals(ApiException::class.java, error.javaClass)
            assertEquals("TEAPOT", error.code)
        }

        @Test
        fun `an answer that can't be read names the call`() {
            mock.respond(200, """{"data":{"id":"x"}}""")
            val error = assertThrows<QrdxException> { client.codes.get("cm5abc123") }
            assertTrue(error.message!!.startsWith("Couldn't read the answer to GET /codes/cm5abc123"), error.message)
            mock.respond(200, "not json")
            val notJson = assertThrows<QrdxException> { client.me() }
            assertTrue(notJson.message!!.contains("isn't JSON"), notJson.message)
        }

        @Test
        fun `mistakes are caught before sending`() {
            assertThrows<IllegalArgumentException> { client.codes.get("") }
            assertThrows<IllegalArgumentException> { client.codes.createMany(emptyList()) }
            assertThrows<IllegalArgumentException> { client.art.create(ArtParams(prompt = "no text or code")) }
            assertThrows<IllegalArgumentException> { client.hooks.create("https://example.com/hook", emptyList()) }
            assertThrows<IllegalArgumentException> { client.render("") }
            assertThrows<IllegalArgumentException> { client.codes.scanEvents("cm5abc123", pageSize = 501) }
            assertThrows<IllegalArgumentException> { CodeUpdate.builder().build() }
            assertThrows<IllegalArgumentException> { BarcodeUpdate.builder().build() }
            assertThrows<IllegalArgumentException> { QrdxClient.builder().maxRetries(-1) }
            assertThrows<IllegalArgumentException> { QrdxClient.builder().baseUrl("not a url") }
            assertEquals(0, mock.calls.size)
        }

        @Test
        fun `the exceptions share one root`() {
            for (type in listOf(ApiException::class, MissingApiKeyException::class, ConnectionException::class, InvalidSignatureException::class)) {
                assertTrue(QrdxException::class.java.isAssignableFrom(type.java), type.simpleName)
            }
            assertTrue(RuntimeException::class.java.isAssignableFrom(QrdxException::class.java))
        }
    }

    @Nested
    inner class Keys {
        private val keyless = setOf("getQrImage", "listCommunityItems", "getCommunityItem", "getBarcodeImage", "createBarcodeImage")

        @Test
        fun `the five keyless calls work without a key and never send one`() {
            val noKey = mock.client { apiKey(null) }
            for (operationId in keyless) Calls.operations.getValue(operationId)(noKey)
            for (operationId in keyless) Calls.operations.getValue(operationId)(client)
            assertEquals(10, mock.calls.size)
            assertTrue(mock.calls.all { it.authorization == null })
            clean()
        }

        @Test
        fun `every other call needs a key and fails before sending without one`() {
            val noKey = mock.client { apiKey(null) }
            val needKey = Calls.operations.keys - keyless - "createConversion"
            assertEquals(24, needKey.size)
            for (operationId in needKey) {
                val error = assertThrows<MissingApiKeyException>(operationId) { Calls.operations.getValue(operationId)(noKey) }
                assertTrue(error.message!!.contains("QRDX_API_KEY"))
            }
            assertEquals(0, mock.calls.size)
        }

        @Test
        fun `a render with an uploaded logo sends the key`() {
            client.render("https://qrdx.dev", RenderParams(logoFileId = "abcdefghij0123456789"))
            assertEquals("Bearer ${MockApi.TEST_KEY}", mock.calls.single().authorization)
            assertThrows<MissingApiKeyException> { mock.client { apiKey(null) }.render("https://qrdx.dev", RenderParams(logoFileId = "abcdefghij0123456789")) }
            clean()
        }

        @Test
        fun `the key falls back to QRDX_API_KEY`() {
            val fromEnvironment =
                mock.client {
                    apiKey(null)
                    environment = { if (it == "QRDX_API_KEY") "qrdx_from_env" else null }
                }
            fromEnvironment.me()
            assertEquals("Bearer qrdx_from_env", mock.calls.last().authorization)

            val explicit = mock.client { environment = { if (it == "QRDX_API_KEY") "qrdx_from_env" else null } }
            explicit.me()
            assertEquals("Bearer ${MockApi.TEST_KEY}", mock.calls.last().authorization)

            val none =
                mock.client {
                    apiKey("")
                    environment = { if (it == "QRDX_API_KEY") "qrdx_from_env" else null }
                }
            assertThrows<MissingApiKeyException> { none.me() }
        }

        @Test
        fun `the base URL falls back to QRDX_BASE_URL, then the API`() {
            val fromEnvironment =
                QrdxClient
                    .builder()
                    .apiKey("qrdx_test_key")
                    .apply { environment = { if (it == "QRDX_BASE_URL") mock.baseUrl + "/" else null } }
                    .build()
            fromEnvironment.me()
            assertEquals(
                "/v1/me",
                mock.calls
                    .last()
                    .request.url.encodedPath,
            )
            assertEquals("https://api.qrdx.dev/v1", QrdxClient.DEFAULT_BASE_URL)
        }

        @Test
        fun `requests say who sent them`() {
            val custom = mock.client { header("X-Request-Source", "tests") }
            custom.me()
            val headers =
                mock.calls
                    .last()
                    .request.headers
            assertEquals("qrdx-jvm/${QrdxClient.VERSION} okhttp/${OkHttp.VERSION} java/${System.getProperty("java.version")}", headers["User-Agent"])
            assertEquals("tests", headers["X-Request-Source"])
        }
    }

    @Nested
    inner class Iteration {
        private val code: JsonObject =
            Spec
                .example("listCodes")
                .jsonObject
                .getValue("data")
                .jsonArray[0]
                .jsonObject

        private fun page(
            ids: List<String>,
            total: Int,
            limit: Int,
            offset: Int,
        ): String {
            val data = JsonArray(ids.map { id -> JsonObject(code + ("id" to JsonPrimitive(id))) })
            val pagination = JsonObject(mapOf("total" to JsonPrimitive(total), "limit" to JsonPrimitive(limit), "offset" to JsonPrimitive(offset)))
            return JsonObject(mapOf("data" to data, "pagination" to pagination)).toString()
        }

        @Test
        fun `iterate walks every page`() {
            mock.respond(200, page(listOf("a", "b"), 5, 2, 0))
            mock.respond(200, page(listOf("c", "d"), 5, 2, 2))
            mock.respond(200, page(listOf("e"), 5, 2, 4))
            val ids = client.codes.iterate(CodeListParams(status = CodeStatus.ALL, limit = 2)).map { it.id }
            assertEquals(listOf("a", "b", "c", "d", "e"), ids)
            assertEquals(listOf("0", "2", "4"), mock.calls.map { it.query("offset") })
            assertTrue(mock.calls.all { it.query("limit") == "2" && it.query("status") == "all" })
            clean()
        }

        @Test
        fun `nothing is fetched before iterating, and each iteration starts over`() {
            val all = client.codes.iterate()
            assertEquals(0, mock.calls.size)
            repeat(2) {
                mock.respond(200, page(listOf("a"), 1, 100, 0))
                assertEquals(listOf("a"), all.map { it.id })
            }
            assertEquals(2, mock.calls.size)
            assertEquals("100", mock.calls.first().query("limit"))
        }

        @Test
        fun `a sequence fetches only the pages it needs`() {
            mock.respond(200, page(listOf("a", "b"), 6, 2, 0))
            mock.respond(200, page(listOf("c", "d"), 6, 2, 2))
            val firstThree =
                client.codes
                    .iterate(CodeListParams(limit = 2))
                    .asSequence()
                    .take(3)
                    .map { it.id }
                    .toList()
            assertEquals(listOf("a", "b", "c"), firstThree)
            assertEquals(2, mock.calls.size)
        }

        @Test
        fun `a stream counts every item`() {
            mock.respond(200, page(listOf("a", "b"), 3, 2, 0))
            mock.respond(200, page(listOf("c"), 3, 2, 2))
            assertEquals(
                3L,
                client.codes
                    .iterate(CodeListParams(limit = 2))
                    .stream()
                    .count(),
            )
        }

        @Test
        fun `an empty page ends the walk`() {
            mock.respond(200, page(emptyList(), 10, 2, 0))
            assertEquals(0, client.codes.iterate().count())
            assertEquals(1, mock.calls.size)
        }

        @Test
        fun `an error while fetching a page is thrown from the loop`() {
            mock.respond(200, page(listOf("a"), 2, 1, 0))
            mock.respond(404, """{"code":"NOT_FOUND","message":"Gone","status":404}""")
            val seen = mutableListOf<String>()
            assertThrows<NotFoundException> { client.codes.iterate(CodeListParams(limit = 1)).forEach { seen.add(it.id) } }
            assertEquals(listOf("a"), seen)
        }

        @Test
        fun `barcodes and community items iterate too`() {
            assertEquals(
                Spec
                    .example("listBarcodes")
                    .jsonObject
                    .getValue("data")
                    .jsonArray.size,
                client.barcodes.iterate().count(),
            )
            assertEquals("100", mock.calls.last().query("limit"))
            assertEquals(
                Spec
                    .example("listCommunityItems")
                    .jsonObject
                    .getValue("data")
                    .jsonArray.size,
                client.community.iterate().count(),
            )
            assertEquals("50", mock.calls.last().query("limit"))
            clean()
        }

        @Test
        fun `scan events follow nextBefore`() {
            val analytics =
                Spec
                    .example("getCodeScans")
                    .jsonObject
                    .getValue("data")
                    .jsonObject
            val event =
                Json
                    .parseToJsonElement(
                        """{"scannedAt":"","country":"DE","region":null,"city":"Berlin","deviceType":"mobile","os":"iOS",""" +
                            """"browser":"Safari","referer":null,"source":"qr","latitude":null,"longitude":null,""" +
                            """"locationAccuracyM":null,"locationSource":null}""",
                    ).jsonObject

            fun scans(
                times: List<String>,
                next: String?,
            ): String {
                val events = JsonArray(times.map { JsonObject(event + ("scannedAt" to JsonPrimitive(it))) })
                val data = JsonObject(analytics + mapOf("events" to events, "nextBefore" to (next?.let(::JsonPrimitive) ?: kotlinx.serialization.json.JsonNull)))
                return JsonObject(mapOf("data" to data)).toString()
            }
            mock.respond(200, scans(listOf("2026-12-03T00:00:00.000Z", "2026-12-02T00:00:00.000Z"), "2026-12-02T00:00:00.000Z"))
            mock.respond(200, scans(listOf("2026-12-01T00:00:00.000Z"), null))
            val times = client.codes.scanEvents("cm5abc123", ScanRange.DAYS_30, pageSize = 2).map { it.scannedAt }
            assertEquals(listOf("2026-12-03T00:00:00.000Z", "2026-12-02T00:00:00.000Z", "2026-12-01T00:00:00.000Z"), times)
            assertEquals(listOf(null, "2026-12-02T00:00:00.000Z"), mock.calls.map { it.query("before") })
            assertTrue(mock.calls.all { it.query("limit") == "2" && it.query("range") == "30d" })
            clean()
        }

        @Test
        fun `a page knows whether more come after it`() {
            assertTrue(Page(listOf(1, 2), total = 5, limit = 2, offset = 0).hasMore())
            assertFalse(Page(listOf(5), total = 5, limit = 2, offset = 4).hasMore())
            assertEquals(listOf(1, 2), Page(listOf(1, 2), 2, 2, 0).toList())
        }
    }

    @Nested
    inner class Render {
        @Test
        fun `with an item, only the style given is sent`() {
            client.render("https://qrdx.dev", RenderParams(item = "theme:sunset"))
            assertNull(mock.calls.last().query("style"))
            assertEquals("theme:sunset", mock.calls.last().query("item"))
            client.render("https://qrdx.dev", RenderParams(item = "theme:sunset", style = Style { margin(2.0) }))
            assertEquals("""{"margin":2}""", mock.calls.last().query("style"))
            clean()
        }

        @Test
        fun `engine defaults can be turned off, and the style's own values win`() {
            client.render("https://qrdx.dev", RenderParams(engineDefaults = false))
            assertNull(mock.calls.last().query("style"))
            client.render("https://qrdx.dev", RenderParams(style = Style { bodyPattern("square").level("H") }))
            assertEquals(
                """{"cornerEyePattern":"gear","cornerEyeDotPattern":"circle","margin":0,"bodyPattern":"square","level":"H"}""",
                mock.calls.last().query("style"),
            )
            clean()
        }

        @Test
        fun `frames and logos`() {
            client.render("https://qrdx.dev", RenderParams(frame = "banner-bottom", frameText = "Scan me", logoIcon = "wifi", format = ImageFormat.PNG))
            val call = mock.calls.last()
            assertEquals(listOf("banner-bottom", "Scan me", "wifi", "png"), listOf("frame", "frameText", "logoIcon", "format").map { call.query(it) })
            assertNull(call.authorization)
            clean()
        }

        @Test
        fun `a full style passes the API's own schema`() {
            val style =
                Style {
                    size(512.0)
                    bgColor(Paint.Solid("#ffffff"))
                    fgColor(Paint.LinearGradient(listOf(GradientStop("#1d4ed8", 0.0), GradientStop("#9333ea", 100.0)), angle = 45.0))
                    eyeColor(Paint.RadialGradient(listOf(GradientStop("#111111", 0.0), GradientStop("#333333", 100.0))))
                    dotColor(Paint.AngularGradient(listOf(GradientStop("#111111", 0.0), GradientStop("#333333", 100.0))))
                    bodyPattern("rounded")
                    cornerEyePattern("leaf")
                    cornerEyeDotPattern("heart")
                    level("H")
                    margin(2.0)
                    frame(Frame("banner-bottom", text = "Scan me", color = "#111111", fontScale = 1.2))
                    showLogo(true)
                    customLogo("data:image/png;base64,iVBORw0KGgo=")
                    eyeColors(EyeColors(topLeft = EyePaints(outer = Paint.Color("#ff0000"), inner = Paint.Color("#00ff00"))))
                    moduleScale(0.9)
                    autoLevel(true)
                    shape("circle")
                    logoOptions(LogoOptions(size = 0.2, padding = 1.0, shape = "rounded"))
                    eyeShapes(EyeShapes(topRight = EyeShape(outer = "circle", inner = "dots")))
                    eyeGradient("code")
                    bgRadius(0.1)
                    backdrop("#000000")
                    halo(Halo("#ffffff", 0.2))
                    shadow(Shadow("#000000", 0.3, 0.1, -0.1))
                    finish("flat")
                }
            assertTrue(Spec.validate("/components/schemas/Style", style.toJson()).isEmpty(), Spec.validate("/components/schemas/Style", style.toJson()).toString())
            client.render("https://qrdx.dev", RenderParams(style = style))
            clean()
            val palette = Style { fgColor(Paint.Palette(listOf("#111111", "#222222", "#333333"), mode = "rows", seed = 7)) }
            val image = Style { bgColor(Paint.ImageFill("data:image/png;base64,iVBORw0KGgo=", fit = "tile", scale = 0.5)) }
            val art = Style { art(StyleArt("halftone", StyleArt.Image(2, 2, "AAAA"), intensity = 0.5)) }
            val silhouette = Style { silhouette(Silhouette(8, 8, "1".repeat(64))) }
            for (each in listOf(palette, image, art, silhouette)) {
                assertTrue(Spec.validate("/components/schemas/Style", each.toJson()).isEmpty(), "${each.toJson()}: ${Spec.validate("/components/schemas/Style", each.toJson())}")
            }
        }

        @Test
        fun `an image is immutable and can be saved`(
            @TempDir dir: File,
        ) {
            val image = client.render("https://qrdx.dev")
            val bytes = image.bytes
            bytes[0] = 0
            assertFalse(image.bytes.contentEquals(bytes), "bytes is a copy")
            val file = File(dir, "qr.svg")
            image.save(file)
            assertArrayEquals(image.bytes, file.readBytes())
            assertEquals(image.size, file.length().toInt())
            assertEquals(image, Image(image.bytes, image.contentType))
        }
    }

    @Nested
    inner class Styles {
        @Test
        fun `a style keeps properties this version doesn't know`() {
            val json = """{"bodyPattern":"circle","futureProp":{"a":[1,2.5,"x"]},"fgColor":{"type":"mesh","points":[]}}"""
            val style = Style.fromJson(json)
            assertEquals(json, style.toJson())
            assertEquals("circle", style.bodyPattern)
            assertEquals(Paint.Unknown(mapOf("type" to "mesh", "points" to emptyList<Any?>())), style.fgColor)
            assertEquals(mapOf("a" to listOf(1L, 2.5, "x")), style["futureProp"])
            client.codes.create(CodeInput("https://example.com", style = style))
            assertEquals("""{"destinationUrl":"https://example.com","style":$json}""", mock.calls.last().body)
        }

        @Test
        fun `a theme's style reads back typed`() {
            val theme = client.themes.get("theme_1")
            val raw =
                Spec
                    .example("getTheme")
                    .jsonObject
                    .getValue("data")
                    .jsonObject
                    .getValue("style")
                    .jsonObject
            for ((key, value) in raw) {
                if (value is JsonPrimitive && value.isString) {
                    val getter = Style::class.java.getMethod("get" + key.replaceFirstChar { it.uppercase() })
                    val read = getter.invoke(theme.style)
                    assertEquals(value.content, if (read is Paint.Color) read.value else read, key)
                }
            }
            assertEquals(raw, Json.parseToJsonElement(theme.style.toJson()))
        }

        @Test
        fun `builders make the same style as the Kotlin form`() {
            val kotlin = Style { bodyPattern("circle").margin(1.0) }
            val java =
                Style
                    .builder()
                    .bodyPattern("circle")
                    .margin(1.0)
                    .build()
            assertEquals(kotlin, java)
            assertEquals(kotlin.hashCode(), java.hashCode())
            assertEquals(Style.fromMap(mapOf("bodyPattern" to "circle", "margin" to 1)), kotlin)
            assertEquals(kotlin.toBuilder().remove("margin").build(), Style { bodyPattern("circle") })
            assertTrue(Style.builder().build().isEmpty())
        }

        @Test
        fun `a style a version can't read throws on that property only`() {
            val style = Style.fromJson("""{"frame":"banner","bodyPattern":"circle"}""")
            assertEquals("circle", style.bodyPattern)
            assertThrows<QrdxException> { style.frame }
            assertEquals("banner", style["frame"])
        }
    }

    @Test
    fun `the version matches the build's`() {
        assertEquals(System.getProperty("qrdx.version"), QrdxClient.VERSION)
    }

    @Test
    fun `your own OkHttpClient is used, and art still waits long enough`() {
        val interceptorCalls = mutableListOf<Long>()
        val own =
            OkHttpClient
                .Builder()
                .readTimeout(5, TimeUnit.SECONDS)
                .addInterceptor { chain ->
                    interceptorCalls.add(chain.readTimeoutMillis().toLong())
                    chain.proceed(chain.request())
                }.build()
        val custom = mock.client { httpClient(own) }
        custom.me()
        custom.art.create(ArtParams(text = "https://qrdx.dev"))
        assertEquals(listOf(5_000L, 90_000L), interceptorCalls)
        custom.close()
        assertFalse(own.dispatcher.executorService.isShutdown, "close() leaves your client alone")
    }

    @Test
    fun `json values convert both ways`() {
        val element: JsonElement = Json.parseToJsonElement("""{"a":1,"b":2.5,"c":"x","d":true,"e":null,"f":[1,{"g":"h"}]}""")
        val plain = (element as JsonObject).toPlainMap()
        assertEquals(mapOf("a" to 1L, "b" to 2.5, "c" to "x", "d" to true, "e" to null, "f" to listOf(1L, mapOf("g" to "h"))), plain)
        assertEquals(element, jsonOf(plain))
        assertEquals("""{"x":2}""", normalizeNumbers(Json.parseToJsonElement("""{"x":2.0}""")).toString())
        assertThrows<IllegalArgumentException> { jsonOf(Double.NaN) }
        assertThrows<IllegalArgumentException> { jsonOf(Any()) }
    }

    @Test
    fun `a client can be closed twice`() {
        val own = mock.client()
        own.me()
        own.close()
        own.close()
    }

    @Test
    fun `durations and time units set the same waits`() {
        val a = QrdxClient.builder().maxRetryWait(Duration.ofSeconds(30)).timeout(Duration.ofSeconds(20))
        val b = QrdxClient.builder().maxRetryWait(30, TimeUnit.SECONDS).timeout(20, TimeUnit.SECONDS)
        assertEquals(a.maxRetryWaitMillis, b.maxRetryWaitMillis)
        assertEquals(a.timeoutMillis, b.timeoutMillis)
    }
}
