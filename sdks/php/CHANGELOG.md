# Changelog

## Unreleased

- `Model\LinkPreview` and `Code::$linkPreview`: the card chat and social apps show when a code's short link is shared (`title`, `description`, `image`). `codes->create(linkPreview: …)`, `createMany()` rows and `codes->update(linkPreview: …)` send it; `null` in an update removes it.

## 0.0.1

The first version, not yet on Packagist.

- `Qrdx\Client` covers the 30 operations of the QRdx REST API, with named arguments, readonly response objects, generators over lists, one exception class per status, and retries.
- `render()`, `barcodes->render()`, `barcodes->image()` and `art->createPng()` return images as bytes with their content type.
- `codes->createManyMinimal()` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then. `codes->create()` and `codes->createMany()` have no `minimal` argument: they always return full codes.
- `Qrdx\Webhook` checks `X-QRdx-Signature`.
- Any PSR-18 client, found by php-http/discovery when none is given; PHP 8.3 or later.
