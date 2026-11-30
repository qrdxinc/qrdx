// The shadow's ink rule in the editor (qrdx getShadowRisk): up to
// SHADOW_OPACITY_PLAIN a shadow is drawn as picked, in any color. Above it
// the copy is an ink, drawn as opaque as its lightness allows on this
// code's colors, so a dark ink is drawn more see-through than picked. The
// Shadow section shows the opacity drawn next to the one picked, with the
// closest ink that would print as picked. Under the blocks finish the
// rule is tighter at every opacity and the copy stays close
// (SHADOW_BLOCKS_OFFSET_MAX); there, circle-mixed and star dots and colors
// the rule can't read take no shadow, and the section says why.
import { getShadowRisk, resolveShadow, type ShadowRefusal } from "qrdx";
import type { QRShadow } from "qrdx/types";
import type { QRStyle } from "@/types/theme";

/** The colors the rule reads from a style. */
const codeOf = (style: Partial<QRStyle>) => ({
  bgColor: style.bgColor,
  fgColor: style.fgColor,
  eyeColor: style.eyeColor,
  dotColor: style.dotColor,
  eyeColors: style.eyeColors,
  finish: style.finish,
  bodyPattern: style.bodyPattern,
});

/**
 * Why no shadow is drawn on `style` (under the blocks finish, with dots or
 * colors that take none there), or null: with one switched on, or the one
 * the switch would turn on.
 */
export function shadowRefusal(style: Partial<QRStyle>): ShadowRefusal | null {
  const risk = getShadowRisk({ shadow: style.shadow ?? {}, ...codeOf(style) });
  return risk && risk.reason === "blocks" ? risk : null;
}

/**
 * The opacity the engine draws `shadow` at on `style`'s colors, or null
 * where it draws nothing (no shadow, or a shift of 0 both ways).
 */
export function shadowDrawnOpacity(
  style: Partial<QRStyle>,
  shadow: QRShadow | undefined = style.shadow,
): number | null {
  return resolveShadow(shadow, codeOf(style))?.opacity ?? null;
}

/**
 * How the engine moved the shadow on `style`, or null when it is drawn as
 * picked: the opacity drawn, the closest ink that would be drawn at the
 * picked opacity (null when none would), and `shift` where the blocks
 * finish drew it closer than picked.
 */
export function shadowDrawnAt(style: Partial<QRStyle>): {
  opacity: number;
  ink: string | null;
  shift?: { dx: number; dy: number };
} | null {
  if (style.shadow === undefined) return null;
  const risk = getShadowRisk({ shadow: style.shadow, ...codeOf(style) });
  if (!risk || risk.reason !== "adjusted") return null;
  return {
    opacity: risk.opacity,
    ink: risk.ink,
    ...(risk.shift && { shift: risk.shift }),
  };
}

/** The two looks the Shadow section offers in one tap. */
export const SHADOW_PRESETS = {
  /** A soft grey shadow: black, see-through, a fifth of a module away */
  soft: { color: "#000000", opacity: 0.3, dx: 0.2, dy: 0.2 },
  /**
   * A two-color print laid out of register: a light cyan ink at full
   * opacity, a third of a module away. The ink reads light enough to
   * print solid next to black dots on white; on other colors the engine
   * lowers it as the rule asks, and the section says so.
   */
  print: { color: "#5cd6ff", opacity: 1, dx: 0.3, dy: 0.3 },
} as const satisfies Record<string, QRShadow>;

export type ShadowPreset = keyof typeof SHADOW_PRESETS;

/** The preset `shadow` matches exactly, if any. */
export function shadowPresetOf(
  shadow: QRShadow | undefined,
): ShadowPreset | null {
  if (!shadow) return null;
  for (const [id, preset] of Object.entries(SHADOW_PRESETS)) {
    if (
      (shadow.color ?? "#000000").toLowerCase() === preset.color &&
      (shadow.opacity ?? 0.3) === preset.opacity &&
      (shadow.dx ?? 0.2) === preset.dx &&
      (shadow.dy ?? 0.2) === preset.dy
    ) {
      return id as ShadowPreset;
    }
  }
  return null;
}
