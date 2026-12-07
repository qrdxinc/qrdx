package dev.qrdx

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

/** The mock refuses what the document doesn't allow, and allows what it shows. */
class MockApiTest {
    private val mock = MockApi()
    private val http = OkHttpClient()

    @AfterEach
    fun close() {
        mock.close()
    }

    private fun send(
        method: String,
        path: String,
        body: String? = null,
        key: Boolean = true,
        headers: Map<String, String> = emptyMap(),
    ): List<String> {
        mock.problems.clear()
        val builder =
            Request
                .Builder()
                .url(mock.baseUrl + path)
                .header("User-Agent", "qrdx-jvm/test")
                .method(method, body?.toRequestBody("application/json".toMediaType()))
        if (key) builder.header("Authorization", "Bearer qrdx_test_key")
        for ((name, value) in headers) builder.header(name, value)
        http.newCall(builder.build()).execute().close()
        return mock.problems.toList()
    }

    @Test
    fun `refuses requests the document doesn't allow`() {
        val refused =
            mapOf(
                "an unknown operation" to send("GET", "/nothing"),
                "an unknown query parameter" to send("GET", "/codes?colour=red"),
                "a query parameter out of range" to send("GET", "/codes?limit=500"),
                "a query parameter of the wrong type" to send("GET", "/codes?limit=ten"),
                "a value outside an enum" to send("GET", "/codes?status=deleted"),
                "a repeated query parameter" to send("GET", "/codes?q=a&q=b"),
                "a missing required parameter" to send("GET", "/hooks/sample"),
                "no key where one is needed" to send("GET", "/codes", key = false),
                "a key where none is wanted" to send("GET", "/qr?data=x"),
                "an uploaded logo without the key" to
                    send("GET", "/qr?data=x&logoFileId=abcdefghij0123456789", key = false),
                "a style that isn't a Style" to
                    send("GET", "/qr?data=x&style=%7B%22bodyPattern%22%3A%22blob%22%7D", key = false),
                "a body missing a required field" to
                    send("POST", "/codes", """{"title":"no destination"}""", headers = mapOf("Idempotency-Key" to "k")),
                "a body field of the wrong type" to send("PATCH", "/codes/abc", """{"archived":"yes"}"""),
                "a body on an operation without one" to send("DELETE", "/codes/abc", "{}"),
                "a header that breaks its pattern" to
                    send(
                        "POST",
                        "/codes",
                        """{"destinationUrl":"https://example.com"}""",
                        headers =
                            mapOf("Idempotency-Key" to "has space"),
                    ),
                "a header outside its enum" to
                    send(
                        "POST",
                        "/codes",
                        """{"destinationUrl":"https://example.com"}""",
                        headers =
                            mapOf("Prefer" to "return=all"),
                    ),
                "a body that isn't JSON" to send("POST", "/hooks", "target_url=x"),
                "a conversion name with a symbol" to send("POST", "/conversions", """{"sid":"s","name":"buy!"}"""),
            )
        for ((what, problems) in refused) assertTrue(problems.isNotEmpty(), "the mock let through $what")
    }

    @Test
    fun `allows a Unicode conversion name, as the API's pattern does`() {
        assertEquals(emptyList<String>(), send("POST", "/conversions", """{"sid":"s","name":"Bestellung Größe 2"}"""))
    }

    @TestFactory
    fun `every request example in the document passes`(): List<DynamicTest> =
        Spec.requestExamples().map { example ->
            DynamicTest.dynamicTest(example.toString()) {
                assertEquals(emptyList<String>(), Spec.validate(example.schemaPointer, example.value.toString()))
            }
        }

    @TestFactory
    fun `every response example matches its own schema`(): List<DynamicTest> =
        Spec.responseExamples().map { example ->
            DynamicTest.dynamicTest(example.toString()) {
                assertEquals(emptyList<String>(), Spec.validate(example.schemaPointer, example.value.toString()))
            }
        }

    @Test
    fun `the document has the examples the tests lean on`() {
        assertTrue(Spec.requestExamples().size >= 10, "${Spec.requestExamples().size} request examples")
        assertTrue(Spec.responseExamples().size >= 100, "${Spec.responseExamples().size} response examples")
    }
}
