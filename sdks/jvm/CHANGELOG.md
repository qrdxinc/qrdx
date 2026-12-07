# Changelog

## 0.0.1

The first version, not yet on Maven Central.

- `QrdxClient` covers the 30 operations of the QRdx REST API from Java and Kotlin, with immutable answers, parameter classes with builders, `Pager` over lists (`Iterable`, `stream()`, `asSequence()`), an exception class per error status, and retries.
- `render`, `barcodes().render`, `barcodes().renderPost`, `barcodes().image` and `art().createPng` return images as bytes with their content type.
- `Webhooks` checks `X-QRdx-Signature`.
- Java 17 or later; Android API 21 or later. Depends on OkHttp 5 and kotlinx.serialization.
