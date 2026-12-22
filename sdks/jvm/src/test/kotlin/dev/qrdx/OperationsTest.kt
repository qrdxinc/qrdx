package dev.qrdx

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

/** Each of the API's operations, called the Kotlin way against the mock. */
class OperationsTest {
    private val mock = MockApi()
    private val client = mock.client()

    @AfterEach
    fun close() {
        mock.close()
        mock.assertClean()
    }

    @Test
    fun theTableCoversEveryOperation() {
        val ids = Spec.operations.map { it.id }
        assertEquals(32, ids.size, "openapi.json has ${ids.size} operations")
        assertEquals(ids.toSet(), Calls.operations.keys)
    }

    @TestFactory
    fun everyOperation(): List<DynamicTest> =
        Calls.operations.map { (operationId, call) ->
            DynamicTest.dynamicTest(operationId) {
                MockApi().use { mock ->
                    val result = call(mock.client())
                    if (operationId != "deleteHook") assertNotNull(result)
                    assertEquals(listOf(operationId), mock.calls.map { it.operationId })
                    mock.assertClean()
                }
            }
        }

    private fun data(
        operationId: String,
        name: String? = null,
    ): JsonObject =
        Spec
            .example(operationId, name)
            .jsonObject
            .getValue("data")
            .jsonObject

    private fun JsonObject.text(key: String): String = getValue(key).jsonPrimitive.content

    @Test
    fun renderSendsNoKeyAndFillsTheEngineDefaults() {
        val style = Style { fgColor(Paint.Color("#1d4ed8")) }
        val image = client.render("https://qrdx.dev", RenderParams(style = style, size = 256))
        assertEquals("image/svg+xml", image.contentType)
        assertTrue(image.text().startsWith("<svg"))
        val call = mock.calls.single()
        assertNull(call.authorization)
        assertEquals("256", call.query("size"))
        assertEquals(
            """{"bodyPattern":"circle","cornerEyePattern":"gear","cornerEyeDotPattern":"circle","margin":0,"level":"Q","fgColor":"#1d4ed8"}""",
            call.query("style"),
        )
    }

    @Test
    fun renderFormatsComeBackWithTheirContentType() {
        for ((format, type) in listOf(ImageFormat.PNG to "image/png", ImageFormat.EPS to "application/postscript", ImageFormat.ICO to "image/vnd.microsoft.icon")) {
            val image = client.render("https://qrdx.dev", RenderParams(format = format))
            assertEquals(type, image.contentType)
        }
    }

    @Test
    fun communityItems() {
        val page = client.community.list(CommunityListParams(type = CommunityItemType.FRAME, limit = 10))
        val example = Spec.example("listCommunityItems").jsonObject
        assertEquals(example.getValue("data").jsonArray.size, page.data.size)
        assertEquals(
            example
                .getValue("pagination")
                .jsonObject
                .text("total")
                .toInt(),
            page.total,
        )
        assertNull(mock.calls.single().authorization)
        assertEquals("frame", mock.calls.single().query("type"))

        val item = client.community.get("frame:wifi-card")
        assertEquals(data("getCommunityItem").text("id"), item.id)
        assertNull(mock.calls.last().authorization)
    }

    @Test
    fun codes() {
        val page = client.codes.list(CodeListParams(status = CodeStatus.ALL, q = "menu", limit = 10, offset = 20))
        val first =
            Spec
                .example("listCodes")
                .jsonObject
                .getValue("data")
                .jsonArray[0]
                .jsonObject
        assertEquals(first.text("id"), page.data[0].id)
        assertEquals(first.text("shortLink"), page.data[0].shortLink)
        assertEquals("Bearer ${MockApi.TEST_KEY}", mock.calls.single().authorization)
        assertEquals(listOf("all", "menu", "10", "20"), listOf("status", "q", "limit", "offset").map { mock.calls.single().query(it) })

        val code = client.codes.get("cm5abc123")
        assertEquals(data("getCode").text("destinationUrl"), code.destinationUrl)
        assertTrue(
            mock.calls
                .last()
                .request.url.encodedPath
                .endsWith("/codes/cm5abc123"),
        )

        val deleted = client.codes.delete("cm5abc123")
        assertTrue(deleted.deleted)
    }

    @Test
    fun createSendsAnIdempotencyKey() {
        val style = Style { bodyPattern("rounded") }
        val code = client.codes.create(CodeInput("https://example.com/menu", title = "Menu", style = style, slug = "spring-menu"))
        assertEquals(data("createCodes", "one").text("id"), code.id)
        val call = mock.calls.single()
        assertNotNull(call.request.headers["Idempotency-Key"])
        assertNull(call.request.headers["Prefer"])
        assertEquals(
            """{"destinationUrl":"https://example.com/menu","title":"Menu","style":{"bodyPattern":"rounded"},"slug":"spring-menu"}""",
            call.body,
        )

        client.codes.create(CodeInput("https://example.com"), idempotencyKey = "order-42")
        assertEquals(
            "order-42",
            mock.calls
                .last()
                .request.headers["Idempotency-Key"],
        )
        assertNull(
            mock.calls
                .last()
                .request.headers["Prefer"],
        )
    }

    @Test
    fun createManyMinimalReadsSummaries() {
        val summaries = client.codes.createManyMinimal(listOf(CodeInput("https://example.com/a")), idempotencyKey = "batch-1")
        val call = mock.calls.single()
        assertEquals("return=minimal", call.request.headers["Prefer"])
        assertEquals("batch-1", call.request.headers["Idempotency-Key"])
        assertTrue(call.body.startsWith("["))
        // The document's minimal example: exactly the 9 fields the server writes
        val example =
            Spec
                .example("createCodes", "severalMinimal")
                .jsonObject
                .getValue("data")
                .jsonArray
                .single()
                .jsonObject
        val fields = listOf("createdAt", "defaultShortLink", "destinationUrl", "id", "nfcLink", "shortLink", "slug", "status", "title")
        assertEquals(fields, example.keys.sorted())
        assertEquals(fields, (0 until CodeSummary.serializer().descriptor.elementsCount).map { CodeSummary.serializer().descriptor.getElementName(it) }.sorted())
        val summary = summaries.single()
        assertEquals(example.text("id"), summary.id)
        assertEquals(example.text("shortLink"), summary.shortLink)
        assertEquals(example.text("nfcLink"), summary.nfcLink)
        assertEquals(example.text("destinationUrl"), summary.destinationUrl)
        assertEquals(example.text("status"), summary.status)
        assertEquals(example.text("createdAt"), summary.createdAt)
    }

    @Test
    fun createMany() {
        val codes = client.codes.createMany(listOf(CodeInput("https://example.com/a"), CodeInput("https://example.com/b")))
        val example =
            Spec
                .example("createCodes", "several")
                .jsonObject
                .getValue("data")
                .jsonArray
        assertEquals(example.size, codes.size)
        assertTrue(
            mock.calls
                .single()
                .body
                .startsWith("["),
        )
        assertNotNull(
            mock.calls
                .single()
                .request.headers["Idempotency-Key"],
        )
    }

    @Test
    fun updateSendsOnlyWhatWasSet() {
        client.codes.update("cm5abc123", CodeUpdate { title(null) })
        assertEquals("""{"title":null}""", mock.calls.last().body)

        val update =
            CodeUpdate {
                kind(CodeKind.PAGE)
                page(HostedPage("links", title = "Links"))
                preciseLocation(true)
                archived(false)
            }
        client.codes.update("cm5abc123", update)
        assertEquals("""{"kind":"page","page":{"type":"links","title":"Links"},"preciseLocation":true,"archived":false}""", mock.calls.last().body)
    }

    @Test
    fun scans() {
        val scans = client.codes.scans("cm5abc123", ScanRange.MONTHS_6, limit = 10, before = "2026-11-01T00:00:00.000Z")
        val example = data("getCodeScans")
        assertEquals(example.text("total").toLong(), scans.total)
        assertEquals(example.getValue("series").jsonArray.size, scans.series.size)
        assertEquals(listOf("6m", "10", "2026-11-01T00:00:00.000Z"), listOf("range", "limit", "before").map { mock.calls.single().query(it) })
    }

    @Test
    fun health() {
        val report = client.codes.health(HealthIssueType.DESTINATION, HealthSeverity.CRITICAL, limit = 20)
        val example = data("getCodeHealth")
        assertEquals(example.text("total").toInt(), report.total)
        assertEquals(example.getValue("issues").jsonArray.size, report.issues.size)
        assertTrue(
            report.issues
                .first()
                .fix.url
                .startsWith("https://"),
        )
        assertEquals("getCodeHealth", mock.calls.single().operationId)
        assertEquals(
            listOf("destination", "critical", "20"),
            listOf("type", "severity", "limit").map { mock.calls.single().query(it) },
        )
    }

    @Test
    fun aliases() {
        val aliases = client.aliases.list("cm5abc123")
        assertEquals(
            Spec
                .example("listCodeAliases")
                .jsonObject
                .getValue("data")
                .jsonArray.size,
            aliases.size,
        )
        val alias = client.aliases.add("cm5abc123", "https://go.example.com/r/abc")
        assertEquals("""{"path":"https://go.example.com/r/abc"}""", mock.calls.last().body)
        assertTrue(alias.path.isNotEmpty())
        assertTrue(client.aliases.delete("cm5abc123", "cm5alias1").deleted)
        assertTrue(
            mock.calls
                .last()
                .request.url.encodedPath
                .endsWith("/codes/cm5abc123/aliases/cm5alias1"),
        )
    }

    @Test
    fun conversions() {
        val metadata = mapOf("order" to "A-1", "items" to 3, "gift" to false, "note" to null)
        client.conversions.create(ConversionParams(code = "cm5abc123", value = "19.99", currency = "EUR", id = "order-1", metadata = metadata))
        assertEquals(
            """{"code":"cm5abc123","value":"19.99","currency":"EUR","id":"order-1","metadata":{"order":"A-1","items":3,"gift":false,"note":null}}""",
            mock.calls.last().body,
        )
        assertEquals("Bearer ${MockApi.TEST_KEY}", mock.calls.last().authorization)
    }

    @Test
    fun conversionsWithoutAKeySendNone() {
        val keyless = mock.client { apiKey("") }
        val conversion = keyless.conversions.create(ConversionParams(sid = "sid_123"))
        assertNull(mock.calls.single().authorization)
        assertTrue(conversion.id.isNotEmpty())
    }

    @Test
    fun hooks() {
        assertEquals(
            Spec
                .example("listHooks")
                .jsonObject
                .getValue("data")
                .jsonArray.size,
            client.hooks.list().size,
        )
        val created = client.hooks.create("https://example.com/hooks/qrdx", listOf(HookEvent.SCAN_CREATED, HookEvent.CODE_UPDATED))
        assertEquals("""{"target_url":"https://example.com/hooks/qrdx","events":["scan.created","code.updated"]}""", mock.calls.last().body)
        assertTrue(created.secret.isNotEmpty())
        assertEquals(data("getHook").text("target_url"), client.hooks.get("hook_1").targetUrl)
        client.hooks.delete("hook_1")
        for (event in listOf(HookEvent.SCAN_CREATED, HookEvent.SCAN_MILESTONE, HookEvent.CODE_CREATED, HookEvent.CODE_UPDATED, HookEvent.FORM_SUBMITTED)) {
            val samples = client.hooks.samples(event)
            assertEquals(event, samples.first().type)
            assertTrue(samples.first().data.isNotEmpty())
        }
    }

    @Test
    fun profileAndThemes() {
        assertEquals(data("getProfile").text("email"), client.me().email)
        val themes = client.themes.list()
        assertEquals(
            Spec
                .example("listThemes")
                .jsonObject
                .getValue("data")
                .jsonArray.size,
            themes.size,
        )
        val theme = client.themes.get("theme_1")
        assertEquals(data("getTheme").getValue("style"), Json.parseToJsonElement(theme.style.toJson()))
    }

    @Test
    fun barcodeImages() {
        val params =
            BarcodeRenderParams(
                BarcodeFormat.EAN13,
                "4006381333931",
                type = BarcodeImageType.PNG,
                fg = "#111111",
                bg = "#ffffff",
                scale = 4,
                height = 12.5,
                quietZone = 10,
                text = true,
                rotate = 90,
            )
        val image = client.barcodes.render(params)
        assertEquals("image/png", image.contentType)
        val call = mock.calls.last()
        assertNull(call.authorization)
        assertEquals("12.5", call.query("height"))
        assertEquals("true", call.query("text"))
        assertEquals("90", call.query("rotate"))

        val posted = client.barcodes.renderPost(params.copy(type = null, height = 20.0))
        assertEquals("image/svg+xml", posted.contentType)
        assertNull(mock.calls.last().authorization)
        assertEquals(
            """{"format":"ean13","data":"4006381333931","fg":"#111111","bg":"#ffffff","scale":4,"height":20,"quietZone":10,"text":true,"rotate":90}""",
            mock.calls.last().body,
        )
    }

    @Test
    fun savedBarcodes() {
        val page = client.barcodes.list(BarcodeListParams(status = "trash", format = BarcodeFormat.EAN13, folderId = "folder_1"))
        assertEquals(
            Spec
                .example("listBarcodes")
                .jsonObject
                .getValue("data")
                .jsonArray.size,
            page.data.size,
        )

        val options = BarcodeOptionsInput(foreground = "#111111", showText = false, barHeightMm = 15.0, rotation = 180)
        val barcode = client.barcodes.create(BarcodeInput(BarcodeFormat.EAN13, "4006381333931", title = "Shelf", options = options))
        assertEquals(
            """{"format":"ean13","value":"4006381333931","title":"Shelf","options":{"foreground":"#111111","showText":false,"barHeightMm":15,"rotation":180}}""",
            mock.calls.last().body,
        )
        assertEquals(data("createBarcode").text("formatLabel"), barcode.formatLabel)

        client.barcodes.update("cm5barcode1", BarcodeUpdate { folderId(null) })
        assertEquals("""{"folderId":null}""", mock.calls.last().body)

        val deleted = client.barcodes.delete("cm5barcode1")
        assertEquals(true, deleted.trashed)
        assertFalse(deleted.deleted)

        val image = client.barcodes.image("cm5barcode1", BarcodeImageType.PDF, 3)
        assertEquals("application/pdf", image.contentType)
    }

    @Test
    fun art() {
        val result = client.art.create(ArtParams(code = "cm5abc123", mode = "scene", style = "watercolor", seed = 42, visibility = 60))
        assertEquals(data("createArt").text("seed").toLong(), result.data.seed)
        assertEquals("""{"code":"cm5abc123","visibility":60,"seed":42,"mode":"scene","style":"watercolor"}""", mock.calls.last().body)
        assertNull(mock.calls.last().query("format"))

        val png = client.art.createPng(ArtParams(text = "https://qrdx.dev"))
        assertEquals("image/png", png.contentType)
        assertEquals("png", mock.calls.last().query("format"))
    }
}
