# Changelog

## Unreleased

- `Range6Months` (`6m`), six calendar months: all of the Free plan's scan history.
- `Code.LinkPreview`, `CodeInput.LinkPreview` and `CodeUpdate.LinkPreview`: the card chat and social apps show when a code's short link is shared (`LinkPreview`: title, description, image). In an update, `Clear` removes it.

## 0.0.2

- `Codes.CreateManyMinimal` creates codes with `Prefer: return=minimal` and returns a `[]CodeSummary`: the 9 fields the API sends then (`ID`, `Slug`, `ShortLink`, `DefaultShortLink`, `NFCLink`, `DestinationURL`, `Title`, `Status`, `CreatedAt`).
- **Breaking:** `CreateOptions.Minimal` is removed. In 0.0.1, `Create` and `CreateMany` with `Minimal: true` returned `Code` values whose other fields were zero (`ScanCount` 0, `Frozen` false, a zero `UpdatedAt`, a nil `Style`), because a minimal answer has only those 9 fields. Use `CreateManyMinimal` for a batch, or `CreateMany` (or `Create`) for full codes.

## 0.0.1

The first version, tagged `sdks/go/v0.0.1` on 7 Dec 2026.

- `qrdx.NewClient` covers the 30 operations of the QRdx REST API, with typed requests and answers, iterators over lists, typed errors with `errors.Is` sentinels, and retries.
- `Client.Render`, `Barcodes.Render`, `Barcodes.RenderPost`, `Barcodes.Image` and `Art.CreatePNG` return images as bytes with their content type.
- `qrdx.dev/go/webhook` checks `X-QRdx-Signature`.
- Standard library only; Go 1.26 or later.
