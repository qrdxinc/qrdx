import type { BackdropId } from "./catalog";

/**
 * The studio behind a scene (stage.ts): a soft radial gradient, lightest
 * behind the hero and gently darker to the edges, and a faint floor under
 * the tile that fades into it with a wide contact shadow. Colours are sRGB
 * hex numbers, tuned on rendered frames through the stage's tone mapping.
 * None of it reaches the framed square, so a backdrop never changes what
 * scans.
 */
export interface BackdropLook {
  /** Behind the hero */
  inner: number;
  /** At the edges of the stage */
  outer: number;
  /** The floor under the tile, close to `inner` so it fades into it */
  floor: number;
  /** How dark the contact shadow under the tile is (0–1) */
  shadow: number;
  /** A soft band of light along the horizon, and under the tile (black for none) */
  glow: number;
  /** Fine stars and a few far-off, out-of-focus lights (0 for none) */
  night: number;
  /** The panel swatch: the gradient's two ends as CSS colours */
  swatch: [string, string];
}

export const BACKDROP_LOOKS: Record<BackdropId, BackdropLook> = {
  // The clean kit's paper: a light, warm product-photo studio
  paper: {
    inner: 0xfa_f8_f3,
    outer: 0xe4_df_d4,
    floor: 0xf1_ed_e5,
    shadow: 0.26,
    glow: 0x00_00_00,
    night: 0,
    swatch: ["#f7f5ef", "#e2ddd2"],
  },
  mist: {
    inner: 0xf5_f8_fa,
    outer: 0xd5_de_e6,
    floor: 0xea_ef_f3,
    shadow: 0.24,
    glow: 0x00_00_00,
    night: 0,
    swatch: ["#f2f6f8", "#d3dce4"],
  },
  blush: {
    inner: 0xfc_f4_f0,
    outer: 0xe9_d6_ce,
    floor: 0xf5_e8_e2,
    shadow: 0.24,
    glow: 0x00_00_00,
    night: 0,
    swatch: ["#faf1ec", "#e7d3ca"],
  },
  sage: {
    inner: 0xf4_f6_f0,
    outer: 0xd6_df_cf,
    floor: 0xe9_ee_e3,
    shadow: 0.24,
    glow: 0x00_00_00,
    night: 0,
    swatch: ["#f1f4ec", "#d3dccb"],
  },
  // An evening studio: lavender-grey falling to slate, a warm low glow
  dusk: {
    inner: 0xc8_c4_d8,
    outer: 0x6c_6a_86,
    floor: 0xb4_b0_c6,
    shadow: 0.34,
    glow: 0x3a_26_1c,
    night: 0.25,
    swatch: ["#c6c2d6", "#6a6884"],
  },
  // Deep blue to indigo with a soft horizon glow, far-off lights and stars
  night: {
    inner: 0x2c_37_58,
    outer: 0x0b_0f_1e,
    floor: 0x1e_27_40,
    shadow: 0.42,
    glow: 0x1c_2a_58,
    night: 1,
    swatch: ["#2a3556", "#0b0f1e"],
  },
};
