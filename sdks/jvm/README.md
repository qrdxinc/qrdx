# dev.qrdx:qrdx

The [QRdx](https://qrdx.dev) REST API for Java and Kotlin: dynamic QR codes, their scans and path aliases, conversions, REST hooks, saved themes and barcodes, the community library, AI QR art, and QR code and barcode images drawn by the API. It covers all 32 operations of the [API](https://qrdx.dev/docs/developers/rest-api) and checks webhook signatures.

Gradle (Kotlin DSL):

```kotlin
dependencies {
    implementation("dev.qrdx:qrdx:0.0.1")
}
```

Gradle (Groovy DSL):

```groovy
dependencies {
    implementation 'dev.qrdx:qrdx:0.0.1'
}
```

Maven:

```xml
<dependency>
  <groupId>dev.qrdx</groupId>
  <artifactId>qrdx</artifactId>
  <version>0.0.1</version>
</dependency>
```

Java 17 or later. Kotlin callers need Kotlin 2.3 or later. The library draws nothing itself: every image comes from the API (`GET /qr`).

On Android its floor is minSdk 21, the floor of OkHttp 5 and kotlinx.serialization. It was tested in a release build (R8, no keep rules) on an Android 11 (API 30) emulator, not on an older device. The `Duration` overloads need API 26 or core library desugaring, and `Pager.stream()` needs API 24. With Android Gradle plugin 8.13, D8 warns that it can't rewrite the Kotlin metadata of the Kotlin 2.4 standard library and kotlinx.serialization; the app builds and runs.

It is written in Kotlin and depends on [OkHttp](https://square.github.io/okhttp/) 5.3.2 and [kotlinx.serialization](https://github.com/Kotlin/kotlinx.serialization) (JSON), which bring the Kotlin standard library and Okio with them. Later OkHttp releases ask Android apps to compile against API 36 (5.4) or 37 (5.5); an app that already uses one gets it, since Gradle picks the newer version.

## The client

Java:

```java
import dev.qrdx.*;

QrdxClient client = QrdxClient.builder().build(); // reads QRDX_API_KEY

Code code = client.codes().create(
    CodeInput.builder("https://example.com/menu")
        .title("Menu")
        .style(Style.builder().bodyPattern("rounded").fgColor(Paint.color("#1d4ed8")).build())
        .build());
System.out.println(code.getShortLink()); // what the QR code encodes
```

Kotlin:

```kotlin
import dev.qrdx.*

val client = QrdxClient() // reads QRDX_API_KEY

val code = client.codes.create(
    CodeInput(
        "https://example.com/menu",
        title = "Menu",
        style = Style { bodyPattern("rounded"); fgColor(Paint.Color("#1d4ed8")) },
    ),
)
println(code.shortLink)
```

The builder (`QrdxClient.builder()`, or `QrdxClient { … }` in Kotlin) takes `apiKey` (else `QRDX_API_KEY`; an empty string means none), `baseUrl` (else `QRDX_BASE_URL`, else `https://api.qrdx.dev/v1`), `maxRetries` (2), `maxRetryWait` (60 seconds), `timeout` (60 seconds), `httpClient` (your own `OkHttpClient`) and `header`. A client is thread-safe: make one and share it. `close()` lets go of its threads and connections.

The services follow the API's tags. Java calls `client.codes()`, Kotlin reads `client.codes`:

| | |
| --- | --- |
| `codes` | `list`, `iterate`, `create`, `createMany`, `createManyMinimal`, `get`, `update`, `delete`, `scans`, `scanEvents`, `health` |
| `aliases` | `list`, `add`, `delete` |
| `conversions` | `create` |
| `hooks` | `list`, `create`, `get`, `delete`, `samples` |
| `themes` | `list`, `get` |
| `barcodes` | `render`, `renderPost`, `list`, `iterate`, `create`, `get`, `update`, `delete`, `image` |
| `community` | `list`, `iterate`, `get` |
| `art` | `create`, `createPng` |
| the client | `render`, `me` |

`codes().createManyMinimal(inputs)` sends `Prefer: return=minimal` and returns a `CodeSummary` per code: `id`, `slug`, `shortLink`, `defaultShortLink`, `nfcLink`, `destinationUrl`, `title`, `status` and `createdAt`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `codes().get` returns a code in full.

Every method blocks until the API answers. Call them off the main thread: from an `Executor` or `CompletableFuture.supplyAsync` in Java, inside `withContext(Dispatchers.IO)` in Kotlin.

### Parameters and models

Calls take parameter classes. Kotlin builds them with named arguments (`CodeListParams(status = CodeStatus.ALL, limit = 50)`), Java with builders (`CodeListParams.builder().status(CodeStatus.ALL).limit(50).build()`). Updates send only what you set, and null clears a field where the API allows it:

```java
client.codes().update(id, CodeUpdate.builder().destinationUrl("https://example.com/new").title(null).build());
```

```kotlin
client.codes.update(id, CodeUpdate { destinationUrl("https://example.com/new"); title(null) })
```

The answers are immutable classes. A field the API may leave out or send as null is nullable: a `?` type in Kotlin, a `@Nullable` getter in Java (the compiler writes JetBrains' annotations, which IDEs and null checkers read). Times are the API's ISO 8601 strings (`Instant.parse(code.getCreatedAt())`). Values from a fixed list (a status, an event name, a barcode format) are strings, so a value the API adds later doesn't break an older client; `CodeStatus`, `HookEvent`, `BarcodeFormat`, `ImageFormat` and the other constants name today's values.

### Styles and colours

`Style` is a design as the API stores it. It keeps every property it was given, including ones this version has no getter for, so a theme's style passed to `codes().create(…)` arrives unchanged. `style.get("anyProperty")` reads any property as plain values; `Style.builder().set("anyProperty", value)` sets one.

A colour is a `Paint`: `Paint.Color("#0f172a")` (Kotlin) or `Paint.color("#0f172a")` (Java), `Paint.Solid`, `Paint.LinearGradient`, `Paint.RadialGradient`, `Paint.AngularGradient`, `Paint.ImageFill` and `Paint.Palette`. Read from the API, a paint comes back as the same types; one this version doesn't know is a `Paint.Unknown` and is sent back as it came.

## Errors

Every exception is a `QrdxException`, and every one is unchecked. The API's errors are `ApiException`s with the `status`, the API's stable `code` (such as `VALIDATION_ERROR`), the `errorMessage`, the whole `body` as plain values, the response `headers` and `retryAfterSeconds` (or `retryAfter`, a `Duration`). Each status has its own class:

| Status | Class |
| --- | --- |
| 400 | `BadRequestException` |
| 401 | `AuthenticationException` |
| 402 | `PaymentRequiredException` |
| 403 | `PermissionDeniedException` |
| 404 | `NotFoundException` |
| 409 | `ConflictException` |
| 413 | `PayloadTooLargeException` |
| 415 | `UnsupportedMediaTypeException` |
| 422 | `UnprocessableEntityException` |
| 429 | `RateLimitException` |
| 5xx | `InternalServerException` |

A call that needs a key throws `MissingApiKeyException` before sending anything when the client has none. A request that got no answer throws `ConnectionException`, with the `IOException` as its cause.

Retries: a 429 is retried after its `Retry-After`, unless that's longer than `maxRetryWait`, when the `RateLimitException` comes at once. A 5xx or a dropped connection is retried only where repeating is safe: reads, updates, deletes, `codes().create`, `createMany` and `createManyMinimal` (each call sends an `Idempotency-Key`), `aliases().add`, `conversions().create` with an `id`, `barcodes().renderPost` and `art`. OkHttp's own retry after a connection failure is turned off, so a call that could create something twice is never sent twice.

## Lists

`list` returns one page (`limit` and `offset`); `iterate` returns a `Pager`, which fetches pages as you go:

```java
for (Code code : client.codes().iterate(CodeListParams.builder().status(CodeStatus.ALL).build())) {
    System.out.println(code.getSlug() + " " + code.getScanCount());
}
long count = client.codes().iterate().stream().count();
```

```kotlin
client.codes.iterate().asSequence()
    .filter { it.scanCount > 100 }
    .take(10)
    .forEach { println(it.slug) }
```

`codes().scanEvents(id, ScanRange.DAYS_30)` walks a code's individual scans, newest first.

## Images

`render` draws a QR code through `GET /qr` and returns an `Image`: its bytes and their content type. It sends no API key (the API limits renders by IP address) unless you pass a `logoFileId`.

```kotlin
val image = client.render(
    "https://example.com",
    RenderParams(
        style = Style { cornerEyePattern("leaf"); cornerEyeDotPattern("leaf") },
        format = ImageFormat.PNG,
        size = 1024,
        frame = "banner-bottom",
        frameText = "Scan me",
    ),
)
image.save(File("code.png"))
```

Properties the style leaves out take the engine's defaults (circle dots, gear eyes, circle centres, margin 0, level Q), the look QRdx's own libraries draw; `engineDefaults = false` leaves them to `GET /qr`'s own (square shapes, margin 4). With `item` (a community frame or theme), the item's design shows instead.

`barcodes().render` and `renderPost` draw barcodes the same way, and `art().createPng` returns AI art as PNG bytes.

## Webhooks

`Webhooks` checks the `X-QRdx-Signature` header of a delivery, as QRdx's own check reads it. Pass the raw body, before any JSON parsing:

```java
byte[] body = request.getInputStream().readAllBytes();
try {
    WebhookEvent event = Webhooks.constructEvent(body, request.getHeader(Webhooks.SIGNATURE_HEADER), secret);
    System.out.println(event.getType() + " " + event.getId());
    response.setStatus(204);
} catch (InvalidSignatureException error) {
    response.sendError(400, error.getMessage());
}
```

`Webhooks.verify` throws `InvalidSignatureException` or returns; `isValid` returns a boolean; both take a tolerance (five minutes by default). `Webhooks.sign` makes a header for your own tests.

## Development

```bash
cd sdks/jvm
./gradlew check            # tests, ktlint and google-java-format
./gradlew spotlessApply    # formats
./gradlew publishToMavenLocal
```

The tests never call the live API: they run against a mock built from `apps/app/public/openapi.json`, which answers with the document's examples and checks every request against its schemas, so they run inside the [qrdx repository](https://github.com/qrdxinc/qrdx). The webhook cases in `src/test/resources/webhook-cases.json` come from the server's own check: after a change to `apps/app/lib/events/signature.ts`, run `node --experimental-strip-types sdks/jvm/scripts/webhook-cases.ts` from the repository root.

Releases are tagged `jvm-vX.Y.Z`, matching `version` in `gradle.properties` and `QrdxClient.VERSION`.

MIT licensed (`LICENSE`).
