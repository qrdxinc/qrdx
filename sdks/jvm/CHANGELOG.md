# Changelog

## Unreleased

- `ScanRange.MONTHS_6` (`6m`), six calendar months: all of the Free plan's scan history.
- `Code.linkPreview`, `CodeInput.linkPreview` and `CodeUpdate.Builder.linkPreview`: the card chat and social apps show when a code's short link is shared (`LinkPreview`: title, description, image). Null in an update removes it.

## 0.0.1

The first version, not yet on Maven Central.

- `QrdxClient` covers the 30 operations of the QRdx REST API from Java and Kotlin, with immutable answers, parameter classes with builders, `Pager` over lists (`Iterable`, `stream()`, `asSequence()`), an exception class per error status, and retries.
- `render`, `barcodes().render`, `barcodes().renderPost`, `barcodes().image` and `art().createPng` return images as bytes with their content type.
- `codes().createManyMinimal` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then. `codes().create` and `codes().createMany` have no `minimal` parameter: they always return full codes.
- `Webhooks` checks `X-QRdx-Signature`.
- Java 17 or later; Android minSdk 21, tested in a release (R8) build on an Android 11 (API 30) emulator. Depends on OkHttp 5.3.2 and kotlinx.serialization.
