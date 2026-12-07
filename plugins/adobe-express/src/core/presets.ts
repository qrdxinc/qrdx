import {
  type BodyPattern,
  type ColorConfig,
  type CornerEyeDotPattern,
  type CornerEyePattern,
  getContrastRatio,
  getLuminance,
  hexToRgb,
  type QRProps,
} from "qrdx";

// Twelve of the QRdx playground's presets (apps/app/utils/qr-presets.ts), with
// the playground's colors and patterns; these plugins draw every one with a
// 2-module margin, at error correction Q, or M for long content (presetLevel). "ocean" and "pastel" keep the ids of
// the styles they replaced, so a saved choice still finds them; the
// playground calls them "gradientBlue" and "pastelDream". The add-on's
// test/scan.test.ts reads every one back with jsQR and zxing-wasm; zbar
// doesn't read the three light-on-dark ones (Midnight, Neon, Cyberpunk), as
// it doesn't read inverted codes. Kept in sync by hand:
// plugins/chrome/src/presets.ts, plugins/figma/src/presets.ts and
// plugins/adobe-express/src/core/presets.ts (apps/app/tests/plugins/adobe-express.test.ts
// checks that the three match each other and the playground).
export interface StylePreset {
  id: string;
  label: string;
  bgColor: string;
  fgColor: ColorConfig;
  eyeColor: ColorConfig;
  dotColor: ColorConfig;
  bodyPattern: BodyPattern;
  cornerEyePattern: CornerEyePattern;
  cornerEyeDotPattern: CornerEyeDotPattern;
}

export const PRESETS: readonly StylePreset[] = [
  {
    id: "classic",
    label: "Classic",
    bgColor: "#ffffff",
    fgColor: "#000000",
    eyeColor: "#000000",
    dotColor: "#000000",
    bodyPattern: "circle",
    cornerEyePattern: "gear",
    cornerEyeDotPattern: "circle",
  },
  {
    id: "minimal",
    label: "Minimal",
    bgColor: "#ffffff",
    fgColor: "#404040",
    eyeColor: "#404040",
    dotColor: "#404040",
    bodyPattern: "square",
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  },
  {
    id: "modern",
    label: "Modern",
    bgColor: "#f8fafc",
    fgColor: "#0f172a",
    eyeColor: "#2563eb",
    dotColor: "#2563eb",
    bodyPattern: "rounded",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "rounded",
  },
  {
    id: "ocean",
    label: "Tidal",
    bgColor: "#f5f8ff",
    fgColor: {
      type: "linear",
      angle: 135,
      stops: [
        { color: "#0b2e6b", offset: 0 },
        { color: "#2563eb", offset: 100 },
      ],
    },
    eyeColor: "#0b2e6b",
    dotColor: "#2563eb",
    bodyPattern: "circle-large",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "rounded",
  },
  {
    id: "nature",
    label: "Nature",
    bgColor: "#f2f7f2",
    fgColor: "#173a2a",
    eyeColor: "#1f6b45",
    dotColor: "#1f6b45",
    bodyPattern: "leaf",
    cornerEyePattern: "leaf",
    cornerEyeDotPattern: "leaf",
  },
  {
    id: "sunset",
    label: "Sunset",
    bgColor: "#fff7ed",
    fgColor: "#5a2408",
    eyeColor: "#b8400b",
    dotColor: "#b8400b",
    bodyPattern: "circle-large",
    cornerEyePattern: "extra-rounded",
    cornerEyeDotPattern: "extra-rounded",
  },
  {
    id: "lavender",
    label: "Lavender",
    bgColor: "#f7f4ff",
    fgColor: "#4a3a80",
    eyeColor: "#6d5bc4",
    dotColor: "#6d5bc4",
    bodyPattern: "circle-large",
    cornerEyePattern: "extra-rounded",
    cornerEyeDotPattern: "extra-rounded",
  },
  {
    id: "caffeine",
    label: "Caffeine",
    bgColor: "#fef3c7",
    fgColor: "#78350f",
    eyeColor: "#92400e",
    dotColor: "#92400e",
    bodyPattern: "rounded",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "rounded",
  },
  {
    id: "pastel",
    label: "Daydream",
    bgColor: "#fff0e6",
    fgColor: "#6e2f14",
    eyeColor: "#a84a23",
    dotColor: "#a84a23",
    bodyPattern: "classy-rounded",
    cornerEyePattern: "leaf-reverse",
    cornerEyeDotPattern: "leaf-reverse",
  },
  {
    id: "midnight",
    label: "Midnight",
    bgColor: "#0b1220",
    fgColor: "#e2e8f0",
    eyeColor: "#7dd3fc",
    dotColor: "#7dd3fc",
    bodyPattern: "circle",
    cornerEyePattern: "gear",
    cornerEyeDotPattern: "circle",
  },
  {
    id: "neon",
    label: "Neon",
    bgColor: "#0d1117",
    fgColor: {
      type: "linear",
      angle: 45,
      stops: [
        { color: "#5cffb0", offset: 0 },
        { color: "#38bdf8", offset: 100 },
      ],
    },
    eyeColor: "#5cffb0",
    dotColor: "#f472b6",
    bodyPattern: "circle",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "rounded",
  },
  {
    id: "cyberpunk",
    label: "Cyberpunk",
    bgColor: "#0a0614",
    fgColor: {
      type: "linear",
      angle: 45,
      stops: [
        { color: "#f472b6", offset: 0 },
        { color: "#22d3ee", offset: 100 },
      ],
    },
    eyeColor: "#f472b6",
    dotColor: "#22d3ee",
    bodyPattern: "vertical-line",
    cornerEyePattern: "bevel",
    cornerEyeDotPattern: "octagon",
  },
];

const DEFAULT_PRESET = PRESETS[0] as StylePreset;

/** The user's look: a preset plus optional solid color overrides. */
export interface QRStyle {
  presetId: string;
  fgColor: string | null;
  bgColor: string | null;
}

export const DEFAULT_STYLE: QRStyle = {
  presetId: DEFAULT_PRESET.id,
  fgColor: null,
  bgColor: null,
};

// Error correction Q, which repairs about a quarter of a damaged code, while
// the content is short. Past LONG_CONTENT_BYTES, Q needs version 10 or more
// (57+ modules across), and the modules get too small to read at a typical
// phone distance: there M holds the same content in fewer, bigger modules,
// which matters more than the extra repair. The editor's design check lowers
// Q to M for long content the same way (apps/app/lib/qr-design/repair.ts).
// A long contact card went from 85 modules to 69, and from Risky or Won't
// scan to OK in the scan score (6 Dec 2026).
const LEVEL = "Q";
const LONG_CONTENT_LEVEL = "M";
/** The most bytes version 9 holds at error correction Q (byte mode). */
export const LONG_CONTENT_BYTES = 130;
/** The most bytes a code holds at M (version 40, byte mode), as long content is drawn at M. */
export const MAX_QR_BYTES = 2331;
// Quiet zone (in modules) so the code scans when placed on other backgrounds.
const MARGIN = 2;
// Below this foreground/background contrast ratio many scanners struggle.
const MIN_CONTRAST = 3;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function getPreset(id: string): StylePreset {
  return PRESETS.find((preset) => preset.id === id) ?? DEFAULT_PRESET;
}

/** A representative solid color: the color itself, or a gradient's first stop. */
function primaryColor(color: ColorConfig): string {
  if (typeof color === "string") return color;
  if (color.type === "solid") return color.color;
  if (color.type === "image") return color.underlay ?? "#000000";
  if (color.type === "palette") return color.colors[0] ?? "#000000";
  return color.stops[0]?.color ?? "#000000";
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value);
}

/** Coerces untrusted stored data into a valid style. */
export function sanitizeStyle(input: unknown): QRStyle {
  if (typeof input !== "object" || input === null) return DEFAULT_STYLE;
  const raw = input as Record<string, unknown>;
  return {
    presetId: getPreset(
      typeof raw.presetId === "string" ? raw.presetId : DEFAULT_PRESET.id
    ).id,
    fgColor: isHexColor(raw.fgColor) ? raw.fgColor.toLowerCase() : null,
    bgColor: isHexColor(raw.bgColor) ? raw.bgColor.toLowerCase() : null,
  };
}

/** The effective foreground and background colors, for pickers and contrast checks. */
export function effectiveColors(style: QRStyle): { fg: string; bg: string } {
  const preset = getPreset(style.presetId);
  return {
    fg: style.fgColor ?? primaryColor(preset.fgColor),
    bg: style.bgColor ?? preset.bgColor,
  };
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  return rgb ? getLuminance(rgb.r, rgb.g, rgb.b) : 0;
}

/** Scan-readiness hints for the current colors. */
export function checkColors(style: QRStyle) {
  const { fg, bg } = effectiveColors(style);
  const contrast = getContrastRatio(fg, bg);
  return {
    contrast,
    lowContrast: contrast < MIN_CONTRAST,
    // Phone cameras read inverted codes; some older scanner apps don't.
    lightOnDark: luminance(bg) < luminance(fg),
  };
}

/** The error correction a preset draws `value` at: Q, or M for long content. */
export function presetLevel(value: string): "Q" | "M" {
  return byteLength(value) > LONG_CONTENT_BYTES ? LONG_CONTENT_LEVEL : LEVEL;
}

export function buildQRProps(value: string, style: QRStyle): QRProps {
  const preset = getPreset(style.presetId);
  const fg = style.fgColor;
  return {
    value,
    level: presetLevel(value),
    margin: MARGIN,
    bgColor: style.bgColor ?? preset.bgColor,
    fgColor: fg ?? preset.fgColor,
    eyeColor: fg ?? preset.eyeColor,
    dotColor: fg ?? preset.dotColor,
    bodyPattern: preset.bodyPattern,
    cornerEyePattern: preset.cornerEyePattern,
    cornerEyeDotPattern: preset.cornerEyeDotPattern,
  };
}

export function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}
