# Changelog

## Unreleased

- `Qrdx::LinkPreview` and `Code#link_preview`: the card chat and social apps show when a code's short link is shared (`title`, `description`, `image`). `codes.create(link_preview:)`, `create_many` rows and `codes.update(link_preview:)` take a `LinkPreview` or a Hash; `nil` in an update removes it.

## 0.0.1

The first version, not yet published.

- `Qrdx::Client` covers the 30 operations of the QRdx REST API, with keyword arguments, frozen `Data` answers that keep the API's hash, lazy `Enumerator`s over lists, one error class per status, and retries.
- `client.render`, `barcodes.render`, `barcodes.image` and `art.create_png` return images as bytes with their content type (`Qrdx::Image`).
- `codes.create_many_minimal` sends `Prefer: return=minimal` and returns a `Qrdx::CodeSummary` per code, the 9 fields the API sends then. `codes.create` and `codes.create_many` have no `minimal:` argument: they always return full codes.
- `Qrdx::Webhook` checks `X-QRdx-Signature`.
- RBS signatures in `sig/`, checked with Steep.
- Standard library only; Ruby 3.3 or later.
