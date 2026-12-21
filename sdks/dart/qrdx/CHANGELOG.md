## Unreleased

- `QrdxDynamicCode.linkPreview` and `QrdxCodeInput.linkPreview`: the card chat and social apps show when a code's short link is shared (`QrdxLinkPreview`: `title`, `description`, `image`). `updateCode` takes it as `{'linkPreview': preview.toJson()}`, or `null` to remove it.

## 0.0.1

First release.

- `QrdxCode` draws parity tier T1 of the QRdx engine in pure Dart: the symbol (a port of Project Nayuki's QR Code generator, with the engine's free level raise, `exactLevel` and `autoLevel`), all 25 body patterns, 22 eye frames and 22 eye centres, solid colours and linear and radial gradients, per-eye colours and shapes, `moduleScale`, the logo held to its error correction budget, `bgRadius` and `backdrop`. Output: the SVG, the drawing as a tree of `QrdxNode` elements, and the module matrix.
- Passes all 240 T1 cases of the conformance corpus of engine 0.0.69 (198 SVGs byte for byte, 42 matrix-only). Designs above T1 throw `UnsupportedLocallyException`.
- `QrdxClient`: all 30 operations of the QRdx REST API, with typed models, typed errors, retries on 429 and 5xx, pagination streams and `render` through `GET /qr`.
- `createCodesMinimal` sends `Prefer: return=minimal` and returns a `QrdxCodeSummary` per code, the 9 fields the API sends then; `QrdxDynamicCode` extends `QrdxCodeSummary`. `createCode` and `createCodes` have no `minimal` option: they always return full codes.
- `QrdxDynamicCode.domain` is the code's custom domain as a `QrdxCodeDomain` (`id`, `hostname`, `verified`), or null.
- `verifyWebhook` for `X-QRdx-Signature`.
