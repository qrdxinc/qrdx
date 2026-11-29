// Palette editing for the paint picker: turning another paint into a
// palette and back, editing its colors (2 to PALETTE_COLORS_MAX), the
// presets, shades of one color, and the shuffle (a new seed). The engine
// draws the palette (qrdx palette.ts); this only shapes the value.
import {
  type ColorConfig,
  type Gradient,
  normalizeColorConfig,
  PALETTE_COLORS_MAX,
  PALETTE_COLORS_MIN,
  PALETTE_PRESETS,
  PALETTE_SEED_MAX,
  type PaletteMode,
  type PalettePaint,
  paletteShades,
} from "qrdx";
import { hslToRgb, parseColorString, rgbToHsl, toHex } from "./color-math";

export { PALETTE_COLORS_MAX, PALETTE_COLORS_MIN, PALETTE_PRESETS };

/** Colors a palette starts from when nothing better is at hand. */
const DEFAULT_PRESET = PALETTE_PRESETS[0];

/** The preset whose colors `paint` has, if any. */
export function presetOf(paint: PalettePaint): string | null {
  const own = paint.colors.map((color) => color.toLowerCase()).join(",");
  return (
    PALETTE_PRESETS.find(
      (preset) =>
        preset.colors.map((color) => color.toLowerCase()).join(",") === own,
    )?.id ?? null
  );
}

/**
 * `paint` as a palette: a palette stays itself; a gradient hands over its
 * stops' colors (2 to PALETTE_COLORS_MAX, in order); a solid color (or a
 * picture's underlay, else `target`) becomes four shades of itself, in
 * groups mode so it reads as pieces of one brand color.
 */
export function toPalette(paint: ColorConfig, target: string): PalettePaint {
  const given = normalizeColorConfig(paint);
  if (given.type === "palette") return given;
  if (given.type !== "solid" && given.type !== "image") {
    const colors = uniqueColors(
      [...given.stops]
        .sort((a, b) => a.offset - b.offset)
        .map((stop) => stop.color),
    );
    if (colors.length >= PALETTE_COLORS_MIN) {
      return { type: "palette", colors: colors.slice(0, PALETTE_COLORS_MAX) };
    }
  }
  const base =
    given.type === "solid"
      ? given.color
      : given.type === "image"
        ? (given.underlay ?? target)
        : target;
  return {
    type: "palette",
    colors: paletteShades(base, 4) ?? [...DEFAULT_PRESET.colors],
    mode: "groups",
  };
}

/** The colors with repeats dropped (case-insensitive), order kept. */
function uniqueColors(colors: string[]): string[] {
  const seen = new Set<string>();
  return colors.filter((color) => {
    const key = color.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A palette's colors as evenly spaced gradient stops. */
export function paletteToStops(paint: PalettePaint): Gradient["stops"] {
  const last = Math.max(1, paint.colors.length - 1);
  return paint.colors.map((color, index) => ({
    color,
    offset: Math.round((index * 100) / last),
  }));
}

/** `paint` with the color at `index` replaced. */
export function setPaletteColor(
  paint: PalettePaint,
  index: number,
  color: string,
): PalettePaint {
  const colors = [...paint.colors];
  if (index < 0 || index >= colors.length) return paint;
  colors[index] = color;
  return { ...paint, colors };
}

/**
 * A color to add after `index`: the hue a third of the way round from the
 * selected color, at its lightness (a tone of it when the color is grey),
 * so the new one reads against the background as the old one does.
 */
function partnerOf(color: string): string {
  const parsed = parseColorString(color);
  if (!parsed) return color;
  const hsl = rgbToHsl(parsed);
  const next =
    hsl.s < 10
      ? { ...hsl, l: hsl.l > 40 ? hsl.l - 15 : hsl.l + 15 }
      : { ...hsl, h: (hsl.h + 120) % 360 };
  return toHex(hslToRgb(next));
}

/**
 * `paint` with one more color after `index`, and that color's index; null
 * when the palette already holds PALETTE_COLORS_MAX.
 */
export function addPaletteColor(
  paint: PalettePaint,
  index: number,
): { paint: PalettePaint; index: number } | null {
  if (paint.colors.length >= PALETTE_COLORS_MAX) return null;
  const at = Math.min(Math.max(index, 0), paint.colors.length - 1);
  const colors = [...paint.colors];
  colors.splice(at + 1, 0, partnerOf(colors[at] ?? "#000000"));
  return { paint: { ...paint, colors }, index: at + 1 };
}

/**
 * `paint` without the color at `index`, and the index to select next; null
 * when only PALETTE_COLORS_MIN are left.
 */
export function removePaletteColor(
  paint: PalettePaint,
  index: number,
): { paint: PalettePaint; index: number } | null {
  if (paint.colors.length <= PALETTE_COLORS_MIN) return null;
  if (index < 0 || index >= paint.colors.length) return null;
  const colors = paint.colors.filter((_, at) => at !== index);
  return {
    paint: { ...paint, colors },
    index: Math.min(index, colors.length - 1),
  };
}

/** `paint` in another mode. */
export function setPaletteMode(
  paint: PalettePaint,
  mode: PaletteMode,
): PalettePaint {
  return { ...paint, mode };
}

/**
 * `paint` with a new seed, so the colors land elsewhere: a random one
 * (never the one it has), from `random` (0 to 1).
 */
export function shufflePalette(
  paint: PalettePaint,
  random: () => number = Math.random,
): PalettePaint {
  const current = paint.seed ?? 0;
  let seed = Math.floor(random() * PALETTE_SEED_MAX);
  if (seed === current) seed = (seed + 1) % (PALETTE_SEED_MAX + 1);
  return { ...paint, seed };
}

/**
 * `paint` as shades of the color at `index` (as many as it has colors),
 * in tones mode: soft patches of one hue.
 */
export function shadesPalette(
  paint: PalettePaint,
  index: number,
): PalettePaint | null {
  const base =
    paint.colors[Math.min(Math.max(index, 0), paint.colors.length - 1)];
  const colors = base ? paletteShades(base, paint.colors.length) : null;
  if (!colors) return null;
  return { ...paint, colors, mode: "tones" };
}

/** `paint` with a preset's colors (its mode and seed kept). */
export function applyPreset(paint: PalettePaint, id: string): PalettePaint {
  const preset = PALETTE_PRESETS.find((item) => item.id === id);
  if (!preset) return paint;
  return { ...paint, colors: [...preset.colors] };
}
