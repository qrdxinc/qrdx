# Changelog

## Unreleased

- `ScanRange.Last6Months` (`6m`): all of the Free plan's scan history.
- `LinkPreview`, `Code.LinkPreview`, `CodeInput.LinkPreview` and `CodeUpdate.LinkPreview` (an `Omittable<LinkPreview?>`; `null` removes it): the card chat and social apps show when a code's short link is shared.
- System.Text.Json, Microsoft.Bcl.AsyncInterfaces and Microsoft.Bcl.TimeProvider 10.0.16 (netstandard2.0): 10.0.15 has two high-severity advisories, GHSA-jhxf-6qff-p2jg and GHSA-mr7c-36pq-2g89.
- Tests: JsonSchema.Net 9.7.2, whose chain takes System.Text.Json 11.0.1 on .NET Framework (9.7.1 took 11.0.0, which has the same advisories).

## 0.0.1

The first release: a client for the QRdx REST API.

- All 30 operations of the API (`apps/app/public/openapi.json`): codes and their scans, path aliases, conversions, hooks, themes, barcodes (drawn and saved), community items, AI art, the profile and `GET /qr` renders.
- `QrdxClient` with `QrdxClientOptions`: API key from the options or `QRDX_API_KEY`, base URL, retries, retry-wait cap, per-attempt timeout, your own `HttpClient`.
- Typed records for every answer; paints, frames and the API's enumerations as types; `Omittable<T>` for update fields that can be cleared.
- Errors: `QrdxApiException` and one type per status, `MissingApiKeyException`, `QrdxConnectionException`, `QrdxDecodeException`.
- `Codes.CreateManyMinimalAsync` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then; `Code` extends `CodeSummary`.
- `IAsyncEnumerable<T>` paging for codes, barcodes, community items and scan events.
- `QrdxWebhook`: `Verify`, `TryVerify`, `ConstructEvent` and `Sign`, matching the server's signature check.
- Targets net10.0 (trimming- and AOT-safe, no dependencies; tested on .NET 10 and 11) and netstandard2.0 (tested on .NET Framework 4.8, and on .NET 10 and 11).
