// Writes the SDK conformance corpus (sdks/conformance) from the built engine.
// A port of the engine to another language (sdks/python, sdks/dart) runs
// every case and must match the matrix, the metadata and the SVG this
// engine wrote; the PNG is a backstop for a drawing that matches with
// different SVG text. sdks/conformance/README.md is the format.
//
//   node scripts/sdk-conformance.mjs          rewrite the corpus
//   node scripts/sdk-conformance.mjs --check  exit 1 if the corpus is stale
//
// It reads dist/core.mjs, so build qrdx first. Two runs write the same
// bytes: nothing here reads the clock or draws random numbers, and the
// engine's ids are hashes of what they name.
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { z } from "zod";

let engine;
try {
  engine = await import("../dist/core.mjs");
} catch (error) {
  throw new Error(
    `Could not load qrdx/core from dist. Build qrdx first: bun run --filter qrdx build:inplace (${error.message})`
  );
}

const {
  BODY_PATTERN,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  decodePNGPixels,
  FRAME_STYLES,
  getFrameSpecIssues,
  getQRSymbol,
  LOGO_PLATE_INSET,
  MODULE_FINISHES,
  OFFICIAL_FRAME_COLLECTIONS,
  OFFICIAL_FRAMES,
  PALETTE_MODES,
  PALETTE_PRESETS,
  QR_SHAPES,
  qrPropsSchema,
  RETIRED_CORNER_EYE_DOT_PATTERNS,
  RETIRED_CORNER_EYE_PATTERNS,
  toSVGString,
  WITHDRAWN_BODY_PATTERNS,
  WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
  WITHDRAWN_CORNER_EYE_PATTERNS,
} = engine;

const PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
const REPO_DIR = join(PACKAGE_DIR, "../..");
export const CORPUS_DIR = join(REPO_DIR, "sdks/conformance");
const FONT_DIR = join(REPO_DIR, "packages/design-system/og/fonts");

/** Bumped when a file's layout changes, not when the engine's output does. */
export const CORPUS_FORMAT = 1;

/** Width of every case's PNG; the height follows the SVG's aspect ratio. */
export const PNG_WIDTH = 256;

/**
 * How far a port's PNG may be from a case's PNG and still count as the same
 * drawing: a pixel differs when one of its RGBA channels (straight alpha)
 * is more than `channel` levels apart, and the drawings match when at most
 * `share` of the pixels differ. Measured by sdk-conformance-tolerance.mjs:
 * the closest two different shapes in the corpus differ in 0.194% of
 * pixels; nudging every coordinate by 0.0005 moves 253 of 256 drawings by
 * less than 0.1%.
 */
export const PNG_TOLERANCE = { channel: 64, share: 0.001 };

/**
 * Fonts for the PNGs of cases with text (frame labels), so they draw the
 * same on every machine: no system fonts are read. The SVG asks for the
 * system font stack, whose generic `sans-serif` resolves to Geist.
 */
const PNG_FONTS = ["Geist-Regular.ttf", "Geist-SemiBold.ttf", "Geist-Bold.ttf"];

/**
 * What the engine draws when a design leaves a prop out. Checked against
 * the engine on every run (checkDefaults), so this can't drift from it.
 */
export const DEFAULTS = {
  size: 128,
  level: "Q",
  margin: 0,
  bgColor: "#FFFFFF",
  fgColor: "#000000",
  bodyPattern: "circle",
  cornerEyePattern: "gear",
  cornerEyeDotPattern: "circle",
  moduleScale: 1,
  autoLevel: false,
  exactLevel: false,
  shape: "square",
  eyeGradient: "corner",
  bgRadius: 0,
  finish: "flat",
};

/** Props of qrPropsSchema that only make sense inside JavaScript. */
const JS_ONLY_PROPS = ["isOGContext", "customProps"];

/**
 * The parity tiers (plan: sdks/README.md). A case's tier is worked out from
 * its design by tierOf, never typed by hand. T3 is drawn by the API only:
 * the corpus has no T3 cases, and a port sends designs that use one of these
 * to `GET /qr` (or rejects them).
 */
export const TIERS = {
  T1: {
    summary:
      "Encoding, layout, solid colours and linear and radial gradients, every dot, eye and eye-centre shape, per-eye colours and shapes, the logo, the rounded background and moduleScale.",
    props: [
      "size",
      "level",
      "exactLevel",
      "autoLevel",
      "margin",
      "bgColor",
      "fgColor",
      "eyeColor",
      "dotColor",
      "eyeColors",
      "eyeGradient",
      "bodyPattern",
      "cornerEyePattern",
      "cornerEyeDotPattern",
      "eyeShapes",
      "moduleScale",
      "imageSettings",
      "bgRadius",
      "backdrop",
      "shape",
    ],
    paints: ["string", "solid", "linear", "radial"],
    shapes: ["square"],
  },
  T2: {
    summary:
      "Frames (built-in styles, custom frame specs, official frames), circle and heart codes, halo, shadow, palettes, angular gradients and image fills.",
    props: ["frame", "halo", "shadow"],
    paints: ["angular", "image", "palette"],
    shapes: ["circle", "heart"],
  },
  T3: {
    summary:
      "Drawn by the API only: finishes, art, silhouette shapes and the retired eye shapes.",
    props: ["finish", "art"],
    values: {
      finish: MODULE_FINISHES.filter((finish) => finish !== "flat"),
      shape: ["a silhouette object ({ type: 'silhouette', … })"],
      cornerEyePattern: [...RETIRED_CORNER_EYE_PATTERNS],
      cornerEyeDotPattern: [...RETIRED_CORNER_EYE_DOT_PATTERNS],
    },
  },
};

const COLOR_PROPS = ["bgColor", "fgColor", "eyeColor", "dotColor"];
const EYES = ["topLeft", "topRight", "bottomLeft"];

/** Every paint in a design, with where it sits. */
function paintsOf(design) {
  const paints = COLOR_PROPS.filter((prop) => design[prop] !== undefined).map(
    (prop) => design[prop]
  );
  for (const eye of EYES) {
    const colors = design.eyeColors?.[eye];
    for (const part of ["outer", "inner"]) {
      if (colors?.[part] !== undefined) {
        paints.push(colors[part]);
      }
    }
  }
  return paints;
}

const paintKind = (paint) =>
  typeof paint === "string" ? "string" : paint.type;

/** Retired eye shapes used anywhere in a design. */
function retiredShapesOf(design) {
  const outers = [
    design.cornerEyePattern,
    ...EYES.map((eye) => design.eyeShapes?.[eye]?.outer),
  ];
  const inners = [
    design.cornerEyeDotPattern,
    ...EYES.map((eye) => design.eyeShapes?.[eye]?.inner),
  ];
  return [
    ...outers.filter((shape) => RETIRED_CORNER_EYE_PATTERNS.includes(shape)),
    ...inners.filter((shape) =>
      RETIRED_CORNER_EYE_DOT_PATTERNS.includes(shape)
    ),
  ];
}

/** The lowest tier that draws everything a design uses. */
export function tierOf(design) {
  const uses = (prop) => design[prop] !== undefined;
  if (
    (uses("finish") && design.finish !== "flat") ||
    uses("art") ||
    (uses("shape") && typeof design.shape === "object") ||
    retiredShapesOf(design).length > 0
  ) {
    return "T3";
  }
  if (
    TIERS.T2.props.some(uses) ||
    TIERS.T2.shapes.includes(design.shape) ||
    paintsOf(design).some((paint) => TIERS.T2.paints.includes(paintKind(paint)))
  ) {
    return "T2";
  }
  return "T1";
}

// qrcodegen's segment modes (QrSegment.makeSegments): the whole value is one
// numeric, alphanumeric or byte (UTF-8) segment.
const NUMERIC = /^[0-9]*$/;
const ALPHANUMERIC = /^[A-Z0-9 $%*+\-./:]*$/;

/** Tags for what a case exercises: its props, paints, encoding and so on. */
function featuresOf({ value, design, symbol, svg, tags = [], matrixOnly }) {
  const features = new Set(tags);
  if (matrixOnly) {
    features.add("matrix-only");
  }
  for (const prop of Object.keys(design)) {
    features.add(prop);
  }
  for (const paint of paintsOf(design)) {
    features.add(`paint:${paintKind(paint)}`);
  }
  if (value === "") {
    features.add("mode:empty");
  } else if (NUMERIC.test(value)) {
    features.add("mode:numeric");
  } else if (ALPHANUMERIC.test(value)) {
    features.add("mode:alphanumeric");
  } else {
    features.add("mode:byte");
  }
  const codePoints = [...value].map((char) => char.codePointAt(0) ?? 0);
  if (codePoints.some((point) => point > 0x7f)) {
    features.add("utf8:multibyte");
  }
  if (codePoints.some((point) => point > 0xff_ff)) {
    features.add("utf8:astral");
  }
  if (symbol.level !== (design.level ?? DEFAULTS.level)) {
    features.add("level:raised");
  }
  if (symbol.version >= 7) {
    features.add("version:7+");
  }
  if (symbol.version === 40) {
    features.add("version:40");
  }
  const logo = design.imageSettings;
  if (logo) {
    for (const key of ["excavate", "padding", "shape", "plate", "x", "y"]) {
      if (logo[key] !== undefined && logo[key] !== false) {
        features.add(`imageSettings.${key}`);
      }
    }
    // Held to the error-correction budget (src/logo-budget.ts): drawn
    // smaller than asked, or not at all. A plate insets the image.
    const drawn = /<image\b[^>]*\bwidth="([^"]+)"/.exec(svg ?? "");
    const asked = logo.width * (logo.plate ? 1 - 2 * LOGO_PLATE_INSET : 1);
    if (svg !== null && !drawn) {
      features.add("logo:dropped");
    } else if (drawn && Number(drawn[1]) < asked - 0.001) {
      features.add("logo:capped");
    }
  }
  if (design.frame) {
    features.add(`frame:${design.frame.style}`);
  }
  if (typeof design.shape === "string") {
    features.add(`shape:${design.shape}`);
  }
  return [...features].sort();
}

// ── Inputs ──────────────────────────────────────────────────────────────

const LOGO_PNG = readFileSync(join(CORPUS_DIR, "fixtures/logo.png"));
const LOGO = `data:image/png;base64,${LOGO_PNG.toString("base64")}`;

/**
 * The value most cases draw: version 2 at Q, the smallest code with an
 * alignment pattern (the corpus stays small: every module is an element).
 */
const VALUE = "https://qrdx.dev/sdk";
/** Version 1 at Q, for cases about the eyes, which don't need more. */
const EYE_VALUE = "qrdx.dev/e";
/** 16 bytes: version 2 at M, which the encoder raises to Q by default. */
const BOOSTED = "https://qrdx.dev";

/** Plain eyes and dots, so a case depends on the one thing it tests. */
const PLAIN = {
  bodyPattern: "square",
  cornerEyePattern: "square",
  cornerEyeDotPattern: "square",
};

/** Deterministic printable ASCII (a linear congruential generator). */
function text(length, seed) {
  const alphabet =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~/?=&";
  let state = seed;
  let out = "";
  for (let i = 0; i < length; i++) {
    // Exact in doubles: state × 1,664,525 stays under 2^53
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    out += alphabet[state % alphabet.length];
  }
  return out;
}

/**
 * The longest `make(n)` that still encodes at `version` or below at
 * `level`. `make(n)` must be a prefix of `make(n + 1)`, so a longer value
 * never fits where a shorter one doesn't, and a binary search finds it.
 */
function longestAt(version, level, make) {
  const fits = (n) => {
    try {
      return (
        getQRSymbol({ value: make(n), level, exactLevel: true }).version <=
        version
      );
    } catch (error) {
      // qrcodegen throws "Data too long" past version 40
      if (error instanceof RangeError) {
        return false;
      }
      throw error;
    }
  };
  let low = 0;
  let high = 1;
  while (fits(high)) {
    low = high;
    high *= 2;
  }
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

function encodingCases() {
  const cases = [
    { id: "default-url", value: VALUE, design: {}, tags: ["defaults"] },
    {
      id: "default-text",
      value: "Hello, QRdx",
      design: {},
      tags: ["defaults"],
    },
  ];
  for (const level of ["L", "M", "Q", "H"]) {
    cases.push({
      id: `level-${level.toLowerCase()}`,
      value: BOOSTED,
      design: { ...PLAIN, level },
    });
    cases.push({
      id: `level-${level.toLowerCase()}-exact`,
      value: BOOSTED,
      design: { ...PLAIN, level, exactLevel: true },
    });
  }
  const contents = [
    ["mode-numeric", "0123456789012345678901234567890"],
    ["mode-alphanumeric", "HELLO WORLD $%*+-./: 0123"],
    ["mode-byte", "hello, world! (lower case)"],
    ["mode-url-query", "https://example.com/a?q=caf%C3%A9&x=1#top"],
    ["mode-latin1", "café crème brûlée"],
    ["mode-cjk", "二维码生成器"],
    ["mode-emoji", "QR 🎉 👍🏽 done"],
    ["mode-mixed-script", "Grüße, мир, 世界!"],
    ["mode-empty", ""],
    ["mode-one-char", "a"],
  ];
  for (const [id, value] of contents) {
    cases.push({ id, value, design: PLAIN });
  }
  // Every version, at M with the level kept exact, each with the longest
  // text that fits so the encoder picks exactly that version
  for (let version = 1; version <= 40; version++) {
    const length = longestAt(version, "M", (n) => text(n, version));
    cases.push({
      id: `version-${String(version).padStart(2, "0")}`,
      value: text(length, version),
      design: { ...PLAIN, level: "M", exactLevel: true },
      tags: ["version-sweep"],
      matrixOnly: true,
    });
  }
  const numeric40 = longestAt(40, "L", (n) => "7".repeat(n));
  cases.push({
    id: "version-40-numeric-l",
    value: "7".repeat(numeric40),
    design: { ...PLAIN, level: "L", exactLevel: true },
    matrixOnly: true,
  });
  const byte40 = longestAt(40, "H", (n) => text(n, 4040));
  cases.push({
    id: "version-40-byte-h",
    value: text(byte40, 4040),
    design: { ...PLAIN, level: "H" },
    matrixOnly: true,
  });
  // Drawn codes past version 7: version blocks and a grid of alignment
  // patterns, which moduleScale keeps at full size
  cases.push(
    {
      id: "large-version-10",
      value: text(
        longestAt(10, "Q", (n) => text(n, 10)),
        10
      ),
      design: { ...PLAIN, level: "Q", exactLevel: true },
    },
    {
      id: "large-version-14-scaled",
      value: text(
        longestAt(14, "M", (n) => text(n, 14)),
        14
      ),
      design: {
        bodyPattern: "circle",
        cornerEyePattern: "rounded",
        cornerEyeDotPattern: "circle",
        level: "M",
        exactLevel: true,
        moduleScale: 0.7,
        size: 400,
      },
    }
  );
  // Where the free raise starts and stops: the longest value at version 2
  // that the encoder raises from M to Q, and one byte more, which stays M
  const raised = longestAt(2, "Q", (n) => "x".repeat(n));
  cases.push({
    id: "raise-edge-m-to-q",
    value: "x".repeat(raised),
    design: { ...PLAIN, level: "M" },
  });
  cases.push({
    id: "raise-edge-m-stays",
    value: "x".repeat(raised + 1),
    design: { ...PLAIN, level: "M" },
  });
  cases.push({
    id: "raise-edge-m-exact",
    value: "x".repeat(raised),
    design: { ...PLAIN, level: "M", exactLevel: true },
  });
  return cases;
}

/** Cases that pin one each of the 8 masks not already in `cases`. */
function maskCases(cases) {
  const seen = new Set(
    cases.map((c) => getQRSymbol({ value: c.value, ...c.design }).mask)
  );
  const extra = [];
  for (let mask = 0; mask < 8; mask++) {
    if (seen.has(mask)) {
      continue;
    }
    for (let i = 0; ; i++) {
      const value = `https://qrdx.dev/m/${mask}/${i}`;
      if (getQRSymbol({ value, ...PLAIN }).mask === mask) {
        extra.push({
          id: `mask-${mask}`,
          value,
          design: PLAIN,
          tags: ["mask"],
        });
        break;
      }
    }
  }
  return extra;
}

function shapeCases() {
  const plainEyes = {
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  };
  const cases = [];
  for (const body of BODY_PATTERN) {
    cases.push({
      id: `body-${body}`,
      value: VALUE,
      design: { ...plainEyes, bodyPattern: body },
    });
  }
  for (const body of BODY_PATTERN) {
    cases.push({
      id: `body-${body}-scale-75`,
      value: VALUE,
      design: { ...plainEyes, bodyPattern: body, moduleScale: 0.75 },
    });
  }
  for (const body of ["circle", "square", "classy"]) {
    cases.push({
      id: `body-${body}-scale-50`,
      value: VALUE,
      design: { ...plainEyes, bodyPattern: body, moduleScale: 0.5 },
    });
  }
  for (const eye of CORNER_EYE_PATTERNS) {
    cases.push({
      id: `eye-${eye}`,
      value: EYE_VALUE,
      design: { ...PLAIN, cornerEyePattern: eye },
    });
  }
  for (const centre of CORNER_EYE_DOT_PATTERNS) {
    cases.push({
      id: `eye-centre-${centre}`,
      value: EYE_VALUE,
      design: { ...PLAIN, cornerEyeDotPattern: centre },
    });
  }
  // Every eye and centre shape again, three to a code, through eyeShapes
  const outers = [...CORNER_EYE_PATTERNS];
  const inners = [...CORNER_EYE_DOT_PATTERNS];
  for (let i = 0; i * 3 < Math.max(outers.length, inners.length); i++) {
    const eyeShapes = {};
    EYES.forEach((eye, j) => {
      const at = i * 3 + j;
      eyeShapes[eye] = {
        outer: outers[at % outers.length],
        inner: inners[at % inners.length],
      };
    });
    cases.push({
      id: `eye-shapes-${i + 1}`,
      value: EYE_VALUE,
      design: { bodyPattern: "rounded", eyeShapes },
    });
  }
  cases.push({
    id: "eye-shapes-partial",
    value: VALUE,
    design: {
      cornerEyePattern: "rounded",
      cornerEyeDotPattern: "rounded",
      eyeShapes: {
        topRight: { outer: "leaf" },
        bottomLeft: { inner: "heart" },
      },
    },
  });
  return cases;
}

const stops = (...colors) =>
  colors.map((color, i) => ({
    color,
    offset: Math.round((i * 100) / (colors.length - 1)),
  }));

function colorCases() {
  const linear = { type: "linear", stops: stops("#1d4ed8", "#7c3aed") };
  const radial = { type: "radial", stops: stops("#0f766e", "#1e3a8a") };
  const colors = [
    ["color-fg-hex", { fgColor: "#1d4ed8" }],
    ["color-fg-hex-short", { fgColor: "#13a" }],
    ["color-fg-hex-alpha", { fgColor: "#1d4ed880" }],
    ["color-fg-hex4-alpha", { fgColor: "#13a8" }],
    ["color-fg-rgb", { fgColor: "rgb(29, 78, 216)" }],
    ["color-fg-rgba", { fgColor: "rgba(29, 78, 216, 0.6)" }],
    ["color-fg-rgb-slash-alpha", { fgColor: "rgb(29 78 216 / 45%)" }],
    // A CSS3 name: resvg 2.6 draws rebeccapurple (CSS4) black
    ["color-fg-named", { fgColor: "darkorange" }],
    ["color-fg-unparsed", { fgColor: "hsl(220 80% 40%)" }],
    ["color-fg-solid-object", { fgColor: { type: "solid", color: "#0f766e" } }],
    ["color-bg-hex", { bgColor: "#fef3c7" }],
    ["color-bg-transparent", { bgColor: "transparent" }],
    ["color-bg-alpha", { bgColor: "#ffffff99" }],
    ["color-eye", { eyeColor: "#b91c1c" }],
    ["color-dot", { dotColor: "#15803d" }],
    ["color-eye-dot", { eyeColor: "#b91c1c", dotColor: "#15803d" }],
    ["gradient-fg-linear", { fgColor: linear }],
    ["gradient-fg-linear-45", { fgColor: { ...linear, angle: 45 } }],
    [
      "gradient-fg-linear-3-stops-alpha",
      {
        fgColor: {
          type: "linear",
          angle: 90,
          stops: [
            { color: "#b91c1c", offset: 0 },
            { color: "#1d4ed8cc", offset: 40 },
            { color: "rgba(21, 128, 61, 0.7)", offset: 100 },
          ],
        },
      },
    ],
    ["gradient-fg-radial", { fgColor: radial }],
    [
      "gradient-bg-linear",
      {
        bgColor: {
          type: "linear",
          angle: 135,
          stops: stops("#fff7ed", "#e0f2fe"),
        },
      },
    ],
    [
      "gradient-bg-radial",
      { bgColor: { type: "radial", stops: stops("#ffffff", "#e5e7eb") } },
    ],
    ["gradient-eye-linear", { eyeColor: linear }],
    ["gradient-eye-radial", { eyeColor: radial }],
    ["gradient-eye-linear-angle", { eyeColor: { ...linear, angle: 60 } }],
    ["gradient-dot-linear", { dotColor: linear }],
    ["gradient-dot-radial", { dotColor: radial }],
    ["gradient-eye-span-code", { eyeColor: linear, eyeGradient: "code" }],
    [
      "gradient-eye-span-code-same-as-dots",
      {
        fgColor: linear,
        eyeColor: linear,
        dotColor: linear,
        eyeGradient: "code",
      },
    ],
  ];
  const cases = colors.map(([id, design]) => ({
    id,
    value: VALUE,
    design: { ...PLAIN, ...design },
  }));
  cases.push(
    {
      id: "eye-colors-solid",
      value: VALUE,
      design: {
        ...PLAIN,
        eyeColors: {
          topLeft: { outer: "#b91c1c", inner: "#1d4ed8" },
          topRight: { outer: "#15803d", inner: "#a16207" },
          bottomLeft: { outer: "#6d28d9", inner: "#0f766e" },
        },
      },
    },
    {
      id: "eye-colors-gradients",
      value: VALUE,
      design: {
        ...PLAIN,
        eyeColors: {
          topRight: { outer: linear },
          bottomLeft: { inner: radial, outer: "#111827" },
        },
      },
    },
    {
      id: "eye-colors-partial",
      value: VALUE,
      design: {
        ...PLAIN,
        eyeColor: "#1e3a8a",
        dotColor: "#b91c1c",
        eyeColors: { topLeft: { outer: "#15803d" } },
      },
    },
    {
      id: "eye-colors-span-code",
      value: VALUE,
      design: {
        ...PLAIN,
        eyeGradient: "code",
        eyeColors: { topLeft: { outer: linear }, topRight: { inner: linear } },
      },
    }
  );
  return cases;
}

function logoCases() {
  // 24 px at H fits the budget, so most logo cases draw the logo as asked
  const logo = (extra) => ({
    src: LOGO,
    width: 24,
    height: 24,
    excavate: true,
    ...extra,
  });
  const cases = [
    ["logo-excavate", { imageSettings: logo() }],
    ["logo-no-excavate", { imageSettings: logo({ excavate: false }) }],
    ["logo-shape-rounded", { imageSettings: logo({ shape: "rounded" }) }],
    ["logo-shape-circle", { imageSettings: logo({ shape: "circle" }) }],
    [
      "logo-plate",
      {
        imageSettings: logo({ shape: "circle", plate: "#ffffff" }),
        bgColor: "#e0f2fe",
      },
    ],
    ["logo-padding", { imageSettings: logo({ padding: 4 }) }],
    ["logo-position", { imageSettings: logo({ x: 12, y: 80 }) }],
    ["logo-wide", { imageSettings: logo({ width: 30, height: 15 }) }],
    [
      "logo-capped",
      { level: "L", imageSettings: logo({ width: 64, height: 64 }) },
    ],
    [
      "logo-auto-level-raises",
      {
        level: "M",
        autoLevel: true,
        size: 256,
        imageSettings: logo({ width: 80, height: 80 }),
      },
    ],
    [
      "logo-auto-level-keeps",
      {
        level: "M",
        autoLevel: true,
        imageSettings: logo({ width: 12, height: 12 }),
      },
    ],
    [
      "logo-default-style",
      { level: "H", imageSettings: logo({ width: 36, height: 36 }) },
    ],
  ];
  return cases.map(([id, design]) => ({
    id,
    value: VALUE,
    design:
      id === "logo-default-style"
        ? design
        : { level: "H", ...PLAIN, ...design },
  }));
}

function layoutCases() {
  const layouts = [
    ["margin-0", { margin: 0 }],
    ["margin-4", { margin: 4 }],
    ["margin-10", { margin: 10 }],
    ["margin-fraction", { margin: 1.5 }],
    ["size-64", { size: 64 }],
    ["size-100", { size: 100 }],
    ["size-300", { size: 300 }],
    ["size-1000", { size: 1000 }],
    ["size-fraction", { size: 150.5, margin: 2 }],
    ["bg-radius", { margin: 4, bgRadius: 0.1 }],
    ["bg-radius-capped", { margin: 2, bgRadius: 0.5 }],
    ["bg-radius-no-margin", { bgRadius: 0.2 }],
    ["bg-radius-backdrop", { margin: 4, bgRadius: 0.25, backdrop: "#111827" }],
    [
      "bg-radius-gradient",
      {
        margin: 3,
        bgRadius: 0.15,
        bgColor: {
          type: "linear",
          angle: 90,
          stops: stops("#ecfeff", "#ede9fe"),
        },
      },
    ],
  ];
  return layouts.map(([id, design]) => ({
    id,
    value: VALUE,
    design: { ...PLAIN, ...design },
  }));
}

/** Designs that mix several T1 props, the way people build them. */
function mixedT1Cases() {
  const gradient = {
    type: "linear",
    angle: 45,
    stops: [
      { color: "#0f172a", offset: 0 },
      { color: "#1d4ed8", offset: 100 },
    ],
  };
  return [
    {
      id: "mixed-brand",
      value: "https://qrdx.dev/?utm_source=sdk",
      design: {
        size: 240,
        margin: 2,
        level: "H",
        fgColor: gradient,
        bgColor: "#f8fafc",
        bodyPattern: "rounded",
        cornerEyePattern: "leaf",
        cornerEyeDotPattern: "leaf",
        eyeColor: "#0f172a",
        dotColor: "#1d4ed8",
        bgRadius: 0.06,
        imageSettings: {
          src: LOGO,
          width: 48,
          height: 48,
          excavate: true,
          shape: "rounded",
        },
      },
    },
    {
      id: "mixed-dark",
      value: "WIFI:T:WPA;S:QRdx Guest;P:correct horse;;",
      design: {
        size: 200,
        margin: 3,
        fgColor: "#f8fafc",
        bgColor: "#0f172a",
        bodyPattern: "liquid",
        cornerEyePattern: "squircle",
        cornerEyeDotPattern: "squircle",
        bgRadius: 0.12,
        backdrop: "#ffffff",
      },
    },
    {
      id: "mixed-dots",
      value: "BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nEND:VCARD",
      design: {
        size: 180,
        margin: 2,
        level: "M",
        bodyPattern: "circle-mixed",
        cornerEyePattern: "circle",
        cornerEyeDotPattern: "dots",
        fgColor: { type: "radial", stops: stops("#7c3aed", "#db2777") },
        eyeColors: {
          topLeft: { outer: "#7c3aed" },
          topRight: { outer: "#a21caf" },
          bottomLeft: { outer: "#db2777" },
        },
        moduleScale: 0.85,
      },
    },
    {
      id: "mixed-classy",
      value: "mailto:hello@qrdx.dev?subject=SDK",
      design: {
        size: 160,
        margin: 1,
        bodyPattern: "classy-rounded",
        cornerEyePattern: "extra-rounded",
        cornerEyeDotPattern: "extra-rounded",
        fgColor: "#365314",
        eyeColor: {
          type: "linear",
          angle: 0,
          stops: stops("#365314", "#65a30d"),
        },
        eyeGradient: "code",
      },
    },
    {
      id: "mixed-print",
      value: "https://qrdx.dev/menu/table-12",
      design: {
        size: 512,
        margin: 4,
        level: "Q",
        exactLevel: true,
        bodyPattern: "horizontal-line",
        cornerEyePattern: "notch",
        cornerEyeDotPattern: "plus",
        fgColor: "#1c1917",
        imageSettings: {
          src: LOGO,
          width: 96,
          height: 96,
          excavate: true,
          padding: 8,
          shape: "circle",
          plate: "#fafaf9",
        },
      },
    },
    {
      id: "mixed-random",
      value: "tel:+15551234567",
      design: {
        margin: 2,
        bodyPattern: "random-dots",
        cornerEyePattern: "drop",
        cornerEyeDotPattern: "drop-reverse",
        dotColor: "#b45309",
        eyeColor: "#78350f",
      },
    },
    {
      id: "mixed-star",
      value: "https://qrdx.dev/star",
      design: {
        size: 220,
        level: "H",
        bodyPattern: "star",
        cornerEyePattern: "octagon",
        cornerEyeDotPattern: "flower",
        bgColor: { type: "radial", stops: stops("#fffbeb", "#fde68a") },
        fgColor: "#92400e",
      },
    },
    {
      id: "mixed-mosaic",
      value: "SMSTO:+15551234567:Hello",
      design: {
        margin: 2,
        bodyPattern: "mosaic",
        cornerEyePattern: "bevel",
        cornerEyeDotPattern: "hexagon",
        fgColor: {
          type: "linear",
          angle: 135,
          stops: stops("#134e4a", "#0e7490", "#1e40af"),
        },
      },
    },
  ];
}

// ── T2 ──────────────────────────────────────────────────────────────────

/** A small hand-written frame spec: a card, an outline and one label. */
const CUSTOM_SPEC = {
  kind: "qrdx.frame",
  version: 1,
  artboard: { width: 600, height: 760 },
  qr: { x: 60, y: 60, size: 480, padding: 30, radius: 12 },
  colors: { frame: "#1e3a8a", text: "#ffffff", accent: "#93c5fd" },
  shapes: [
    {
      type: "rect",
      x: 0,
      y: 0,
      width: 600,
      height: 760,
      radius: 40,
      fill: "frame",
    },
    {
      type: "rect",
      x: 20,
      y: 20,
      width: 560,
      height: 720,
      radius: 28,
      fill: { mix: ["frame", "background"], amount: 0.15 },
      stroke: { color: "accent", width: 4 },
    },
  ],
  labels: [
    {
      type: "text",
      id: "cta",
      slot: "primary",
      text: "Scan to open",
      color: "text",
      box: { x: 60, y: 600, width: 480, height: 110 },
    },
  ],
};

function frameCases() {
  const cases = FRAME_STYLES.map((style) => ({
    id: `frame-${style}`,
    value: VALUE,
    design: { ...PLAIN, frame: { style } },
  }));
  cases.push(
    {
      id: "frame-text-colors",
      value: VALUE,
      design: {
        ...PLAIN,
        frame: {
          style: "banner-bottom",
          text: "Menu & prices",
          color: "#7c2d12",
          textColor: "#fff7ed",
        },
      },
    },
    {
      id: "frame-secondary-text",
      value: VALUE,
      design: {
        ...PLAIN,
        frame: {
          style: "banner-top-bottom",
          text: "Scan me",
          secondaryText: "qrdx.dev",
          secondaryColor: "#334155",
        },
      },
    },
    {
      id: "frame-font-scale",
      value: VALUE,
      design: {
        ...PLAIN,
        frame: { style: "ticket", text: "Entry", fontScale: 1.4 },
      },
    },
    {
      id: "frame-with-style",
      value: VALUE,
      design: {
        size: 200,
        bodyPattern: "rounded",
        cornerEyePattern: "rounded",
        cornerEyeDotPattern: "rounded",
        fgColor: {
          type: "linear",
          angle: 90,
          stops: stops("#9d174d", "#6d28d9"),
        },
        frame: { style: "polaroid", text: "Our wedding" },
      },
    }
  );
  const spec = getFrameSpecIssues(CUSTOM_SPEC);
  if (spec.length > 0) {
    throw new Error(
      `The custom frame spec is invalid: ${JSON.stringify(spec)}`
    );
  }
  cases.push(
    {
      id: "frame-custom-spec",
      value: VALUE,
      design: { ...PLAIN, frame: { style: "custom", spec: CUSTOM_SPEC } },
      tags: ["frame:spec"],
    },
    {
      id: "frame-custom-spec-text",
      value: VALUE,
      design: {
        ...PLAIN,
        frame: {
          style: "custom",
          spec: CUSTOM_SPEC,
          text: "Table 4",
          color: "#065f46",
        },
      },
      tags: ["frame:spec"],
    }
  );
  // The first official frame (by id) of each of the first 10 collections
  const byId = [...OFFICIAL_FRAMES].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const { id: collection } of OFFICIAL_FRAME_COLLECTIONS.slice(0, 10)) {
    const official = byId.find((frame) => frame.collection === collection);
    if (!official) {
      throw new Error(`No official frame in the ${collection} collection`);
    }
    cases.push({
      id: `frame-official-${official.id}`,
      value: VALUE,
      design: { ...PLAIN, frame: { style: "custom", spec: official.spec } },
      tags: ["frame:official", "frame:spec"],
    });
  }
  return cases;
}

function otherT2Cases() {
  const preset =
    PALETTE_PRESETS.find((p) => p.id === "spectrum") ?? PALETTE_PRESETS[0];
  const cases = [];
  for (const shape of QR_SHAPES.filter((s) => s !== "square")) {
    cases.push({
      id: `shape-${shape}`,
      value: VALUE,
      design: { ...PLAIN, shape },
    });
    cases.push({
      id: `shape-${shape}-styled`,
      value: VALUE,
      design: {
        shape,
        margin: 2,
        bodyPattern: "circle",
        fgColor: {
          type: "linear",
          angle: 45,
          stops: stops("#be123c", "#7c3aed"),
        },
      },
    });
  }
  cases.push(
    { id: "halo-default", value: VALUE, design: { ...PLAIN, halo: {} } },
    {
      id: "halo-custom",
      value: VALUE,
      design: { bodyPattern: "circle", halo: { color: "#fde68a", width: 0.2 } },
    },
    { id: "shadow-default", value: VALUE, design: { ...PLAIN, shadow: {} } },
    {
      id: "shadow-ink",
      value: VALUE,
      design: {
        bodyPattern: "rounded",
        shadow: { color: "#06b6d4", opacity: 0.8, dx: 0.2, dy: -0.15 },
      },
    }
  );
  for (const mode of PALETTE_MODES) {
    cases.push({
      id: `palette-${mode}`,
      value: VALUE,
      design: {
        bodyPattern: "rounded",
        cornerEyePattern: "square",
        cornerEyeDotPattern: "square",
        fgColor: { type: "palette", colors: preset.colors, mode },
      },
    });
  }
  cases.push(
    {
      id: "palette-seed",
      value: VALUE,
      design: {
        ...PLAIN,
        fgColor: {
          type: "palette",
          colors: ["#1d4ed8", "#b91c1c", "#15803d"],
          seed: 7,
        },
      },
    },
    {
      id: "paint-angular",
      value: VALUE,
      design: {
        ...PLAIN,
        fgColor: {
          type: "angular",
          angle: 30,
          stops: stops("#1d4ed8", "#b91c1c", "#1d4ed8"),
        },
      },
    },
    {
      id: "paint-image-tile",
      value: VALUE,
      design: {
        ...PLAIN,
        fgColor: { type: "image", src: LOGO, fit: "tile", underlay: "#111827" },
      },
    },
    {
      id: "paint-image-bg",
      value: VALUE,
      design: {
        ...PLAIN,
        bgColor: {
          type: "image",
          src: LOGO,
          fit: "cover",
          opacity: 0.25,
          underlay: "#ffffff",
        },
      },
    }
  );
  return cases;
}

// ── Building ────────────────────────────────────────────────────────────

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A case's PNG: the SVG drawn by resvg, PNG_WIDTH wide, with Geist for text. */
export function rasterize(svg) {
  const fontFiles = PNG_FONTS.map((file) => join(FONT_DIR, file));
  return new Resvg(svg, {
    fitTo: { mode: "width", value: PNG_WIDTH },
    font: {
      loadSystemFonts: false,
      fontFiles,
      defaultFontFamily: "Geist",
      sansSerifFamily: "Geist",
    },
  })
    .render()
    .asPng();
}

/** The checks behind DEFAULTS: leaving a prop out draws its default. */
function checkDefaults() {
  for (const value of [VALUE, "defaults"]) {
    const bare = toSVGString({ value });
    const explicit = toSVGString({ value, ...DEFAULTS });
    if (bare !== explicit) {
      throw new Error(
        "DEFAULTS no longer match what the engine draws without them. Update DEFAULTS in scripts/sdk-conformance.mjs."
      );
    }
  }
}

function buildCase(spec) {
  const { id, value, design } = spec;
  if (!ID.test(id)) {
    throw new Error(`Case id "${id}" is not lowercase words joined by hyphens`);
  }
  const parsed = qrPropsSchema.safeParse({ value, ...design });
  if (!parsed.success) {
    throw new Error(
      `Case ${id}: the design doesn't parse: ${parsed.error.message}`
    );
  }
  const tier = tierOf(design);
  if (tier === "T3") {
    throw new Error(`Case ${id} uses a T3 prop; T3 is drawn by the API only`);
  }
  const props = { value, ...design };
  const symbol = getQRSymbol(props);
  // Matrix-only cases check the encoder: a code past version 20 is up to
  // 6 MB of SVG, and drawing is the same at every version
  const svg = spec.matrixOnly ? null : toSVGString(props);
  const png = svg === null ? null : rasterize(svg);
  return {
    json: {
      id,
      tier,
      features: featuresOf({ ...spec, symbol, svg }),
      input: { value, design },
      expected: {
        version: symbol.version,
        level: symbol.level,
        mask: symbol.mask,
        moduleCount: symbol.size,
        matrix: symbol.modules.map((row) =>
          row.map((dark) => (dark ? "1" : "0")).join("")
        ),
        svg,
        png: png && {
          file: `${id}.png`,
          width: PNG_WIDTH,
          height: png.readUInt32BE(20),
        },
      },
    },
    png,
  };
}

/** JSON with two-space indents and a final newline. */
const json = (data) => `${JSON.stringify(data, null, 2)}\n`;

/** The design's JSON Schema, from qrPropsSchema with z.toJSONSchema. */
export function designSchema() {
  const registry = z.registry();
  const skip = new Set([
    "qrPropsSchema",
    "templateConfigSchema",
    "templateDefinitionBaseSchema",
    "baseTemplatePropsSchema",
  ]);
  // Named $defs (ColorConfig, FrameSpec…) instead of inlined copies
  for (const [name, schema] of Object.entries(engine)) {
    if (name.endsWith("Schema") && !skip.has(name) && schema?._zod) {
      const id = name
        .replace(/Schema$/, "")
        .replace(/^./, (c) => c.toUpperCase())
        .replace(/^Qr/, "QR");
      registry.add(schema, { id });
    }
  }
  const design = qrPropsSchema.omit({
    value: true,
    ...Object.fromEntries(JS_ONLY_PROPS.map((prop) => [prop, true])),
  });
  const schema = z.toJSONSchema(design, {
    target: "draft-2020-12",
    io: "input",
    metadata: registry,
    reused: "inline",
  });
  const { $schema, ...rest } = schema;
  return {
    $schema,
    $id: "https://github.com/qrdxinc/qrdx/blob/staging/sdks/conformance/design.schema.json",
    title: "QRdx design",
    description:
      "How a QR code looks: every prop of the qrdx engine's qrPropsSchema except value and the JavaScript-only props. Generated by packages/qrdx/scripts/sdk-conformance.mjs.",
    ...rest,
    additionalProperties: false,
  };
}

/**
 * Every file of the corpus, generated in memory: path under sdks/conformance
 * → bytes. Hand-written files (README.md, LICENSE, fixtures/) aren't in it.
 */
export function buildCorpus() {
  checkDefaults();
  const specs = [
    ...encodingCases(),
    ...shapeCases(),
    ...colorCases(),
    ...logoCases(),
    ...layoutCases(),
    ...mixedT1Cases(),
    ...frameCases(),
    ...otherT2Cases(),
  ];
  specs.push(...maskCases(specs));
  const ids = new Set();
  const files = new Map();
  const index = [];
  for (const spec of specs) {
    if (ids.has(spec.id)) {
      throw new Error(`Two cases share the id ${spec.id}`);
    }
    ids.add(spec.id);
    const built = buildCase(spec);
    files.set(`cases/${spec.id}.json`, Buffer.from(json(built.json)));
    if (built.png) {
      files.set(`cases/${spec.id}.png`, built.png);
    }
    index.push({
      id: spec.id,
      tier: built.json.tier,
      features: built.json.features,
    });
  }
  const counts = { total: index.length };
  for (const tier of ["T1", "T2"]) {
    counts[tier] = index.filter((c) => c.tier === tier).length;
  }
  const pkg = JSON.parse(
    readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")
  );
  const resvg = JSON.parse(
    readFileSync(
      join(PACKAGE_DIR, "node_modules/@resvg/resvg-js/package.json"),
      "utf8"
    )
  );
  const manifest = {
    format: CORPUS_FORMAT,
    engine: { name: pkg.name, version: pkg.version },
    defaults: DEFAULTS,
    tiers: TIERS,
    withdrawn: {
      bodyPattern: WITHDRAWN_BODY_PATTERNS,
      cornerEyePattern: WITHDRAWN_CORNER_EYE_PATTERNS,
      cornerEyeDotPattern: WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
    },
    png: {
      width: PNG_WIDTH,
      rasterizer: `@resvg/resvg-js ${resvg.version}`,
      fonts: PNG_FONTS,
      tolerance: PNG_TOLERANCE,
    },
    counts,
    cases: index,
  };
  files.set("manifest.json", Buffer.from(json(manifest)));
  files.set("design.schema.json", Buffer.from(json(designSchema())));
  return files;
}

/** Files the generator owns: what a fresh run writes, and stale ones to remove. */
function generatedOnDisk() {
  const out = ["manifest.json", "design.schema.json"];
  let entries = [];
  try {
    entries = readdirSync(join(CORPUS_DIR, "cases"), { withFileTypes: true });
  } catch {
    // no corpus yet
  }
  for (const name of entries) {
    if (name.isFile()) {
      out.push(`cases/${name.name}`);
    }
  }
  return out;
}

/**
 * How far apart two PNGs are, by RGBA pixels: null when they can't be
 * compared (unreadable or different sizes).
 */
export async function pngDifference(a, b, channel = PNG_TOLERANCE.channel) {
  const [left, right] = await Promise.all([
    decodePNGPixels(new Uint8Array(a)),
    decodePNGPixels(new Uint8Array(b)),
  ]);
  if (
    !(left && right) ||
    left.width !== right.width ||
    left.height !== right.height
  ) {
    return null;
  }
  let differing = 0;
  let maxChannel = 0;
  for (let i = 0; i < left.data.length; i += 4) {
    let worst = 0;
    for (let c = 0; c < 4; c++) {
      worst = Math.max(worst, Math.abs(left.data[i + c] - right.data[i + c]));
    }
    maxChannel = Math.max(maxChannel, worst);
    if (worst > channel) {
      differing += 1;
    }
  }
  return { share: differing / (left.width * left.height), maxChannel };
}

/**
 * The committed corpus against a fresh build. JSON must match byte for byte.
 * A PNG must match too, or be within PNG_TOLERANCE of the fresh one: resvg
 * can antialias a pixel a level differently on another CPU, and the case's
 * JSON already pins the drawing exactly.
 */
export async function compareCorpus(files = buildCorpus()) {
  const stale = [];
  const pngNoise = [];
  for (const [path, bytes] of files) {
    let committed;
    try {
      committed = readFileSync(join(CORPUS_DIR, path));
    } catch {
      stale.push(`${path} (missing)`);
      continue;
    }
    if (committed.equals(bytes)) {
      continue;
    }
    if (path.endsWith(".png")) {
      const difference = await pngDifference(committed, bytes);
      if (difference && difference.share <= PNG_TOLERANCE.share) {
        pngNoise.push({ path, ...difference });
        continue;
      }
    }
    stale.push(path);
  }
  for (const path of generatedOnDisk()) {
    if (!files.has(path)) {
      stale.push(`${path} (no longer generated)`);
    }
  }
  return { stale, pngNoise };
}

async function write(files) {
  for (const path of generatedOnDisk()) {
    if (!files.has(path)) {
      rmSync(join(CORPUS_DIR, path));
    }
  }
  for (const [path, bytes] of files) {
    const target = join(CORPUS_DIR, path);
    await mkdir(dirname(target), { recursive: true });
    let before = null;
    try {
      before = readFileSync(target);
    } catch {
      // a new file
    }
    if (!before?.equals(bytes)) {
      writeFileSync(target, bytes);
    }
  }
}

const REGENERATE =
  "bun run --filter qrdx build:inplace && bun run --filter qrdx sdk:conformance";

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = buildCorpus();
  const where = relative(process.cwd(), CORPUS_DIR) || ".";
  if (process.argv.includes("--check")) {
    const { stale, pngNoise } = await compareCorpus(files);
    for (const noise of pngNoise) {
      console.log(
        `${noise.path}: rasterizer noise within tolerance (${(noise.share * 100).toFixed(3)}% of pixels over ${PNG_TOLERANCE.channel} levels, max ${noise.maxChannel})`
      );
    }
    if (stale.length > 0) {
      console.error(
        `The SDK conformance corpus in ${where} is stale (${stale.length} files):\n  ${stale.slice(0, 40).join("\n  ")}${stale.length > 40 ? `\n  …and ${stale.length - 40} more` : ""}\nAn engine change moved what it draws, so every SDK's expected output moves with it. Regenerate the corpus and commit it:\n  ${REGENERATE}`
      );
      process.exit(1);
    }
    console.log(
      `The SDK conformance corpus in ${where} is up to date (${files.size} files).`
    );
  } else {
    await write(files);
    const size = [...files.values()].reduce(
      (sum, bytes) => sum + bytes.length,
      0
    );
    console.log(
      `Wrote ${files.size} files to ${where} (${(size / 1024 / 1024).toFixed(2)} MB)`
    );
  }
}
