// The looks added around the code's shapes (feat/more-customization):
// per-eye shapes, the eyes' gradient span, the background's corner radius
// and backdrop, the halo and the shadow. Pure helpers the renderer, the
// scan score and editors share: each option's defaults and caps live here,
// so a value outside its range draws as the nearest one that scans.
import type {
  BodyPattern,
  CornerEyeDotPattern,
  CornerEyePattern,
  EyePosition,
  QRCodeShape,
  QRHalo,
  QRProps,
  QRShadow,
} from "../types";
import { normalizeColorConfig } from "../types/color-helpers";
import {
  BG_RADIUS_MAX,
  BG_RADIUS_QUIET_RATIO,
  EYE_POSITIONS,
  HALO_COLOR_DEFAULT,
  HALO_LIGHT_MIN,
  HALO_WIDTH_DEFAULT,
  HALO_WIDTH_MAX,
  HALO_WIDTH_MIN,
  SHADOW_BLOCKS_INK_SHARE,
  SHADOW_BLOCKS_INK_SHARE_DARK,
  SHADOW_BLOCKS_OFFSET_MAX,
  SHADOW_COLOR_DEFAULT,
  SHADOW_INK_SHARE,
  SHADOW_INK_SHARE_DARK,
  SHADOW_OFFSET_DEFAULT,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_DEFAULT,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_MIN,
  SHADOW_OPACITY_PLAIN,
  WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
  WITHDRAWN_CORNER_EYE_PATTERNS,
  withdrawnFallback,
} from "../types/constants";
import {
  DEFAULT_BGCOLOR,
  DEFAULT_FGCOLOR,
  DEFAULT_MARGIN,
  DEFAULT_SIZE,
} from "./constants";
import { capImageSettings } from "./logo-budget";
import { isShapedCode } from "./qr-shape";
import { getStylePairRisk, type StylePairRisk } from "./scan-risk";
import { encodeSymbol } from "./symbol";
import { resolveErrorLevel } from "./utils";
import { oklchToRgb, rgbToOklch } from "./utils/oklab";
import { parseColor, type RGBAColor } from "./utils/parse-color";

type EyeShapeProps = Pick<
  QRProps,
  "cornerEyePattern" | "cornerEyeDotPattern" | "eyeShapes"
>;

/** QRCodeSVG's defaults: gear eyes with circle centres. */
const DEFAULT_EYE: CornerEyePattern = "gear";
const DEFAULT_DOT: CornerEyeDotPattern = "circle";

/**
 * The frame (`outer`) and centre (`inner`) drawn at one eye: its own
 * shapes from `eyeShapes`, else the code's `cornerEyePattern` and
 * `cornerEyeDotPattern` (QRCodeSVG's defaults when neither is set).
 */
export function eyeShapeOf(
  props: EyeShapeProps,
  position: EyePosition
): { outer: CornerEyePattern; inner: CornerEyeDotPattern } {
  const own = props.eyeShapes?.[position];
  // A shape withdrawn before release draws as the one it maps to
  return {
    outer: withdrawnFallback(
      WITHDRAWN_CORNER_EYE_PATTERNS,
      own?.outer ?? props.cornerEyePattern ?? DEFAULT_EYE
    ),
    inner: withdrawnFallback(
      WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
      own?.inner ?? props.cornerEyeDotPattern ?? DEFAULT_DOT
    ),
  };
}

/** Eye frames from the most to the least fragile, for the eye-shape check. */
const EYE_FRAGILITY: readonly CornerEyePattern[] = ["curly", "circle"];

/**
 * The most fragile eye frame drawn on the code, per-eye shapes included:
 * `curly` before `circle` before any other (the scan score warns about
 * those two), so a code with one circle eye is judged by it.
 */
export function weakestEyePattern(props: EyeShapeProps): CornerEyePattern {
  const outers = EYE_POSITIONS.map((position) => eyeShapeOf(props, position));
  for (const fragile of EYE_FRAGILITY) {
    if (outers.some((eye) => eye.outer === fragile)) {
      return fragile;
    }
  }
  return outers[0]?.outer ?? DEFAULT_EYE;
}

/**
 * Risk kinds from the one that blocks a pick to the one that only warns.
 * A weak eye on its own comes last: the scan score has its own eye-shape
 * check for it, so a sharp-render pair on another eye still gets reported.
 */
const RISK_SEVERITY: StylePairRisk["kind"][] = [
  "dot-eye",
  "body-eye",
  "dot",
  "sharp-dot-eye",
  "eye",
];

/**
 * `getStylePairRisk` across the three eyes: each eye's frame and centre
 * (per-eye shapes included) is checked with the body, and the worst risk
 * wins (a pair decoders miss before a shape that only warns). Null when
 * every eye pairs well.
 */
export function getEyeStyleRisk(
  props: Pick<QRProps, "bodyPattern"> & EyeShapeProps
): StylePairRisk | null {
  let worst: StylePairRisk | null = null;
  const seen = new Set<string>();
  for (const position of EYE_POSITIONS) {
    const { outer, inner } = eyeShapeOf(props, position);
    const key = `${outer}/${inner}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const risk = getStylePairRisk({
      bodyPattern: props.bodyPattern,
      cornerEyePattern: outer,
      cornerEyeDotPattern: inner,
    });
    if (
      risk &&
      (!worst ||
        RISK_SEVERITY.indexOf(risk.kind) < RISK_SEVERITY.indexOf(worst.kind))
    ) {
      worst = risk;
    }
  }
  return worst;
}

/**
 * The background's corner radius as drawn, as a share of the code's width:
 * `radius` capped at BG_RADIUS_MAX and by the quiet zone, so the arc never
 * reaches the finder rows (at most BG_RADIUS_QUIET_RATIO × `margin`
 * modules of the `modules + 2 × margin` across the artwork). 0 without a
 * margin, and for a shaped code, which has its own outline.
 */
export function clampBgRadius(
  radius: number | undefined,
  modules: number,
  margin: number,
  shape?: QRCodeShape
): number {
  if (
    !(radius && Number.isFinite(radius)) ||
    radius <= 0 ||
    isShapedCode(shape) ||
    margin <= 0
  ) {
    return 0;
  }
  const limit = Math.min(
    BG_RADIUS_MAX,
    (BG_RADIUS_QUIET_RATIO * margin) / (modules + 2 * margin)
  );
  return Math.min(radius, limit);
}

/**
 * The largest `bgRadius` (share of the code's width) this code keeps its
 * quiet zone with, for an editor's slider: 0 when the code has no margin
 * or is shaped. The level is the one the renderer draws at: given the
 * logo (`imageSettings`), `autoLevel` and `exactLevel`, the logo is held to its budget
 * first and the level resolved with it after, as createQRCodeTree does.
 */
export function getBgRadiusLimit(
  props: Pick<
    QRProps,
    | "value"
    | "level"
    | "margin"
    | "shape"
    | "size"
    | "autoLevel"
    | "exactLevel"
    | "imageSettings"
  > & { isOGContext?: boolean }
): number {
  const { value, level, shape, autoLevel, exactLevel, isOGContext } = props;
  const size = props.size ?? DEFAULT_SIZE;
  const margin = props.margin ?? DEFAULT_MARGIN;
  const imageSettings = capImageSettings(
    {
      value: `${value}`,
      size,
      margin,
      level,
      shape,
      autoLevel,
      exactLevel,
      isOGContext,
    },
    props.imageSettings
  );
  const drawn = resolveErrorLevel({
    value: `${value}`,
    size,
    level,
    margin,
    imageSettings,
    isOGContext,
    autoLevel,
    exactLevel,
    shape,
  });
  const modules = encodeSymbol(`${value}`, drawn, exactLevel).size;
  return clampBgRadius(BG_RADIUS_MAX, modules, margin, shape);
}

/** `value` kept between `min` and `max`; anything that isn't a finite number is `fallback`. */
const clamp = (
  value: number | undefined,
  fallback: number,
  min: number,
  max: number
) =>
  Math.min(
    max,
    Math.max(
      min,
      typeof value === "number" && Number.isFinite(value) ? value : fallback
    )
  );

const HSL_COLOR = /^hsla?\(([^)]*)\)$/;
// A number with an optional fraction: the digits before and after a "." can't
// both match the same characters, so "000…0x" fails in linear time (CodeQL
// polynomial-redos)
const HUE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:deg)?$/;
/** A CSS number or percentage, in the same linear shape. */
const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)%?$/;

/** A CSS alpha or percentage as 0 to 1 ("50%" is 0.5); NaN when it isn't one. */
function cssShare(text: string | undefined, percentOnly: boolean): number {
  const value = text?.trim() ?? "";
  // parseFloat alone would read "0x" as 0
  if (!CSS_NUMBER.test(value)) {
    return Number.NaN;
  }
  const number = Number.parseFloat(value);
  const share = value.endsWith("%") || percentOnly ? number / 100 : number;
  return Math.min(1, Math.max(0, share));
}

/** hsl()/hsla() as RGBA (comma or space syntax), or null. */
function parseHsl(value: string): RGBAColor | null {
  const hsl = HSL_COLOR.exec(value);
  if (!hsl) {
    return null;
  }
  const [channels = "", slashed] = (hsl[1] ?? "").split("/");
  const parts = channels.split(/[\s,]+/).filter(Boolean);
  if (parts.length !== (slashed === undefined && parts.length === 4 ? 4 : 3)) {
    return null;
  }
  const [hueText = "", saturationText, lightnessText, alphaText] = parts;
  // Saturation and lightness are percentages, with or without the "%"
  const saturation = cssShare(saturationText, true);
  const lightness = cssShare(lightnessText, true);
  const alpha = cssShare(slashed ?? alphaText ?? "1", false);
  const hue = Number.parseFloat(hueText);
  if (
    !(
      HUE.test(hueText) && [saturation, lightness, alpha].every(Number.isFinite)
    )
  ) {
    return null;
  }
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const at = k < 0 ? k + 12 : k;
    return 255 * (lightness - a * Math.max(-1, Math.min(at - 3, 9 - at, 1)));
  };
  return { r: channel(0), g: channel(8), b: channel(4), a: alpha };
}

/**
 * A color as the halo rule reads it: parseColor's forms, hsl()/hsla()
 * (which the API accepts too), and "none", which paints nothing. Null for
 * anything else.
 */
function readColor(color: string | undefined): RGBAColor | null {
  const value = color?.trim().toLowerCase() ?? "";
  if (value === "none") {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return parseColor(value) ?? parseHsl(value);
}

/**
 * A color's alpha as it paints, 0 to 1: "none" and "transparent" paint
 * nothing; hex, rgb()/rgba() and hsl()/hsla() (comma or space syntax,
 * alpha as a number or a percentage) read their alpha. Anything else (a
 * color name, or a value no renderer paints, which draws as the inherited
 * fill) is opaque.
 */
export function colorAlpha(color: string | undefined): number {
  return readColor(color)?.a ?? 1;
}

/**
 * True when something under the modules can show through the background:
 * any alpha below 1 anywhere in its paint (the color, any gradient stop),
 * or an image fill without an opaque underlay (the picture itself may be
 * see-through, or faded by its opacity). No background is the default
 * white.
 */
export function isSeeThroughBackground(bgColor: QRProps["bgColor"]): boolean {
  const paint = normalizeColorConfig(bgColor, DEFAULT_BGCOLOR);
  if (paint.type === "solid") {
    return colorAlpha(paint.color) < 1;
  }
  if (paint.type === "image") {
    return colorAlpha(paint.underlay ?? "transparent") < 1;
  }
  // A palette background draws as its first color
  if (paint.type === "palette") {
    return colorAlpha(paint.colors[0]) < 1;
  }
  return paint.stops.some((stop) => colorAlpha(stop.color) < 1);
}

/**
 * How light a color reads to each decoder, 0 to 255: the two grey
 * conversions they use, Rec. 709 weights (jsQR) and Rec. 601 (ZXing). A
 * saturated color reads differently to each, so the halo rule holds for
 * both.
 */
type Lumas = [rec709: number, rec601: number];
const decoderLumas = ({ r, g, b }: RGBAColor): Lumas => [
  0.2126 * r + 0.7152 * g + 0.0722 * b,
  0.299 * r + 0.587 * g + 0.114 * b,
];

const HALO_LIGHT_LUMAS = decoderLumas(parseColor(HALO_LIGHT_MIN) as RGBAColor);

/** Rounding slack in the halo rule's comparisons. */
const LUMA_SLACK = 1e-9;

/** True when every decoder reads `lumas` between `lower` and `upper`. */
const lumasWithin = (lumas: Lumas, lower: Lumas, upper: Lumas) =>
  lumas.every(
    (luma, decoder) =>
      luma >= lower[decoder] - LUMA_SLACK && luma <= upper[decoder] + LUMA_SLACK
  );

const toHex = ({ r, g, b }: RGBAColor) =>
  `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`;

/** The rim color as picked: opaque, the default when it can't be read. */
function haloColorOf(halo: QRHalo): string {
  const parsed = readColor(halo.color || HALO_COLOR_DEFAULT);
  return parsed && parsed.a > 0 ? toHex(parsed) : HALO_COLOR_DEFAULT;
}

/** Halvings of the lightness and of the chroma when a rim moves: well past a channel step. */
const FIT_STEPS = 24;
const CHROMA_STEPS = 12;

/**
 * `color` with its lightness moved until every decoder reads it between
 * `lower` and `upper`, as little as it takes: its OKLab hue and chroma are
 * kept (the chroma reduced only where sRGB has no such color, or where no
 * lightness fits both decoders at it). Null when not even a grey fits.
 */
function fitLightness(
  color: RGBAColor,
  lower: Lumas,
  upper: Lumas
): RGBAColor | null {
  if (lumasWithin(decoderLumas(color), lower, upper)) {
    return color;
  }
  if (color.r === color.g && color.g === color.b) {
    // A grey stays a grey: every decoder reads it as its own channel
    const grey = Math.min(
      Math.floor(Math.min(...upper) + LUMA_SLACK),
      Math.max(color.r, Math.ceil(Math.max(...lower) - LUMA_SLACK))
    );
    return grey >= Math.max(...lower) - LUMA_SLACK
      ? { r: grey, g: grey, b: grey, a: 1 }
      : null;
  }
  const start = rgbToOklch(color);
  const atChroma = (c: number) => {
    const here = oklchToRgb({ l: start.l, c, h: start.h });
    const lumas = decoderLumas(here);
    if (lumasWithin(lumas, lower, upper)) {
      return here;
    }
    // Too dark for a decoder: lighten toward white, which clears `lower`;
    // else darken toward black, which clears `upper`
    const lighten = lumas.some((luma, decoder) => luma < lower[decoder]);
    const clears = (rgb: RGBAColor) =>
      decoderLumas(rgb).every((luma, decoder) =>
        lighten
          ? luma >= lower[decoder] - LUMA_SLACK
          : luma <= upper[decoder] + LUMA_SLACK
      );
    // The lightness nearest the color's own that clears the bound it missed
    let missed = start.l;
    let cleared = lighten ? 1 : 0;
    for (let step = 0; step < FIT_STEPS; step++) {
      const l = (missed + cleared) / 2;
      if (clears(oklchToRgb({ l, c, h: start.h }))) {
        cleared = l;
      } else {
        missed = l;
      }
    }
    const rgb = oklchToRgb({ l: cleared, c, h: start.h });
    return lumasWithin(decoderLumas(rgb), lower, upper) ? rgb : null;
  };
  const full = atChroma(start.c);
  if (full) {
    return full;
  }
  // As much of the chroma as still fits
  let best = atChroma(0);
  if (!best) {
    return null;
  }
  let fits = 0;
  let fails = start.c;
  for (let step = 0; step < CHROMA_STEPS; step++) {
    const c = (fits + fails) / 2;
    const rgb = atChroma(c);
    if (rgb) {
      fits = c;
      best = rgb;
    } else {
      fails = c;
    }
  }
  return best;
}

export interface HaloRefusal {
  /** Which part of the design refuses a halo */
  reason: "see-through" | "picture" | "dark-background";
  message: string;
  fix: string;
}

export interface HaloAdjustment {
  /** The rim is drawn, in another color than the one picked */
  reason: "adjusted";
  /** The color the rim is drawn in */
  color: string;
  message: string;
  fix: string;
}

/** Why a halo isn't drawn on a code, or how its color was moved. */
export type HaloRisk = HaloRefusal | HaloAdjustment;

const TURN_OFF = "or turn the halo off";

/**
 * How light a rim may read to each decoder on this background (as light
 * as its darkest color, every gradient stop included), or why no rim is
 * drawn on it: a picture, any see-through paint, or a color darker than
 * HALO_LIGHT_MIN.
 */
function rimCeiling(bgColor: QRProps["bgColor"]): Lumas | HaloRefusal {
  const paint = normalizeColorConfig(bgColor, DEFAULT_BGCOLOR);
  if (paint.type === "image") {
    return {
      reason: "picture",
      message:
        "A halo isn't drawn on a picture background: on the picture's darker parts the rim makes the code unreadable",
      fix: `Use a background color, ${TURN_OFF}`,
    };
  }
  if (isSeeThroughBackground(bgColor)) {
    return {
      reason: "see-through",
      message:
        "A halo needs an opaque background: on a grey surface under a see-through code the rim makes it unreadable",
      fix: `Give the code an opaque background, ${TURN_OFF}`,
    };
  }
  const colors = (
    paint.type === "solid"
      ? [paint.color]
      : paint.type === "palette"
        ? paint.colors.slice(0, 1)
        : paint.stops.map((stop) => stop.color)
  ).map(readColor);
  const ceiling: Lumas = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  for (const color of colors) {
    const lumas = color ? decoderLumas(color) : ([0, 0] as Lumas);
    ceiling[0] = Math.min(ceiling[0], lumas[0]);
    ceiling[1] = Math.min(ceiling[1], lumas[1]);
  }
  if (!lumasWithin(HALO_LIGHT_LUMAS, HALO_LIGHT_LUMAS, ceiling)) {
    return {
      reason: "dark-background",
      message: `A halo needs a light background, at least as light as ${HALO_LIGHT_MIN}: on a darker one the rim makes the code unreadable`,
      fix: `Lighten the background to ${HALO_LIGHT_MIN} or lighter, ${TURN_OFF}`,
    };
  }
  return ceiling;
}

/**
 * The halo's rim on this background: the color it is drawn in, the color
 * picked, or why none is drawn.
 */
function planRim(
  halo: QRHalo,
  bgColor: QRProps["bgColor"]
): { drawn: string; picked: string } | HaloRefusal {
  const ceiling = rimCeiling(bgColor);
  if (!Array.isArray(ceiling)) {
    return ceiling;
  }
  const picked = haloColorOf(halo);
  const fitted = fitLightness(
    parseColor(picked) as RGBAColor,
    HALO_LIGHT_LUMAS,
    ceiling
  );
  // HALO_LIGHT_MIN fits wherever a halo is drawn (rimCeiling)
  return { drawn: fitted ? toHex(fitted) : HALO_LIGHT_MIN, picked };
}

/**
 * The color a halo's rim is drawn in on this background, or null where no
 * halo is drawn (getHaloRisk says why). A rim is drawn only where it was
 * measured never to cost a decode (tests/halo-decode.test.ts): every
 * decoder must read it at least as light as HALO_LIGHT_MIN and no lighter
 * than any background color (the color, every gradient stop). Any color
 * can be picked: one outside that range is drawn in the closest color
 * inside it, its hue and as much of its chroma as fits kept, only its
 * lightness moved (tests/halo-colors-decode.test.ts reads those rims).
 */
export function fitHaloColor(
  color: string | undefined,
  bgColor: QRProps["bgColor"]
): string | null {
  const plan = planRim({ color }, bgColor);
  return "drawn" in plan ? plan.drawn : null;
}

/**
 * Up to `count` tints of `color` a halo draws as they are on this
 * background: its hue at evenly spaced lightness from the darkest rim the
 * rule takes toward the background's own, darkest (the most visible)
 * first. Empty where no halo is drawn.
 */
export function haloTints(
  color: string | undefined,
  bgColor: QRProps["bgColor"],
  count = 4
): string[] {
  const ceiling = rimCeiling(bgColor);
  const base = readColor(color);
  if (!(Array.isArray(ceiling) && base)) {
    return [];
  }
  const tints = new Set<string>();
  for (let index = 0; index < count; index++) {
    const share = index / count;
    const floor = HALO_LIGHT_LUMAS.map(
      (luma, decoder) => luma + share * ((ceiling[decoder] ?? luma) - luma)
    ) as Lumas;
    const tint = fitLightness({ ...base, a: 1 }, floor, ceiling);
    if (tint) {
      tints.add(toHex(tint));
    }
  }
  return [...tints];
}

/**
 * Why a halo isn't drawn on this code, or how its color was moved: null
 * when it is drawn as picked (or there is none). A rim lighter than the
 * background raises the light level around every dot, and decoders then
 * misread light modules: at every width on a grey page under a
 * see-through code, and with grey or colored dots on a light grey
 * background (measured 21 Nov 2026, every dot shape, widths 0.1 to 0.5, 4,
 * 6 and 9 px per module, four rasteriser and decoder pipelines). A
 * see-through background shows whatever is under the code, and a picture
 * its own tones, so neither takes a halo, nor does a background darker
 * than HALO_LIGHT_MIN; those are refusals. On any other background a
 * color outside the rule's range is "adjusted": drawn in the closest one
 * inside it (fitHaloColor).
 */
export function getHaloRisk(
  props: Pick<QRProps, "halo" | "bgColor">
): HaloRisk | null {
  if (!props.halo) {
    return null;
  }
  const plan = planRim(props.halo, props.bgColor);
  if (!("drawn" in plan)) {
    return plan;
  }
  if (plan.drawn === plan.picked) {
    return null;
  }
  return {
    reason: "adjusted",
    color: plan.drawn,
    message: `Halo drawn as ${plan.drawn} instead of ${plan.picked} so the code still scans: a rim must read no lighter than the background and at least as light as ${HALO_LIGHT_MIN}`,
    fix: `To have it drawn as picked, choose a color in that range, such as ${plan.drawn}`,
  };
}

/**
 * A halo with its defaults filled in, its width in range and its rim
 * opaque; null without one. With `code`, the rim is in the color drawn on
 * that code's background (fitHaloColor), and null where none is drawn.
 */
export function resolveHalo(
  halo: QRHalo | undefined,
  code?: Pick<QRProps, "bgColor">
): { color: string; width: number } | null {
  if (!halo) {
    return null;
  }
  const plan = code ? planRim(halo, code.bgColor) : null;
  if (plan && !("drawn" in plan)) {
    return null;
  }
  const width = clamp(
    halo.width,
    HALO_WIDTH_DEFAULT,
    HALO_WIDTH_MIN,
    HALO_WIDTH_MAX
  );
  // The rim is always opaque: a see-through rim would compound where rims
  // overlap in the print PDF, which paints each shape on its own
  return { color: plan ? plan.drawn : haloColorOf(halo), width };
}

// ── The shadow's ink rule ───────────────────────────────────────────────
//
// A shadow is drawn under the dark shapes, so what shows of it is the
// sliver it lays over the light modules next to them. Up to
// SHADOW_OPACITY_PLAIN it is drawn as picked, as it always was. Above it
// the copy is an ink: the sliver, the ink composited over the background,
// must read to every decoder no further from the background than
// SHADOW_INK_SHARE of the way to the dots (SHADOW_INK_SHARE_DARK where
// the background is darker than the dots), so a light ink prints opaque
// and a dark one is drawn more see-through, never below the plain range.
// Where a paint can't be read (a picture, a see-through color) the plain
// range is all that is drawn.
//
// Under the blocks finish the side faces already reach into the light
// gaps, so the rule is tighter there and holds at every opacity: the copy
// is shifted at most SHADOW_BLOCKS_OFFSET_MAX and its sliver stays within
// SHADOW_BLOCKS_INK_SHARE of the contrast (SHADOW_BLOCKS_INK_SHARE_DARK on
// a dark background), the default shadow included. Three dot shapes take
// no shadow there, and neither does a code whose paints can't be read.

/** The paints the shadow rule reads a code's colors from, its finish and dots. */
type ShadowCode = Pick<
  QRProps,
  | "bgColor"
  | "fgColor"
  | "eyeColor"
  | "dotColor"
  | "eyeColors"
  | "finish"
  | "bodyPattern"
>;

/**
 * The dot shapes that take no shadow under the blocks finish: there they
 * read with little to spare, and a faint copy costs a sharp jsQR read
 * (measured 30 Nov 2026). circle-mixed and star already miss one with no
 * shadow at all, and a 5% to 10% grey copy 0.1 to 0.15 of a module away
 * cost another (circle-mixed at 6 px, star at 20 px); pacman lost a 20 px
 * read to the rule's own ink 0.1 of a module up and left, and a 9 px one to
 * a 5% grey copy at 0.3. Every other body takes the blocks rule
 * (tests/shadow-blocks.test.ts).
 */
export const BLOCKS_SHADOWLESS_BODIES: ReadonlySet<BodyPattern> = new Set([
  "circle-mixed",
  "pacman",
  "star",
]);

/** The ink shares the rule allows: on a light background, and on a dark one. */
type InkShares = readonly [light: number, dark: number];
const PLAIN_SHARES: InkShares = [SHADOW_INK_SHARE, SHADOW_INK_SHARE_DARK];
const BLOCKS_SHARES: InkShares = [
  SHADOW_BLOCKS_INK_SHARE,
  SHADOW_BLOCKS_INK_SHARE_DARK,
];

/** True where the code is drawn with the blocks finish, the tighter rule. */
const underBlocks = (code: ShadowCode | undefined) => code?.finish === "blocks";

/**
 * The opaque colors of a paint (one, or every gradient stop), or null for
 * a paint the rule can't read: a picture, a see-through color, or one no
 * parser reads.
 */
function opaqueColors(
  paint: QRProps["bgColor"],
  fallback: string
): RGBAColor[] | null {
  const normalized = normalizeColorConfig(paint, fallback);
  if (normalized.type === "image") {
    return null;
  }
  // A palette hands its colors out across the dots: every one counts
  const colors = (
    normalized.type === "solid"
      ? [normalized.color]
      : normalized.type === "palette"
        ? normalized.colors
        : normalized.stops.map((stop) => stop.color)
  ).map(readColor);
  return colors.every((color) => color !== null && color.a >= 1)
    ? (colors as RGBAColor[])
    : null;
}

/** The colors of the dark shapes a shadow copies: the dots and the eyes. */
function darkColors(code: ShadowCode): RGBAColor[] | null {
  const paints: QRProps["bgColor"][] = [code.fgColor ?? DEFAULT_FGCOLOR];
  for (const paint of [code.eyeColor, code.dotColor]) {
    if (paint !== undefined) {
      paints.push(paint);
    }
  }
  for (const position of EYE_POSITIONS) {
    const eye = code.eyeColors?.[position];
    for (const paint of [eye?.outer, eye?.inner]) {
      if (paint !== undefined) {
        paints.push(paint);
      }
    }
  }
  const colors: RGBAColor[] = [];
  for (const paint of paints) {
    const read = opaqueColors(paint, DEFAULT_FGCOLOR);
    if (!read) {
      return null;
    }
    colors.push(...read);
  }
  return colors;
}

/** The shadow's color as picked (the default when it can't be read). */
function inkOf(shadow: QRShadow): RGBAColor {
  return (
    readColor(shadow.color || SHADOW_COLOR_DEFAULT) ??
    (parseColor(SHADOW_COLOR_DEFAULT) as RGBAColor)
  );
}

/**
 * How far from the background, to each decoder, a sliver of ink may read
 * on this code: the ink share of the smallest contrast between a
 * background color and a dark color (`shares[0]`, SHADOW_INK_SHARE, where
 * the background is the lighter of the two, `shares[1]`,
 * SHADOW_INK_SHARE_DARK, where the modules are the light ones). Null where
 * a paint can't be read.
 */
function inkBounds(
  code: ShadowCode,
  shares: InkShares = PLAIN_SHARES
): { lights: Lumas[]; room: Lumas } | null {
  const lights = opaqueColors(code.bgColor, DEFAULT_BGCOLOR)?.map(decoderLumas);
  const darks = darkColors(code)?.map(decoderLumas);
  if (!(lights && darks)) {
    return null;
  }
  const room: Lumas = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  for (const light of lights) {
    for (const dark of darks) {
      for (const decoder of [0, 1] as const) {
        const share = light[decoder] >= dark[decoder] ? shares[0] : shares[1];
        room[decoder] = Math.min(
          room[decoder],
          share * Math.abs(light[decoder] - dark[decoder])
        );
      }
    }
  }
  return { lights, room };
}

/**
 * The highest opacity at which `ink`'s sliver (the ink over the background
 * at that opacity) stays within the room every decoder has in `bounds`.
 */
function roomCeiling(
  ink: RGBAColor,
  bounds: { lights: Lumas[]; room: Lumas }
): number {
  const lumas = decoderLumas(ink);
  let ceiling = SHADOW_OPACITY_MAX;
  for (const light of bounds.lights) {
    for (const decoder of [0, 1] as const) {
      const delta = Math.abs(lumas[decoder] - light[decoder]);
      if (delta > LUMA_SLACK) {
        ceiling = Math.min(ceiling, bounds.room[decoder] / delta);
      }
    }
  }
  return Math.min(SHADOW_OPACITY_MAX, ceiling);
}

/**
 * The highest opacity the rule draws `ink` at on this code, never below
 * SHADOW_OPACITY_PLAIN: the sliver stays within the room every decoder
 * has. The plain range alone where a paint can't be read.
 */
function inkCeiling(ink: RGBAColor, code: ShadowCode): number {
  const bounds = inkBounds(code);
  if (!bounds) {
    return SHADOW_OPACITY_PLAIN;
  }
  return Math.max(SHADOW_OPACITY_PLAIN, roomCeiling(ink, bounds));
}

/** The shadow's opacity as picked, in range (the default when unset). */
function pickedOpacity(shadow: QRShadow): number {
  return clamp(
    shadow.opacity,
    SHADOW_OPACITY_DEFAULT,
    SHADOW_OPACITY_MIN,
    SHADOW_OPACITY_MAX
  );
}

/**
 * The closest color to `color` that the rule draws at `opacity` on this
 * code (its hue kept, its lightness moved toward the background), or null:
 * no ink reads at that opacity here (a paint can't be read, the
 * background's colors leave no common room, or the code takes no shadow),
 * or `opacity` is in the plain range, where every color is drawn as
 * picked (except under the blocks finish, whose rule holds at every
 * opacity).
 */
export function fitShadowInk(
  color: string | undefined,
  opacity: number | undefined,
  code: ShadowCode
): string | null {
  const picked = pickedOpacity({ opacity });
  const blocks = underBlocks(code);
  if (blocks ? blocksRefusal(code) : picked <= SHADOW_OPACITY_PLAIN) {
    return null;
  }
  const bounds = inkBounds(code, blocks ? BLOCKS_SHARES : PLAIN_SHARES);
  if (!bounds) {
    return null;
  }
  const lower: Lumas = [0, 0];
  const upper: Lumas = [255, 255];
  for (const light of bounds.lights) {
    for (const decoder of [0, 1] as const) {
      const reach = bounds.room[decoder] / picked;
      lower[decoder] = Math.max(lower[decoder], light[decoder] - reach);
      upper[decoder] = Math.min(upper[decoder], light[decoder] + reach);
    }
  }
  if (
    lower.some((luma, decoder) => luma > (upper[decoder] ?? 0) + LUMA_SLACK)
  ) {
    return null;
  }
  const fitted = fitLightness({ ...inkOf({ color }), a: 1 }, lower, upper);
  return fitted ? toHex(fitted) : null;
}

export interface ShadowAdjustment {
  /** The copy is drawn more see-through than picked, or closer */
  reason: "adjusted";
  /** The opacity the copy is drawn at */
  opacity: number;
  /** The closest ink that would be drawn at the picked opacity, if any */
  ink: string | null;
  /**
   * The shift the copy is drawn at, where the blocks finish brought it
   * closer than picked (SHADOW_BLOCKS_OFFSET_MAX); unset otherwise
   */
  shift?: { dx: number; dy: number };
  message: string;
  fix: string;
}

export interface ShadowRefusal {
  /** Which part of the design refuses a shadow */
  reason: "blocks";
  /**
   * Why the blocks finish takes none here: the dot shape
   * (BLOCKS_SHADOWLESS_BODIES), or colors the rule can't read (a picture,
   * a see-through color)
   */
  cause: "dots" | "colors";
  message: string;
  fix: string;
}

/** Why a shadow isn't drawn on a code, or how its opacity was moved. */
export type ShadowRisk = ShadowAdjustment | ShadowRefusal;

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * Why no shadow is drawn on this code under the blocks finish, or null
 * where the blocks rule draws one (and for any other finish).
 */
function blocksRefusal(code: ShadowCode): ShadowRefusal | null {
  if (!underBlocks(code)) {
    return null;
  }
  if (code.bodyPattern && BLOCKS_SHADOWLESS_BODIES.has(code.bodyPattern)) {
    return {
      reason: "blocks",
      cause: "dots",
      message: `A shadow isn't drawn with ${code.bodyPattern} dots under the blocks finish: they already read with little to spare there, and even a faint copy is missed by strict decoders`,
      fix: "Pick another dot shape or finish to show the shadow, or turn the shadow off",
    };
  }
  if (!inkBounds(code, BLOCKS_SHARES)) {
    return {
      reason: "blocks",
      cause: "colors",
      message:
        "A shadow isn't drawn under the blocks finish on a picture or a see-through color: the rule that keeps it scannable there reads the code's colors",
      fix: "Use solid colors or gradients for the background and the dots, or another finish",
    };
  }
  return null;
}

/**
 * How a shadow's opacity was moved on this code, or null when it is drawn
 * as picked (or there is none, or it wouldn't move). A copy above
 * SHADOW_OPACITY_PLAIN is an ink, drawn only as opaque as its lightness
 * allows (see the ink rule above); the scan score passes a `shadow` check
 * that names the opacity drawn.
 */
export function getShadowRisk(
  props: Pick<QRProps, "shadow"> & ShadowCode
): ShadowRisk | null {
  const refusal = props.shadow ? blocksRefusal(props) : null;
  if (refusal) {
    return refusal;
  }
  const drawn = resolveShadow(props.shadow, props);
  if (!(props.shadow && drawn)) {
    return null;
  }
  const picked = pickedOpacity(props.shadow);
  const lowered = drawn.opacity < picked - LUMA_SLACK;
  const asked = { dx: shiftOf(props.shadow.dx), dy: shiftOf(props.shadow.dy) };
  const closer = drawn.dx !== asked.dx || drawn.dy !== asked.dy;
  if (!(lowered || closer)) {
    return null;
  }
  const ink = lowered ? fitShadowInk(props.shadow.color, picked, props) : null;
  const blocks = underBlocks(props);
  const how = [
    lowered && `at ${percent(drawn.opacity)} instead of ${percent(picked)}`,
    closer &&
      `at most ${SHADOW_BLOCKS_OFFSET_MAX} of a module away instead of ${Math.max(Math.abs(asked.dx), Math.abs(asked.dy))}`,
  ].filter(Boolean);
  const why = blocks
    ? "the blocks' side faces already reach into the gaps between the dots, so a shadow there stays close and light"
    : "an ink this dark would cover the light dots next to the dark ones";
  let fix = "Pick another finish to have the shadow drawn as picked";
  if (lowered) {
    const lighter = ink
      ? `pick a lighter ink, such as ${ink}`
      : "pick a lighter ink";
    fix = `To have it drawn at ${percent(picked)}, ${lighter}`;
  }
  return {
    reason: "adjusted",
    opacity: drawn.opacity,
    ink,
    ...(closer && { shift: { dx: drawn.dx, dy: drawn.dy } }),
    message: `Shadow drawn ${how.join(" and ")} so the code still scans: ${why}`,
    fix,
  };
}

/** A shift as picked, in range (the default when unset). */
const shiftOf = (value: number | undefined) =>
  clamp(value, SHADOW_OFFSET_DEFAULT, -SHADOW_OFFSET_MAX, SHADOW_OFFSET_MAX);

/**
 * A shadow with its defaults filled in and its shift and opacity in range;
 * null without one, or when it wouldn't move (dx and dy both 0). With
 * `code`, it is the shadow drawn on that code: up to SHADOW_OPACITY_PLAIN
 * as picked, and above it as opaque as the ink rule allows; under the
 * blocks finish shifted at most SHADOW_BLOCKS_OFFSET_MAX and as opaque as
 * the blocks rule allows at any opacity, or null where that finish takes
 * no shadow (getShadowRisk says how it was moved, or why there is none).
 */
export function resolveShadow(
  shadow: QRShadow | undefined,
  code?: ShadowCode
): { color: string; opacity: number; dx: number; dy: number } | null {
  if (!shadow) {
    return null;
  }
  const blocks = code && underBlocks(code) ? code : null;
  if (blocks && blocksRefusal(blocks)) {
    return null;
  }
  const near = (value: number) =>
    blocks
      ? clamp(value, 0, -SHADOW_BLOCKS_OFFSET_MAX, SHADOW_BLOCKS_OFFSET_MAX)
      : value;
  const dx = near(shiftOf(shadow.dx));
  const dy = near(shiftOf(shadow.dy));
  if (dx === 0 && dy === 0) {
    return null;
  }
  const picked = pickedOpacity(shadow);
  let opacity = picked;
  if (blocks) {
    const bounds = inkBounds(blocks, BLOCKS_SHARES);
    const ceiling = bounds ? roomCeiling(inkOf(shadow), bounds) : picked;
    // An ink at the edge is drawn as picked, not a rounding error below it
    opacity = ceiling >= picked - LUMA_SLACK ? picked : ceiling;
  } else if (code && picked > SHADOW_OPACITY_PLAIN) {
    opacity = Math.min(picked, inkCeiling(inkOf(shadow), code));
  }
  return {
    color: shadow.color || SHADOW_COLOR_DEFAULT,
    opacity,
    dx,
    dy,
  };
}
