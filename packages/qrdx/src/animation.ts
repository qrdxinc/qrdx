/** biome-ignore-all lint/style/noMagicNumbers: animation timing, layout and pixel maths */
/** biome-ignore-all lint/suspicious/noBitwiseOperators: 5x7 glyph bit packing */
// Scan-safe QR animations. Finder patterns, the quiet zone and module
// contrast stay locked on every keyframe; motion lives in a CTA badge, a
// frame, a sheen, a highlight wave, or a TV lower-third overlay around the
// code. Frames are composited on RGBA pixels so GIF and Lottie need no
// MediaRecorder.

import type { QRProps } from "../types";
import type { QRArtPixels } from "./art";
import { DEFAULT_MARGIN } from "./constants";
import { withQRSize } from "./download";
import { getQRAsCanvas } from "./export";
import { getFrameDimensions, getFrameLayout, isFrameActive } from "./frame";
import { getQRModuleCount } from "./print";
import { getLayoutMargin } from "./qr-shape";
import {
  getScanScoreFromPixels,
  PIXEL_SCORE_MIN_CODE_WIDTH,
} from "./scan-score";
import { encodeSymbol } from "./symbol";
import { resolveErrorLevel } from "./utils";
import { wellFormed } from "./utils/well-formed";

/** Curated scan-safe animation presets. */
export const ANIMATION_PRESETS = [
  "cta-pulse",
  "frame-entrance",
  "gradient-shimmer",
  "module-wave",
  "tv-lower-third",
] as const;

export type AnimationPreset = (typeof ANIMATION_PRESETS)[number];

export const ANIMATION_DEFAULTS = {
  size: 480,
  fps: 12,
  durationMs: 2000,
  ctaText: "SCAN ME",
} as const;

export const ANIMATION_LIMITS = {
  minSize: 96,
  maxSize: 1280,
  minFps: 6,
  maxFps: 24,
  minDurationMs: 800,
  maxDurationMs: 4000,
  maxFrames: 48,
} as const;

export interface AnimationOptions {
  preset: AnimationPreset;
  /** QR width in pixels (the artwork grows with padding and overlays). */
  size?: number;
  fps?: number;
  durationMs?: number;
  /** Badge or lower-third copy. ASCII letters, digits and spaces. */
  ctaText?: string;
}

export interface AnimationFrameSet {
  frames: QRArtPixels[];
  width: number;
  height: number;
  fps: number;
  delayCs: number;
  preset: AnimationPreset;
  /** Where the QR square sits in each frame, for scan checks */
  qrX: number;
  qrY: number;
  qrSize: number;
}

export class AnimationScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnimationScanError";
  }
}

interface Layout {
  width: number;
  height: number;
  qrX: number;
  qrY: number;
  qrSize: number;
  pad: number;
  badgeTop: number;
  badgeHeight: number;
  panelX: number;
  spareX: boolean;
  spareY: boolean;
}

interface LockMask {
  width: number;
  height: number;
  /** 1 where the pixel must stay as the still artwork */
  locked: Uint8Array;
}

const PRESET_SET = new Set<string>(ANIMATION_PRESETS);

const clampInt = (
  value: number,
  min: number,
  max: number,
  fallback: number
): number => {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
};

/** True when `value` is one of the curated presets. */
export function isAnimationPreset(value: string): value is AnimationPreset {
  return PRESET_SET.has(value);
}

const resolveOptions = (
  options: AnimationOptions
): Required<AnimationOptions> => {
  if (!isAnimationPreset(options.preset)) {
    throw new RangeError(`Unknown animation preset: ${String(options.preset)}`);
  }
  const text = (options.ctaText ?? ANIMATION_DEFAULTS.ctaText)
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .slice(0, 16);
  return {
    preset: options.preset,
    size: clampInt(
      options.size ?? ANIMATION_DEFAULTS.size,
      ANIMATION_LIMITS.minSize,
      ANIMATION_LIMITS.maxSize,
      ANIMATION_DEFAULTS.size
    ),
    fps: clampInt(
      options.fps ?? ANIMATION_DEFAULTS.fps,
      ANIMATION_LIMITS.minFps,
      ANIMATION_LIMITS.maxFps,
      ANIMATION_DEFAULTS.fps
    ),
    durationMs: clampInt(
      options.durationMs ?? ANIMATION_DEFAULTS.durationMs,
      ANIMATION_LIMITS.minDurationMs,
      ANIMATION_LIMITS.maxDurationMs,
      ANIMATION_DEFAULTS.durationMs
    ),
    ctaText: text.length > 0 ? text : ANIMATION_DEFAULTS.ctaText,
  };
};

const frameCountFor = (fps: number, durationMs: number): number => {
  const count = Math.round((durationMs / 1000) * fps);
  return Math.min(ANIMATION_LIMITS.maxFrames, Math.max(2, count));
};

const evenSize = (value: number): number =>
  value % 2 === 0 ? value : value + 1;

const layoutFor = (
  preset: AnimationPreset,
  artWidth: number,
  artHeight: number,
  qrX: number,
  qrY: number,
  qrSize: number
): Layout => {
  const pad = Math.max(12, Math.round(qrSize * 0.08));
  const badgeHeight =
    preset === "cta-pulse" || preset === "frame-entrance"
      ? Math.max(28, Math.round(qrSize * 0.16))
      : 0;
  const panel = preset === "tv-lower-third" ? Math.round(qrSize * 0.95) : 0;
  const rawWidth = artWidth + pad * 2 + panel;
  const rawHeight = artHeight + pad * 2 + badgeHeight;
  return {
    // H.264 needs even frame sizes; pad a spare pixel rather than crop.
    width: evenSize(rawWidth),
    height: evenSize(rawHeight),
    qrX: Math.round(qrX + pad),
    qrY: Math.round(qrY + pad),
    qrSize: Math.round(qrSize),
    pad,
    badgeTop: artHeight + pad * 2,
    badgeHeight,
    panelX: artWidth + pad * 2,
    spareX: rawWidth % 2 === 1,
    spareY: rawHeight % 2 === 1,
  };
};

const setPixel = (
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number
): void => {
  if (x < 0 || y < 0 || x >= width) {
    return;
  }
  const height = data.length / (width * 4);
  if (y >= height) {
    return;
  }
  const at = (y * width + x) * 4;
  const srcA = a / 255;
  const dstA = (data[at + 3] as number) / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) {
    data[at] = 0;
    data[at + 1] = 0;
    data[at + 2] = 0;
    data[at + 3] = 0;
    return;
  }
  data[at] = Math.round(
    (r * srcA + (data[at] as number) * dstA * (1 - srcA)) / outA
  );
  data[at + 1] = Math.round(
    (g * srcA + (data[at + 1] as number) * dstA * (1 - srcA)) / outA
  );
  data[at + 2] = Math.round(
    (b * srcA + (data[at + 2] as number) * dstA * (1 - srcA)) / outA
  );
  data[at + 3] = Math.round(outA * 255);
};

const fillRect = (
  pixels: QRArtPixels,
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a: number
): void => {
  const x1 = Math.min(pixels.width, Math.ceil(x0 + w));
  const y1 = Math.min(pixels.height, Math.ceil(y0 + h));
  const xStart = Math.max(0, Math.floor(x0));
  const yStart = Math.max(0, Math.floor(y0));
  for (let y = yStart; y < y1; y++) {
    for (let x = xStart; x < x1; x++) {
      setPixel(
        pixels.data as Uint8ClampedArray,
        pixels.width,
        x,
        y,
        r,
        g,
        b,
        a
      );
    }
  }
};

const fillRoundRect = (
  pixels: QRArtPixels,
  x0: number,
  y0: number,
  w: number,
  h: number,
  radius: number,
  r: number,
  g: number,
  b: number,
  a: number
): void => {
  const rad = Math.max(0, Math.min(radius, w / 2, h / 2));
  const x1 = x0 + w;
  const y1 = y0 + h;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      const insideX = cx >= x0 + rad && cx <= x1 - rad;
      const insideY = cy >= y0 + rad && cy <= y1 - rad;
      let inside = insideX || insideY;
      if (!inside) {
        const dx = cx < x0 + rad ? x0 + rad - cx : cx - (x1 - rad);
        const dy = cy < y0 + rad ? y0 + rad - cy : cy - (y1 - rad);
        inside = dx * dx + dy * dy <= rad * rad;
      }
      if (inside && cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) {
        setPixel(
          pixels.data as Uint8ClampedArray,
          pixels.width,
          x,
          y,
          r,
          g,
          b,
          a
        );
      }
    }
  }
};

// 5x7 glyphs for A-Z, 0-9 and space. Each row is 5 bits, high bit leftmost.
const GLYPHS: Record<string, readonly number[]> = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [14, 17, 1, 6, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 19, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [1, 1, 1, 1, 17, 17, 14],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [14, 17, 16, 14, 1, 17, 14],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
};

const drawText = (
  pixels: QRArtPixels,
  text: string,
  x: number,
  y: number,
  scale: number,
  r: number,
  g: number,
  b: number
): void => {
  const glyphW = 6 * scale;
  for (let index = 0; index < text.length; index++) {
    const glyph = GLYPHS[text[index] as string] ?? GLYPHS[" "];
    for (let row = 0; row < 7; row++) {
      const bits = (glyph as readonly number[])[row] as number;
      for (let col = 0; col < 5; col++) {
        if (((bits >> (4 - col)) & 1) === 0) {
          continue;
        }
        fillRect(
          pixels,
          x + index * glyphW + col * scale,
          y + row * scale,
          scale,
          scale,
          r,
          g,
          b,
          255
        );
      }
    }
  }
};

const mutable = (pixels: QRArtPixels): Uint8ClampedArray => {
  if (pixels.data instanceof Uint8ClampedArray) {
    return pixels.data;
  }
  return Uint8ClampedArray.from(pixels.data);
};

const copyPixel = (data: Uint8ClampedArray, from: number, to: number): void => {
  data[to] = data[from] as number;
  data[to + 1] = data[from + 1] as number;
  data[to + 2] = data[from + 2] as number;
  data[to + 3] = data[from + 3] as number;
};

/** Copy the last painted column/row into a spare even-size pixel. */
const fillSpareEdge = (
  pixels: QRArtPixels,
  spareX: boolean,
  spareY: boolean
): void => {
  const out = mutable(pixels);
  if (spareX && pixels.width >= 2) {
    for (let y = 0; y < pixels.height; y++) {
      const last = (y * pixels.width + pixels.width - 1) * 4;
      copyPixel(out, last - 4, last);
    }
  }
  if (spareY && pixels.height >= 2) {
    for (let x = 0; x < pixels.width; x++) {
      const last = ((pixels.height - 1) * pixels.width + x) * 4;
      copyPixel(out, last - pixels.width * 4, last);
    }
  }
};

const blit = (
  dest: QRArtPixels,
  src: QRArtPixels,
  dx: number,
  dy: number
): void => {
  const out = mutable(dest);
  for (let y = 0; y < src.height; y++) {
    const ty = dy + y;
    if (ty < 0 || ty >= dest.height) {
      continue;
    }
    for (let x = 0; x < src.width; x++) {
      const tx = dx + x;
      if (tx < 0 || tx >= dest.width) {
        continue;
      }
      const from = (y * src.width + x) * 4;
      const to = (ty * dest.width + tx) * 4;
      out[to] = src.data[from] as number;
      out[to + 1] = src.data[from + 1] as number;
      out[to + 2] = src.data[from + 2] as number;
      out[to + 3] = src.data[from + 3] as number;
    }
  }
};

const copyLocked = (
  dest: QRArtPixels,
  still: QRArtPixels,
  mask: LockMask
): void => {
  const out = mutable(dest);
  for (let pixel = 0; pixel < mask.locked.length; pixel++) {
    if (mask.locked[pixel] !== 1) {
      continue;
    }
    const at = pixel * 4;
    out[at] = still.data[at] as number;
    out[at + 1] = still.data[at + 1] as number;
    out[at + 2] = still.data[at + 2] as number;
    out[at + 3] = still.data[at + 3] as number;
  }
};

const markRect = (
  mask: LockMask,
  x0: number,
  y0: number,
  w: number,
  h: number
): void => {
  const x1 = Math.min(mask.width, Math.ceil(x0 + w));
  const y1 = Math.min(mask.height, Math.ceil(y0 + h));
  for (let y = Math.max(0, Math.floor(y0)); y < y1; y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < x1; x++) {
      mask.locked[y * mask.width + x] = 1;
    }
  }
};

const buildLockMask = (
  layout: Layout,
  still: QRArtPixels,
  props: QRProps
): LockMask => {
  const mask: LockMask = {
    width: still.width,
    height: still.height,
    locked: new Uint8Array(still.width * still.height),
  };
  // Quiet padding around the artwork
  markRect(mask, 0, 0, still.width, layout.pad);
  markRect(
    mask,
    0,
    still.height - layout.pad - layout.badgeHeight,
    still.width,
    layout.pad
  );
  markRect(mask, 0, 0, layout.pad, still.height);
  markRect(
    mask,
    still.width - layout.pad - (layout.width - layout.panelX),
    0,
    layout.pad,
    still.height
  );

  const symbol = encodeSymbol(
    props.value,
    resolveErrorLevel(props),
    props.exactLevel
  ).size;
  const margin = getLayoutMargin(
    symbol,
    props.margin ?? DEFAULT_MARGIN,
    props.shape
  );
  const modules = getQRModuleCount(props);
  const modulePx = layout.qrSize / modules;
  const finder = 8 * modulePx;
  const origins: [number, number][] = [
    [
      layout.qrX + margin * modulePx - modulePx,
      layout.qrY + margin * modulePx - modulePx,
    ],
    [
      layout.qrX + (margin + symbol - 8) * modulePx,
      layout.qrY + margin * modulePx - modulePx,
    ],
    [
      layout.qrX + margin * modulePx - modulePx,
      layout.qrY + (margin + symbol - 8) * modulePx,
    ],
  ];
  for (const [fx, fy] of origins) {
    markRect(mask, fx, fy, finder, finder);
  }
  // Quiet zone of the QR itself
  const quiet = Math.max(margin, 1) * modulePx;
  markRect(mask, layout.qrX, layout.qrY, layout.qrSize, quiet);
  markRect(
    mask,
    layout.qrX,
    layout.qrY + layout.qrSize - quiet,
    layout.qrSize,
    quiet
  );
  markRect(mask, layout.qrX, layout.qrY, quiet, layout.qrSize);
  markRect(
    mask,
    layout.qrX + layout.qrSize - quiet,
    layout.qrY,
    quiet,
    layout.qrSize
  );
  return mask;
};

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

const drawCtaBadge = (
  frame: QRArtPixels,
  layout: Layout,
  text: string,
  scale: number,
  alpha: number
): void => {
  if (layout.badgeHeight <= 0) {
    return;
  }
  const badgeW = Math.min(
    frame.width - layout.pad * 2,
    Math.round(layout.qrSize * 0.72)
  );
  const badgeH = Math.round(layout.badgeHeight * 0.72 * scale);
  const x = Math.round((frame.width - badgeW * scale) / 2);
  const y = layout.badgeTop + Math.round((layout.badgeHeight - badgeH) / 2);
  fillRoundRect(
    frame,
    x,
    y,
    Math.round(badgeW * scale),
    badgeH,
    badgeH / 2,
    17,
    17,
    17,
    Math.round(255 * alpha)
  );
  const glyphScale = Math.max(1, Math.round(badgeH / 12));
  const textW = text.length * 6 * glyphScale;
  drawText(
    frame,
    text,
    x + Math.round((badgeW * scale - textW) / 2),
    y + Math.round((badgeH - 7 * glyphScale) / 2),
    glyphScale,
    255,
    255,
    255
  );
};

const applyShimmer = (
  frame: QRArtPixels,
  layout: Layout,
  t: number,
  wave: boolean
): void => {
  const band = Math.max(8, Math.round(layout.qrSize * 0.12));
  const travel = layout.qrSize + band;
  const pos = wave
    ? layout.qrY + t * travel - band
    : layout.qrX + t * travel - band;
  for (let y = layout.qrY; y < layout.qrY + layout.qrSize; y++) {
    for (let x = layout.qrX; x < layout.qrX + layout.qrSize; x++) {
      const axis = wave ? y : x + (y - layout.qrY) * 0.15;
      const dist = Math.abs(axis - pos);
      if (dist > band) {
        continue;
      }
      const strength = (1 - dist / band) * (wave ? 28 : 22);
      const at = (y * frame.width + x) * 4;
      const out = mutable(frame);
      out[at] = Math.min(255, (out[at] as number) + strength);
      out[at + 1] = Math.min(255, (out[at + 1] as number) + strength);
      out[at + 2] = Math.min(255, (out[at + 2] as number) + strength);
    }
  }
};

const drawEntranceFrame = (
  frame: QRArtPixels,
  layout: Layout,
  t: number
): void => {
  const progress = easeOut(Math.min(1, t * 1.4));
  const inset = Math.round((1 - progress) * layout.pad);
  fillRoundRect(
    frame,
    layout.pad - 4 + inset,
    layout.pad - 4 + inset,
    layout.qrSize + 8 - inset * 2,
    layout.qrSize + 8 - inset * 2,
    10,
    17,
    17,
    17,
    Math.round(40 + 80 * progress)
  );
};

const drawLowerThird = (
  frame: QRArtPixels,
  layout: Layout,
  text: string,
  t: number
): void => {
  const slide = easeOut(Math.min(1, t * 1.6));
  const panelW = frame.width - layout.panelX - layout.pad;
  const x = layout.panelX + Math.round((1 - slide) * panelW);
  fillRoundRect(
    frame,
    x,
    layout.pad,
    panelW,
    frame.height - layout.pad * 2,
    12,
    17,
    17,
    17,
    Math.round(230 * slide)
  );
  const glyphScale = Math.max(2, Math.round(layout.qrSize / 90));
  drawText(
    frame,
    text,
    x + 16,
    layout.qrY + Math.round(layout.qrSize * 0.38),
    glyphScale,
    255,
    255,
    255
  );
};

const paintPreset = (
  frame: QRArtPixels,
  layout: Layout,
  preset: AnimationPreset,
  text: string,
  t: number
): void => {
  if (preset === "cta-pulse") {
    const pulse = 1 + 0.08 * Math.sin(t * Math.PI * 2);
    drawCtaBadge(frame, layout, text, pulse, 1);
    return;
  }
  if (preset === "frame-entrance") {
    drawEntranceFrame(frame, layout, t);
    drawCtaBadge(frame, layout, text, 1, easeOut(Math.min(1, t * 1.5)));
    return;
  }
  if (preset === "gradient-shimmer") {
    applyShimmer(frame, layout, t, false);
    return;
  }
  if (preset === "module-wave") {
    applyShimmer(frame, layout, t, true);
    return;
  }
  drawLowerThird(frame, layout, text, t);
};

const readCanvasPixels = (canvas: HTMLCanvasElement): QRArtPixels => {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not get canvas context");
  }
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { data, width: canvas.width, height: canvas.height };
};

const artworkPlacement = (
  props: QRProps,
  size: number
): {
  artWidth: number;
  artHeight: number;
  qrX: number;
  qrY: number;
  qrSize: number;
} => {
  const frame = props.frame;
  if (isFrameActive(frame) && frame) {
    const layout = getFrameLayout(size, frame, props.bgColor);
    return {
      artWidth: layout.width,
      artHeight: layout.height,
      qrX: layout.qrX,
      qrY: layout.qrY,
      qrSize: layout.qrSize,
    };
  }
  const art = getFrameDimensions(size, frame);
  return {
    artWidth: art.width,
    artHeight: art.height,
    qrX: 0,
    qrY: 0,
    qrSize: size,
  };
};

/**
 * Still artwork plus one composited frame per tick. Finder patterns and the
 * quiet zone are copied back from the still image after each overlay.
 */
export async function renderAnimationFrames(
  props: QRProps,
  options: AnimationOptions
): Promise<AnimationFrameSet> {
  const resolved = resolveOptions(options);
  const sized = withQRSize(props, resolved.size);
  const canvas = (await getQRAsCanvas(
    sized,
    "image/png",
    true
  )) as HTMLCanvasElement;
  let art: QRArtPixels;
  try {
    art = readCanvasPixels(canvas);
  } finally {
    canvas.remove();
  }
  const place = artworkPlacement(sized, resolved.size);
  const layout = layoutFor(
    resolved.preset,
    art.width,
    art.height,
    place.qrX,
    place.qrY,
    place.qrSize
  );
  const still: QRArtPixels = {
    width: layout.width,
    height: layout.height,
    data: new Uint8ClampedArray(layout.width * layout.height * 4),
  };
  blit(still, art, layout.pad, layout.pad);
  fillSpareEdge(still, layout.spareX, layout.spareY);
  const mask = buildLockMask(layout, still, sized);
  const count = frameCountFor(resolved.fps, resolved.durationMs);
  const frames: QRArtPixels[] = [];
  for (let index = 0; index < count; index++) {
    const t = count === 1 ? 0 : index / (count - 1);
    const frame: QRArtPixels = {
      width: still.width,
      height: still.height,
      data: new Uint8ClampedArray(still.data),
    };
    paintPreset(frame, layout, resolved.preset, resolved.ctaText, t);
    copyLocked(frame, still, mask);
    frames.push(frame);
  }
  return {
    frames,
    width: still.width,
    height: still.height,
    fps: resolved.fps,
    delayCs: Math.max(2, Math.round(100 / resolved.fps)),
    preset: resolved.preset,
    qrX: layout.qrX,
    qrY: layout.qrY,
    qrSize: layout.qrSize,
  };
}

const cropQr = (frame: QRArtPixels, layout: Layout): QRArtPixels => {
  const size = Math.round(layout.qrSize);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = ((layout.qrY + y) * frame.width + (layout.qrX + x)) * 4;
      const to = (y * size + x) * 4;
      data[to] = frame.data[from] as number;
      data[to + 1] = frame.data[from + 1] as number;
      data[to + 2] = frame.data[from + 2] as number;
      data[to + 3] = frame.data[from + 3] as number;
    }
  }
  return { data, width: size, height: size };
};

const upscaleNearest = (pixels: QRArtPixels, target: number): QRArtPixels => {
  if (pixels.width >= target) {
    return pixels;
  }
  const data = new Uint8ClampedArray(target * target * 4);
  for (let y = 0; y < target; y++) {
    const sy = Math.min(
      pixels.height - 1,
      Math.floor((y * pixels.height) / target)
    );
    for (let x = 0; x < target; x++) {
      const sx = Math.min(
        pixels.width - 1,
        Math.floor((x * pixels.width) / target)
      );
      const from = (sy * pixels.width + sx) * 4;
      const to = (y * target + x) * 4;
      data[to] = pixels.data[from] as number;
      data[to + 1] = pixels.data[from + 1] as number;
      data[to + 2] = pixels.data[from + 2] as number;
      data[to + 3] = pixels.data[from + 3] as number;
    }
  }
  return { data, width: target, height: target };
};

const decodeQr = async (
  pixels: QRArtPixels,
  expected: string
): Promise<boolean> => {
  const decode = (await import("jsqr")).default;
  const found = decode(
    Uint8ClampedArray.from(pixels.data),
    pixels.width,
    pixels.height,
    { inversionAttempts: "dontInvert" }
  );
  // The code holds the text as it was encoded
  return found?.data === wellFormed(expected);
};

/**
 * Throws an AnimationScanError when a sampled keyframe no longer decodes, or
 * when `getScanScoreFromPixels` grades it `fails` while the still code did
 * not. Finder lock happens before this check.
 */
export async function assertAnimationScans(
  props: QRProps,
  frames: AnimationFrameSet
): Promise<void> {
  const expected = props.value;
  if (!expected) {
    throw new AnimationScanError("Animation needs a value to scan");
  }
  if (frames.frames.length < 1) {
    throw new AnimationScanError("Animation has no frames to scan");
  }
  const liveLayout: Layout = {
    width: frames.width,
    height: frames.height,
    qrX: frames.qrX,
    qrY: frames.qrY,
    qrSize: frames.qrSize,
    pad: 0,
    badgeTop: 0,
    badgeHeight: 0,
    panelX: frames.width,
    spareX: false,
    spareY: false,
  };

  const stillCrop = cropQr(frames.frames[0] as QRArtPixels, liveLayout);
  const stillScorePixels = upscaleNearest(
    stillCrop,
    PIXEL_SCORE_MIN_CODE_WIDTH
  );
  const stillScore = await getScanScoreFromPixels(
    withQRSize({ ...props, frame: undefined }, stillCrop.width),
    stillScorePixels
  );

  const last = frames.frames.length - 1;
  const samples = [0, Math.floor(last / 2), last];
  for (const index of samples) {
    const crop = cropQr(frames.frames[index] as QRArtPixels, liveLayout);
    if (!(await decodeQr(crop, expected))) {
      throw new AnimationScanError(
        `Animation frame ${index} no longer scans to the code's value`
      );
    }
    const scored = await getScanScoreFromPixels(
      withQRSize({ ...props, frame: undefined }, crop.width),
      upscaleNearest(crop, PIXEL_SCORE_MIN_CODE_WIDTH)
    );
    if (stillScore.grade !== "fails" && scored.grade === "fails") {
      throw new AnimationScanError(
        `Animation frame ${index} dropped the scan score to fails`
      );
    }
  }
}
