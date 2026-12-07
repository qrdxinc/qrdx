# Changelog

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
