# SDK conformance corpus

Test cases that every port of the QRdx engine runs. Each case is a value and a design, with what the TypeScript engine (`packages/qrdx`) draws for them: the QR symbol, its SVG and a PNG of it. A port in another language passes a case when it produces the same symbol and the same drawing.

The engine writes these files (`packages/qrdx/scripts/sdk-conformance.mjs`). Don't edit them by hand. When an engine change moves what it draws, the same pull request regenerates the corpus, so the change shows up in review as a diff of expected outputs.

`manifest.json` records the engine version the corpus came from (`engine.version`). A port records which corpus it passes by that version.

## Files

| File | What it is |
| --- | --- |
| `manifest.json` | The corpus format version (`format`), the engine version, the default of every prop (`defaults`), the tiers (`tiers`), the withdrawn shape names (`withdrawn`), the PNG settings and tolerance (`png`), the case counts and every case's `id`, `tier` and `features` |
| `design.schema.json` | JSON Schema (draft 2020-12) of a design, generated from the engine's zod schema `qrPropsSchema` with `z.toJSONSchema` |
| `cases/<id>.json` | One case: its input and expected output |
| `cases/<id>.png` | The case's SVG drawn at 256 px wide, for the PNG backstop |
| `fixtures/logo.png` | The 48 × 48 logo the logo cases embed as a data URL |
| `LICENSE` | MIT, like the engine, so a port can copy the corpus into its own tests |

`design.schema.json` is zod's input side of `qrPropsSchema` (props with a default are optional), without `value`, `isOGContext` and `customProps`, with named `$defs` (`ColorConfig`, `FrameSpec`…). The generator adds a `$id`, a title and `additionalProperties: false` at the top level, so a design with an unknown prop doesn't validate (the JavaScript engine would pass it to the `<svg>` as an attribute). Rules zod checks in code aren't in it: a silhouette's `cells` must be `width × height` characters long, and a frame spec has limits on decimals and sizes that `getFrameSpecIssues` checks.

## A case

```json
{
  "id": "level-m",
  "tier": "T1",
  "features": ["bodyPattern", "cornerEyeDotPattern", "cornerEyePattern", "level", "level:raised", "mode:byte"],
  "input": {
    "value": "https://qrdx.dev",
    "design": { "bodyPattern": "square", "cornerEyePattern": "square", "cornerEyeDotPattern": "square", "level": "M" }
  },
  "expected": {
    "version": 2,
    "level": "Q",
    "mask": 0,
    "moduleCount": 25,
    "matrix": ["1111111011011010001111111", "1000001010101100001000001", "…"],
    "svg": "<svg height=\"128\" viewBox=\"0 0 128 128\" width=\"128\" …",
    "png": { "file": "level-m.png", "width": 256, "height": 256 }
  }
}
```

| Field | Meaning |
| --- | --- |
| `id` | Lowercase words joined by hyphens; also the file name |
| `tier` | `T1` or `T2` (see [Tiers](#tiers)). Worked out from the design, never set by hand |
| `features` | What the case exercises, sorted: every prop in the design (`bodyPattern`, `frame`), the paints (`paint:linear`, `paint:palette`), the encoding mode (`mode:numeric`, `mode:alphanumeric`, `mode:byte`, `mode:empty`), `utf8:multibyte` and `utf8:astral`, `level:raised` (the encoder raised the level), `version:7+`, `version:40`, the logo's options (`imageSettings.plate`…), `logo:capped` (the logo is drawn smaller than asked, see [The logo budget](#the-logo-budget)), `frame:<style>`, `frame:official`, `frame:spec`, `shape:<shape>`, and `matrix-only` |
| `input.value` | The text to encode |
| `input.design` | The design: an object that validates against `design.schema.json`. Props it leaves out take their default (`manifest.defaults`) |
| `expected.version` | QR version, 1 to 40 |
| `expected.level` | The error correction level encoded: after the encoder's free raise (see [Encoding](#encoding)), so it can be higher than `design.level` |
| `expected.mask` | The mask pattern, 0 to 7 |
| `expected.moduleCount` | Modules across the symbol, without the margin: `version × 4 + 17` |
| `expected.matrix` | The symbol, one string per row from the top, `"1"` for a dark module and `"0"` for a light one |
| `expected.svg` | The engine's SVG for the design, byte for byte (`toSVGString` in `qrdx/core`). `null` in matrix-only cases |
| `expected.png` | The PNG's file name and size. `null` in matrix-only cases |

Matrix-only cases (the `version-01` to `version-40` sweep and two more version 40 codes) check the encoder only. A large code's SVG runs to megabytes, and drawing works the same at every version; `large-version-10` and `large-version-14-scaled` draw codes past version 7.

## Running the corpus

For each case in `manifest.cases` (or the ones whose `tier` or `features` you want):

1. Encode `input.value` with `input.design`. `expected.version`, `expected.level`, `expected.mask`, `expected.moduleCount` and `expected.matrix` must match exactly. No tolerance.
2. If `expected.svg` isn't `null`, draw the SVG. The drawing passes at the first of these that holds:
   1. **Exact:** your SVG equals `expected.svg` byte for byte.
   2. **Normalised:** both SVGs are equal after [normalisation](#svg-normalisation).
   3. **PNG:** your SVG, drawn the way [the PNG backstop](#the-png-backstop) says, is within the tolerance of `cases/<id>.png`.

Report how many cases pass at each of the three levels. An SDK claims a tier only when 100% of that tier's cases pass in its CI, and its docs say which level they pass at.

## Tiers

What a port draws itself, in the order ports build it. The lists are in `manifest.tiers`.

- **T1:** `size`, `margin`, `level`, `exactLevel`, `autoLevel`; `bgColor`, `fgColor`, `eyeColor`, `dotColor` as a colour string, `{ type: "solid" }`, a linear or a radial gradient; `eyeColors` and `eyeGradient`; every `bodyPattern`, `cornerEyePattern` and `cornerEyeDotPattern`, and `eyeShapes`; `moduleScale`; `imageSettings` (the logo, with all its fields); `bgRadius` and `backdrop`; `shape: "square"`.
- **T2:** `frame` (the built-in styles, `{ style: "custom", spec }` frame specs, and the official frames, which are frame specs); `shape: "circle"` and `"heart"`; `halo`; `shadow`; palette paints, angular gradients and image fills in any colour prop.
- **T3, drawn by the API only:** `finish` other than `"flat"`, `art`, a silhouette `shape` object, and the retired eye shapes (`cornerEyePattern: "curly"`; `cornerEyeDotPattern: "diamond"`, `"star"`, `"banner"`). The corpus has no T3 cases. A port sends a design that uses one of these to `GET https://api.qrdx.dev/v1/qr`, or rejects it.

A design's tier is the highest tier of anything it uses. `design.schema.json` accepts every tier.

Withdrawn shape names (`manifest.withdrawn`, such as `bodyPattern: "pebble"`) aren't in the schema; the engine draws them as the shape each one maps to, and a port should too.

## Encoding

The encoder is Project Nayuki's qrcodegen (`packages/qrdx/src/codegen.ts`), which also has official Python, Java, Rust and C++ versions.

- The whole value is one segment: numeric when it is all digits, alphanumeric when it is all `0-9 A-Z $%*+-./:` and a space, otherwise bytes, the value's UTF-8 encoding. An empty value is no segment at all. There is no Kanji mode and no ECI.
- The smallest version that holds the data is used. Then the level is raised to M, Q and H in turn while the data still fits that version (qrcodegen's `boostEcl`). `exactLevel: true` turns the raise off.
- `autoLevel: true` raises the level to H when the logo covers more than 7% of the code (`AUTO_LEVEL_LOGO_COVERAGE`), before encoding.
- The mask is the one with the lowest penalty score, as qrcodegen computes it.

`getQRSymbol(props)` in `qrdx/core` returns the symbol for a design, the way the renderers encode it.

## The logo budget

The engine never draws a logo larger than the code's error correction can repair (`packages/qrdx/src/logo-budget.ts`): it shrinks `imageSettings` around its centre to the largest size that fits, or drops the logo. Cases tagged `logo:capped` draw the logo smaller than `imageSettings` asks; the drawn box is the `<image>` element in `expected.svg`. Logo cases without the tag (a 24 px logo at level H, for one) draw it as asked, so a port can draw logos before it ports the budget.

## Numbers in the SVG

Every number the engine writes is JavaScript's `String(number)` of a double. Most go through `fmt()` (`packages/qrdx/src/utils/fmt.ts`) first:

```js
function roundTo(value, decimals = 3) {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale + 0; // + 0 turns -0 into 0
}
const fmt = (value, decimals = 3) => String(roundTo(value, decimals));
```

Scale factors use 6 decimals (`SCALE_DECIMALS`), everything else 3. A port must do the same steps in IEEE 754 doubles:

1. Multiply by 1000 (or 1,000,000) in double precision. The product is rounded to a double, so a value written with a 5 in the fourth decimal can land just under or over the half: `0.5005 × 1000` is `500.49999999999994`.
2. Round half toward positive infinity, as JavaScript's `Math.round` does: `2.5` → `3`, `-2.5` → `-2`, `-0.5` → `-0`. `floor(x + 0.5)` is wrong for `0.49999999999999994`; use `r = floor(x)`, then `r + 1` if `x - r >= 0.5`, else `r`.
3. Divide by 1000 in double precision, and turn `-0` into `0`.
4. Write the shortest decimal that reads back as the same double, the way JavaScript's `Number.prototype.toString` does: no trailing zeros and no decimal point for whole numbers (`4`, not `4.0`), and plain digits for every value from 0.000001 up to 1e21 (`0.000001`, not `1e-06`).

| Value | `fmt(value)` | Why |
| --- | --- | --- |
| `12.345678901234567` | `"12.346"` | |
| `4.5` | `"4.5"` | |
| `4` | `"4"` | |
| `0.0005` | `"0.001"` | `× 1000` is exactly `0.5`, rounded up |
| `-0.0005` | `"0"` | `× 1000` is `-0.5`, rounded toward +∞ to `-0`, written `0` |
| `0.0015` | `"0.002"` | |
| `-0.0015` | `"-0.001"` | `-1.5` rounds to `-1` |
| `1.0005` | `"1.001"` | `× 1000` is exactly `1000.5` |
| `-1.0005` | `"-1"` | `-1000.5` rounds to `-1000` |
| `0.5005` | `"0.5"` | `× 1000` is `500.49999999999994` |
| `123456.7895` | `"123456.79"` | `123456790 / 1000`, trailing zero dropped |
| `-0.0001` | `"0"` | |

Where languages differ from JavaScript (checked with Python 3.14 and Dart 3.13):

- **Python:** `round()` rounds half to even and works on the exact binary value: `round(1.0005, 3)` is `1.0` and `round(-0.0005, 3)` is `-0.001`, where `fmt` gives `1.001` and `0`. `repr()` writes `100.0` and `1e-06`; drop a trailing `.0` and write small numbers without an exponent.
- **Dart:** `round()` rounds half away from zero: `(-1000.5).round()` is `-1001` and `(-0.5).round()` is `-1`. `toStringAsFixed(3)` gives `1.000` for `1.0005` and keeps trailing zeros. `toString()` writes `4.0` and `-0.0`; drop the `.0` and the sign of zero.

Numbers that skip `fmt` (the root `<svg>`'s `width` and `height`, which are the design's `size`, and a few values passed through from the design, such as opacities) are written with the same JavaScript number formatting. One attribute rounds to 4 decimals instead: `data-arc` on an angular gradient's wedges (T2), `roundTo(value, 4)` in `packages/qrdx/src/utils/paint.ts`. Across the corpus, no other number has more than 3 decimals.

## Ids

Ids are hashes of what they name, so the same design always gets the same ids and two codes on one page share an id only when they share the same definition.

The hash is 32-bit FNV-1a over the string's UTF-16 code units, written in base 36 (`hashString` in `packages/qrdx/src/shapes.ts`):

```js
let h = 0x811c9dc5;
for (let i = 0; i < s.length; i++) {
  h ^= s.charCodeAt(i);
  h = Math.imul(h, 0x01000193);
}
return (h >>> 0).toString(36);
```

| Id | What it names | Hashed string |
| --- | --- | --- |
| `fg-color-<hash>` | The dots' gradient | `JSON.stringify([paint, size])` |
| `bg-color-<hash>` | The background's gradient | `JSON.stringify([paint, size])` |
| `corners-square-color-<x>-<y>-<hash>` | An eye frame's gradient: `0-0` top left, `1-0` top right, `0-1` bottom left | `JSON.stringify([paint, cornerX, cornerY, cornerSize, cornerType])`, plus `size` at the end for an angular gradient |
| `corners-dot-color-<x>-<y>-<hash>` | An eye centre's gradient | The same |
| `img-<hash>` | An image fill's `<pattern>` | `JSON.stringify([paint, size])` |
| `qrdx-logo-<hash>` | The clip of a rounded or circle logo | `` `${shape}\|${x}\|${y}\|${w}\|${h}` `` with the image box's numbers through `fmt` |

`paint` is the colour as `normalizeColorConfig` returns it (`packages/qrdx/src/utils/color.ts`): a colour string becomes `{"type":"solid","color":…}`, and a gradient object keeps its keys in the order the design has them. `JSON.stringify` writes the numbers unrounded, in JavaScript's number format. With `eyeGradient: "code"`, an eye's gradient is laid over the whole code and named like the dots' (`corners-…` prefix, `[paint, size]`), or shares the dots' `fg-color-…` id when it is the same gradient.

For example, `gradient-fg-linear` (a 128 px code) hashes `[{"type":"linear","stops":[{"color":"#1d4ed8","offset":0},{"color":"#7c3aed","offset":100}]},128]` to `fg-color-ptrjta`, and `logo-shape-circle` hashes `circle|52|52|24|24` to `qrdx-logo-3f39wf`.

A port that names ids its own way can still pass at the normalised level, which renames them.

## SVG normalisation

Two SVGs are equal after normalisation when these steps turn them into the same string:

1. Parse the SVG as XML. The engine writes no XML declaration, comments, CDATA, processing instructions or whitespace between elements; attribute values are in double quotes.
2. Collect the value of every `id` attribute in document order (depth first, an element before its children). Rename the first `id0`, the second `id1`, and so on. Replace every `url(#old)` in any attribute value, and every `href` or `xlink:href` value that is exactly `#old`, with the new name.
3. Sort each element's attributes by name, in Unicode code point order.
4. Write each element as `<name attr="value" …>children</name>`, with a closing tag even when it has no children. Escape `&`, `<`, `>`, `"` and `'` in attribute values and text as `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#x27;`, the entities the engine uses, and nothing else.

Numbers, colours, path data and text are compared as written: normalisation doesn't touch them.

## The PNG backstop

Each `cases/<id>.png` is `expected.svg` drawn by `@resvg/resvg-js` 2.6 (the version is in `manifest.png.rasterizer`), the rasterizer behind the engine's own PNG export:

- 256 px wide (`fitTo: { mode: "width", value: 256 }`); the height follows the SVG's aspect ratio.
- No system fonts. Text is drawn with Geist Regular, SemiBold and Bold (`packages/design-system/og/fonts`, SIL Open Font License) as the default and sans-serif family, so the PNGs are the same on every machine. The SVG itself asks for the system font stack.
- Everything else at resvg's defaults.

To compare, draw your SVG the same way and decode both PNGs to RGBA with straight (not premultiplied) alpha. A pixel differs when any of its four channels is more than 64 levels apart. The drawings match when at most 0.1% of the pixels differ, and the two images are the same size.

How the tolerance was set, on the corpus of engine 0.0.69 (`bun run --filter qrdx sdk:conformance:tolerance` runs the measurement again):

- **Different drawings must fail.** Every pair of body, eye or eye-centre cases (762 pairs) differs in more than 0.1% of pixels. The closest pair, the rounded and squircle eye centres, differs in 0.194%.
- **The same drawing written differently should pass.** Moving every decimal coordinate by ±0.0005, what a port that rounds a tie the other way writes, keeps 253 of 256 drawn cases within the tolerance. The three it doesn't (`eye-circle`, `frame-pumpkin` and `frame-official-add-to-calendar`) draw arcs, where a tiny change to an endpoint moves the arc's centre (`fmt.ts` explains why for half circles); nudging the text alone moves no pixel past the threshold.
- **Other rasterizers are looser.** The same SVGs drawn by librsvg (through sharp) stay within the tolerance in 212 of 220 cases without text, and 1 of 36 with text, whose glyphs differ. Draw with resvg for this check.

## Regenerating

From the repository root, after an engine change:

```bash
bun run --filter qrdx build:inplace
bun run --filter qrdx sdk:conformance            # rewrites sdks/conformance
bun run --filter qrdx sdk:conformance -- --check  # exit 1 when the committed corpus is stale
```

Two runs write identical files. `packages/qrdx/tests/sdk-conformance.test.ts` checks that the committed corpus is what the engine writes, and the SDK conformance workflow (`.github/workflows/sdk-conformance.yml`) runs the check on every pull request that touches the engine. A release that bumps the engine's version regenerates the corpus too, since `manifest.json` records it.
