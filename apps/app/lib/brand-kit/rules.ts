import { FRAME_STYLES, type FrameStyle } from "qrdx/types";
import type { ThemeStyles } from "@/types/theme";
import {
  BRAND_KIT_FONTS,
  type BrandKitFont,
  EMPTY_BRAND_KIT,
  MAX_BRAND_COLORS,
  MAX_BRAND_LOGO_CHARS,
  MAX_BRAND_LOGOS,
  MAX_SCAN_SCORE,
  MIN_SCAN_SCORE,
  type WorkspaceBrandKit,
  type WorkspaceBrandKitColors,
  type WorkspaceBrandKitLogo,
} from "./types";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|webp|gif|svg\+xml)[;,]/;
const FRAME_STYLE_SET = new Set<string>([...FRAME_STYLES, "custom"]);
const FONT_SET = new Set<string>(BRAND_KIT_FONTS);
const MAX_COLOR_WALK = 32;
const MAX_LOGO_NAME = 40;

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!HEX.test(trimmed)) return null;
  const hex = trimmed.toLowerCase();
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex;
}

function uniqueHex(values: unknown, cap: number): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  const limit = Math.min(values.length, cap);
  for (let i = 0; i < limit; i += 1) {
    const hex = normalizeHex(values[i]);
    if (!hex || seen.has(hex)) continue;
    seen.add(hex);
    out.push(hex);
  }
  return out;
}

function uniqueFonts(values: unknown): BrandKitFont[] {
  if (!Array.isArray(values)) return [];
  const out: BrandKitFont[] = [];
  const seen = new Set<string>();
  const limit = Math.min(values.length, BRAND_KIT_FONTS.length);
  for (let i = 0; i < limit; i += 1) {
    const font = values[i];
    if (typeof font !== "string" || !FONT_SET.has(font) || seen.has(font)) {
      continue;
    }
    seen.add(font);
    out.push(font as BrandKitFont);
  }
  return out;
}

function uniqueFrames(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  const limit = Math.min(values.length, FRAME_STYLE_SET.size);
  for (let i = 0; i < limit; i += 1) {
    const frame = values[i];
    if (
      typeof frame !== "string" ||
      !FRAME_STYLE_SET.has(frame) ||
      seen.has(frame)
    ) {
      continue;
    }
    seen.add(frame);
    out.push(frame);
  }
  return out;
}

function parseLogo(value: unknown): WorkspaceBrandKitLogo | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || row.id.length < 1 || row.id.length > 64) {
    return null;
  }
  if (typeof row.name !== "string") return null;
  const name = row.name.trim().slice(0, MAX_LOGO_NAME);
  if (!name) return null;
  if (typeof row.dataUrl !== "string") return null;
  if (row.dataUrl.length > MAX_BRAND_LOGO_CHARS) return null;
  if (!DATA_IMAGE.test(row.dataUrl)) return null;
  return { id: row.id, name, dataUrl: row.dataUrl };
}

function parseLogos(values: unknown): WorkspaceBrandKitLogo[] {
  if (!Array.isArray(values)) return [];
  const out: WorkspaceBrandKitLogo[] = [];
  const seen = new Set<string>();
  const limit = Math.min(values.length, MAX_BRAND_LOGOS);
  for (let i = 0; i < limit; i += 1) {
    const logo = parseLogo(values[i]);
    if (!logo || seen.has(logo.id)) continue;
    seen.add(logo.id);
    out.push(logo);
  }
  return out;
}

function parseColors(value: unknown): WorkspaceBrandKitColors {
  const row =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    foreground: uniqueHex(row.foreground, MAX_BRAND_COLORS),
    background: uniqueHex(row.background, MAX_BRAND_COLORS),
    accent: uniqueHex(row.accent, MAX_BRAND_COLORS),
  };
}

function parseScore(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n)) return null;
  if (n < MIN_SCAN_SCORE || n > MAX_SCAN_SCORE) return null;
  return n;
}

/** Turns stored or submitted kit data into a safe kit. Invalid fields drop. */
export function parseBrandKit(input: unknown): WorkspaceBrandKit {
  if (!input || typeof input !== "object") return { ...EMPTY_BRAND_KIT };
  const row = input as Record<string, unknown>;
  const frames = uniqueFrames(row.frames);
  const defaultFrame =
    typeof row.defaultFrame === "string" &&
    row.defaultFrame !== "custom" &&
    FRAME_STYLE_SET.has(row.defaultFrame)
      ? row.defaultFrame
      : null;
  const mode = row.scanScoreMode === "warn" ? "warn" : "block";
  return {
    colors: parseColors(row.colors),
    logos: parseLogos(row.logos),
    fonts: uniqueFonts(row.fonts),
    frames,
    defaultFrame,
    lockDesign: row.lockDesign === true,
    minScanScore: parseScore(row.minScanScore),
    scanScoreMode: mode,
  };
}

function colorsOfPaint(paint: unknown, into: string[], depth: number): void {
  if (into.length >= MAX_COLOR_WALK || depth > 4) return;
  if (typeof paint === "string") {
    const hex = normalizeHex(paint);
    if (hex) into.push(hex);
    return;
  }
  if (!paint || typeof paint !== "object") return;
  const row = paint as Record<string, unknown>;
  if (typeof row.color === "string") {
    const hex = normalizeHex(row.color);
    if (hex) into.push(hex);
  }
  if (typeof row.underlay === "string") {
    const hex = normalizeHex(row.underlay);
    if (hex) into.push(hex);
  }
  const stops = row.stops ?? row.colors;
  if (Array.isArray(stops)) {
    const limit = Math.min(stops.length, MAX_COLOR_WALK);
    for (let i = 0; i < limit; i += 1) {
      const stop = stops[i];
      if (typeof stop === "string") colorsOfPaint(stop, into, depth + 1);
      else if (stop && typeof stop === "object") {
        colorsOfPaint((stop as { color?: unknown }).color, into, depth + 1);
      }
    }
  }
}

function allowed(hex: string, list: readonly string[]): boolean {
  if (list.length === 0) return true;
  return list.includes(hex);
}

function paintAllowed(paint: unknown, list: readonly string[]): boolean {
  if (list.length === 0 || paint === undefined || paint === null) return true;
  const found: string[] = [];
  colorsOfPaint(paint, found, 0);
  if (found.length === 0) return true;
  for (let i = 0; i < found.length; i += 1) {
    if (!allowed(found[i] as string, list)) return false;
  }
  return true;
}

export interface GuardrailIssue {
  path: string;
  message: string;
}

function frameStyleOf(style: ThemeStyles): string | null {
  const frame = style.frame;
  if (!frame || typeof frame !== "object") return null;
  const name = (frame as { style?: unknown }).style;
  return typeof name === "string" ? name : null;
}

function frameFontOf(style: ThemeStyles): string | null {
  const frame = style.frame;
  if (!frame || typeof frame !== "object") return null;
  const font = (frame as { font?: unknown }).font;
  if (typeof font === "string") return font;
  const spec = (frame as { spec?: { labels?: unknown } }).spec;
  const labels = spec?.labels;
  if (!Array.isArray(labels) || labels.length === 0) return null;
  const first = labels[0];
  if (!first || typeof first !== "object") return null;
  const labelFont = (first as { font?: unknown }).font;
  return typeof labelFont === "string" ? labelFont : "sans";
}

/**
 * Style problems against a locked Brand Kit. Empty when the kit is unlocked
 * or a list is empty (that dimension is not restricted).
 */
export function styleGuardrailIssues(
  style: ThemeStyles | null | undefined,
  kit: WorkspaceBrandKit,
  locked: boolean,
): GuardrailIssue[] {
  if (!locked || !style) return [];
  const issues: GuardrailIssue[] = [];
  const { colors } = kit;
  if (!paintAllowed(style.fgColor, colors.foreground)) {
    issues.push({
      path: "fgColor",
      message: "Foreground must be a Brand Kit color.",
    });
  }
  if (!paintAllowed(style.eyeColor, colors.foreground)) {
    issues.push({
      path: "eyeColor",
      message: "Eye color must be a Brand Kit color.",
    });
  }
  if (!paintAllowed(style.dotColor, colors.foreground)) {
    issues.push({
      path: "dotColor",
      message: "Dot color must be a Brand Kit color.",
    });
  }
  if (!paintAllowed(style.bgColor, colors.background)) {
    issues.push({
      path: "bgColor",
      message: "Background must be a Brand Kit color.",
    });
  }
  if (kit.logos.length > 0 && style.showLogo && style.customLogo) {
    const match = kit.logos.some((logo) => logo.dataUrl === style.customLogo);
    if (!match) {
      issues.push({
        path: "customLogo",
        message: "Logo must be one from the workspace Brand Kit.",
      });
    }
  }
  const frameStyle = frameStyleOf(style);
  if (
    kit.frames.length > 0 &&
    frameStyle &&
    frameStyle !== "none" &&
    !kit.frames.includes(frameStyle)
  ) {
    issues.push({
      path: "frame",
      message: "Frame must be one approved in the workspace Brand Kit.",
    });
  }
  const font = frameFontOf(style);
  if (
    kit.fonts.length > 0 &&
    font &&
    !kit.fonts.includes(font as BrandKitFont)
  ) {
    issues.push({
      path: "frame.font",
      message: "Frame font must be one approved in the workspace Brand Kit.",
    });
  }
  const frame = style.frame;
  if (frame && typeof frame === "object" && colors.accent.length > 0) {
    const frameColors: string[] = [];
    colorsOfPaint((frame as { color?: unknown }).color, frameColors, 0);
    colorsOfPaint(
      (frame as { background?: unknown }).background,
      frameColors,
      0,
    );
    for (let i = 0; i < frameColors.length; i += 1) {
      if (!allowed(frameColors[i] as string, colors.accent)) {
        issues.push({
          path: "frame.color",
          message: "Frame colors must be Brand Kit accent colors.",
        });
        break;
      }
    }
  }
  return issues;
}

export type ScanScoreDecision =
  | { ok: true }
  | { ok: false; reason: "block" | "warn"; min: number; score: number };

/** Whether `score` meets the workspace minimum. `override` is warn-mode only. */
export function scanScoreDecision(
  score: number,
  kit: Pick<WorkspaceBrandKit, "minScanScore" | "scanScoreMode">,
  override = false,
): ScanScoreDecision {
  const min = kit.minScanScore;
  if (min === null || min === undefined) return { ok: true };
  if (!Number.isFinite(score)) {
    return { ok: false, reason: "block", min, score: 0 };
  }
  if (score >= min) return { ok: true };
  if (kit.scanScoreMode === "warn" && override) return { ok: true };
  return {
    ok: false,
    reason: kit.scanScoreMode === "warn" ? "warn" : "block",
    min,
    score,
  };
}

/** Apply the kit's default frame when a new design has none. */
export function withBrandKitDefaults(
  style: ThemeStyles,
  kit: WorkspaceBrandKit,
): ThemeStyles {
  if (!kit.defaultFrame || kit.defaultFrame === "none") return style;
  if (style.frame) return style;
  if (!(FRAME_STYLES as readonly string[]).includes(kit.defaultFrame)) {
    return style;
  }
  return {
    ...style,
    frame: { style: kit.defaultFrame as FrameStyle },
  };
}
