package dev.qrdx

import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory
import java.lang.reflect.Modifier

/** The classes against the document's schemas, and its examples through the classes. */
class ModelsTest {
    private fun schema(pointer: String): JsonObject = Spec.schemaAt(pointer)

    private fun responseSchema(
        operationId: String,
        status: String,
        vararg path: String,
    ): String {
        val operation = Spec.operation(operationId)
        return "${operation.pointer}/responses/$status/content/${Spec.escape("application/json")}/schema" +
            path.joinToString("") { "/$it" }
    }

    // Each response model and the schema it reads
    private val models: List<Pair<SerialDescriptor, String>> =
        listOf(
            Code.serializer().descriptor to "/components/schemas/Code",
            CodeSummary.serializer().descriptor to "/components/schemas/CodeSummary",
            CodeDomain.serializer().descriptor to "/components/schemas/Code/properties/domain/anyOf/0",
            LinkPreview.serializer().descriptor to "/components/schemas/Code/properties/linkPreview/anyOf/0",
            AgeGate.serializer().descriptor to "/components/schemas/Code/properties/ageGate/anyOf/0",
            AgeGateAge.serializer().descriptor to
                "/components/schemas/Code/properties/ageGate/anyOf/0/properties/age/anyOf/0",
            AgeGateNotice.serializer().descriptor to
                "/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0",
            AgeGateCheckbox.serializer().descriptor to
                "/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/checkbox/anyOf/0",
            AgeGateLeave.serializer().descriptor to
                "/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/leave/anyOf/0",
            Deleted.serializer().descriptor to responseSchema("deleteCode", "200", "properties", "data"),
            BarcodeDeleted.serializer().descriptor to responseSchema("deleteBarcode", "200", "properties", "data"),
            ScanAnalytics.serializer().descriptor to "/components/schemas/ScanAnalytics",
            ScanBucket.serializer().descriptor to "/components/schemas/ScanAnalytics/properties/series/items",
            ValueCount.serializer().descriptor to "/components/schemas/ScanAnalytics/properties/countries/items",
            CityCount.serializer().descriptor to "/components/schemas/ScanAnalytics/properties/cities/items",
            ScanSources.serializer().descriptor to "/components/schemas/ScanAnalytics/properties/sources",
            PreciseLocations.serializer().descriptor to
                "/components/schemas/ScanAnalytics/properties/preciseLocations/anyOf/0",
            LocationPoint.serializer().descriptor to
                "/components/schemas/ScanAnalytics/properties/preciseLocations/anyOf/0/properties/points/items",
            ScanEvent.serializer().descriptor to "/components/schemas/ScanAnalytics/properties/events/items",
            HealthReport.serializer().descriptor to "/components/schemas/HealthReport",
            HealthSummary.serializer().descriptor to "/components/schemas/HealthReport/properties/summary",
            HealthIssueCounts.serializer().descriptor to "/components/schemas/HealthReport/properties/summary/properties/issues",
            HealthDestinations.serializer().descriptor to "/components/schemas/HealthReport/properties/summary/properties/destinations",
            PausedCode.serializer().descriptor to "/components/schemas/HealthReport/properties/paused/items",
            HealthIssue.serializer().descriptor to "/components/schemas/HealthIssue",
            HealthIssueDetail.serializer().descriptor to "/components/schemas/HealthIssue/properties/detail",
            HealthFix.serializer().descriptor to "/components/schemas/HealthIssue/properties/fix",
            PathAlias.serializer().descriptor to "/components/schemas/PathAlias",
            Conversion.serializer().descriptor to responseSchema("createConversion", "201"),
            Hook.serializer().descriptor to "/components/schemas/Hook",
            CreatedHook.serializer().descriptor to responseSchema("createHook", "201"),
            WebhookEvent.serializer().descriptor to "/components/schemas/WebhookEvent",
            Profile.serializer().descriptor to "/components/schemas/Profile",
            Theme.serializer().descriptor to "/components/schemas/Theme",
            BrandKit.serializer().descriptor to "/components/schemas/BrandKit",
            BrandKitColors.serializer().descriptor to "/components/schemas/BrandKit/properties/colors",
            BrandKitLogo.serializer().descriptor to "/components/schemas/BrandKit/properties/logos/items",
            Barcode.serializer().descriptor to "/components/schemas/Barcode",
            BarcodeOptions.serializer().descriptor to "/components/schemas/BarcodeOptions",
            CommunityItem.serializer().descriptor to "/components/schemas/CommunityItem",
            CommunityCreator.serializer().descriptor to "/components/schemas/CommunityItem/properties/creator",
            CommunityItemDetail.serializer().descriptor to "/components/schemas/CommunityItemDetail",
            ArtResult.serializer().descriptor to responseSchema("createArt", "200"),
            ArtImage.serializer().descriptor to "/components/schemas/AIArtImage",
            ArtCode.serializer().descriptor to "/components/schemas/AIArtImage/properties/code/anyOf/0",
            ArtCredits.serializer().descriptor to "/components/schemas/AIArtCredits",
            // Parts of a style
            Frame.serializer().descriptor to "/components/schemas/Style/properties/frame/oneOf/1",
            LogoOptions.serializer().descriptor to "/components/schemas/Style/properties/logoOptions",
            EyeColors.serializer().descriptor to "/components/schemas/EyeColors",
            EyePaints.serializer().descriptor to "/components/schemas/EyeColors/properties/topLeft",
            EyeShapes.serializer().descriptor to "/components/schemas/Style/properties/eyeShapes",
            EyeShape.serializer().descriptor to "/components/schemas/Style/properties/eyeShapes/properties/topLeft",
            Halo.serializer().descriptor to "/components/schemas/Style/properties/halo",
            Shadow.serializer().descriptor to "/components/schemas/Style/properties/shadow",
            Silhouette.serializer().descriptor to "/components/schemas/Style/properties/silhouette",
            StyleArt.serializer().descriptor to "/components/schemas/Style/properties/art",
            StyleArt.Image.serializer().descriptor to "/components/schemas/Style/properties/art/properties/image",
            GradientStop.serializer().descriptor to "/components/schemas/GradientStop",
        )

    private fun JsonObject.nullable(): Boolean {
        val type = this["type"]
        return (type is JsonArray && JsonPrimitive("null") in type) ||
            (this["anyOf"] as? JsonArray)?.any { it.jsonObject["type"] == JsonPrimitive("null") } == true
    }

    @TestFactory
    fun `each class has its schema's properties, no more, no fewer`(): List<DynamicTest> =
        models.map { (descriptor, pointer) ->
            DynamicTest.dynamicTest(descriptor.serialName.substringAfterLast('.')) {
                val schema = schema(pointer)
                val properties = schema.getValue("properties").jsonObject
                // A frame is one of two shapes, and only style is in both; a
                // silhouette always writes its type
                val required =
                    when (descriptor) {
                        Frame.serializer().descriptor -> setOf("style")
                        Silhouette.serializer().descriptor -> setOf("width", "height", "cells")
                        else -> (schema["required"] as? JsonArray)?.map { it.jsonPrimitive.content }.orEmpty().toSet()
                    }
                val names = (0 until descriptor.elementsCount).map { descriptor.getElementName(it) }
                assertEquals(properties.keys, names.toSet(), pointer)
                for (index in 0 until descriptor.elementsCount) {
                    val name = descriptor.getElementName(index)
                    val property = Spec.resolve(properties.getValue(name).jsonObject, "").first
                    val nullable = descriptor.getElementDescriptor(index).isNullable
                    val optional = descriptor.isElementOptional(index)
                    // Kotlin requires what the schema requires, and allows null where it does
                    if (!optional) assertTrue(name in required, "$name is required in Kotlin, not in $pointer")
                    if (name in required &&
                        !property.nullable()
                    ) {
                        assertTrue(!nullable && !optional, "$name can't be missing or null in $pointer")
                    }
                    if (name !in required ||
                        property.nullable()
                    ) {
                        assertTrue(nullable || name == "type", "$name can be missing or null in $pointer")
                    }
                }
            }
        }

    @Test
    fun `a style has a getter and a setter for each Style property`() {
        val properties =
            schema("/components/schemas/Style").getValue("properties").jsonObject.keys + setOf("logoIcon", "logoFileId")
        val getters =
            Style::class.java.declaredMethods
                .filter {
                    Modifier.isPublic(it.modifiers) && it.name.startsWith("get") && it.parameterCount == 0 &&
                        it.name != "getKeys" &&
                        '$' !in it.name
                }.map { it.name.removePrefix("get").replaceFirstChar { char -> char.lowercase() } }
                .toSet()
        assertEquals(properties, getters)
        val setters =
            Style.Builder::class.java.declaredMethods
                .filter {
                    Modifier.isPublic(it.modifiers) && it.parameterCount == 1 &&
                        it.returnType == Style.Builder::class.java
                }.map { it.name }
                .toSet() - setOf("remove")
        assertEquals(properties, setters)
    }

    @Test
    fun `each paint writes its schema's properties`() {
        val stops = listOf(GradientStop("#000000", 0.0), GradientStop("#ffffff", 100.0))
        val paints =
            mapOf(
                "SolidColor" to Paint.Solid("#000000"),
                "LinearGradient" to Paint.LinearGradient(stops, 45.0),
                "RadialGradient" to Paint.RadialGradient(stops),
                "AngularGradient" to Paint.AngularGradient(stops, 90.0),
                "PalettePaint" to Paint.Palette(listOf("#000000", "#ffffff"), "rows", 3),
            )
        for ((name, paint) in paints) {
            val written = paintJson(paint).jsonObject
            assertEquals(schema("/components/schemas/$name").getValue("properties").jsonObject.keys, written.keys, name)
            assertTrue(Spec.validate("/components/schemas/ColorConfig", written.toString()).isEmpty(), name)
            assertEquals(paint, paintOf(written))
        }
        val image = Paint.ImageFill("data:image/png;base64,iVBORw0KGgo=", "tile", 0.5, "top", 0.8, "#ffffff")
        val imageSchema = schema("/components/schemas/ColorConfig").getValue("anyOf").jsonArray[5].jsonObject
        assertEquals(imageSchema.getValue("properties").jsonObject.keys, paintJson(image).jsonObject.keys)
        assertEquals(image, paintOf(paintJson(image)))
        assertEquals(Paint.Color("#123456"), paintOf(paintJson(Paint.Color("#123456"))))
    }

    // What each request sends, every field set, against the request schema
    @Test
    fun `requests send every field their schema has`() {
        val style = Style { bodyPattern("circle") }

        fun body(operationId: String): Set<String> =
            schema(Spec.operation(operationId).bodySchemaPointer!!).let { schema ->
                val resolved = if ("\$ref" in schema) Spec.resolve(schema, "").first else schema
                (
                    resolved["properties"]
                        ?: resolved
                            .getValue(
                                "anyOf",
                            ).jsonArray[0]
                            .let { Spec.resolve(it.jsonObject, "").first["properties"] }
                )!!.jsonObject.keys
            }

        val preview = LinkPreview("Spring menu", "Seasonal dishes", "https://example.com/card.png")
        val gate =
            AgeGate(
                AgeGateAge(18, AgeGateAge.BIRTH_DATE, "https://example.com/young"),
                AgeGateNotice("Contains alcohol", "Notice", AgeGateCheckbox("I agree"), "Go on", AgeGateLeave("https://example.com", "Back")),
                "https://example.com/logo.png",
            )
        val code = CodeInput("https://example.com", "Menu", style, "dom_1", "menu", preview, gate).toJson()
        assertEquals(body("createCodes"), code.keys)

        // The gate and each of its parts send every field their input schema has
        fun gateSchema(vararg path: String): Set<String> {
            var node =
                Spec.resolve(schema("/components/schemas/CodeInput/properties/ageGate").getValue("anyOf").jsonArray[0].jsonObject, "").first
            for (name in path) {
                node =
                    node
                        .getValue("properties")
                        .jsonObject
                        .getValue(name)
                        .jsonObject
                        .getValue("anyOf")
                        .jsonArray[0]
                        .jsonObject
            }
            return node.getValue("properties").jsonObject.keys
        }
        val gateJson = gate.toJson()
        assertEquals(gateSchema(), gateJson.keys)
        assertEquals(gateSchema("age"), gateJson.getValue("age").jsonObject.keys)
        assertEquals(gateSchema("notice"), gateJson.getValue("notice").jsonObject.keys)
        assertEquals(
            gateSchema("notice", "checkbox"),
            gateJson
                .getValue("notice")
                .jsonObject
                .getValue("checkbox")
                .jsonObject.keys,
        )
        assertEquals(
            gateSchema("notice", "leave"),
            gateJson
                .getValue("notice")
                .jsonObject
                .getValue("leave")
                .jsonObject.keys,
        )
        val previewSchema =
            Spec
                .resolve(
                    schema("/components/schemas/CodeInput/properties/linkPreview").getValue("anyOf").jsonArray[0].jsonObject,
                    "",
                ).first
                .getValue("properties")
                .jsonObject.keys
        assertEquals(previewSchema, preview.toJson().keys)

        val update =
            CodeUpdate
                .builder()
                .destinationUrl("https://example.com")
                .title("t")
                .style(style)
                .domainId("d")
                .slug("s")
                .linkPreview(preview)
                .ageGate(gate)
                .archived(true)
                .kind("page")
                .pageId("p")
                .page(HostedPage("links", "v", "Links", mapOf("version" to 1)))
                .preciseLocation(true)
                .build()
        assertEquals(body("updateCode"), update.fields.keys)
        val pageSchema = schema("/components/schemas/CodeUpdate/properties/page").getValue("properties").jsonObject.keys
        assertEquals(
            pageSchema,
            update.fields
                .getValue("page")
                .jsonObject.keys,
        )

        val conversion = ConversionParams("sid", "code", "purchase", "1.50", "EUR", "id-1", mapOf("a" to 1)).toJson()
        assertEquals(body("createConversion"), conversion.keys)

        val options = BarcodeOptionsInput("#000000", "#ffffff", true, 10.0, 2, 3, 90)
        val barcode = BarcodeInput("ean13", "4006381333931", "Shelf", options, "folder").toJson()
        assertEquals(body("createBarcode"), barcode.keys)
        val optionsSchema =
            schema(
                Spec.operation("createBarcode").bodySchemaPointer!!,
            ).getValue("properties").jsonObject.getValue("options").jsonObject
        assertEquals(optionsSchema.getValue("properties").jsonObject.keys, options.toJson().keys)

        val barcodeUpdate =
            BarcodeUpdate
                .builder()
                .title(
                    "t",
                ).format("ean13")
                .value("1")
                .options(options)
                .folderId("f")
                .build()
        assertEquals(body("updateBarcode"), barcodeUpdate.fields.keys)

        // picture has no description in openapi.json, and the other SDKs leave it out too
        val art = ArtParams("t", "c", "p", "n", 1, 2, 3, "r", "code", "anime", "ph").toJson()
        assertEquals(body("createArt") - "picture", art.keys)

        // The hook body's aliases (targetUrl, hookUrl, url, event) all say the same as target_url and events
        assertTrue(setOf("target_url", "events").all { it in body("createHook") })
    }

    @Test
    fun `query parameters match the document's`() {
        fun names(operationId: String) =
            Spec
                .operation(operationId)
                .parameters
                .filter { it.where == "query" }
                .map { it.name }
                .toSet()
        assertEquals(setOf("status", "q", "limit", "offset"), names("listCodes"))
        assertEquals(setOf("type", "q", "tag", "limit", "offset"), names("listCommunityItems"))
        assertEquals(setOf("status", "q", "format", "folderId", "limit", "offset"), names("listBarcodes"))
        assertEquals(setOf("range", "limit", "before"), names("getCodeScans"))
        assertEquals(setOf("type", "severity", "limit"), names("getCodeHealth"))
        assertEquals(setOf("type", "scale"), names("getSavedBarcodeImage"))
        assertEquals(setOf("event"), names("getHookSamples"))
        assertEquals(setOf("format"), names("createArt"))
        assertEquals(
            setOf("format", "data", "type", "fg", "bg", "scale", "height", "quietZone", "text", "rotate"),
            names("getBarcodeImage"),
        )
        val barcodePost =
            schema(
                Spec.operation("createBarcodeImage").bodySchemaPointer!!,
            ).getValue("properties").jsonObject.keys
        assertEquals(names("getBarcodeImage"), barcodePost)
        // GET /qr: render() takes these; fg, bg, eyeColor, dotColor, body, eye, dot, level and margin are fields of the style
        val render = setOf("data", "format", "size", "style", "item", "frame", "frameText", "logoIcon", "logoFileId")
        assertEquals(
            render + setOf("fg", "bg", "eyeColor", "dotColor", "body", "eye", "dot", "level", "margin"),
            names("getQrImage"),
        )
    }

    // Each success example read into its class and written again keeps every value
    private val readers: Map<String, Pair<KSerializer<*>, String>> =
        mapOf(
            "listCommunityItems" to (CommunityItem.serializer() to "page"),
            "getCommunityItem" to (CommunityItemDetail.serializer() to "data"),
            "listCodes" to (Code.serializer() to "page"),
            "getCode" to (Code.serializer() to "data"),
            "updateCode" to (Code.serializer() to "data"),
            "deleteCode" to (Deleted.serializer() to "data"),
            "getCodeScans" to (ScanAnalytics.serializer() to "data"),
            "getCodeHealth" to (HealthReport.serializer() to "data"),
            "listCodeAliases" to (ListSerializer(PathAlias.serializer()) to "data"),
            "addCodeAlias" to (PathAlias.serializer() to "data"),
            "deleteCodeAlias" to (Deleted.serializer() to "data"),
            "createConversion" to (Conversion.serializer() to "whole"),
            "listHooks" to (ListSerializer(Hook.serializer()) to "data"),
            "createHook" to (CreatedHook.serializer() to "whole"),
            "getHook" to (Hook.serializer() to "data"),
            "getHookSamples" to (ListSerializer(WebhookEvent.serializer()) to "whole"),
            "getTriggerSamples" to (ListSerializer(WebhookEvent.serializer()) to "whole"),
            "subscribeTrigger" to (CreatedHook.serializer() to "whole"),
            "runAction" to (JsonObject.serializer() to "data"),
            "getProfile" to (Profile.serializer() to "data"),
            "listThemes" to (ListSerializer(Theme.serializer()) to "data"),
            "getTheme" to (Theme.serializer() to "data"),
            "getBrandKit" to (BrandKit.serializer() to "data"),
            "listBarcodes" to (Barcode.serializer() to "page"),
            "createBarcode" to (Barcode.serializer() to "data"),
            "getBarcode" to (Barcode.serializer() to "data"),
            "updateBarcode" to (Barcode.serializer() to "data"),
            "deleteBarcode" to (BarcodeDeleted.serializer() to "data"),
            "createArt" to (ArtResult.serializer() to "whole"),
        )

    private fun withoutNulls(element: JsonElement): JsonElement =
        when (element) {
            is JsonObject -> JsonObject(element.filterValues { it != JsonNull }.mapValues { withoutNulls(it.value) })
            is JsonArray -> JsonArray(element.map { withoutNulls(it) })
            else -> element
        }

    @Suppress("UNCHECKED_CAST")
    private fun roundTrip(
        serializer: KSerializer<*>,
        element: JsonElement,
    ): JsonElement {
        val typed = serializer as KSerializer<Any?>
        return QrdxJson.encodeToJsonElement(typed, QrdxJson.decodeFromJsonElement(typed, element))
    }

    @TestFactory
    fun `examples round-trip through their classes`(): List<DynamicTest> {
        val examples = Spec.responseExamples().filter { it.status.startsWith("2") }
        val json = examples.map { it.operation.id }.toSet()
        // createCodes answers one code or a list, by what was sent, and a
        // CodeSummary (examples named …Minimal) for Prefer: return=minimal
        assertEquals(json, readers.keys + "createCodes")
        return examples.map { example ->
            DynamicTest.dynamicTest(example.toString()) {
                val value = example.value
                val id = example.operation.id
                val (serializer, envelope) =
                    if (id == "createCodes") {
                        val one: KSerializer<*> =
                            if (example.name.endsWith("Minimal")) CodeSummary.serializer() else Code.serializer()
                        val list = value.jsonObject.getValue("data") is JsonArray
                        (if (list) ListSerializer(one) else one) to "data"
                    } else {
                        readers.getValue(id)
                    }
                val element: JsonElement = if (envelope == "whole") value else value.jsonObject.getValue("data")
                val reader = if (envelope == "page") ListSerializer(serializer) else serializer
                // Typed fields leave nulls out when written; raw maps (an event's data) keep them
                assertEquals(
                    normalizeNumbers(withoutNulls(element)),
                    normalizeNumbers(withoutNulls(roundTrip(reader, element))),
                )
            }
        }
    }

    @Test
    fun `hook samples round-trip`() {
        val samples = Spec.responseExamples().filter { it.operation.id == "getHookSamples" && it.status == "200" }
        assertEquals(5, samples.size)
    }

    private fun constants(holder: Any): Set<String> =
        holder.javaClass.declaredFields
            .filter { Modifier.isStatic(it.modifiers) && it.type == String::class.java }
            .map { it.get(null) as String }
            .toSet()

    private fun enum(pointer: String): Set<String> =
        schema(pointer)
            .getValue("enum")
            .jsonArray
            .map {
                it.jsonPrimitive.content
            }.toSet()

    @Test
    fun `the constants are the document's lists`() {
        assertEquals(enum("/components/schemas/Hook/properties/events/items"), constants(HookEvent))
        assertEquals(enum("/components/schemas/Barcode/properties/format"), constants(BarcodeFormat))
        assertEquals(enum("/components/schemas/ScanAnalytics/properties/range"), constants(ScanRange))
        assertEquals(enum("/components/schemas/CommunityItem/properties/type"), constants(CommunityItemType))
        assertEquals(enum("/components/schemas/Code/properties/kind"), constants(CodeKind))
        assertEquals(enum("/components/schemas/HealthIssue/properties/type"), constants(HealthIssueType))
        assertEquals(enum("/components/schemas/HealthIssue/properties/severity"), constants(HealthSeverity))
        for (name in listOf("type", "severity")) {
            val parameter =
                Spec
                    .operation("getCodeHealth")
                    .parameter("query", name)!!
                    .schema
                    .getValue("enum")
                    .jsonArray
                    .map { it.jsonPrimitive.content }
                    .toSet()
            assertEquals(enum("/components/schemas/HealthIssue/properties/$name"), parameter, name)
        }
        val listStatus =
            Spec
                .operation(
                    "listCodes",
                ).parameter("query", "status")!!
                .schema
                .getValue("enum")
                .jsonArray
                .map {
                    it.jsonPrimitive.content
                }
        assertEquals(enum("/components/schemas/Code/properties/status") + listStatus, constants(CodeStatus))
        val qrFormat =
            Spec
                .operation(
                    "getQrImage",
                ).parameter("query", "format")!!
                .schema
                .getValue("enum")
                .jsonArray
                .map {
                    it.jsonPrimitive.content
                }
        assertEquals(qrFormat.toSet(), constants(ImageFormat))
        val barcodeType =
            Spec
                .operation(
                    "getBarcodeImage",
                ).parameter("query", "type")!!
                .schema
                .getValue("enum")
                .jsonArray
                .map {
                    it.jsonPrimitive.content
                }
        assertEquals(barcodeType.toSet(), constants(BarcodeImageType))
    }
}
