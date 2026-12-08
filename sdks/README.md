# QRdx SDKs

QRdx for languages other than JavaScript. An SDK here does one or both of two jobs:

- **Draws codes** on the device, with no network call, in QRdx's styles. A drawing SDK ports the engine (`packages/qrdx`) to its language and proves it draws the same codes by passing the [conformance corpus](conformance/README.md).
- **Talks to the REST API** (`https://api.qrdx.dev/v1`, described by `apps/app/public/openapi.json`): dynamic codes, scans, webhooks, and `GET /qr` for the styles the SDK doesn't draw.

The React Native package lives in `packages/react-native` instead, because it runs the TypeScript engine itself and builds with it, and the TypeScript API client in `packages/api`, a bun workspace like the other npm packages.

## Status

| SDK | Package | Draws | Status |
| --- | --- | --- | --- |
| Python | `qrdx` on PyPI | T1 (all 240 cases), then T2 | Published: 0.0.1 on PyPI, from `sdks/python` |
| Dart | `qrdx` on pub.dev | T1 (all 240 cases), then T2 | Published: 0.0.1 on pub.dev (publisher `qrdx.dev`), from `sdks/dart/qrdx` |
| Flutter | `qrdx_flutter` on pub.dev | T1 (all 240 cases), then T2 | Published: 0.0.2 on pub.dev (publisher `qrdx.dev`), from `sdks/dart/qrdx_flutter` |
| React Native | `@qrdx/react-native` on npm | Everything (runs the engine) | Published: 0.0.2 on npm, from `packages/react-native` |
| TypeScript API client | `@qrdx/api` on npm | API only | Published: 0.0.1 on npm, from `packages/api` |
| Go | `qrdx.dev/go` | API only | Published: v0.0.2 (tag `sdks/go/v0.0.2`), from `sdks/go` |
| PHP | `qrdx/qrdx` on Packagist | API only | Published: 0.0.1 on Packagist, from `sdks/php` through the read-only mirror `qrdxinc/qrdx-php` |
| Ruby | `qrdx` on RubyGems | API only | Published: 0.0.1 on RubyGems, from `sdks/ruby` |
| Java and Kotlin (JVM) | `dev.qrdx:qrdx` on Maven Central | API only | Published: 0.0.1 on Maven Central, from `sdks/jvm` |
| .NET | `Qrdx` on NuGet | API only | Published: 0.0.1 on NuGet, from `sdks/dotnet` |
| Swift (SwiftUI) | `Qrdx` (Swift Package Manager) | T1, then T2 | Planned |
| Kotlin (Jetpack Compose) | `dev.qrdx` on Maven Central | T1, then T2 | Planned |

Ten are published so far: the React Native package (`@qrdx/react-native` 0.0.2 on npm), the TypeScript API client (`@qrdx/api` 0.0.1 on npm), the Go client (`qrdx.dev/go` v0.0.2), the Dart and Flutter packages (`qrdx` 0.0.1 and `qrdx_flutter` 0.0.2 on pub.dev), the Python package (`qrdx` 0.0.1 on PyPI), the PHP package (`qrdx/qrdx` 0.0.1 on Packagist), the Ruby gem (`qrdx` 0.0.1 on RubyGems), the JVM library (`dev.qrdx:qrdx` 0.0.1 on Maven Central) and the .NET package (`Qrdx` 0.0.1 on NuGet). The conformance corpus in `sdks/conformance` is in this repository but not published; the rest are planned.

## Parity tiers

A drawing SDK draws in tiers. It claims a tier only when 100% of that tier's conformance cases pass in its CI, and its docs say which tier it draws. Designs that use anything above that tier go to `GET /qr` or are rejected, and the docs say so.

| Tier | Design props |
| --- | --- |
| **T1** | `size`, `margin`, `level`, `exactLevel`, `autoLevel`; `bgColor`, `fgColor`, `eyeColor` and `dotColor` as a colour string, `{ type: "solid" }`, a linear gradient or a radial gradient; `eyeColors`, `eyeGradient`; `bodyPattern`, `cornerEyePattern` and `cornerEyeDotPattern` (every value in the engine's `BODY_PATTERN`, `CORNER_EYE_PATTERNS` and `CORNER_EYE_DOT_PATTERNS`), `eyeShapes`; `moduleScale`; `imageSettings` (`src`, `width`, `height`, `excavate`, `x`, `y`, `padding`, `shape`, `plate`); `bgRadius`, `backdrop`; `shape: "square"` |
| **T2** | `frame`: the built-in styles (`FRAME_STYLES`), custom frame specs (`{ style: "custom", spec }`) and the official frames (`OFFICIAL_FRAMES`), which are frame specs; `shape: "circle"` and `"heart"`; `halo`; `shadow`; palette paints (`{ type: "palette" }`), angular gradients and image fills (`{ type: "image" }`) in any colour prop |
| **T3**, drawn by the API only | `finish` other than `"flat"`; `art`; a silhouette `shape` (`{ type: "silhouette", … }`); the retired eye shapes (`cornerEyePattern: "curly"`, `cornerEyeDotPattern: "diamond"`, `"star"` and `"banner"`). Also everything that isn't a design prop: the scan score, and EPS, TIFF, GIF, ICO, BMP and PDF export |

The engine's `qrPropsSchema` has every prop; `sdks/conformance/design.schema.json` is its JSON Schema, and `sdks/conformance/manifest.json` has the same tier lists. `isOGContext`, `customProps` and `customTemplate` only make sense in JavaScript and aren't part of a design.

## Rules for an SDK in this folder

- **Folder and names.** `sdks/<language>/`, outside the bun workspaces, with the package names in the table above. Flutter is `sdks/dart/qrdx_flutter` next to `sdks/dart/qrdx`.
- **Versions.** New packages start at 0.0.1 and stay 0.0.x until the owner calls 1.0, like the engine. Each SDK records the engine version of the corpus it passes (`engine.version` in `sdks/conformance/manifest.json`) in its README and its changelog.
- **Licence.** Each SDK folder has an MIT `LICENSE` (a copy of `packages/qrdx/LICENSE`) and is listed in the MIT paragraph of `LICENSING.md`.
- **Tests never call the live API.** No calls to `api.qrdx.dev` and no real keys. Use a mock server built from `apps/app/public/openapi.json`, or recorded fixtures with fake keys. Webhook tests sign their own payloads.
- **Conformance.** A drawing SDK runs the corpus in its CI (`sdks/conformance/README.md` says how) and reports how many cases pass exactly, after normalisation and by the PNG backstop.
- **CI.** One workflow per SDK, `.github/workflows/sdk-<language>.yml`, filtered to the SDK's own folder and `sdks/conformance/**`. SDKs run outside turbo and the pre-push hook. When an engine change edits an expected output, `sdk-conformance.yml` fails until the corpus is regenerated, and the regenerated files show the change in the pull request.
- **Docs describe only what is built.** One page per SDK, `apps/docs/content/docs/developers/sdks/<language>.mdx`. It says which tier the SDK draws and which styles it sends to the API. No feature goes on the page before it ships.
- **Publishing is the owner's step.** Nothing here publishes to a registry from a branch. Each registry's one-time setup (trusted publishers, verified publishers) is done by the owner.

## The REST API

`sdks/openapi-readiness.md` lists what the OpenAPI document needs before code generators produce good clients from it, and what was checked.
