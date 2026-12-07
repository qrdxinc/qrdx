package dev.qrdx

import com.networknt.schema.InputFormat
import com.networknt.schema.Schema
import com.networknt.schema.SchemaLocation
import com.networknt.schema.SchemaRegistry
import com.networknt.schema.SpecificationVersion
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.Headers.Companion.headersOf
import java.io.Closeable
import java.io.File
import java.net.URLDecoder
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CopyOnWriteArrayList

/**
 * The QRdx API as apps/app/public/openapi.json describes it, on a local port.
 *
 * Every request is checked against the document: the operation exists, each
 * path, query and header parameter is declared and matches its schema, the
 * required ones are there, the JSON body matches its schema, `GET /qr`'s
 * `style` matches Style, and the key goes only where the operation's
 * security allows it. What fails lands in [problems]; tests end with
 * [assertClean]. The answer is the operation's first success example, or
 * what a test queued with [respond].
 */
class MockApi : Closeable {
    private val server = MockWebServer()
    private val queue = ConcurrentLinkedQueue<(RecordedRequest) -> MockResponse>()

    /** Problems found in requests, as "<operationId or request line>: <what>". */
    val problems: MutableList<String> = CopyOnWriteArrayList()

    /** Every request, with the operation it matched (null when none did). */
    val calls: MutableList<Call> = CopyOnWriteArrayList()

    val baseUrl: String

    init {
        server.dispatcher =
            object : Dispatcher() {
                override fun dispatch(request: RecordedRequest): MockResponse =
                    try {
                        handle(request)
                    } catch (error: RuntimeException) {
                        problems.add("${request.requestLine}: the mock failed: $error")
                        MockResponse(
                            500,
                            headersOf("Content-Type", "application/json"),
                            """{"code":"MOCK_FAILED","message":"The mock failed","status":500}""",
                        )
                    }
            }
        server.start()
        baseUrl = server.url("/v1").toString()
    }

    /** A client against this mock: a test key, no waiting between retries. */
    fun client(configure: QrdxClient.Builder.() -> Unit = {}): QrdxClient =
        QrdxClient
            .builder()
            .apiKey(TEST_KEY)
            .baseUrl(baseUrl)
            .apply {
                environment = { null }
                sleep = { }
            }.apply(configure)
            .build()

    /** The next request is answered with [status], [body] (JSON) and [headers] instead of the example. */
    fun respond(
        status: Int,
        body: String? = null,
        headers: Map<String, String> = emptyMap(),
    ) {
        queue.add { _ ->
            MockResponse
                .Builder()
                .code(status)
                .apply {
                    if (body != null) {
                        body(body)
                        setHeader("Content-Type", "application/json")
                    }
                    for ((name, value) in headers) setHeader(name, value)
                }.build()
        }
    }

    /** The next request is answered by [answer]. */
    fun respond(answer: (RecordedRequest) -> MockResponse) {
        queue.add(answer)
    }

    fun assertClean() {
        check(problems.isEmpty()) { "The mock refused requests:\n" + problems.joinToString("\n") }
    }

    override fun close() {
        server.close()
    }

    class Call(
        val operationId: String?,
        val request: RecordedRequest,
    ) {
        val authorization: String? get() = request.headers["Authorization"]
        val body: String get() = request.body?.utf8() ?: ""

        fun query(name: String): String? = request.url.queryParameter(name)
    }

    private fun handle(request: RecordedRequest): MockResponse {
        val path = request.url.encodedPath.removePrefix("/v1")
        val match = Spec.route(request.method, path)
        calls.add(Call(match?.operation?.id, request))
        if (match == null) {
            problems.add("${request.requestLine}: no operation in openapi.json")
            return MockResponse(
                404,
                headersOf("Content-Type", "application/json"),
                """{"code":"NOT_FOUND","message":"No such operation","status":404}""",
            )
        }
        val found = check(match, request)
        problems.addAll(found.map { "${match.operation.id}: $it" })
        val queued = queue.poll()
        return queued?.invoke(request) ?: example(match.operation, request)
    }

    private fun check(
        match: Spec.Match,
        request: RecordedRequest,
    ): List<String> {
        val found = mutableListOf<String>()
        val operation = match.operation
        // Path parameters
        for ((name, raw) in match.pathValues) {
            val value = URLDecoder.decode(raw, Charsets.UTF_8)
            if (value.isEmpty()) found.add("path parameter $name is empty")
            operation.parameter("path", name)?.let { found += Spec.validateParameter(it, value) }
        }
        // Query parameters
        val url = request.url
        for (name in url.queryParameterNames) {
            val values = url.queryParameterValues(name)
            val declared = operation.parameter("query", name)
            when {
                declared == null -> found.add("query parameter $name isn't in openapi.json")
                values.size > 1 -> found.add("query parameter $name sent ${values.size} times")
                else -> found += Spec.validateParameter(declared, values.single() ?: "").map { "query $name: $it" }
            }
        }
        for (parameter in operation.parameters.filter { it.where == "query" && it.required }) {
            if (url.queryParameter(parameter.name) ==
                null
            ) {
                found.add("required query parameter ${parameter.name} missing")
            }
        }
        // GET /qr's style is a Style as JSON
        if (operation.id == "getQrImage") {
            url.queryParameter("style")?.let { style ->
                found += Spec.validate("/components/schemas/Style", style).map { "style: $it" }
            }
        }
        // Header parameters
        for (parameter in operation.parameters.filter { it.where == "header" }) {
            val value = request.headers[parameter.name]
            if (value == null) {
                if (parameter.required) found.add("required header ${parameter.name} missing")
            } else {
                found += Spec.validateParameter(parameter, value).map { "header ${parameter.name}: $it" }
            }
        }
        // The key
        val authorization = request.headers["Authorization"]
        if (authorization != null &&
            !authorization.matches(Regex("Bearer \\S+"))
        ) {
            found.add("Authorization isn't a bearer key: $authorization")
        }
        when {
            // Its description: a logo uploaded to the workspace needs the key
            operation.id == "getQrImage" && url.queryParameter("logoFileId") != null -> {
                if (authorization == null) found.add("logoFileId needs the workspace's key")
            }

            operation.security.isEmpty() -> {
                if (authorization != null) found.add("sent a key to an operation without security")
            }

            operation.security.none { it.isEmpty() } -> {
                if (authorization == null) found.add("no key, and the operation needs one")
            }
        }
        if (request.headers["User-Agent"]?.startsWith("qrdx-jvm/") !=
            true
        ) {
            found.add("User-Agent isn't qrdx-jvm's: ${request.headers["User-Agent"]}")
        }
        // The body
        val body = request.body?.utf8() ?: ""
        val bodySchema = operation.bodySchemaPointer
        if (bodySchema == null) {
            if (body.isNotEmpty()) found.add("sent a body, and the operation takes none")
        } else if (body.isEmpty()) {
            if (operation.bodyRequired) found.add("no body, and the operation needs one")
        } else {
            val type = request.headers["Content-Type"] ?: ""
            if (!type.startsWith("application/json")) found.add("body sent as $type, not application/json")
            found += Spec.validate(bodySchema, body).map { "body: $it" }
        }
        return found
    }

    private fun example(
        operation: Spec.Operation,
        request: RecordedRequest,
    ): MockResponse {
        val (status, response) = operation.success
        val content = response["content"] as? JsonObject ?: return MockResponse(status.toInt(), headersOf(), "")
        if ("application/json" in content.keys &&
            (operation.id != "createArt" || request.url.queryParameter("format") != "png")
        ) {
            val media = content.getValue("application/json").jsonObject
            val examples = media["examples"] as? JsonObject
            val chosen =
                when {
                    examples == null -> {
                        media["example"]
                    }

                    // A list create answers with the list example; Prefer:
                    // return=minimal with a CodeSummary one (named …Minimal)
                    operation.id == "createCodes" -> {
                        val list =
                            request.body
                                ?.utf8()
                                ?.trimStart()
                                ?.startsWith("[") == true
                        val minimal = request.headers["Prefer"]?.contains("return=minimal") == true
                        examples[(if (list) "several" else "one") + (if (minimal) "Minimal" else "")]
                            ?.jsonObject
                            ?.get("value")
                    }

                    operation.id == "getHookSamples" -> {
                        (
                            examples[
                                request.url.queryParameter(
                                    "event",
                                ) ?: "",
                            ] ?: examples.values.first()
                        ).jsonObject["value"]
                    }

                    else -> {
                        examples.values.first().jsonObject["value"]
                    }
                } ?: error("${operation.id}: no example for $status")
            return MockResponse(status.toInt(), headersOf("Content-Type", "application/json"), chosen.toString())
        }
        // Images: the content type the format asks for; the SVG example, or a few bytes
        // GET /qr's format is the file type; the barcode calls' format is the
        // symbology and type the file type
        val format =
            if (operation.id == "getQrImage") {
                request.url.queryParameter("format")
            } else {
                request.url.queryParameter("type") ?: requestBodyField(request, "type")
            } ?: "svg"
        val type =
            when (operation.id) {
                "createArt" -> "image/png"
                else -> IMAGE_TYPES[format] ?: "application/octet-stream"
            }
        if (type !in content.keys) problems.add("${operation.id}: answers no $type")
        val svg = (content["image/svg+xml"] as? JsonObject)?.get("example")?.jsonPrimitive?.content
        val body = if (type == "image/svg+xml" && svg != null) svg else "image bytes: $format"
        return MockResponse(status.toInt(), headersOf("Content-Type", type), body)
    }

    private fun requestBodyField(
        request: RecordedRequest,
        field: String,
    ): String? {
        val body = request.body?.utf8()?.takeIf { it.isNotEmpty() } ?: return null
        return (Json.parseToJsonElement(body) as? JsonObject)?.get(field)?.jsonPrimitive?.contentOrNull
    }

    companion object {
        const val TEST_KEY = "qrdx_test_key"

        val IMAGE_TYPES =
            mapOf(
                "svg" to "image/svg+xml",
                "png" to "image/png",
                "webp" to "image/webp",
                "gif" to "image/gif",
                "bmp" to "image/bmp",
                "ico" to "image/vnd.microsoft.icon",
                "tiff" to "image/tiff",
                "tiff-cmyk" to "image/tiff",
                "eps" to "application/postscript",
                "jpg" to "image/jpeg",
                "avif" to "image/avif",
                "pdf" to "application/pdf",
            )
    }
}

/** apps/app/public/openapi.json, read once, with a JSON Schema validator over it. */
object Spec {
    private const val IRI = "https://openapi.qrdx.test/openapi.json"

    val file: File =
        File(
            System.getProperty("qrdx.openapi")
                ?: error("Run the tests through Gradle, which sets qrdx.openapi to apps/app/public/openapi.json"),
        )
    val text: String = file.readText()
    val document: JsonObject = Json.parseToJsonElement(text).jsonObject

    private val registry: SchemaRegistry =
        SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12) { it.schemas(mapOf(IRI to text)) }
    private val schemas = ConcurrentHashMap<String, Schema>()

    class Parameter(
        val name: String,
        val where: String,
        val required: Boolean,
        val schema: JsonObject,
        val pointer: String,
    )

    class Operation(
        val id: String,
        val method: String,
        val path: String,
        val json: JsonObject,
    ) {
        val pointer: String = "/paths/${escape(path)}/${method.lowercase()}"
        val parameters: List<Parameter> =
            (json["parameters"] as? JsonArray).orEmpty().mapIndexed { index, element ->
                val (parameter, at) = resolve(element.jsonObject, "$pointer/parameters/$index")
                Parameter(
                    parameter.getValue("name").jsonPrimitive.content,
                    parameter.getValue("in").jsonPrimitive.content,
                    parameter["required"]?.jsonPrimitive?.content == "true",
                    parameter.getValue("schema").jsonObject,
                    "$at/schema",
                )
            }
        val security: List<JsonObject> =
            (json["security"] as? JsonArray)?.map { it.jsonObject } ?: error("$id has no security")
        private val body = json["requestBody"] as? JsonObject
        val bodyRequired: Boolean = body?.get("required")?.jsonPrimitive?.content == "true"
        val bodySchemaPointer: String? =
            if (body?.get("content")?.jsonObject?.containsKey("application/json") == true) {
                "$pointer/requestBody/content/${escape("application/json")}/schema"
            } else {
                null
            }

        /** The lowest 2xx response. */
        val success: Pair<String, JsonObject> =
            json
                .getValue("responses")
                .jsonObject.entries
                .filter { it.key.startsWith("2") }
                .minBy { it.key }
                .let { it.key to resolve(it.value.jsonObject, "").first }

        fun parameter(
            where: String,
            name: String,
        ): Parameter? = parameters.firstOrNull { it.where == where && it.name == name }
    }

    class Match(
        val operation: Operation,
        val pathValues: Map<String, String>,
    )

    val operations: List<Operation> =
        document.getValue("paths").jsonObject.flatMap { (path, item) ->
            item.jsonObject.mapNotNull { (method, json) ->
                (json as? JsonObject)
                    ?.get(
                        "operationId",
                    )?.jsonPrimitive
                    ?.content
                    ?.let { Operation(it, method.uppercase(), path, json) }
            }
        }

    private val routes =
        operations
            .map { operation ->
                val names = Regex("\\{([^}]+)}").findAll(operation.path).map { it.groupValues[1] }.toList()
                val pattern = Regex("^" + operation.path.replace(Regex("\\{[^}]+}"), "([^/]+)") + "$")
                Triple(operation, names, pattern)
            }
            // A path without parameters (/hooks/sample) before one with them (/hooks/{id})
            .sortedBy { it.second.size }

    fun route(
        method: String,
        path: String,
    ): Match? =
        routes.firstNotNullOfOrNull { (operation, names, pattern) ->
            if (operation.method != method) return@firstNotNullOfOrNull null
            pattern.matchEntire(path)?.let { result -> Match(operation, names.zip(result.groupValues.drop(1)).toMap()) }
        }

    fun operation(id: String): Operation = operations.first { it.id == id }

    /** Problems with [json] against the schema at [pointer] in the document (empty when it's valid). */
    fun validate(
        pointer: String,
        json: String,
    ): List<String> {
        val schema = schemas.getOrPut(pointer) { registry.getSchema(SchemaLocation.of("$IRI#${uriPointer(pointer)}")) }
        return try {
            schema.validate(json, InputFormat.JSON).map { it.toString() }
        } catch (error: RuntimeException) {
            listOf("not JSON: ${error.message}")
        }
    }

    /** A parameter's value as its schema types it, checked against that schema. */
    fun validateParameter(
        parameter: Parameter,
        value: String,
    ): List<String> {
        val typed: JsonElement =
            when (parameter.schema["type"]?.jsonPrimitive?.contentOrNull) {
                "integer" -> {
                    value.toLongOrNull()?.let(::JsonPrimitive) ?: JsonPrimitive(value)
                }

                "number" -> {
                    value.toDoubleOrNull()?.let(::JsonPrimitive) ?: JsonPrimitive(value)
                }

                "boolean" -> {
                    when (value) {
                        "true" -> JsonPrimitive(true)
                        "false" -> JsonPrimitive(false)
                        else -> JsonPrimitive(value)
                    }
                }

                else -> {
                    JsonPrimitive(value)
                }
            }
        return validate(parameter.pointer, typed.toString())
    }

    /** [element] with a `$ref` followed, and the pointer it came from. */
    fun resolve(
        element: JsonObject,
        pointer: String,
    ): Pair<JsonObject, String> {
        val ref = element["\$ref"]?.jsonPrimitive?.content ?: return element to pointer
        val target = ref.removePrefix("#")
        return at(target).jsonObject to target
    }

    fun at(pointer: String): JsonElement =
        pointer
            .split("/")
            .drop(1)
            .fold(document as JsonElement) { node, token ->
                val key = token.replace("~1", "/").replace("~0", "~")
                when (node) {
                    is JsonObject -> node.getValue(key)
                    is JsonArray -> node[key.toInt()]
                    else -> JsonNull
                }
            }

    /** A JSON pointer token for [key]. */
    fun escape(key: String): String = key.replace("~", "~0").replace("/", "~1")

    // Braces and the like aren't allowed in a URI fragment
    private fun uriPointer(pointer: String): String =
        pointer.split("/").joinToString("/") { token ->
            URLEncoder.encode(token, Charsets.UTF_8).replace("+", "%20").replace("%7E", "~")
        }

    /** Every JSON response example: operation id, status, example name, schema pointer, example. */
    fun responseExamples(): List<Example> =
        operations.flatMap { operation ->
            operation.json.getValue("responses").jsonObject.flatMap { (status, raw) ->
                val (response, at) = resolve(raw.jsonObject, "${operation.pointer}/responses/$status")
                val media =
                    (response["content"] as? JsonObject)?.get("application/json") as? JsonObject
                        ?: return@flatMap emptyList()
                val schema = "$at/content/${escape("application/json")}/schema"
                val named =
                    (media["examples"] as? JsonObject).orEmpty().map { (name, example) ->
                        name to
                            example.jsonObject.getValue("value")
                    }
                val single = media["example"]?.let { listOf("example" to it) }.orEmpty()
                (named + single).map { (name, value) -> Example(operation, status, name, schema, value) }
            }
        }

    /** Every JSON request example. */
    fun requestExamples(): List<Example> =
        operations.flatMap { operation ->
            val pointer = operation.bodySchemaPointer ?: return@flatMap emptyList()
            val media =
                operation.json
                    .getValue(
                        "requestBody",
                    ).jsonObject
                    .getValue("content")
                    .jsonObject
                    .getValue("application/json")
                    .jsonObject
            val named =
                (media["examples"] as? JsonObject).orEmpty().map { (name, example) ->
                    name to
                        example.jsonObject.getValue("value")
                }
            val single = media["example"]?.let { listOf("example" to it) }.orEmpty()
            (named + single).map { (name, value) -> Example(operation, "request", name, pointer, value) }
        }

    class Example(
        val operation: Operation,
        val status: String,
        val name: String,
        val schemaPointer: String,
        val value: JsonElement,
    ) {
        override fun toString(): String = "${operation.id} $status $name"
    }

    /** The success example of [operationId] (the first, or the one named [name]). */
    fun example(
        operationId: String,
        name: String? = null,
    ): JsonElement {
        val examples = responseExamples().filter { it.operation.id == operationId && it.status.startsWith("2") }
        return (if (name == null) examples.first() else examples.first { it.name == name }).value
    }

    /** The schema object at [pointer]. */
    fun schemaAt(pointer: String): JsonObject = at(pointer).jsonObject
}
