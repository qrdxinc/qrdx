// What the panel draws and inserts: the content's props in the chosen design
// (a style preset with its colors, or a saved QRdx theme), at the size the
// code goes into the document, and whether it goes in as vector shapes or as
// a PNG. Pure, so the tests run it under Node.

import { type QRCodeProps, resolveQRCodeProps, toSVGString } from "qrdx";
import { buildQRProps, type QRStyle } from "./presets";
import { type SavedTheme, themeProps } from "./themes";
import { REFUSAL_MESSAGES, svgToVector, type VectorArt } from "./vector";

export type DesignChoice =
  | { kind: "preset"; style: QRStyle }
  | { kind: "theme"; theme: SavedTheme };

/** How wide (document units) the code goes in unless the person changes it. */
export const DEFAULT_INSERT_SIZE = 400;
export const MIN_INSERT_SIZE = 96;
export const MAX_INSERT_SIZE = 2000;

/** The PNG is drawn at twice the inserted size, up to this many pixels across. */
export const MAX_PNG_PIXELS = 4000;

export function clampInsertSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_INSERT_SIZE;
  return Math.min(
    MAX_INSERT_SIZE,
    Math.max(MIN_INSERT_SIZE, Math.round(value))
  );
}

/**
 * The error correction that caps how much the design's code holds: a
 * theme's level, or M for a preset, which draws long content at M (short
 * content at Q; see presetLevel).
 */
export function designLevel(choice: DesignChoice): "L" | "M" | "Q" | "H" {
  if (choice.kind === "preset") return "M";
  const { level } = choice.theme.style;
  return level === "L" || level === "M" || level === "H" ? level : "Q";
}

/**
 * `<QRCode>`'s props for `value` in the design, `size` across. `logo` is the
 * QRdx logo a theme shows when it shows a logo without its own (the panel
 * passes a copy it ships, so drawing never waits on qrdx.dev).
 */
export function designProps(
  value: string,
  choice: DesignChoice,
  size: number,
  logo?: string
): QRCodeProps {
  const props =
    choice.kind === "preset"
      ? buildQRProps(value, choice.style)
      : themeProps(value, choice.theme.style, logo);
  return { ...props, size };
}

/** The code's SVG markup for the props, as qrdx draws it. */
export function designMarkup(props: QRCodeProps): string {
  return toSVGString(resolveQRCodeProps(props));
}

export type InsertPlan =
  | { format: "vector"; art: VectorArt }
  | { format: "png"; reason: string };

/**
 * Vector when the design can be drawn as filled shapes in Adobe Express;
 * otherwise PNG, with the reason for the panel to show.
 */
export function planInsert(markup: string): InsertPlan {
  const result = svgToVector(markup);
  if (result.ok) return { format: "vector", art: result.art };
  return { format: "png", reason: REFUSAL_MESSAGES[result.refusal] };
}

/** The PNG's pixel width for a code inserted `width` units across. */
export function pngScale(width: number): number {
  return Math.max(1, Math.min(2, MAX_PNG_PIXELS / width));
}
