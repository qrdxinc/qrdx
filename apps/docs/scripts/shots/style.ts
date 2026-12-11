// The two looks every docs picture gets, applied here and never by hand, in
// the clean look of the docs (styles/clean-docs.css):
//
// - "window": the captured region, square, inside a hairline, on the quiet
//   grey of the docs' picture frame (.dx-frame, --hc-bg2) with generous
//   padding. No shadow.
// - "focus": the dialog or control the step is about stays crisp, inside a
//   hairline, while the rest of the capture is softly blurred and dimmed
//   behind it; then the window treatment around that.
//
// Captures come in at 2x (a 1440 px viewport is a 2880 px PNG). Output is
// WebP between 1600 and 2000 px wide. No device chrome, no arrows, no
// gradients, no shadows, no text burned in.
import sharp, { type Sharp } from "sharp";
import type { Box, Theme } from "./types";

/** Device pixel ratio of the captures. */
export const SCALE = 2;

/** Final width of a window-look picture (clamped: a narrow crop stays narrower). */
const TARGET_WIDTH = 1800;
const MIN_WIDTH = 1600;
const MAX_WIDTH = 2000;

/** The docs' picture frame grey (clean.css --hc-bg2, light and dark). */
const BACKDROP: Record<Theme, string> = { light: "#fafafa", dark: "#0f0f11" };
/**
 * The hairline round the captured surface (--hc-line2), so a white page edge
 * reads as an edge. 2 CSS px at capture scale: the picture is shown at about
 * half its width, where it draws as one.
 */
const EDGE: Record<Theme, string> = { light: "#d4d4d8", dark: "#2e2e33" };
const EDGE_WIDTH = 2 * SCALE;

export interface Styled {
  webp: Buffer;
  width: number;
  height: number;
}

function roundedMask(width: number, height: number, radius: number): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
}

/**
 * A surface (PNG) inside its hairline: the line is drawn outside it, so no
 * pixel of the capture is covered. Square, or with the element's own corner
 * radius (a capture of a rounded control).
 */
async function edged(
  surface: Buffer,
  theme: Theme,
  radius = 0,
): Promise<{ png: Buffer; width: number; height: number }> {
  const { width, height } = await sharp(surface).metadata();
  if (!(width && height)) throw new Error("edged: surface has no size");
  const inner =
    radius > 0
      ? await sharp(surface)
          .composite([
            { input: roundedMask(width, height, radius), blend: "dest-in" },
          ])
          .png()
          .toBuffer()
      : surface;
  const outer = {
    width: width + 2 * EDGE_WIDTH,
    height: height + 2 * EDGE_WIDTH,
  };
  const outerRadius = radius > 0 ? radius + EDGE_WIDTH : 0;
  const png = await sharp({
    create: {
      ...outer,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${outer.width}" height="${outer.height}"><rect width="${outer.width}" height="${outer.height}" rx="${outerRadius}" ry="${outerRadius}" fill="${EDGE[theme]}"/></svg>`,
        ),
        left: 0,
        top: 0,
      },
      { input: inner, left: EDGE_WIDTH, top: EDGE_WIDTH },
    ])
    .png()
    .toBuffer();
  return { png, ...outer };
}

/** Clamps a 2x pixel box to the image. */
function clamp(box: Box, width: number, height: number): Box {
  const x = Math.max(0, Math.round(box.x));
  const y = Math.max(0, Math.round(box.y));
  return {
    x,
    y,
    width: Math.min(width - x, Math.round(box.width)),
    height: Math.min(height - y, Math.round(box.height)),
  };
}

/** A box grown by `margin` on every side, kept inside the image. */
function grow(box: Box, margin: number, width: number, height: number): Box {
  const x = Math.max(0, box.x - margin);
  const y = Math.max(0, box.y - margin);
  return {
    x,
    y,
    width: Math.min(width, box.x + box.width + margin) - x,
    height: Math.min(height, box.y + box.height + margin) - y,
  };
}

/** sharp's extract() region for a box. */
const extractRegion = (box: Box) => ({
  left: box.x,
  top: box.y,
  width: box.width,
  height: box.height,
});

/** Converts a CSS-pixel box (from the page) to capture pixels. */
export const scaled = (box: Box): Box => ({
  x: box.x * SCALE,
  y: box.y * SCALE,
  width: box.width * SCALE,
  height: box.height * SCALE,
  ...(box.radius !== undefined && { radius: box.radius * SCALE }),
});

/**
 * The window look around a surface (a PNG region): hairline edge, padding,
 * the frame's grey; then scaled to the target width.
 */
async function frame(surface: Sharp, theme: Theme): Promise<Styled> {
  const edgedSurface = await edged(await surface.png().toBuffer(), theme);
  const { width, height } = edgedSurface;

  // Generous padding; a narrow capture (a phone, one card) gets more at the
  // sides, so every picture is at least TARGET_WIDTH wide without upscaling.
  const padY = 56 * SCALE;
  const padX = Math.max(padY, Math.ceil((TARGET_WIDTH - width) / 2));

  const composed = sharp({
    create: {
      width: width + padX * 2,
      height: height + padY * 2,
      channels: 3,
      background: BACKDROP[theme],
    },
  }).composite([{ input: edgedSurface.png, left: padX, top: padY }]);

  const total = width + padX * 2;
  const outWidth = Math.min(
    MAX_WIDTH,
    Math.max(MIN_WIDTH, Math.min(TARGET_WIDTH, total)),
  );
  const resized = sharp(await composed.png().toBuffer()).resize({
    width: outWidth,
    kernel: "lanczos3",
  });
  const webp = await resized
    .webp({ quality: 82, effort: 5, smartSubsample: true })
    .toBuffer();
  const meta = await sharp(webp).metadata();
  return { webp, width: meta.width ?? outWidth, height: meta.height ?? 0 };
}

/** The window look of a capture, or of a region of it (capture pixels). */
export async function windowLook(
  png: Buffer,
  theme: Theme,
  region?: Box,
): Promise<Styled> {
  const image = sharp(png);
  const { width, height } = await image.metadata();
  if (!(width && height)) throw new Error("windowLook: capture has no size");
  const surface = region
    ? image.extract(extractRegion(clamp(region, width, height)))
    : image;
  return frame(sharp(await surface.png().toBuffer()), theme);
}

/**
 * The focus look: `focus` (capture pixels) stays as captured, everything
 * else in the region around it is blurred and dimmed; then the window look.
 */
export async function focusLook(
  png: Buffer,
  theme: Theme,
  focus: Box,
  options: { margin?: number } = {},
): Promise<Styled> {
  const image = sharp(png);
  const { width, height } = await image.metadata();
  if (!(width && height)) throw new Error("focusLook: capture has no size");
  const crisp = clamp(focus, width, height);
  const margin = (options.margin ?? 96) * SCALE;
  const region = grow(crisp, margin, width, height);

  const backdrop = await image
    .clone()
    .extract(extractRegion(region))
    .blur(9 * SCALE)
    // The app already dims the page behind a dialog; this only softens it.
    .modulate({ brightness: theme === "light" ? 1.02 : 0.82, saturation: 0.8 })
    .composite([
      {
        input: {
          create: {
            width: region.width,
            height: region.height,
            channels: 4,
            background:
              theme === "light"
                ? { r: 255, g: 255, b: 255, alpha: 0.2 }
                : { r: 0, g: 0, b: 0, alpha: 0.22 },
          },
        },
        blend: "over",
      },
    ])
    .png()
    .toBuffer();

  // The crisp surface inside its hairline, square, or following the
  // element's own corner radius, so nothing of the page behind shows in its
  // corners. No shadow: the blur and the line set it apart.
  const radius = Math.round(focus.radius ?? 0);
  const crispPng = await sharp(png)
    .extract(extractRegion(crisp))
    .png()
    .toBuffer();
  const crispEdged = await edged(crispPng, theme, radius);

  // The blurred region grows by the line's width on every side, so the
  // element's hairline fits even where the element touches the capture's
  // edge.
  const grown = await sharp(backdrop)
    .extend({
      top: EDGE_WIDTH,
      bottom: EDGE_WIDTH,
      left: EDGE_WIDTH,
      right: EDGE_WIDTH,
      background: BACKDROP[theme],
    })
    .png()
    .toBuffer();
  const surface = sharp(grown).composite([
    {
      input: crispEdged.png,
      left: crisp.x - region.x,
      top: crisp.y - region.y,
    },
  ]);
  return frame(sharp(await surface.png().toBuffer()), theme);
}

/** A poster for a clip: the window look of its first frame (JPEG from the screencast). */
export async function posterLook(jpeg: Buffer, theme: Theme): Promise<Styled> {
  return frame(sharp(jpeg), theme);
}
