# The OpenAPI document and code generators

What `apps/app/public/openapi.json` (OpenAPI 3.1, 30 operations, served at `https://qrdx.dev/openapi.json`) needs before code generators make good API clients from it, for the SDKs that wrap the REST API. Checked on 6 December 2026 with the document as of this file's commit.

The document is generated: edit `apps/app/lib/openapi/` (or the route's zod schemas), then run `bun run --filter app openapi:generate`. `apps/app/tests/api/openapi.test.ts` fails while `openapi.json` is stale.

## What was run

| Check | Command | Result |
| --- | --- | --- |
| Spectral, default OpenAPI ruleset | `bun x @stoplight/spectral-cli@6 lint apps/app/public/openapi.json --ruleset <file with extends: ["spectral:oas"]>` | 6 errors, no warnings. All 6 are explained below; none is a mistake in the API |
| Python client | `uvx openapi-python-client generate --path apps/app/public/openapi.json --meta none` (version 0.30.0) | Before the fixes: no client ("Failed to parse OpenAPI document"). After: a client with all 30 operations and 242 models; every one of its 287 modules imports. 4 operations come without a parsed response body (below) |
| Mock server | `bun x @stoplight/prism-cli@5 mock apps/app/public/openapi.json -p 4517` | Serves every path from the document's examples: `GET /codes` is 401 without a key and 200 with `Authorization: Bearer <any value>`, `POST /codes` with the documented request example is 201, a body that doesn't validate gets a documented 4xx example, `GET /qr` answers `image/svg+xml` |

Prism is a usable mock server for SDK tests: no network, no real key, and it validates requests against the schemas.

## Fixed in this change

1. **Tuples.** zod writes a tuple as `prefixItems` plus `items: false`. openapi-python-client reads every schema as an object and refused the whole document over the four `items: false` in `FrameSpec` (a colour mix, a polygon's points, a dash pattern). Each of those tuples also has `maxItems` equal to its length, so `items: false` added nothing; the document builder now leaves it out there (`isClosedTuple` in `lib/openapi/document.ts`).
2. **One-value header.** `POST /codes` takes `Prefer: return=minimal`, written as `const`. openapi-python-client won't put a literal type in a header and skipped the whole operation. Parameters that take one value are now an `enum` of it (`constAsEnum`): the same rule, and the operation is generated.
3. **Named paints.** Every colour field of `Style` (and of the community items' styles) repeated the whole colour union inline, so generators made an anonymous type per field and per union member (`StyleFgColorType2`). The paints are now components: `ColorConfig`, `SolidColor`, `LinearGradient`, `RadialGradient`, `AngularGradient`, `PalettePaint`, `GradientStop` and `EyeColors`. openapi-python-client's models went from 477 to 242, and its anonymous `…Type<n>` models from 326 to 85. With every `$ref` expanded, the document's paths are identical to before apart from the components' descriptions.

## Left for the API SDK lanes

In order of how much they affect a generated client.

1. **Image responses.** `GET /qr`, `GET /barcode`, `POST /barcode` and `GET /barcodes/{id}/image` answer with one of several content types (SVG, PNG, WebP, GIF, BMP, ICO, TIFF, JPEG, AVIF, PDF, EPS), picked by `format`. openapi-python-client generates these operations but leaves the response body out ("Unsupported content_type"). Every SDK should hand-write its render helpers for them (return the bytes and the content type), as the plan's `GET /qr` helper does.
2. **Anonymous schemas that remain** (85 of openapi-python-client's models):
   - `CommunityItemDetail.style` (30 models) is `Style` extended with `logoIcon`, so it is written out in full instead of referencing `Style`. An `allOf` of `Style` and `{ logoIcon }` would reference it.
   - `FrameSpec`'s shapes (16) and labels (12) are unions of unnamed members (`rect`, `circle`, `ellipse`, `polygon`, `path`, `line` and `icon` shapes; `text` and `curved` labels). Naming them needs the engine to export the member schemas (`types/frame-spec.ts`), an engine change.
   - Smaller ones: `Style.frame` (built-in or custom frame, 3), `CreateCodes` 201 (one code or a list, 2), a few enums inside `ScanAnalytics`.
3. **A Unicode pattern.** `POST /conversions` validates `name` with `^[\p{L}\p{N} _.:/-]+$`. Spectral reports the document's own valid examples (`purchase`) as failing it (its validator compiles the pattern without Unicode support): those are 2 of the 6 errors. Python's `re` module has no `\p{…}` classes, so a Python SDK must not validate this field with `re` (the third-party `regex` module, or leaving the check to the server, both work). The pattern is right for the API and stays.
4. **Spectral's `array-items` rule** (the other 4 errors) asks every `type: array` for an `items`; the frame spec's tuples use `prefixItems`, which OpenAPI 3.1 allows. If an SDK's CI lints the document with Spectral, turn that rule off for these paths rather than loosen the tuples.
5. **No `webhooks` section.** Webhook payloads are the `WebhookEvent` schema, and the signature (`X-QRdx-Signature: t=…,v1=…`, HMAC-SHA256) is described in text. OpenAPI 3.1's top-level `webhooks` would let generators type each event. The signature check has to be written by hand in every SDK either way.
6. **Pagination** is `limit` and `offset` in the query and a `pagination` object next to `data` in list responses. Generators don't make iterators from that; SDKs write their own.
7. **Generated Python imports `httpx2`.** openapi-python-client 0.30 writes `import httpx2`, not `httpx`. A hand-tuned client can use either.

What is already in good shape for generators: every operation has a unique camelCase `operationId` and a tag (11 tags), auth is a bearer API key or OAuth2 (`AuthenticatedClient(token=…)` works for keys), the 40 shared error responses use one of two schemas (`Error`, or `OAuthCompatibleError` on the OAuth routes), the rate-limit headers are documented (`X-RateLimit-*`, `Retry-After`), and the only server is `https://api.qrdx.dev/v1`.
