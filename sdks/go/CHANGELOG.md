# Changelog

## 0.0.1

The first version, not yet tagged.

- `qrdx.NewClient` covers the 30 operations of the QRdx REST API, with typed requests and answers, iterators over lists, typed errors with `errors.Is` sentinels, and retries.
- `Client.Render`, `Barcodes.Render`, `Barcodes.RenderPost`, `Barcodes.Image` and `Art.CreatePNG` return images as bytes with their content type.
- `qrdx.dev/go/webhook` checks `X-QRdx-Signature`.
- Standard library only; Go 1.26 or later.
