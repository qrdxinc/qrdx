/** @jsxImportSource ./jsx */
/** biome-ignore-all lint/style/noMagicNumbers: finish geometry and shades */
// Module finishes (`finish`): how each dark module is surfaced, on top of
// any body pattern and colour. Every finish is a few flat vector layers in
// shades of the module colour, one merged <path> per shade, so the SVG,
// the PNG rasterisers, the PDF and EPS exporters and the framework
// wrappers all paint the same picture, and a version-10 code gains a
// handful of elements rather than one per module. The shades come from the
// colour's OKLab lightness (utils/oklab.ts), so a finish works with any
// solid colour and with gradients (each stop is shaded). An image fill
// stays flat: shading would hide the picture.
//
// Scan safety: the module drawn in the colour itself (the base) is always
// there at full size, so a dark module keeps its mean darkness; lighter
// layers sit inside it and darker layers (a lower edge, a drop shadow, the
// side faces) reach only a fraction of a module into the light gaps, less
// than the shadow look's largest shift. The shades on a dot stay within
// FINISH_LUMA_RANGE grey levels of each other, so decoders see one tone
// there however large the image, and the alignment patterns take no layer
// that reaches into the gaps. tests/catalog-finish.test.ts decodes every
// finish with a spread of body patterns and colours at 4, 6 and 9 px per
// module through the camera model and in sharp renders, with jsQR and
// ZXing, and tests/catalog-finish-large.test.ts in sharp renders at 14 to
// 42 px per module. The finder eyes take the finish inside their own
// outlines (eye-finish.tsx), and with a few eye pairs and body patterns
// the finish isn't drawn at all (FLAT_FINISH_EYE_PAIRS, FLAT_FINISH_BODIES,
// below).
import type {
  BodyPattern,
  ColorConfig,
  CornerEyeDotPattern,
  CornerEyePattern,
  Modules,
  QRProps,
} from "../types";
import { normalizeColorConfig } from "../types/color-helpers";
import {
  EYE_POSITIONS,
  WITHDRAWN_BODY_PATTERNS,
  withdrawnFallback,
} from "../types/constants";
import type { ModuleFinish } from "../types/module-finish";
import {
  alignmentMask,
  clampModuleScale,
  isShapedBodyPattern,
  shapedBodyPaths,
} from "./body-patterns";
import { DEFAULT_BGCOLOR, DEFAULT_FGCOLOR } from "./constants";
import { type EyeShapeProps, eyeShapeOf } from "./eye-shapes";
import type { QRNode } from "./jsx/runtime";
import { getSolidColor } from "./utils/color";
import { compact, fmt } from "./utils/fmt";
import { oklchToRgb, rgbToOklch } from "./utils/oklab";
import { toHex6 } from "./utils/paint";
import { parseColor, type RGBAColor } from "./utils/parse-color";

// ── Shades ─────────────────────────────────────────────────────────────────

/** How far a highlight lightens the module colour (OKLab lightness). */
const LIGHT_STEP = 0.24;
/** How far an edge or a stud's rim darkens it. */
const DARK_STEP = 0.14;
/** How far a block's side faces move from the top face. */
const SIDE_STEP = 0.2;
/**
 * Lightness below which side faces lighten instead of darkening: black
 * can't darken, and a darker face reaching into the light gaps costs
 * mid-tone colours reads that a lighter one doesn't.
 */
const SIDE_FLIP = 0.62;
/** Share of the module colour in a clay shadow, over the background. */
const CLAY_SHADOW_MIX = 0.35;

const toLinear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** The grey level (0 to 255) a camera reads for an opaque colour. */
const luma = ({ r, g, b }: RGBAColor) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** The grey level ZXing reads for it (its weights differ from jsQR's). */
const zxingLuma = ({ r, g, b }: RGBAColor) => 0.299 * r + 0.587 * g + 0.114 * b;

/** How many grey levels apart two opaque colours read, by either decoder. */
const greyDistance = (a: RGBAColor, b: RGBAColor) =>
  Math.max(Math.abs(luma(a) - luma(b)), Math.abs(zxingLuma(a) - zxingLuma(b)));

/**
 * How far apart (grey levels, 0 to 255) the shades drawn inside a dot may
 * be. jsQR and ZXing threshold each 8 × 8 pixel block of the image against
 * the blocks around it and treat a block whose levels span 24 or less as
 * one tone. A lighter layer further from the colour than that, deep in a
 * run of dark modules, set a threshold of its own and read as light once a
 * module was wider than the few blocks they average over: gloss, clay,
 * keycap and studs lost reads of codes the flat body reads, from 24 px per
 * module (35 px in black; 14 px and ZXing at 9 px with dark brown dots) in
 * sharp renders (tests/catalog-finish-large.test.ts, 1 Dec 2026). The
 * darker and lighter shades of gloss, clay, keycap and studs stay within
 * this of each other (insideShades; gloss's lower edge is drawn just below
 * the dot, touching it). Clay's drop shadow and the blocks' side faces,
 * drawn only in the light gaps, keep their full step. The finder eyes keep
 * to the same line (eye-finish.tsx EYE_LUMA_RANGE).
 */
export const FINISH_LUMA_RANGE = 20;

/** WCAG relative luminance of an opaque colour. */
const luminance = ({ r, g, b }: RGBAColor) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

const WHITE: RGBAColor = { r: 255, g: 255, b: 255, a: 1 };

/** `color` composited over an opaque `backdrop`. */
const flatten = (color: RGBAColor, backdrop: RGBAColor): RGBAColor => ({
  r: color.r * color.a + backdrop.r * (1 - color.a),
  g: color.g * color.a + backdrop.g * (1 - color.a),
  b: color.b * color.a + backdrop.b * (1 - color.a),
  a: 1,
});

/** The worst WCAG contrast of `color` against `backgrounds` (opaque). */
function contrastWith(color: RGBAColor, backgrounds: RGBAColor[]): number {
  let worst = Number.POSITIVE_INFINITY;
  for (const background of backgrounds) {
    const a = luminance(flatten(color, background));
    const b = luminance(background);
    worst = Math.min(worst, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
  }
  return worst;
}

/**
 * Contrast against the background every shade keeps, the scan score's pass
 * line: a shade is moved toward the module colour until it holds it, so a
 * highlight never makes a readable colour unreadable.
 */
export const FINISH_CONTRAST_MIN = 4.5;

/** Halvings of the lightness step when a shade is moved back: well past a channel step. */
const FIT_STEPS = 16;

/**
 * `color` with its OKLab lightness moved by `delta` (its hue, chroma and
 * alpha kept), or as far toward that as keeps FINISH_CONTRAST_MIN against
 * every colour in `backgrounds`. A colour that is already past the line
 * comes back as it is: no shade would be readable.
 */
function fitShade(
  color: string,
  delta: number,
  backgrounds: RGBAColor[],
  lumaRange = Number.POSITIVE_INFINITY
): string {
  const parsed = parseColor(color);
  if (!parsed) {
    return color;
  }
  const lch = rgbToOklch(parsed);
  const at = (l: number) => oklchToRgb({ ...lch, l });
  const own = flatten(parsed, WHITE);
  const readable = (rgb: RGBAColor) => {
    const shown = flatten({ ...rgb, a: parsed.a }, WHITE);
    return (
      contrastWith(shown, backgrounds) >= FINISH_CONTRAST_MIN &&
      greyDistance(shown, own) <= lumaRange
    );
  };
  const target = Math.min(1, Math.max(0, lch.l + delta));
  if (readable(at(target))) {
    return withAlpha(at(target), parsed.a);
  }
  if (!readable(at(lch.l))) {
    return color;
  }
  let ok = lch.l;
  let past = target;
  for (let step = 0; step < FIT_STEPS; step++) {
    const l = (ok + past) / 2;
    if (readable(at(l))) {
      ok = l;
    } else {
      past = l;
    }
  }
  return withAlpha(at(ok), parsed.a);
}

/** "#rrggbb", with "aa" appended when `alpha` is below 1. */
function withAlpha(color: RGBAColor, alpha: number): string {
  const hex = toHex6(color);
  if (alpha >= 1) {
    return hex;
  }
  return `${hex}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0")}`;
}

/** Every colour of a paint (a gradient's stops; an image's underlay). */
function paintColors(paint: ColorConfig | undefined, fallback: string) {
  const normalized = normalizeColorConfig(paint, fallback);
  if (normalized.type === "solid") {
    return [normalized.color];
  }
  if (normalized.type === "image") {
    return [normalized.underlay ?? fallback];
  }
  if (normalized.type === "palette") {
    return normalized.colors;
  }
  return normalized.stops.map((stop) => stop.color);
}

/** The background's colours as they show: each over white paper, opaque. */
function backgroundsOf(bgColor: ColorConfig | undefined): RGBAColor[] {
  const colors = paintColors(bgColor, DEFAULT_BGCOLOR)
    .map((color) => parseColor(color))
    .filter((color): color is RGBAColor => color !== null)
    .map((color) => flatten(color, WHITE));
  return colors.length > 0 ? colors : [WHITE];
}

/** Each colour of a paint moved by `shade`; null for an image fill. */
function shadePaint(
  paint: ColorConfig,
  shade: (color: string) => string
): ColorConfig | null {
  const normalized = normalizeColorConfig(paint, DEFAULT_FGCOLOR);
  if (normalized.type === "image") {
    return null;
  }
  if (normalized.type === "solid") {
    return shade(normalized.color);
  }
  // A palette: each colour shaded (utils.tsx draws each colour's layers in
  // the shades of that colour alone)
  if (normalized.type === "palette") {
    return { ...normalized, colors: normalized.colors.map(shade) };
  }
  return {
    ...normalized,
    stops: normalized.stops.map((stop) => ({
      ...stop,
      color: shade(stop.color),
    })),
  };
}

/** The OKLab lightness of a paint's first colour. */
function lightnessOf(paint: ColorConfig): number {
  const parsed = parseColor(getSolidColor(paint, DEFAULT_FGCOLOR));
  return parsed ? rgbToOklch(parsed).l : 0;
}

/** The shades a finish is drawn in, each a paint like the module colour's. */
export interface FinishPaints {
  /** The highlight: a lighter module colour */
  light: ColorConfig;
  /** An edge or rim: a darker module colour */
  dark: ColorConfig;
  /** A block's side faces: darker, or lighter when the colour is very dark */
  side: ColorConfig;
  /** A clay module's drop shadow: the module colour mixed into the background */
  shadow: string;
}

/**
 * Finishes that draw a darker and a lighter shade on the dot: gloss's lower
 * edge sits just outside it but touches it, so it counts.
 */
const TWO_INSIDE: readonly ModuleFinish[] = [
  "gloss",
  "clay",
  "keycap",
  "studs",
];

/** How many grey levels from `color` a shade of it shows, over white. */
function shadeDistance(shade: string, color: string): number {
  const a = parseColor(shade);
  const b = parseColor(color);
  return a && b ? greyDistance(flatten(a, WHITE), flatten(b, WHITE)) : 0;
}

/**
 * Grey level (either decoder's) above which clay's and keycap's shades keep
 * to FINISH_LUMA_RANGE_LIGHT instead. Their lighter middle covers 60% of
 * the dot, on a dot drawn in the darker shade: in large sharp images jsQR
 * gives a block of it, next to a mostly dark block with a sliver of light
 * at a dot's edge, half its own level as a threshold, and in a dot this
 * light that low threshold spreads through the dark modules around it,
 * which then read as light. Greys up to 45 read every sharp render at 24
 * to 48 px per module with 20 levels; from 55 up, clay and keycap missed
 * more renders the lighter the dots (1 in 200 at 55, 18 at 85), and
 * within 8 levels only the stitch, which doesn't take clay, still missed
 * (tests/catalog-finish-large.test.ts, 1 Dec 2026). Gloss's spot and the
 * studs, under half the dot, read with 20 levels at every grey.
 */
const FINISH_DARK_GREY_MAX = 45;
/** The shade range of clay and keycap on dots lighter than that. */
const FINISH_LUMA_RANGE_LIGHT = 8;

/** The grey level a colour shows over white, the higher of the decoders'. */
function greyOf(color: string): number {
  const parsed = parseColor(color);
  if (!parsed) {
    return 0;
  }
  const shown = flatten(parsed, WHITE);
  return Math.max(luma(shown), zxingLuma(shown));
}

/** The grey levels `finish`'s shades on a dot of `color` keep to. */
function insideRange(finish: ModuleFinish, color: string): number {
  return (finish === "clay" || finish === "keycap") &&
    greyOf(color) > FINISH_DARK_GREY_MAX
    ? FINISH_LUMA_RANGE_LIGHT
    : FINISH_LUMA_RANGE;
}

/**
 * The darker and lighter shades of `color` drawn inside a dot, within
 * `range` grey levels of each other: half of it each, and what one can't
 * use goes to the other (black can't darken, so its highlight takes all
 * of it; white can't lighten).
 */
function insideShades(
  color: string,
  backgrounds: RGBAColor[],
  range: number
): { light: string; dark: string } {
  const half = range / 2;
  let dark = fitShade(color, -DARK_STEP, backgrounds, half);
  const light = fitShade(
    color,
    LIGHT_STEP,
    backgrounds,
    range - shadeDistance(dark, color)
  );
  const lightDistance = shadeDistance(light, color);
  if (lightDistance < half) {
    dark = fitShade(color, -DARK_STEP, backgrounds, range - lightDistance);
  }
  return { light, dark };
}

/**
 * The paints a finish draws `fgColor` with on `bgColor`, or null when no
 * finish is drawn: `finish` is flat or unset, or the modules are filled
 * with a picture. With `lumaRange`, every shade also stays within that many
 * grey levels (0 to 255) of the colour (the finder eyes, eye-finish.tsx);
 * without it, the shades drawn inside the dots do (FINISH_LUMA_RANGE).
 */
export function finishPaints(
  finish: ModuleFinish | undefined,
  fgColor: ColorConfig | undefined,
  bgColor: ColorConfig | undefined,
  lumaRange?: number
): FinishPaints | null {
  if (!finish || finish === "flat") {
    return null;
  }
  const fg = normalizeColorConfig(fgColor, DEFAULT_FGCOLOR);
  const backgrounds = backgroundsOf(bgColor);
  const shade = (delta: number, range: number | undefined) => (color: string) =>
    fitShade(color, delta, backgrounds, range);
  let light: ColorConfig | null;
  let dark: ColorConfig | null;
  if (lumaRange === undefined && TWO_INSIDE.includes(finish)) {
    // The dots: both shades inside, within FINISH_LUMA_RANGE of each other
    const pairs = new Map<string, { light: string; dark: string }>();
    const pair = (color: string) => {
      let shades = pairs.get(color);
      if (!shades) {
        shades = insideShades(color, backgrounds, insideRange(finish, color));
        pairs.set(color, shades);
      }
      return shades;
    };
    light = shadePaint(fg, (color) => pair(color).light);
    dark = shadePaint(fg, (color) => pair(color).dark);
  } else {
    light = shadePaint(fg, shade(LIGHT_STEP, lumaRange));
    dark = shadePaint(fg, shade(-DARK_STEP, lumaRange));
  }
  const sideStep = lightnessOf(fg) < SIDE_FLIP ? SIDE_STEP : -SIDE_STEP;
  const side = shadePaint(fg, shade(sideStep, lumaRange));
  if (!(light && dark && side)) {
    return null;
  }
  const fgSolid = parseColor(getSolidColor(fg, DEFAULT_FGCOLOR));
  const bgSolid = parseColor(getSolidColor(bgColor, DEFAULT_BGCOLOR));
  const over = bgSolid && bgSolid.a > 0 ? bgSolid : parseColor("#ffffff");
  const shadow =
    fgSolid && over
      ? toHex6({
          r: fgSolid.r * CLAY_SHADOW_MIX + over.r * (1 - CLAY_SHADOW_MIX),
          g: fgSolid.g * CLAY_SHADOW_MIX + over.g * (1 - CLAY_SHADOW_MIX),
          b: fgSolid.b * CLAY_SHADOW_MIX + over.b * (1 - CLAY_SHADOW_MIX),
          a: 1,
        })
      : "#9ca3af";
  return { light, dark, side, shadow };
}

// ── Geometry ───────────────────────────────────────────────────────────────

type Point = [number, number];

/** Radius factor of circle-mixed's smallest dots (as utils.tsx draws them). */
const CIRCLE_MIXED_SMALL = 0.9;

const SMALL_HALF = 0.357_143;
const LINE = 0.714_286;

function rect(x: number, y: number, w: number, h: number): string {
  return compact`M${x} ${y}h${w}v${h}h${-w}z`;
}

function circle(cx: number, cy: number, r: number): string {
  return compact`M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`;
}

function polygon(points: Point[]): string {
  return `${points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`)
    .join("")}Z`;
}

function rotated(points: Point[], cx: number, cy: number, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map(
    ([x, y]): Point => [
      cx + (x - cx) * cos - (y - cy) * sin,
      cy + (x - cx) * sin + (y - cy) * cos,
    ]
  );
}

/**
 * Outline of one module of the original nine patterns (utils.tsx
 * generateDataCircles draws them as elements with transforms; a finish needs
 * them as path data to merge), centred on (cx, cy), `unit` wide.
 */
export function originalModulePath(
  pattern: BodyPattern,
  cx: number,
  cy: number,
  unit: number,
  x: number,
  y: number
): string {
  const half = unit / 2;
  switch (pattern) {
    case "square":
      return rect(cx - half, cy - half, unit, unit);
    case "rounded": {
      const r = unit * 0.2;
      return (
        compact`M${cx - half + r} ${cy - half}h${unit - 2 * r}` +
        compact`a${r} ${r} 0 0 1 ${r} ${r}v${unit - 2 * r}` +
        compact`a${r} ${r} 0 0 1 ${-r} ${r}h${-(unit - 2 * r)}` +
        compact`a${r} ${r} 0 0 1 ${-r} ${-r}v${-(unit - 2 * r)}` +
        compact`a${r} ${r} 0 0 1 ${r} ${-r}z`
      );
    }
    case "circle-large":
      return circle(cx, cy, half);
    case "circle-mixed": {
      const factor =
        (x + y) % 3 === 0 ? CIRCLE_MIXED_SMALL : (x + y) % 2 === 0 ? 1 : 1.25;
      return circle(cx, cy, unit * 0.45 * factor);
    }
    case "small-square": {
      const h = unit * SMALL_HALF;
      return rect(cx - h, cy - h, 2 * h, 2 * h);
    }
    case "diamond": {
      const h = unit * SMALL_HALF;
      return polygon(
        rotated(
          [
            [cx - h, cy - h],
            [cx + h, cy - h],
            [cx + h, cy + h],
            [cx - h, cy + h],
          ],
          cx,
          cy,
          45
        )
      );
    }
    case "vertical-line": {
      // A bar as tall as the module and 0.71 of it wide (utils.tsx draws a
      // wide bar and rotates it)
      const w = unit * LINE;
      return rect(cx - w / 2, cy - half, w, unit);
    }
    case "pacman": {
      // A "D": half a module of rectangle and a half-disc, bulging right on
      // even cells and down on odd ones
      const hh = unit * SMALL_HALF;
      if ((x + y) % 2 === 0) {
        return compact`M${cx - half} ${cy - hh}V${cy + hh}H${cx}A${hh} ${hh} 0 0 0 ${cx} ${cy - hh}Z`;
      }
      return compact`M${cx + hh} ${cy - half}H${cx - hh}V${cy}A${hh} ${hh} 0 0 0 ${cx + hh} ${cy}Z`;
    }
    default:
      return circle(cx, cy, unit * 0.45);
  }
}

function isFinder(x: number, y: number, size: number) {
  return (
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
  );
}

interface BodyGeometry {
  margin: number;
  pixelSize: number;
  pattern: BodyPattern;
  plain: boolean;
  /** Draws only the modules this passes (a palette: one colour at a time) */
  only?: (x: number, y: number) => boolean;
  /** With `only`, each module's colour's drawing order (palette-body.ts) */
  order?: (x: number, y: number) => number;
}

/** Every dark data module's centre, in output units, with its cell. */
function darkCells(
  modules: Modules,
  geometry: BodyGeometry
): { x: number; y: number; cx: number; cy: number; alignment: boolean }[] {
  const { margin, pixelSize: cell, plain } = geometry;
  const size = modules.length;
  const isAlignment = plain ? () => false : alignmentMask(size);
  const cells: ReturnType<typeof darkCells> = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!modules[y]?.[x] || (!plain && isFinder(x, y, size))) {
        continue;
      }
      if (geometry.only && !geometry.only(x, y)) {
        continue;
      }
      cells.push({
        x,
        y,
        cx: (x + 0.5 + margin) * cell,
        cy: (y + 0.5 + margin) * cell,
        alignment: isAlignment(x, y),
      });
    }
  }
  return cells;
}

/**
 * Which modules a body path draws: all of them, the data modules only, or
 * the alignment patterns only (full-size squares, as flat).
 */
type BodyPart = "all" | "data" | "alignment";

/**
 * The whole body as one path: every dark module in `pattern` at `scale`
 * (clamped to the pattern's decode floor unless `exact`), alignment
 * patterns as squares (full size unless `exact`); or only one `part`.
 */
function bodyPath(
  modules: Modules,
  geometry: BodyGeometry,
  scale: number,
  exact: boolean,
  part: BodyPart = "all"
): string {
  const { margin, pixelSize: cell, pattern, plain } = geometry;
  if (isShapedBodyPattern(pattern)) {
    const { shapes, solid } = shapedBodyPaths(modules, {
      margin,
      pixelSize: cell,
      pattern,
      scale,
      plain,
      only: geometry.only,
      order: geometry.order,
      exactScale: exact,
    });
    return (
      (part === "alignment" ? "" : shapes.join("")) +
      (part === "data" ? "" : solid.join(""))
    );
  }
  const unit = cell * (exact ? scale : clampModuleScale(scale, pattern));
  const parts: string[] = [];
  for (const { x, y, cx, cy, alignment } of darkCells(modules, geometry)) {
    if (alignment ? part === "data" : part === "alignment") {
      continue;
    }
    if (alignment) {
      const side = exact ? unit : cell;
      parts.push(rect(cx - side / 2, cy - side / 2, side, side));
    } else {
      parts.push(originalModulePath(pattern, cx, cy, unit, x, y));
    }
  }
  return parts.join("");
}

/**
 * The blocks' side faces of each alignment pattern, drawn on its outside
 * only: the 5 × 5 pattern swept `depth` modules down and right, less the
 * pattern itself, so its rings stay flat.
 */
function alignmentSidePath(
  modules: Modules,
  geometry: BodyGeometry,
  depth: number
): string {
  if (geometry.plain) {
    return "";
  }
  const size = modules.length;
  const isAlignment = alignmentMask(size);
  const { margin, pixelSize: cell } = geometry;
  const w = 5 * cell;
  const d = depth * cell;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // The pattern's top-left module, drawn in this colour
      if (
        !isAlignment(x, y) ||
        isAlignment(x - 1, y) ||
        isAlignment(x, y - 1) ||
        (geometry.only && !geometry.only(x, y))
      ) {
        continue;
      }
      const x0 = (x + margin) * cell;
      const y0 = (y + margin) * cell;
      parts.push(
        polygon([
          [x0 + w, y0],
          [x0 + w + d, y0 + d],
          [x0 + w + d, y0 + w + d],
          [x0 + d, y0 + w + d],
          [x0, y0 + w],
          [x0 + w, y0 + w],
        ])
      );
    }
  }
  return parts.join("");
}

/**
 * One circle per dark data module, `r` modules wide, shifted by (dx, dy)
 * modules.
 */
function studPath(
  modules: Modules,
  geometry: BodyGeometry,
  r: number,
  dx: number,
  dy: number
): string {
  const cell = geometry.pixelSize;
  return darkCells(modules, geometry)
    .filter(({ alignment }) => !alignment)
    .map(({ cx, cy }) => circle(cx + dx * cell, cy + dy * cell, r * cell))
    .join("");
}

// ── Layers ─────────────────────────────────────────────────────────────────

/** `fill` (and `fill-opacity`) of one layer, as utils.tsx resolves paints. */
export interface FinishFill {
  fill: string;
  fillOpacity?: number;
}

/** The fills of a finish's shades (see FinishPaints), resolved by utils.tsx. */
export interface FinishFills {
  light: FinishFill;
  dark: FinishFill;
  side: FinishFill;
  shadow: FinishFill;
}

interface Layer {
  d: string;
  /** Unset: the base, which inherits the module colour from its group */
  fill?: FinishFill;
  /** Shift in modules */
  shift?: Point;
  /** Part of the dark footprint (the halo and the shadow look copy it) */
  footprint: boolean;
  /** Drawn in the light gaps, under every colour's dots (a palette) */
  gap?: boolean;
}

/** How far a gloss module's darker lower edge shows, in modules. */
export const GLOSS_EDGE = 0.08;
/** Size and lift of the gloss spot, relative to the module. */
export const GLOSS_SPOT = 0.42;
export const GLOSS_LIFT = 0.17;
/** A clay module's drop shadow shift, in modules. */
export const CLAY_SHADOW: Point = [0.12, 0.15];
/** Size of a clay module's lighter centre, relative to the module. */
export const CLAY_CENTRE = 0.6;
/** Size and lift of a keycap's top face, relative to its base. */
export const KEYCAP_TOP = 0.58;
export const KEYCAP_LIFT = 0.06;
/** A stud's radius and its rim's radius, in modules, and the rim's shift. */
export const STUD_RADIUS = 0.2;
export const STUD_RIM = 0.24;
export const STUD_RIM_SHIFT: Point = [0.03, 0.04];
export const STUD_LIFT = 0.02;
/** How far a block's side faces reach down and right, in modules. */
export const BLOCK_DEPTH = 0.2;
/** Copies of the top face that sweep out the side faces. */
export const BLOCK_STEPS = 3;

function finishLayers(
  finish: ModuleFinish,
  modules: Modules,
  geometry: BodyGeometry,
  moduleScale: number | undefined,
  fills: FinishFills,
  overlap = ""
): Layer[] {
  const { pattern } = geometry;
  const base = clampModuleScale(moduleScale, pattern);
  // Every layer but the base leaves the alignment patterns out, and they
  // are drawn flat, in the module colour: like a finder eye, an alignment
  // pattern is found by the runs across its rings, and with depth drawn
  // into its light ring, or a lighter middle in each of its modules, jsQR
  // took a spot in the data for it and missed sharp renders from 14 px per
  // module (blocks, light on dark) and from 24 px (blocks with star, stitch
  // and other dots; clay and keycap in mid-tones)
  // (tests/catalog-finish-large.test.ts, 1 Dec 2026). Under blocks it is
  // moved down and right by a quarter of the depth, with side faces that
  // deep on its outside only (alignmentSidePath): left where it was, off
  // the dots around it, whose depth moves them, the camera model lost a
  // read at 6 px per module with a centre logo (tests/catalog-finish.test.ts);
  // moved by half the depth, jsQR missed large renders of circle,
  // circle-mixed and star dots at 42 px per module
  const body = (scale: number, exact: boolean) =>
    bodyPath(modules, geometry, scale, exact, "data");
  // The base layer at full size, alignment patterns included, with a
  // palette colour's overlaps
  const top = () => bodyPath(modules, geometry, base, false) + overlap;
  // The data modules at full size, for a base drawn in a shade (clay,
  // keycap), and the alignment patterns flat over it
  const shadedTop = () => body(base, false) + overlap;
  const alignment: Layer = {
    d: bodyPath(modules, geometry, base, false, "alignment"),
    footprint: true,
  };
  // A layer that reaches into the light gaps: gloss's lower edge, clay's
  // drop shadow, the blocks' side faces
  const gaps = (margin = geometry.margin) =>
    bodyPath(modules, { ...geometry, margin }, base, false, "data");
  switch (finish) {
    case "gloss":
      return [
        {
          d: gaps(),
          fill: fills.dark,
          shift: [0, GLOSS_EDGE],
          footprint: false,
          gap: true,
        },
        { d: top(), footprint: true },
        {
          d: body(base * GLOSS_SPOT, true),
          fill: fills.light,
          shift: [0, -GLOSS_LIFT * base],
          footprint: false,
        },
      ];
    case "clay":
      // The rim is the darker shade and the centre the lighter one, so the
      // module reads as dark as the flat one
      return [
        {
          d: gaps(),
          fill: fills.shadow,
          shift: CLAY_SHADOW,
          footprint: true,
          gap: true,
        },
        { d: shadedTop(), fill: fills.dark, footprint: true },
        alignment,
        {
          d: body(base * CLAY_CENTRE, true),
          fill: fills.light,
          footprint: false,
        },
      ];
    case "keycap":
      // A darker base plate under a lighter top face, as with clay. The
      // plate is the module at full size, a palette colour's overlaps
      // included: shrunk to 0.9 for a gap between keys, the light lines
      // between neighbouring keys made rings decoders took for finder
      // patterns, and jsQR and ZXing missed reads of marginal eye pairs
      // (circle and message frames, palettes) that the flat code makes
      // (tests/catalog-finish-eyes-keycap.test.ts, 1 Dec 2026)
      return [
        { d: shadedTop(), fill: fills.dark, footprint: true },
        alignment,
        {
          d: body(base * KEYCAP_TOP, true),
          fill: fills.light,
          shift: [0, -KEYCAP_LIFT * base],
          footprint: false,
        },
      ];
    case "studs":
      return [
        { d: top(), footprint: true },
        {
          d: studPath(
            modules,
            geometry,
            STUD_RIM * base,
            STUD_RIM_SHIFT[0] * base,
            STUD_RIM_SHIFT[1] * base
          ),
          fill: fills.dark,
          footprint: false,
        },
        {
          d: studPath(
            modules,
            geometry,
            STUD_RADIUS * base,
            0,
            -STUD_LIFT * base
          ),
          fill: fills.light,
          footprint: false,
        },
      ];
    case "blocks": {
      // The side faces: the top face swept down and right, back to front.
      // A copy shifted by the same amount on both axes is the body laid out
      // with a larger margin, so the sweep is one path.
      const sweep: string[] = [];
      for (let step = BLOCK_STEPS; step >= 1; step--) {
        const shift = (BLOCK_DEPTH * step) / BLOCK_STEPS;
        sweep.push(gaps(geometry.margin + shift));
      }
      // The alignment patterns: flat, moved down and right by a quarter of
      // the depth, with side faces that deep (alignmentSidePath)
      const lift = BLOCK_DEPTH / 4;
      return [
        {
          d:
            sweep.join("") +
            alignmentSidePath(
              modules,
              { ...geometry, margin: geometry.margin + lift },
              lift
            ),
          fill: fills.side,
          footprint: true,
          gap: true,
        },
        { d: shadedTop(), footprint: true },
        { ...alignment, shift: [lift, lift] },
      ];
    }
    default:
      return [{ d: top(), footprint: true }];
  }
}

export interface FinishedBody {
  /** The layers to draw where the flat body was, inside the body's fill group */
  layers: QRNode[];
  /**
   * `layers` split in two: the ones drawn in the light gaps (gloss's lower
   * edge, clay's drop shadow, the blocks' side faces), which carry their
   * own fill, and the rest. A palette draws every colour's `under` before
   * any colour's `over`, so no colour's depth lands on another's dots.
   */
  under: QRNode[];
  over: QRNode[];
  /** The dark footprint, unfilled, for the halo and the shadow look */
  silhouette: QRNode[];
}

/**
 * Renders the data modules with a finish: the body in `pattern` at
 * `scale` (`moduleScale`) plus the finish's layers around and inside it,
 * each a single path. The base layer carries no fill, so it takes the
 * module colour (and gradient) from the group it is drawn in; the other
 * layers are filled with `fills`.
 */
export function renderFinishedBody(
  modules: Modules,
  options: {
    margin: number;
    pixelSize: number;
    pattern: BodyPattern;
    scale?: number;
    /** Decorative modules (a circle code's ring): no finders or alignment */
    plain?: boolean;
    finish: ModuleFinish;
    fills: FinishFills;
    /** Draws only the modules this passes (a palette: one colour at a time) */
    only?: (x: number, y: number) => boolean;
    /** With `only`, each module's colour's drawing order */
    order?: (x: number, y: number) => number;
    /**
     * With `only`, where this colour reaches under the next one
     * (palette-body.ts), added to the base layer
     */
    overlap?: string;
  }
): FinishedBody {
  const geometry: BodyGeometry = {
    margin: options.margin,
    pixelSize: options.pixelSize,
    pattern: withdrawnFallback(WITHDRAWN_BODY_PATTERNS, options.pattern),
    plain: options.plain ?? false,
    ...(options.only && { only: options.only }),
    ...(options.order && { order: options.order }),
  };
  const cell = options.pixelSize;
  const layers = finishLayers(
    options.finish,
    modules,
    geometry,
    options.scale,
    options.fills,
    options.overlap
  ).filter((layer) => layer.d !== "");
  const translate = (shift: Point | undefined) =>
    shift && (shift[0] !== 0 || shift[1] !== 0)
      ? compact`translate(${shift[0] * cell},${shift[1] * cell})`
      : undefined;
  const key = options.plain ? "decoration" : "body";
  const nodes = layers.map((layer, index) => (
    <path
      d={layer.d}
      key={`${key}-${options.finish}-${index}`}
      transform={translate(layer.shift)}
      {...layer.fill}
    />
  ));
  return {
    layers: nodes,
    under: nodes.filter((_node, index) => layers[index]?.gap),
    over: nodes.filter((_node, index) => !layers[index]?.gap),
    silhouette: layers
      .filter((layer) => layer.footprint)
      .map((layer, index) => (
        <path
          d={layer.d}
          key={`${key}-${options.finish}-footprint-${index}`}
          transform={translate(layer.shift)}
        />
      )),
  };
}

// ── Eye pairs ──────────────────────────────────────────────────────────────

/**
 * Eye pairs (a frame with a centre, at any of the three eyes) a finish
 * isn't drawn with: the dots and the eyes stay flat, so the code reads as
 * it does flat. The cushion frame with the rounded-triangle centre reads
 * flat in jsQR at 4 px per module with little to spare (ZXing misses it
 * there flat too), and keycap's and studs' texture on the dots tipped
 * jsQR's finder search: keycap made a false finder beside an eye, studs
 * moved the module size jsQR measures on the rings. Neither had a drawing
 * that read it, and flat dots under studded eyes missed it too
 * (tests/catalog-finish-eyes-*.test.ts, 1 Dec 2026). With every other
 * pair, every finish reads wherever the flat code reads.
 */
export const FLAT_FINISH_EYE_PAIRS: Record<
  Exclude<ModuleFinish, "flat">,
  readonly (readonly [CornerEyePattern, CornerEyeDotPattern])[]
> = {
  gloss: [],
  clay: [],
  keycap: [["cushion", "rounded-triangle"]],
  studs: [["cushion", "rounded-triangle"]],
  blocks: [],
};

/**
 * The first eye of the code (its frame and centre, per-eye shapes
 * included) that `finish` isn't drawn with (FLAT_FINISH_EYE_PAIRS), or
 * null when the finish is drawn with all three.
 */
export function finishEyePair(
  finish: ModuleFinish | undefined,
  eyes: EyeShapeProps
): { outer: CornerEyePattern; inner: CornerEyeDotPattern } | null {
  if (!finish || finish === "flat") {
    return null;
  }
  const pairs = FLAT_FINISH_EYE_PAIRS[finish];
  for (const position of EYE_POSITIONS) {
    const eye = eyeShapeOf(eyes, position);
    if (
      pairs.some(([outer, inner]) => eye.outer === outer && eye.inner === inner)
    ) {
      return eye;
    }
  }
  return null;
}

// ── Body patterns ──────────────────────────────────────────────────────────

/**
 * Body patterns a finish isn't drawn on: the dots and the eyes stay flat,
 * so the code reads as it does flat. Leaf dots meet at their rounded
 * corners with slivers of light between them, and stitches cross with
 * slivers between their strokes; in large sharp images (35 px per module
 * and up) clay's lighter middle, and keycap's on leaf, set jsQR's
 * thresholds off there (see FINISH_DARK_GREY_MAX): on leaf with every
 * colour lighter than black, on stitch with mid-tones even with the
 * shades 8 grey levels apart (tests/catalog-finish-large.test.ts, 1 Dec
 * 2026). With the shades that large images need, clay lost a camera read
 * of light small-square dots on a dark background at 4 px per module, and
 * blocks one of light diamond dots with the alignment pattern drawn flat
 * (tests/catalog-finish.test.ts).
 */
export const FLAT_FINISH_BODIES: Record<
  Exclude<ModuleFinish, "flat">,
  readonly BodyPattern[]
> = {
  gloss: [],
  clay: ["leaf", "stitch", "small-square"],
  keycap: ["leaf"],
  studs: [],
  blocks: ["diamond"],
};

/**
 * True when `finish` is drawn on dots of `bodyPattern` (the default
 * circle when unset; a retired pattern as the one it draws as), false
 * when it isn't drawn there (FLAT_FINISH_BODIES) or there is no finish.
 */
export function finishDrawnOn(
  finish: ModuleFinish | undefined,
  bodyPattern: BodyPattern | undefined
): boolean {
  if (!finish || finish === "flat") {
    return false;
  }
  const body = withdrawnFallback(
    WITHDRAWN_BODY_PATTERNS,
    bodyPattern ?? "circle"
  );
  return !FLAT_FINISH_BODIES[finish].includes(body);
}

// ── Palettes ───────────────────────────────────────────────────────────────

/**
 * True unless `fgColor` is a palette a finish isn't drawn on: one with a
 * colour lighter than FINISH_DARK_GREY_MAX, or with colours more than
 * FINISH_LUMA_RANGE grey levels apart. Neighbouring dots of two colours
 * further apart than that are already two tones to a decoder, and a
 * finish's shades on top of them set jsQR's thresholds off in large sharp
 * images: a palette of navy tones (greys 22 to 78) missed with gloss, clay
 * and blocks at 42 px per module, and black dots among dark violet and
 * indigo ones (greys 0 to 31) with gloss and studs at 35, while dark slate
 * tones (greys 22 to 40) read every render (tests/catalog-finish-large.test.ts,
 * 1 Dec 2026). The code is then drawn flat, dots and eyes.
 */
export function finishDrawnOnPaint(fgColor: ColorConfig | undefined): boolean {
  const normalized = normalizeColorConfig(fgColor, DEFAULT_FGCOLOR);
  if (normalized.type !== "palette") {
    return true;
  }
  const greys = normalized.colors.map(greyOf);
  const lightest = Math.max(...greys);
  return (
    lightest <= FINISH_DARK_GREY_MAX &&
    lightest - Math.min(...greys) <= FINISH_LUMA_RANGE
  );
}

// ── Risk ───────────────────────────────────────────────────────────────────

export interface FinishRisk {
  /**
   * "picture": the finish isn't drawn, the modules are a picture.
   * "eyes": the finish isn't drawn with one of the code's eye pairs
   * (FLAT_FINISH_EYE_PAIRS): with it, the finish cost reads the flat code
   * makes.
   * "body": the finish isn't drawn on this body pattern
   * (FLAT_FINISH_BODIES), for the same reason.
   * "palette": the finish isn't drawn on this palette (finishDrawnOnPaint),
   * for the same reason.
   * "contrast": the finish isn't visible, the dots' colour is already at or
   * past the contrast line, so no shade of it would be readable.
   */
  reason: "picture" | "eyes" | "body" | "palette" | "contrast";
  message: string;
  fix: string;
}

/**
 * Why a finish isn't drawn or isn't visible on this code: null when it is
 * drawn in shades that keep FINISH_CONTRAST_MIN against the background
 * (every background colour, every gradient stop). Shades are fitted to that
 * line (finishPaints), so a finish never costs a readable colour its
 * contrast; a colour that is already past the line gets no shade, and the
 * finish shows nothing. A finish isn't drawn either with an eye pair it
 * cost reads with (FLAT_FINISH_EYE_PAIRS; pass the code's eye shapes) or
 * on a body pattern or a palette it cost reads on (FLAT_FINISH_BODIES,
 * finishDrawnOnPaint; pass `bodyPattern`). Art modes draw their own body
 * and ignore the finish, which is no risk.
 */
export function getFinishRisk(
  props: Pick<
    QRProps,
    "finish" | "fgColor" | "bgColor" | "art" | "bodyPattern"
  > &
    EyeShapeProps
): FinishRisk | null {
  if (!props.finish || props.finish === "flat" || props.art) {
    return null;
  }
  const paints = finishPaints(props.finish, props.fgColor, props.bgColor);
  if (!paints) {
    return {
      reason: "picture",
      message: `The ${props.finish} finish isn't drawn on a picture fill: its shades would hide the picture`,
      fix: "Use a colour or a gradient for the dots, or the flat finish",
    };
  }
  const eye = finishEyePair(props.finish, props);
  if (eye) {
    return {
      reason: "eyes",
      message: `The ${props.finish} finish isn't drawn with ${eye.outer} eye frames and ${eye.inner} centres: with them, scanners missed reads the flat code makes`,
      fix: "Pick another eye frame or centre to see the finish",
    };
  }
  if (!finishDrawnOn(props.finish, props.bodyPattern)) {
    const body = withdrawnFallback(
      WITHDRAWN_BODY_PATTERNS,
      props.bodyPattern ?? "circle"
    );
    return {
      reason: "body",
      message: `The ${props.finish} finish isn't drawn on ${body} dots: with them, scanners missed reads of large images that the flat code makes`,
      fix: "Pick another dot shape to see the finish",
    };
  }
  if (!finishDrawnOnPaint(props.fgColor)) {
    return {
      reason: "palette",
      message: `The ${props.finish} finish isn't drawn on this palette: with colours this light or this far apart, scanners missed reads of large images that the flat code makes`,
      fix: "Use dark palette colours close to each other, or one colour, to see the finish",
    };
  }
  const backgrounds = backgroundsOf(props.bgColor);
  const colors = paintColors(props.fgColor, DEFAULT_FGCOLOR)
    .map((color) => parseColor(color))
    .filter((color): color is RGBAColor => color !== null);
  let worst = Number.POSITIVE_INFINITY;
  for (const color of colors) {
    worst = Math.min(worst, contrastWith(flatten(color, WHITE), backgrounds));
  }
  if (worst >= FINISH_CONTRAST_MIN) {
    return null;
  }
  const ratio = Math.round(worst * 10) / 10;
  return {
    reason: "contrast",
    message: `The ${props.finish} finish isn't visible: the dots read ${ratio}:1 against the background, and a shade of them would read below ${FINISH_CONTRAST_MIN}:1`,
    fix: "Use a darker dot colour or a lighter background",
  };
}
