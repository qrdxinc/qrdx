import {
  type EyeSlot,
  eachModule,
  type IslandPalette,
  type Kit,
  MARGIN,
  type Part,
  type Slot,
} from "../scenes/island-kit";
import { leaf } from "../scenes/pizza-kitchen";
import type { GroundId } from "./world-vocab";

// Generate's own pieces, past the live scenes': parts a description asks
// for that no live scene has (tomato slices on a pizza, Holi's colour
// powders on a square), and looks of its own on a ground (a square in Holi's
// colours, a cold winter evening). Each paints with keys of its own, which
// the generated palettes add to its ground's (world-adapter.ts palettesOf).
// The tones follow the island kit's rule: a dark module's top at most 0.3
// lightness, a light one's at least 0.8; the sides, unseen from straight
// above, carry the bright colour the angle shows.

const TAU = Math.PI * 2;
const IN = MARGIN + 0.02;

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

// ---------------------------------------------------------------- tomato slices

/**
 * A fresh tomato slice lying flat: its skin a ring of brighter red, its
 * flesh round a core, seed chambers of darker jelly with pale seeds in
 * them, its cut side bright red at the angle.
 */
export function tomatoSlice(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  /** Its keys' prefix: `tomato` on the code (dark tops), `ripe` off it (a real tomato's colours) */
  keys = "tomato",
) {
  const n = r > 0.7 ? 18 : 12;
  const side = k.p(`${keys}Side`);
  k.solid.prism(x, z, y, y + 0.08, r, n, k.p(`${keys}Skin`), side);
  const flesh = k.p(`${keys}Flesh`);
  k.solid.prism(x, z, y + 0.08, y + 0.09, r * 0.86, n, flesh, flesh);
  const chambers = r > 0.7 ? 6 : 4;
  const a0 = k.rand() * TAU;
  const gel = k.p(`${keys}Gel`);
  const seed = k.p(`${keys}Seed`);
  for (let i = 0; i < chambers; i++) {
    const a = a0 + (i / chambers) * TAU;
    const cx = x + Math.cos(a) * r * 0.5;
    const cz = z + Math.sin(a) * r * 0.5;
    k.solid.prism(cx, cz, y + 0.09, y + 0.1, r * 0.24, 8, gel, gel);
    for (let j = 0; j < 3; j++) {
      const b = a + (j - 1) * 0.5;
      const s = 0.035 + r * 0.02;
      k.solid.cbox(
        cx + Math.cos(b) * r * 0.1,
        cz + Math.sin(b) * r * 0.1,
        s,
        s * 1.4,
        y + 0.1,
        y + 0.106,
        { top: seed },
      );
    }
  }
}

/** Tomato slices: one a module along a strip, big ones on a wide rectangle, overlapping. */
export const tomatoSlices: Part = (k, s) => {
  const wide = Math.min(s.w, s.h) >= 2;
  if (wide) {
    const r = Math.min(s.w, s.h) / 2 - IN;
    const along = s.w >= s.h;
    const length = along ? s.w : s.h;
    const n = Math.max(1, Math.round(length / Math.min(s.w, s.h)));
    const [cx, cz] = centre(s);
    for (let i = 0; i < n; i++) {
      const t =
        n === 1
          ? 0
          : -length / 2 + r + IN + ((length - 2 * (r + IN)) * i) / (n - 1);
      tomatoSlice(
        k,
        along ? cx + t : cx,
        along ? cz : cz + t,
        s.g + (i % 2) * 0.07,
        r,
      );
    }
    return;
  }
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    tomatoSlice(k, x, z, m.g + (k.rand() < 0.5 ? 0.04 : 0), 0.5 - IN);
  });
};

/** A tomato slice round the code, past the quiet zone: a ripe tomato's own colours. */
export const ripeSlice = (k: Kit, x: number, z: number, y: number, r: number) =>
  tomatoSlice(k, x, z, y, r, "ripe");

/**
 * A finder eye of a margherita: tomato slices overlapping round its dark
 * ring, its mozzarella courtyard bare, and on its core a stack of tomato
 * slices with basil leaves heaped on it, standing over everything near it.
 */
export function tomatoBasilEye(k: Kit, eye: EyeSlot) {
  const { g, x0, z0 } = eye;
  const side = 6;
  const n = side * 8;
  const r = 0.5 - IN;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 4 * side;
    const leg = Math.floor(t / side);
    const u = t - leg * side;
    const sx = x0 + 0.5;
    const sz = z0 + 0.5;
    const [x, z] =
      leg === 0
        ? [sx + u, sz]
        : leg === 1
          ? [sx + side, sz + u]
          : leg === 2
            ? [sx + side - u, sz + side]
            : [sx, sz + side - u];
    tomatoSlice(k, x, z, g + (i % 2) * 0.07, r);
  }
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  let y = g;
  for (let i = 0; i < 9; i++) {
    tomatoSlice(
      k,
      cx + k.R(-0.08, 0.08),
      cz + k.R(-0.08, 0.08),
      y,
      k.R(1.12, 1.26),
    );
    y += 0.1;
  }
  const leaves = 9;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * TAU + k.R(-0.2, 0.2);
    const d = i === 0 ? 0 : k.R(0.25, 0.7);
    leaf(
      k.solid,
      [cx + Math.cos(a) * d, y + 0.04 + (i % 3) * 0.05, cz + Math.sin(a) * d],
      a,
      0.62,
      0.36,
      0.14,
      k.p("basil"),
      k.p("basilTip"),
    );
  }
}

// ---------------------------------------------------------------- Holi's colours

/**
 * Heaps of coloured powder for Holi, each on a brass plate, and splashes of
 * it on the floor between: deep from straight above, bright on their sides
 * at the angle.
 */
export const gulal: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const pick = Math.floor(k.rand() * 5);
    const top = k.p("gulal", { pick });
    const side = k.p("gulalSide", { pick });
    if (k.rand() < 0.3) {
      // A splash on the floor: a few flat blots of one colour
      for (let i = 0; i < 4; i++) {
        const a = k.rand() * TAU;
        const d = k.R(0, 0.18);
        const r = k.R(0.12, 0.22);
        k.solid.prism(
          x + Math.cos(a) * d,
          z + Math.sin(a) * d,
          m.g,
          m.g + 0.02 + i * 0.004,
          r,
          8,
          top,
          side,
        );
      }
      return;
    }
    k.solid.prism(
      x,
      z,
      m.g,
      m.g + 0.05,
      0.42,
      10,
      k.p("bronze"),
      k.p("bronzeSide"),
    );
    // The heap: tiers narrowing up to a soft peak (few sides: a square
    // full of heaps stays under the triangle budget)
    const tiers = [
      [0.33, 0.1],
      [0.23, 0.2],
      [0.12, 0.29],
    ] as const;
    let y = m.g + 0.05;
    for (const [r, h] of tiers) {
      k.solid.prism(x, z, y, m.g + 0.05 + h, r, 8, top, side);
      y = m.g + 0.05 + h;
    }
  });

// ---------------------------------------------------------------- their colours

/** Keys Generate's own parts paint with, added to their ground's every palette. */
export const OWN_KEYS: Partial<Record<GroundId, IslandPalette>> = {
  // A tart's pastry case (world-food.ts SHAPE_BODIES, the pizza's crust ring):
  // shortcrust baked golden, a little darker where it browned, never charred
  cake: {
    crustLip: 0xf4_d8_9a,
    crustGold: [0xe8_b8_62, 0xec_be_6a],
    crustBrown: 0xc8_8a_3e,
    crustFoot: 0xa8_6e_2e,
    char: 0xb8_7a_36,
  },
  dish: {
    tomatoSkin: [0x9a_20_14, 0x96_1e_12],
    tomatoFlesh: [0x86_1a_10, 0x8a_1c_12],
    tomatoGel: 0x6a_12_0c,
    tomatoSeed: 0x5a_3e_10,
    tomatoSide: 0xe0_3e_24,
    // Off the code: a ripe tomato's skin, flesh, jelly and seeds
    ripeSkin: 0xd8_26_18,
    ripeFlesh: [0xe8_4a_32, 0xec_52_38],
    ripeGel: 0xf2_a2_5a,
    ripeSeed: 0xf8_e6_a0,
    ripeSide: 0xe8_3a_22,
  },
  square: {
    // Deep magenta, violet, green, crimson, blue from above; bright at the angle
    gulal: [0x8a_0a_5a, 0x4a_1a_8a, 0x0e_5a_2a, 0x9a_0a_2a, 0x12_32_8a],
    gulalSide: [0xff_3a_a8, 0x9a_4a_ff, 0x3a_d0_5a, 0xff_3a_4a, 0x3a_8a_ff],
  },
  // The lake round a park laid out as one (world-plans.ts): still blue-green
  // water a little paler where the wind ruffles it, a boat's red stripe
  park: {
    lakeWater: [0x3e_86_9e, 0x42_8a_a2, 0x3a_82_9a],
    lakeRipple: 0x7c_b6_c8,
    boatStripe: 0xc8_3a_2e,
  },
};

/**
 * Looks of Generate's own on a ground (world-vocab.ts `extraLooks`), over
 * its base palette the way its live looks are.
 */
export const OWN_LOOKS: Partial<
  Record<GroundId, Record<string, IslandPalette>>
> = {
  square: {
    // Holi: a square in the colours thrown at it, by day
    holi: {
      lawn: [0x3a_16_3a, 0x40_1a_40, 0x36_14_36],
      lawnSide: 0x8a_3a_7a,
      // A warm blush: a cooler pink went grey at night and cost the short
      // link its read (85; 92 with this)
      path: [0xfa_e2_dc, 0xfc_e6_e0, 0xf8_df_d8],
      pathSide: 0xe0_b0_b8,
      quiet: [0xfa_e2_dc, 0xfc_e6_e0],
      moat: 0xfa_e2_dc,
      court: 0xfc_e6_e0,
      powder: [0xff_d6_ec, 0xff_f0_a0, 0xd8_f4_d0, 0xd4_e4_ff],
      powderSide: 0xe8_7a_c0,
      walls: [
        0xe8_3a_8a, 0x3a_9a_e8, 0xf6_d0_30, 0x4a_c0_5a, 0x9a_4a_d8, 0xf0_6a_3a,
      ],
      darkRoof: [0x3a_14_34, 0x22_1a_44, 0x14_34_24, 0x3e_12_1e],
      darkRoofSide: [0x8a_2a_6a, 0x4a_3a_8a, 0x2a_6a_44, 0x8a_2a_3a],
      haveli: 0xd8_7a_b0,
      haveliLow: 0xb0_5a_8e,
      haveliTop: 0x34_1a_34,
      domeTop: 0x2a_14_2e,
      domeSide: 0x5a_2a_5e,
      townWalls: [
        0xf4_a0_c8, 0xa8_d0_f4, 0xf6_e0_8a, 0xb4_e4_a8, 0xd0_b0_f0, 0xf8_c0_a0,
      ],
      terrace: 0xf0_d8_e4,
      coping: 0xfa_f0_f4,
      kandil: [0xe8_3a_8a, 0x3a_9a_e8, 0xf6_d0_30, 0x4a_c0_5a],
      rimFlower: [0xe8_3a_8a, 0xf6_d0_30, 0x3a_9a_e8, 0x4a_c0_5a],
      crystal: [0xff_7a_c8, 0x7a_c8_ff],
      sweet: [0xf6_e0_b0, 0xfb_f0_dc, 0xf0_c8_8a],
      balloon: [
        0xe8_3a_8a, 0x3a_9a_e8, 0xf6_d0_30, 0x4a_c0_5a, 0x9a_4a_d8, 0xf0_6a_3a,
        0xff_d6_ec, 0xd4_e4_ff,
      ],
    },
    // A winter evening market: cold stone and limewash, pine green, red and white lights
    winter: {
      lawn: [0x1a_22_30, 0x1e_26_34, 0x18_20_2c],
      lawnSide: 0x3a_4a_5e,
      // Ivory stone: a cold blue-white went grey at night and cost the
      // short link its read (85; 92 with this)
      path: [0xf2_ee_e4, 0xf4_f0_e8, 0xf0_ec_e0],
      pathSide: 0xb8_c4_d2,
      quiet: [0xf2_ee_e4, 0xf4_f0_e8],
      moat: 0xf2_ee_e4,
      moatSide: 0xb8_c4_d2,
      court: 0xf4_f0_e8,
      rim: 0xc4_cc_d6,
      rimSide: 0x8a_96_a6,
      street: [0xa8_b2_be, 0xb0_ba_c6, 0xa0_aa_b6],
      lane: [0xa0_aa_b6, 0xa8_b2_be, 0x98_a2_ae],
      streetSide: 0x6a_74_82,
      townWalls: [
        0xf2_f4_f6, 0xc8_d4_e0, 0xa8_b8_c8, 0xe6_e2_da, 0x9a_3a_3a, 0xd6_de_e8,
      ],
      terrace: 0xe4_ea_f0,
      coping: 0xf6_f8_fa,
      plinth: 0x8a_94_a2,
      townDome: 0xf0_f4_f8,
      townDomeSide: 0xc8_d2_de,
      windowDark: 0x22_2a_36,
      powder: [0xf4_f6_fa, 0xe4_ee_f8, 0xff_ff_ff, 0xf6_e8_e8],
      powderSide: 0xa8_b8_cc,
      walls: [
        0xb8_3a_3a, 0x2e_6a_4a, 0xe8_ec_f0, 0x8a_a8_c8, 0xc8_a0_5a, 0x5a_7a_9a,
      ],
      darkRoof: [0x1e_26_30, 0x24_2a_36, 0x1a_22_2a, 0x2a_2e_38],
      darkRoofSide: [0x3e_4a_5a, 0x46_4e_5e, 0x36_42_4e, 0x4e_52_60],
      haveli: 0xb8_c4_d0,
      haveliLow: 0x96_a4_b2,
      haveliTop: 0x1e_26_30,
      domeTop: 0x1a_22_2c,
      domeSide: 0x3a_46_56,
      neemTop: [0x12_2e_22, 0x14_32_26, 0x10_2a_1e],
      neemSide: 0x1e_4a_34,
      neemLow: 0x18_3e_2c,
      kandil: [0xd8_3a_3a, 0xf6_ee_d8, 0x2e_7a_4a, 0xf0_c0_60],
      rimLeaf: 0x1e_4a_34,
      rimLeafSide: 0x18_3e_2c,
      rimLeafLow: 0x12_30_22,
      rimFlower: [0xd8_3a_3a, 0xf4_f6_fa, 0xd8_3a_3a, 0xf4_f6_fa],
      crystal: [0xc8_e8_ff, 0xf0_f6_ff],
      sweet: [0xf4_e8_d8, 0xfb_f6_ee, 0xe8_d4_b4],
      sweetSide: 0xb8_8a_5a,
      balloon: [
        0xd8_3a_3a, 0xf4_f6_fa, 0x2e_7a_4a, 0xc8_d4_e0, 0xb8_3a_3a, 0xe6_e2_da,
        0x8a_a8_c8, 0xf6_ee_d8,
      ],
    },
  },
};
