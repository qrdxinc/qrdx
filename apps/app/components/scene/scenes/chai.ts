import { lying } from "./cake";
import { chaiStall, chaiSteam, trayEdge } from "./chai-stall";
import {
  buildIsland,
  type EyeSlot,
  type Geo,
  type IslandTheme,
  islandScene,
  type Kit,
  MARGIN,
  type Slot,
  type SlotTable,
} from "./island-kit";
import { quadToward, triToward } from "./island-settings";
import { lathe, leaf, orb } from "./pizza-kitchen";
import type { SceneDefinition } from "./types";

/**
 * A chai spread on a square enamel tray on the counter of a roadside chai
 * stall (chai-stall.ts). Its floor is the code, and everything on it is
 * real food at its own size: nothing built, nothing in miniature. The
 * light modules are the tray's white enamel with pale things standing on
 * it: stacks of sugar cubes, rusks and plain biscuits, small white cups of
 * milk, bowls of sugar, now and then bare enamel. The dark modules are
 * loose black tea spread on the enamel with dark things standing on it:
 * small glass tumblers of dark chai, heaps of tea leaves, piles of cloves,
 * bundled cinnamon sticks, star anise and lumps of jaggery, of different
 * heights, each inside its module and dark from above. The finder eyes are
 * three small square iron trays, a pale tinned well in each (polished a
 * little brighter than the enamel, and reaching just under the rim's and
 * the heap's edges, which keeps each eye's pale ring clear to a camera at
 * a distance) and a heap of loose tea in its middle. The timing rows are
 * lines of cloves and the small alignment squares rings of cloves round a
 * star anise. Round the code the tray's floor runs one cell past the quiet
 * zone to its rolled rim; round the tray the stall: a pot of chai boiling
 * on its stove, jars, glasses, kulhads, the awning, the street in the
 * morning. The colour is the tea's (masala, elaichi or kulhad); the
 * backdrop picks the awning, the counter and the street.
 */

export const CHAI_IDS = ["masala", "elaichi", "kulhad"] as const;

/** The tray's floor over the counter: the island's foot. */
const FLOOR = 0.35;

const theme: IslandTheme = {
  base: "masala",
  crystals: false,
  depth: 0.8,
  // The eyes' heaps of tea stand a little higher than the food round them
  eyeRise: 0.6,
  flow: null,
  foot: FLOOR,
  // A tray's floor is flat
  hill: { bumps: 0, height: 0, noise: 0 },
  setting: "counter",
  // The backdrop picks the stall: its awning's stripes, the counter and the street
  backdrops: {
    // Red and cream stripes, a pale wood counter, a pastel street
    paper: {
      awning: [0xc0_36_28, 0xf4_ea_d8],
      awningHem: 0xa8_2c_20,
      worktop: [0xb0_84_58, 0xaa_7e_52, 0xb6_8a_5e],
      worktopSide: 0x8a_60_3a,
      worktopGrain: 0x9a_6e_46,
      shop: [0xe2_b0_56, 0x5e_a2_b4, 0xdc_80_62, 0x92_ba_6e],
    },
    // Blue and white stripes, a grey-green counter, a cool street
    mist: {
      awning: [0x2e_62_96, 0xee_f2_f4],
      awningHem: 0x24_50_7e,
      worktop: [0x8a_9a_92, 0x84_94_8c, 0x90_a0_98],
      worktopSide: 0x66_76_70,
      worktopGrain: 0x9a_aa_a2,
      shop: [0x8a_b4_d0, 0xd8_c8_8a, 0x6e_94_b0, 0xc4_a0_b8],
    },
    // Coral and cream stripes, a teal counter, a warm street
    blush: {
      awning: [0xe0_72_58, 0xfa_e6_d4],
      awningHem: 0xc8_5e_46,
      worktop: [0x3e_80_88, 0x3a_7a_82, 0x44_86_8e],
      worktopSide: 0x2e_66_6e,
      worktopGrain: 0x52_94_9c,
      shop: [0xec_9a_7a, 0xf0_c8_6a, 0xd8_7a_8a, 0x7e_b8_b0],
    },
    // Green and cream stripes, a natural wood counter, a leafy street
    sage: {
      awning: [0x4e_80_52, 0xf0_ec_d6],
      awningHem: 0x3e_6a_42,
      worktop: [0xa8_8a_62, 0xa2_84_5c, 0xae_90_68],
      worktopSide: 0x84_68_44,
      worktopGrain: 0x96_78_52,
      shop: [0x9a_c0_7a, 0xe0_c0_70, 0x7a_aa_9a, 0xd8_96_6a],
    },
    // Rust and ochre stripes, a dark wood counter, a warm evening street
    dusk: {
      awning: [0xa8_42_24, 0xe2_b0_6a],
      awningHem: 0x8a_34_1c,
      worktop: [0x5a_3c_26, 0x54_38_22, 0x60_42_2a],
      worktopSide: 0x3a_26_16,
      worktopGrain: 0x6a_4a_30,
      shop: [0xc8_7a_4a, 0x9a_6a_8a, 0xd8_a0_5a, 0x7a_8a_6a],
    },
    // Navy and slate stripes, a dark counter, the street under its lamps
    night: {
      awning: [0x24_34_62, 0x4a_58_82],
      awningHem: 0x1c_28_4e,
      worktop: [0x3a_34_3a, 0x36_30_36, 0x40_3a_40],
      worktopSide: 0x26_22_28,
      worktopGrain: 0x48_42_48,
      shop: [0x4a_5a_8a, 0x6a_4e_7a, 0x3e_6a_7a, 0x7a_5e_5a],
    },
  },
  palettes: {
    masala: {
      // The code's ground: black tea on the dark modules, the tray's white
      // enamel on the light ones (a warm white: near-white reads greyer at
      // night than cream does)
      lawn: [0x2a_18_0e, 0x2e_1a_10, 0x26_16_0c],
      lawnSide: 0x3a_22_14,
      path: [0xfb_f7_ee, 0xfa_f6_ec, 0xfc_f8_f0],
      pathSide: 0xe4_e0_d6,
      quiet: [0xfb_f7_ee, 0xfc_f8_f0],
      moat: 0xfb_f7_ee,
      moatSide: 0xe4_e0_d6,
      // The iron trays' tinned wells
      court: 0xff_ff_fc,
      rim: [0xfb_f7_ee, 0xfa_f6_ec],
      rimSide: 0xe4_e0_d6,
      // The tray's floor seen from the side
      soil: 0xe4_e0_d6,
      earth: 0xd6_d2_c8,
      // The loose tea: its bed and its granules
      bed: [0x2a_18_0e, 0x30_1c_10, 0x26_14_0c, 0x34_1e_12],
      granule: [0x1c_10_08, 0x3c_22_12, 0x46_28_14, 0x22_14_0a],
      teaLeaf: [0x24_1c_10, 0x2c_22_14],
      teaLeafTip: 0x34_28_18,
      // Dark spices (dark tops, and dark sides too: from straight above a
      // round thing's side shows round its crown)
      clove: [0x3a_20_14, 0x34_1c_12],
      cloveSide: 0x4a_2a_18,
      cloveBud: 0x52_30_1c,
      anise: [0x4a_22_12, 0x52_26_14],
      aniseSide: 0x3a_1a_0e,
      aniseSeed: 0x60_34_1a,
      cassia: [0x4a_28_16, 0x52_2c_18],
      cassiaSide: 0x3e_22_12,
      cassiaIn: 0x5a_34_1e,
      // A glass of strong black tea: its top and rim dark, its sides the
      // tea seen through the glass
      blackTea: 0x3a_14_08,
      teaShine: 0x50_22_10,
      glassRim: 0x4a_2a_1c,
      glassTea: 0x6a_2c_12,
      glassTeaLow: 0x52_20_0c,
      glassHigh: 0xc0_80_50,
      // The eyes' iron trays
      iron: [0x2c_2a_2a, 0x30_2e_2c],
      ironSide: 0x1e_1c_1c,
      ironHigh: 0x40_3c_3a,
      // Pale things on the enamel (pale tops; their upright sides are free)
      sugar: [0xfc_fb_f8, 0xfa_f9_f4],
      sugarSide: 0xee_ec_e4,
      rusk: [0xfa_f0_d8, 0xf8_ec_d0],
      ruskEdge: 0xf2_e0_b8,
      ruskHole: 0xf2_e4_c4,
      ruskSide: 0xc8_8c_48,
      biscuit: [0xfb_f2_de, 0xfa_f0_d8],
      biscuitCrack: 0xf2_e4_c4,
      biscuitSide: 0xd8_a8_68,
      cup: 0xfc_fb_f8,
      cupSide: 0xec_ea_e4,
      cupIn: 0xf4_f2_ec,
      milk: 0xfd_fa_f2,
      // The tray: white enamel, a dark rolled rim, a chip or two
      trayWall: [0xf8_f4_ea, 0xf4_f0_e6],
      trayOut: 0xea_e6_dc,
      trayLip: [0x1e_34_60, 0x22_3a_68],
      trayLipLow: 0x16_28_4c,
      trayChip: 0x2a_2e_38,
      // Round the code, where nothing is read: the chai's real colours
      chai: [0xc4_9a_6a, 0xc8_a0_70, 0xbe_94_62],
      chaiSkin: 0xd4_ae_80,
      chaiGlass: 0xb0_7a_48,
      chaiGlassLow: 0x9a_66_3a,
      // Where a glass of chai stood on the enamel
      stain: 0xe2_c6_9a,
      kulhad: [0xb0_5a_36, 0xa8_54_30, 0xb8_62_3c],
      kulhadSide: 0x8a_44_26,
      kulhadRim: 0xc4_70_48,
      kulhadIn: 0x6a_32_1c,
      steel: [0xc8_cc_d0, 0xd2_d6_da],
      steelSide: 0x9a_a0_a6,
      steelDark: 0x5a_5e_64,
      soot: 0x2a_2a_2c,
      stove: 0x24_25_28,
      stoveSide: 0x18_19_1c,
      flame: [0x4a_8a_ff, 0x9a_c8_ff],
      glass: 0xd4_e2_e4,
      glassSheen: 0xf2_fa_fa,
      lid: [0xc0_3a_2a, 0x2a_6a_9a, 0xe0_a0_2a],
      lidSide: [0x9a_2c_20, 0x22_54_7a, 0xb8_80_20],
      ginger: [0xd8_b0_7a, 0xce_a4_6c],
      gingerSide: 0xb8_8a_52,
      gingerCut: 0xf0_d8_8a,
      cardamom: [0x8a_9a_4e, 0x94_a2_56],
      cardamomSide: 0x6e_7e_3a,
      cinnamon: [0x8a_52_2a, 0x94_5a_30],
      cinnamonSide: 0x70_42_22,
      // The stall (chai-stall.ts): the counter, the awning, the street
      worktop: [0xb0_84_58, 0xaa_7e_52, 0xb6_8a_5e],
      worktopSide: 0x8a_60_3a,
      worktopGrain: 0x9a_6e_46,
      awning: [0xc0_36_28, 0xf4_ea_d8],
      awningHem: 0xa8_2c_20,
      pole: 0x5a_5e_64,
      poleSide: 0x46_4a_50,
      pavement: [0xc8_c0_b0, 0xd0_c8_b8],
      kerb: [0x2a_2a_2c, 0xe8_c0_3a],
      road: [0x6a_6a_6e, 0x70_70_74],
      roadLine: 0xe8_e4_d8,
      shop: [0xe2_b0_56, 0x5e_a2_b4, 0xdc_80_62, 0x92_ba_6e],
      shutter: 0x9a_9c_a0,
      shutterLine: 0x82_84_88,
      shopDark: 0x3a_34_30,
      shopFrame: 0xe8_e4_dc,
      tree: [0x4a_7a_3a, 0x56_86_42, 0x3e_6a_32],
      trunk: 0x5a_44_32,
      lamp: 0xff_ec_c0,
      // Sacks of grain out on the pavement, the scooters parked there
      sack: [0xd0_b8_8a, 0xb8_9c_6c],
      shopGoods: [0x8a_5a_3a, 0x6a_7a_4a, 0x9a_74_4a],
      board: [0xf0_c0_30, 0x2a_6c_c0, 0xd8_3c_2c, 0x2e_9a_5a],
      scooter: [0x6e_a8_b8, 0xd8_8a_5a],
      scooterSide: [0x58_8c_9c, 0xb8_70_46],
      // Lumps of dark jaggery
      jaggery: [0x4a_2a_12, 0x52_30_16, 0x44_26_10],
      jaggerySide: 0x3a_20_0c,
      // A white bowl of sugar
      bowl: 0xfa_f9_f6,
    },
    // Cardamom-green tea and green pods, a green-rimmed tray
    elaichi: {
      lawn: [0x1e_28_14, 0x22_2c_16, 0x1c_24_12],
      lawnSide: 0x2e_3a_1e,
      bed: [0x1e_28_14, 0x24_2e_18, 0x1a_24_10, 0x28_32_1a],
      granule: [0x14_1c_0c, 0x2e_3c_1a, 0x38_46_20, 0x1a_22_10],
      teaLeaf: [0x1e_2a_14, 0x26_32_18],
      teaLeafTip: 0x2e_3c_1c,
      trayLip: [0x1e_4a_34, 0x22_52_3a],
      trayLipLow: 0x16_3a_28,
    },
    // Red-brown tea, kulhads of it, clay trays for the eyes, a terracotta rim
    kulhad: {
      lawn: [0x3a_1a_10, 0x3e_1c_12, 0x36_18_0e],
      lawnSide: 0x4e_24_16,
      bed: [0x3a_1a_10, 0x40_1e_12, 0x34_16_0c, 0x44_20_14],
      granule: [0x2a_10_08, 0x4a_22_12, 0x52_26_14, 0x30_14_0a],
      iron: [0x4a_22_16, 0x46_20_14],
      ironSide: 0x36_18_0e,
      ironHigh: 0x56_2a_1a,
      glassRim: 0x4a_22_16,
      glassTea: 0x8a_44_26,
      glassTeaLow: 0x6a_32_1c,
      glassHigh: 0xb0_5a_36,
      trayLip: [0x8a_34_18, 0x92_3a_1c],
      trayLipLow: 0x6a_28_12,
    },
  },
  rim: 1,
  shape: "square",
  vines: false,
};

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;
/** How far a part keeps inside its rectangle: a little past the kit's margin. */
const IN = MARGIN + 0.02;

/**
 * How finely the chai's pieces are made. The live scene draws them at
 * `LIVE`; Generate (components/scene/generated) mixes the heaviest of them
 * and stands them in other rooms, where they would pass its triangle
 * budget, so it draws them at `LEAN`: fewer sides, cracks, holes, cloves
 * and stars, the same pieces at the angle.
 */
interface ChaiDetail {
  /** The sides a glass, a cup, a biscuit, a bowl or a mound is turned with, from the live count */
  sides: (live: number) => number;
  /** Cracks over a biscuit */
  cracks: number;
  /** Biscuits in a stack, at most */
  biscuits: number;
  /** The share of a rusk's holes drawn */
  holes: number;
  /** The share of the live bevel on a rusk's and a sugar cube's top edge */
  bevel: number;
  /** The share of the cloves over a pile drawn */
  cloves: number;
  /** Star anise over a heap (the one on top, then round it) */
  stars: number;
  /** A glossy seed in some of a star anise's points */
  seeds: boolean;
}

const LIVE: ChaiDetail = {
  sides: (live) => live,
  cracks: 5,
  biscuits: Number.POSITIVE_INFINITY,
  holes: 1,
  bevel: 1,
  cloves: 1,
  stars: 3,
  seeds: true,
};

const LEAN: ChaiDetail = {
  sides: (live) => Math.max(6, Math.round(live * 0.7)),
  cracks: 3,
  biscuits: 3,
  holes: 0.5,
  bevel: 0,
  cloves: 0.7,
  stars: 3,
  seeds: false,
};

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/** A smooth noise, 0 to 1 (the kit's hash, eased between whole points). */
function smooth(k: Kit, x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const u = ease(x - xi);
  const v = ease(z - zi);
  const h = (a: number, b: number) => k.hash(a * 7 + 13, b * 11 + 5);
  const top = h(xi, zi) + (h(xi + 1, zi) - h(xi, zi)) * u;
  const low = h(xi, zi + 1) + (h(xi + 1, zi + 1) - h(xi, zi + 1)) * u;
  return top + (low - top) * v;
}

/** How far a rectangle stands from the nearest eye and its separator, in modules (0 touching). */
function eyeGap(k: Kit, s: Slot) {
  let gap = Number.POSITIVE_INFINITY;
  for (const e of k.eyes) {
    const ex0 = e.x0 - 1;
    const ex1 = e.x0 + 8;
    const ez0 = e.z0 - 1;
    const ez1 = e.z0 + 8;
    gap = Math.min(
      gap,
      Math.max(ex0 - s.x1, s.x0 - ex1, ez0 - s.z1, s.z0 - ez1, 0),
    );
  }
  return gap;
}

/** Along a rectangle's longer side: its length, its width, and a point at `t` of it. */
function along(s: Slot) {
  const long = s.x1 - s.x0 >= s.z1 - s.z0;
  const length = long ? s.x1 - s.x0 : s.z1 - s.z0;
  const width = long ? s.z1 - s.z0 : s.x1 - s.x0;
  const point = (t: number): [number, number] =>
    long ? [s.x0 + t, (s.z0 + s.z1) / 2] : [(s.x0 + s.x1) / 2, s.z0 + t];
  return { angle: long ? 0 : Math.PI / 2, length, point, width };
}

// ---------------------------------------------------------------- shapes

/** A flat piece from `y0` up to `y1` on an outline round its middle, its top lifted `dome` in the middle. */
function slab(
  geo: Geo,
  outline: readonly V2[],
  y0: number,
  y1: number,
  top: number,
  side: number,
  dome = 0,
) {
  const n = outline.length;
  let fx = 0;
  let fz = 0;
  for (const [x, z] of outline) {
    fx += x / n;
    fz += z / n;
  }
  for (let i = 0; i < n; i++) {
    const a = outline[i] as V2;
    const b = outline[(i + 1) % n] as V2;
    triToward(
      geo,
      [a[0], y1, a[1]],
      [b[0], y1, b[1]],
      [fx, y1 + dome, fz],
      UP,
      [top, top, top],
    );
    quadToward(
      geo,
      [
        [a[0], y0, a[1]],
        [b[0], y0, b[1]],
        [b[0], y1, b[1]],
        [a[0], y1, a[1]],
      ],
      [(a[0] + b[0]) / 2 - fx, 0, (a[1] + b[1]) / 2 - fz],
      [side, side, side, side],
    );
  }
}

/**
 * A block turned by `a` round its middle (a sugar cube, a rusk): `w` along
 * `a`, `d` across, from `y` up `h`, its top edge eased in by `bevel`.
 */
function block(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  h: number,
  a: number,
  top: number,
  side: number,
  bevel = 0,
) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const corner = (u: number, v: number, yy: number): V3 => [
    x + ca * u - sa * v,
    yy,
    z + sa * u + ca * v,
  ];
  const hw = w / 2;
  const hd = d / 2;
  const body = h - bevel;
  const ring = (inset: number, yy: number) =>
    [
      corner(-hw + inset, -hd + inset, yy),
      corner(hw - inset, -hd + inset, yy),
      corner(hw - inset, hd - inset, yy),
      corner(-hw + inset, hd - inset, yy),
    ] as const;
  const low = ring(0, y);
  const mid = ring(0, y + body);
  const high = ring(bevel, y + h);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const out: V3 = [
      ((low[i] as V3)[0] + (low[j] as V3)[0]) / 2 - x,
      0,
      ((low[i] as V3)[2] + (low[j] as V3)[2]) / 2 - z,
    ];
    quadToward(
      geo,
      [low[i] as V3, low[j] as V3, mid[j] as V3, mid[i] as V3],
      out,
      [side, side, side, side],
    );
    if (bevel > 0) {
      quadToward(
        geo,
        [mid[i] as V3, mid[j] as V3, high[j] as V3, high[i] as V3],
        [out[0], 0.6, out[2]],
        [top, top, top, top],
      );
    }
  }
  quadToward(geo, [high[0], high[1], high[2], high[3]], UP, [
    top,
    top,
    top,
    top,
  ]);
}

/** A star of `points` points (`r` out, `inner` of it in) turned by `turn`, as a flat outline. */
function starOutline(
  x: number,
  z: number,
  r: number,
  inner: number,
  points: number,
  turn: number,
): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i / (points * 2)) * TAU;
    const rr = i % 2 === 0 ? r : r * inner;
    out.push([x + Math.cos(a) * rr, z + Math.sin(a) * rr]);
  }
  return out;
}

// ---------------------------------------------------------------- the loose tea

/** The tea's heights over the enamel: at its edge, and in its middle. */
const BED = { edge: 0.03, low: 0.1, high: 0.22, pull: 0.3 } as const;

interface Bed {
  /** The tea's top at a point (the enamel where there's none) */
  at: (x: number, z: number) => number;
  draw: () => void;
}

const beds = new WeakMap<Kit, Bed>();

/**
 * The loose black tea: one soft layer over every dark module of the code
 * (not the eyes: their iron trays stand on the enamel), sloping down to
 * the enamel at its edge, its corners rounded where it meets the enamel on
 * two sides, so dark modules join into one bed of tea. A scatter of
 * granules on it, a little darker and a little warmer.
 */
function bedOf(k: Kit): Bed {
  const known = beds.get(k);
  if (known) return known;
  const { N } = k;
  const bedded = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= N || c >= N) return false;
    const role = k.role(r, c);
    if (role === "data" || role === "timing" || role === "align") {
      return k.isDark(r, c);
    }
    return false;
  };
  const height = (i: number, j: number) => {
    const cols = i % 2 === 0 ? [i / 2 - 1, i / 2] : [(i - 1) / 2];
    const rows = j % 2 === 0 ? [j / 2 - 1, j / 2] : [(j - 1) / 2];
    for (const r of rows) {
      for (const c of cols) if (!bedded(r, c)) return BED.edge;
    }
    const x = k.X0(0) + i / 2;
    const z = k.Z0(0) + j / 2;
    return BED.low + (BED.high - BED.low) * smooth(k, x * 0.8 + 17, z * 0.8);
  };
  const at = (x: number, z: number) => {
    const c = Math.floor(x - k.X0(0));
    const r = Math.floor(z - k.Z0(0));
    const g = k.G(r, c);
    if (!bedded(r, c)) return g;
    const fx = (x - k.X0(c)) * 2;
    const fz = (z - k.Z0(r)) * 2;
    const a = Math.min(1, Math.floor(fx));
    const b = Math.min(1, Math.floor(fz));
    const u = fx - a;
    const v = fz - b;
    const i = 2 * c + a;
    const j = 2 * r + b;
    const h00 = height(i, j);
    const h10 = height(i + 1, j);
    const h01 = height(i, j + 1);
    const h11 = height(i + 1, j + 1);
    return (
      g + (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v
    );
  };
  const paints = new Map<number, number>();
  const paintAt = (i: number, j: number) => {
    const key = (i + 500) * 4000 + (j + 500);
    let id = paints.get(key);
    if (id === undefined) {
      id = k.p("bed", {
        pick: Math.min(
          3,
          Math.floor(smooth(k, i * 0.45 + 3, j * 0.45 + 9) * 4),
        ),
      });
      paints.set(key, id);
    }
    return id;
  };
  const draw = () => {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!bedded(r, c)) continue;
        const g = k.G(r, c);
        const x0 = k.X0(c);
        const z0 = k.Z0(r);
        const point = (a: number, b: number): V3 => [
          x0 + a / 2,
          g + height(2 * c + a, 2 * r + b),
          z0 + b / 2,
        ];
        const pts: V3[][] = [0, 1, 2].map((a) =>
          [0, 1, 2].map((b) => point(a, b)),
        );
        const ids = [0, 1, 2].map((a) =>
          [0, 1, 2].map((b) => paintAt(2 * c + a, 2 * r + b)),
        );
        // A corner with enamel on both its sides is rounded off
        for (const [a, b] of [
          [0, 0],
          [2, 0],
          [0, 2],
          [2, 2],
        ] as const) {
          const side = !bedded(r, c + (a === 0 ? -1 : 1));
          const end = !bedded(r + (b === 0 ? -1 : 1), c);
          if (side && end) {
            const p = (pts[a] as V3[])[b] as V3;
            (pts[a] as V3[])[b] = [
              p[0] + (a === 0 ? BED.pull : -BED.pull),
              g + BED.edge,
              p[2] + (b === 0 ? BED.pull : -BED.pull),
            ];
          }
        }
        const P = (a: number, b: number) => (pts[a] as V3[])[b] as V3;
        const I = (a: number, b: number) => (ids[a] as number[])[b] as number;
        for (const [qa, qb] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          const ca = qa * 2;
          const cb = qb * 2;
          triToward(k.solid, P(ca, cb), P(1, cb), P(1, 1), UP, [
            I(ca, cb),
            I(1, cb),
            I(1, 1),
          ]);
          triToward(k.solid, P(ca, cb), P(1, 1), P(ca, 1), UP, [
            I(ca, cb),
            I(1, 1),
            I(ca, 1),
          ]);
        }
        // The granules: a couple on each module (the food hides the rest), kept inside it
        for (let n = 0; n < 2; n++) {
          const s = k.R(0.06, 0.11);
          const x = k.R(x0 + IN + s, x0 + 1 - IN - s);
          const z = k.R(z0 + IN + s, z0 + 1 - IN - s);
          const y = at(x, z) - 0.02;
          block(
            k.solid,
            x,
            z,
            y,
            s,
            s * k.R(0.7, 1),
            s * 0.7,
            k.rand() * TAU,
            k.p("granule"),
            k.p("granule", { pick: 0 }),
          );
        }
      }
    }
  };
  const bed = { at, draw };
  beds.set(k, bed);
  return bed;
}

/** Where a dark rectangle's things sit: on the tea. */
const onBed = (k: Kit) => {
  const bed = bedOf(k);
  return (x: number, z: number) => bed.at(x, z) - 0.015;
};

// ---------------------------------------------------------------- the dark things

/** A clove lying along `a`: its stem, its round bud with its four points at one end. */
function clove(
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const top = k.p("clove");
  const side = k.p("cloveSide");
  const dx = Math.cos(a);
  const dz = Math.sin(a);
  const r = length * 0.075;
  lying(
    k.solid,
    x - dx * length * 0.1,
    z - dz * length * 0.1,
    y,
    a,
    length * 0.72,
    r,
    top,
    side,
    5,
  );
  const bx = x + dx * length * 0.36;
  const bz = z + dz * length * 0.36;
  const br = length * 0.13;
  orb(
    k.solid,
    bx,
    y + br * 0.95,
    bz,
    br,
    { top: k.p("cloveBud"), side: top, low: side },
    { rings: 3, segments: 6 },
  );
  // Its four points round the bud
  slab(
    k.solid,
    starOutline(bx, bz, br * 1.15, 0.45, 4, a + Math.PI / 4),
    y + br * 0.5,
    y + br * 0.8,
    top,
    side,
  );
}

/** A star anise: eight boat-shaped points round its middle, a glossy seed in some. */
function starAnise(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  d: ChaiDetail = LIVE,
) {
  const top = k.p("anise");
  const side = k.p("aniseSide");
  const a0 = k.rand() * TAU;
  const h = r * 0.24;
  for (let i = 0; i < 8; i++) {
    const a = a0 + (i / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (t: number, w: number): V2 => [
      x + ca * t * r - sa * w * r,
      z + sa * t * r + ca * w * r,
    ];
    const reach = k.R(0.88, 1);
    slab(
      k.solid,
      [
        at(0.12, 0),
        at(0.4, -0.15),
        at(0.72, -0.12),
        at(reach, 0),
        at(0.72, 0.12),
        at(0.4, 0.15),
      ],
      y,
      y + h,
      top,
      side,
      h * 0.4,
    );
    if (d.seeds && k.rand() < 0.5) {
      const [sx, sz] = at(0.5, 0);
      orb(
        k.solid,
        sx,
        y + h * 1.1,
        sz,
        r * 0.09,
        { top: k.p("aniseSeed"), side: top },
        { rings: 3, segments: 6, squash: 0.7 },
      );
    }
  }
  orb(
    k.solid,
    x,
    y + h,
    z,
    r * 0.16,
    { top, side },
    { rings: 3, segments: 8, squash: 0.8 },
  );
}

/** A stick of cassia bark lying along `a`: rolled bark, its paler inside at the ends. */
function cassiaStick(
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
  r: number,
) {
  lying(k.solid, x, z, y, a, length, r, k.p("cassia"), k.p("cassiaIn"), 8);
  // The roll's seam: a thin ridge along its top
  lying(
    k.solid,
    x + Math.cos(a) * length * 0.04,
    z + Math.sin(a) * length * 0.04,
    y + r * 1.55,
    a,
    length * 0.86,
    r * 0.22,
    k.p("cassiaSide"),
    k.p("cassiaIn"),
    5,
  );
}

/**
 * A heap of loose tea `r` round and `h` high (a turned mound in the bed's
 * own shades), its granules on it.
 */
function teaMound(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
) {
  const tone = "bed";
  const grain = "granule";
  const profile = [
    [r, 0],
    [r * 0.88, h * 0.18],
    [r * 0.68, h * 0.48],
    [r * 0.44, h * 0.76],
    [r * 0.2, h * 0.94],
    [0.001, h],
  ] as const;
  lathe(
    k.solid,
    x,
    z,
    y,
    profile,
    [
      k.p(tone, { pick: 0 }),
      k.p(tone, { pick: 1 }),
      k.p(tone, { pick: 3 }),
      k.p(tone, { pick: 1 }),
      k.p(tone, { pick: 3 }),
      k.p(tone, { pick: 3 }),
    ],
    { segments: 14 },
  );
  const surface = (d: number) => {
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, h0] = profile[i] as readonly [number, number];
      const [r1, h1] = profile[i + 1] as readonly [number, number];
      if (d <= r0 && d >= r1) return h0 + ((r0 - d) / (r0 - r1)) * (h1 - h0);
    }
    return h;
  };
  const n = Math.round(r * r * 26);
  for (let i = 0; i < n; i++) {
    const s = k.R(0.06, 0.1);
    const d = Math.sqrt(k.rand()) * (r - s - 0.04);
    const a = k.rand() * TAU;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    block(
      k.solid,
      px,
      pz,
      y + surface(d) - s * 0.35,
      s,
      s * 0.8,
      s * 0.7,
      k.rand() * TAU,
      k.p(grain),
      k.p(grain, { pick: 0 }),
    );
  }
}

/**
 * A glass of strong black tea seen from above: its dark top and rim, its
 * sides flared and faceted (the tea through the glass), `r` round its rim.
 */
function teaGlass(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  h = r * 2.35,
  d: ChaiDetail = LIVE,
) {
  const rim = k.p("glassRim");
  lathe(
    k.solid,
    x,
    z,
    y,
    [
      [r * 0.76, 0],
      [r * 0.8, h * 0.06],
      [r * 0.84, h * 0.4],
      [r * 0.95, h * 0.88],
      [r, h],
      [r * 0.92, h],
      [r * 0.92, h - r * 0.14],
    ],
    [
      k.p("glassTeaLow"),
      k.p("glassTeaLow"),
      k.p("glassTea"),
      k.p("glassTea"),
      rim,
      rim,
      k.p("blackTea"),
    ],
    { cap: k.p("blackTea"), segments: d.sides(12) },
  );
  // A glint on the tea, off the middle
  slab(
    k.solid,
    starOutline(x - r * 0.32, z - r * 0.28, r * 0.2, 0.55, 6, k.rand() * TAU),
    y + h - r * 0.14,
    y + h - r * 0.13,
    k.p("teaShine"),
    k.p("teaShine"),
  );
  // The glass's highlight down its side, towards the light (seen at an angle only)
  const a = -2.2;
  for (const [t0, t1] of [
    [0.12, 0.38],
    [0.46, 0.84],
  ] as const) {
    const r0 = r * (0.8 + 0.04 * t0) + 0.006;
    const r1 = r * (0.84 + 0.12 * t1) + 0.006;
    const hi = k.p("glassHigh");
    quadToward(
      k.solid,
      [
        [x + Math.cos(a - 0.12) * r0, y + h * t0, z + Math.sin(a - 0.12) * r0],
        [x + Math.cos(a + 0.12) * r0, y + h * t0, z + Math.sin(a + 0.12) * r0],
        [x + Math.cos(a + 0.12) * r1, y + h * t1, z + Math.sin(a + 0.12) * r1],
        [x + Math.cos(a - 0.12) * r1, y + h * t1, z + Math.sin(a - 0.12) * r1],
      ],
      [Math.cos(a), -0.1, Math.sin(a)],
      [hi, hi, hi, hi],
    );
  }
}

// ---------------------------------------------------------------- the pale things

/** The enamel, bare. */
const enamel = () => undefined;

/** A rusk lying on its cut face: the pale crumb up, a thin crust round it, its holes. */
function rusk(
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
  width: number,
  d: ChaiDetail = LIVE,
) {
  const h = 0.42;
  block(
    k.solid,
    x,
    z,
    y,
    length,
    width,
    h,
    a,
    k.p("ruskEdge"),
    k.p("ruskSide"),
    0.07 * d.bevel,
  );
  block(
    k.solid,
    x,
    z,
    y + h - 0.01,
    length - 0.16,
    width - 0.16,
    0.02,
    a,
    k.p("rusk"),
    k.p("rusk"),
  );
  // Its holes: small pale dents in the crumb
  const n = Math.round(length * width * 9 * d.holes);
  for (let i = 0; i < n; i++) {
    const u = k.R(-length / 2 + 0.16, length / 2 - 0.16);
    const v = k.R(-width / 2 + 0.14, width / 2 - 0.14);
    const hx = x + Math.cos(a) * u - Math.sin(a) * v;
    const hz = z + Math.sin(a) * u + Math.cos(a) * v;
    block(
      k.solid,
      hx,
      hz,
      y + h + 0.005,
      k.R(0.05, 0.1),
      k.R(0.04, 0.07),
      0.01,
      k.rand() * TAU,
      k.p("ruskHole"),
      k.p("ruskHole"),
    );
  }
}

/** A pale round biscuit (a nankhatai): a low dome, cracked across its top. */
function biscuit(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  d: ChaiDetail = LIVE,
) {
  const top = k.p("biscuit");
  const side = k.p("biscuitSide");
  const h = r * 0.44;
  lathe(
    k.solid,
    x,
    z,
    y,
    [
      [r * 0.92, 0],
      [r, h * 0.14],
      [r, h * 0.42],
      [r * 0.86, h * 0.74],
      [r * 0.52, h * 0.94],
      [0.001, h],
    ],
    [side, side, top, top, top, top],
    { segments: d.sides(12) },
  );
  // The cracks: thin slightly darker lines over the dome
  const a0 = k.rand() * TAU;
  for (let i = 0; i < d.cracks; i++) {
    const a = a0 + (i / d.cracks) * TAU + k.R(-0.3, 0.3);
    const d0 = r * k.R(0.1, 0.3);
    const d1 = r * k.R(0.55, 0.78);
    const hAt = (d: number) => h * (1 - (d / r) ** 2 * 0.55) + 0.006;
    const px = -Math.sin(a) * 0.025;
    const pz = Math.cos(a) * 0.025;
    const c = k.p("biscuitCrack");
    const ax = x + Math.cos(a) * d0;
    const az = z + Math.sin(a) * d0;
    const bx = x + Math.cos(a) * d1;
    const bz = z + Math.sin(a) * d1;
    quadToward(
      k.solid,
      [
        [ax - px, y + hAt(d0), az - pz],
        [ax + px, y + hAt(d0), az + pz],
        [bx + px, y + hAt(d1), bz + pz],
        [bx - px, y + hAt(d1), bz - pz],
      ],
      UP,
      [c, c, c, c],
    );
  }
}

/** A small white cup of milk, its handle to one side, `r` round its rim. */
function milkCup(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  d: ChaiDetail = LIVE,
) {
  const h = r * 1.1;
  const cup = k.p("cup");
  const side = k.p("cupSide");
  lathe(
    k.solid,
    x,
    z,
    y,
    [
      [r * 0.6, 0],
      [r * 0.62, h * 0.06],
      [r * 0.86, h * 0.36],
      [r * 0.98, h * 0.78],
      [r, h],
      [r * 0.9, h],
      [r * 0.9, h - r * 0.16],
    ],
    [side, side, side, cup, cup, cup, k.p("cupIn")],
    { cap: k.p("milk"), segments: d.sides(14) },
  );
  // The handle: a small loop out to one side, the same white
  const a = k.R(-0.4, 0.4) + Math.PI * 0.25;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const w = r * 0.12;
  const reach = r * 1.24;
  block(
    k.solid,
    x + ca * reach,
    z + sa * reach,
    y + h * 0.24,
    w,
    w,
    h * 0.52,
    a,
    cup,
    side,
  );
  for (const [t, from] of [
    [0.24, 0.8],
    [0.66, 0.96],
  ] as const) {
    const d0 = r * from;
    block(
      k.solid,
      x + ca * (d0 + reach) * 0.5,
      z + sa * (d0 + reach) * 0.5,
      y + h * t,
      reach - d0 + w * 0.5,
      w,
      h * 0.1,
      a,
      cup,
      side,
    );
  }
}

// ---------------------------------------------------------------- standing food

/** How high the food may stand: lower near an eye (its heap must stand over everything round it). */
function tallest(k: Kit, s: Slot) {
  return eyeGap(k, s) < 5 ? NEAR_EYE : 2;
}

/** The squares of a rectangle, one module each: their middles. */
function cells(s: Slot) {
  const out: [number, number][] = [];
  for (let x = s.x0; x < s.x1 - 0.5; x++) {
    for (let z = s.z0; z < s.z1 - 0.5; z++) out.push([x + 0.5, z + 0.5]);
  }
  return out;
}

/** Glasses of dark chai standing on the tea: one to a module, or one big one on a 2 × 2. */
function tumblers(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const y = onBed(k);
  const cap = tallest(k, s);
  if (s.w === 2 && s.h === 2) {
    const [x, z] = centre(s);
    const r = 1 - IN - 0.05;
    teaGlass(k, x, z, y(x, z), r, Math.min(cap, k.R(1.6, 1.95)), d);
    return;
  }
  for (const [x, z] of cells(s)) {
    const r = 0.5 - IN - 0.03;
    teaGlass(k, x, z, y(x, z), r, Math.min(cap, k.R(0.95, 1.5)), d);
  }
}

/** A pile of cloves: a mound of them, whole cloves lying over it every which way. */
function clovePile(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
  d: ChaiDetail = LIVE,
) {
  lathe(
    k.solid,
    x,
    z,
    y,
    [
      [r, 0],
      [r * 0.86, h * 0.3],
      [r * 0.6, h * 0.66],
      [r * 0.3, h * 0.92],
      [0.001, h],
    ],
    [
      k.p("clove", { pick: 1 }),
      k.p("clove", { pick: 0 }),
      k.p("cloveSide"),
      k.p("clove", { pick: 0 }),
      k.p("cloveSide"),
    ],
    { segments: d.sides(12) },
  );
  const n = Math.round((4 + r * 7) * d.cloves);
  for (let i = 0; i < n; i++) {
    const t = Math.sqrt(k.rand()) * 0.7;
    const a = k.rand() * TAU;
    const length = k.R(0.34, 0.42) * Math.min(1, r / 0.4);
    const px = x + Math.cos(a) * t * (r - length * 0.5);
    const pz = z + Math.sin(a) * t * (r - length * 0.5);
    const py = y + h * (1 - t * t) - 0.04;
    clove(k, px, pz, py, k.rand() * TAU, length);
  }
}

/** Piles of cloves, one to a module. */
function clovePiles(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const y = onBed(k);
  const cap = tallest(k, s);
  for (const [x, z] of cells(s)) {
    clovePile(
      k,
      x,
      z,
      y(x, z),
      0.5 - IN - 0.03,
      Math.min(cap, k.R(0.5, 0.85)),
      d,
    );
  }
}

/** Heaps of loose dark tea, one to a module, a big one on a 2 × 2. */
function teaHeaps(k: Kit, s: Slot) {
  const y = onBed(k);
  const cap = tallest(k, s);
  if (s.w === 2 && s.h === 2) {
    const [x, z] = centre(s);
    teaMound(k, x, z, y(x, z), 1 - IN - 0.04, Math.min(cap, k.R(1.1, 1.5)));
    return;
  }
  for (const [x, z] of cells(s)) {
    teaMound(k, x, z, y(x, z), 0.5 - IN - 0.03, Math.min(cap, k.R(0.55, 0.9)));
  }
}

/** Star anise heaped up, one heap to a module: a mound of them, stars over it. */
function aniseHeaps(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const y = onBed(k);
  const cap = tallest(k, s);
  for (const [x, z] of cells(s)) {
    const r = 0.5 - IN - 0.03;
    const h = Math.min(cap, k.R(0.45, 0.7));
    const y0 = y(x, z);
    lathe(
      k.solid,
      x,
      z,
      y0,
      [
        [r * 0.9, 0],
        [r * 0.7, h * 0.5],
        [r * 0.35, h * 0.85],
        [0.001, h * 0.9],
      ],
      [k.p("aniseSide"), k.p("anise"), k.p("aniseSide"), k.p("anise")],
      { segments: d.sides(10) },
    );
    starAnise(k, x, z, y0 + h * 0.82, r * 0.62, d);
    const round = d.stars - 1;
    for (let i = 0; i < round; i++) {
      const a = (i / round) * TAU + k.R(-0.4, 0.4);
      starAnise(
        k,
        x + Math.cos(a) * r * 0.42,
        z + Math.sin(a) * r * 0.42,
        y0 + h * 0.42,
        r * 0.5,
        d,
      );
    }
  }
}

/** Lumps of dark jaggery, broken off a block: a big lump and a small one or two. */
function jaggery(k: Kit, s: Slot) {
  const y = onBed(k);
  const cap = tallest(k, s);
  const lump = (x: number, z: number, r: number, h: number) =>
    orb(
      k.solid,
      x,
      y(x, z) - 0.02,
      z,
      r,
      {
        top: k.p("jaggery", { jit: 0.03 }),
        side: k.p("jaggery", { pick: 2 }),
        low: k.p("jaggerySide"),
      },
      { rings: 5, segments: 7, squash: Math.min(1.3, h / r) },
    );
  for (const [x, z] of cells(s)) {
    const r = 0.5 - IN - 0.04;
    lump(x - 0.06, z + 0.04, r * 0.82, Math.min(cap, k.R(0.5, 0.8)));
    lump(x + r * 0.5, z - r * 0.45, r * 0.42, Math.min(cap, k.R(0.3, 0.45)));
  }
}

/** Sticks of cassia bark bundled together along a strip, stacked three, two, one. */
function cinnamonBundle(k: Kit, s: Slot) {
  const y = onBed(k);
  const { angle, length, point, width } = along(s);
  if (length < 1.5) {
    clovePiles(k, s);
    return;
  }
  const r = Math.min(0.15, (width - 2 * IN) / 6 - 0.01);
  const stick = length - 2 * IN - 0.08;
  const [px, pz] = point(length / 2);
  const y0 = y(px, pz);
  const rows = tallest(k, s) < 1 ? 2 : 3;
  for (let row = 0; row < rows; row++) {
    const count = 3 - row;
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * r * 2.05;
      const x = angle === 0 ? px : px + off;
      const z = angle === 0 ? pz + off : pz;
      cassiaStick(
        k,
        x,
        z,
        y0 + row * r * 1.75,
        angle + k.R(-0.02, 0.02),
        stick * k.R(0.9, 1),
        r,
      );
    }
  }
  // A band of twine round the bundle
  const [bx, bz] = point(length * 0.5);
  const tw = 0.08;
  k.solid.box(
    angle === 0 ? bx - tw : bx - 3.1 * r,
    y0,
    angle === 0 ? bz - 3.1 * r : bz - tw,
    angle === 0 ? bx + tw : bx + 3.1 * r,
    y0 + rows * r * 1.75 + r * 0.4,
    angle === 0 ? bz + 3.1 * r : bz + tw,
    { top: k.p("cloveSide"), side: k.p("cloveSide") },
  );
}

/** Sugar cubes stacked up: four on the enamel, two or one over them, sometimes one more on top. */
function sugarStacks(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const cap = tallest(k, s);
  for (const [x, z] of cells(s)) {
    const c = 0.36;
    const a = k.R(-0.15, 0.15);
    const cube = (px: number, pz: number, py: number, size: number) =>
      block(
        k.solid,
        px,
        pz,
        py,
        size,
        size,
        size * 0.92,
        a + k.R(-0.06, 0.06),
        k.p("sugar"),
        k.p("sugarSide"),
        size * 0.1 * d.bevel,
      );
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (u: number, v: number) =>
      [x + ca * u - sa * v, z + sa * u + ca * v] as const;
    for (const [u, v] of [
      [-0.2, -0.2],
      [0.2, -0.2],
      [-0.2, 0.2],
      [0.2, 0.2],
    ] as const) {
      const [px, pz] = at(u * 0.95, v * 0.95);
      cube(px, pz, s.g, c);
    }
    const levels = Math.min(cap < 1 ? 1 : 3, 1 + Math.floor(k.rand() * 3));
    if (levels >= 1) {
      const [px, pz] = at(-0.18, 0);
      cube(px, pz, s.g + c * 0.92, c * 0.96);
      const [qx, qz] = at(0.18, 0);
      if (k.rand() < 0.6) cube(qx, qz, s.g + c * 0.92, c * 0.96);
    }
    if (levels >= 2) cube(x, z, s.g + c * 1.84, c * 0.94);
  }
}

/** A white bowl of sugar, heaped, on a module. */
function sugarBowls(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const cap = tallest(k, s);
  for (const [x, z] of cells(s)) {
    const r = 0.5 - IN - 0.03;
    const h = Math.min(cap, k.R(0.4, 0.5));
    const bowl = k.p("bowl");
    lathe(
      k.solid,
      x,
      z,
      s.g,
      [
        [r * 0.55, 0],
        [r * 0.85, h * 0.4],
        [r, h * 0.8],
        [r * 0.92, h * 0.8],
      ],
      [k.p("cupSide"), bowl, bowl, bowl],
      { segments: d.sides(14) },
    );
    lathe(
      k.solid,
      x,
      z,
      s.g + h * 0.78,
      [
        [r * 0.93, 0],
        [r * 0.7, h * 0.3],
        [r * 0.35, h * 0.48],
        [0.001, h * 0.54],
      ],
      [k.p("sugar"), k.p("sugar", { pick: 1 }), k.p("sugar"), k.p("sugar")],
      { segments: d.sides(14) },
    );
  }
}

/** Small white cups of milk, one to a module. */
function milkCups(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  for (const [x, z] of cells(s)) {
    milkCup(k, x - 0.06, z - 0.06, s.g, 0.5 - IN - 0.12, d);
  }
}

/** Pale round biscuits stacked, one stack to a module, a little askew. */
function biscuitStacks(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const cap = tallest(k, s);
  for (const [x, z] of cells(s)) {
    const r = 0.5 - IN - 0.05;
    const n = Math.min(
      Math.floor(cap / (r * 0.3)),
      2 + Math.floor(k.rand() * 3),
      d.biscuits,
    );
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      const dx = last ? 0 : k.R(-0.02, 0.02);
      biscuit(k, x + dx, z - dx, s.g + i * r * 0.3, r, d);
    }
  }
}

/** Rusks stacked flat along a strip, two or three high, each a little turned. */
function ruskStacks(k: Kit, s: Slot, d: ChaiDetail = LIVE) {
  const { angle, length, point, width } = along(s);
  if (length < 1.8) {
    sugarStacks(k, s, d);
    return;
  }
  const cap = tallest(k, s);
  const count = width >= 2 ? 2 : 1;
  const w = (width - 2 * IN) / count - 0.1;
  const l = length - 2 * IN - 0.14;
  const levels = cap < 1 ? 2 : 2 + Math.floor(k.rand() * 2);
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * (w + 0.08);
    const [px, pz] = point(length / 2);
    const x = angle === 0 ? px : px + off;
    const z = angle === 0 ? pz + off : pz;
    for (let j = 0; j < levels; j++) {
      rusk(
        k,
        x,
        z,
        s.g + j * 0.41,
        angle + (j === levels - 1 ? 0 : k.R(-0.02, 0.02)),
        l * (j === 0 ? 1 : k.R(0.94, 0.98)),
        Math.min(0.86, w) * (j === 0 ? 1 : 0.96),
        d,
      );
    }
  }
}

// ---------------------------------------------------------------- the eyes, timing and alignment

/**
 * Generate's lighter chai pieces (`LEAN`): the same fillers with fewer
 * sides, cracks, holes, cloves and stars. The live scene never uses them.
 */
const lean = {
  aniseHeaps: (k: Kit, s: Slot) => aniseHeaps(k, s, LEAN),
  biscuitStacks: (k: Kit, s: Slot) => biscuitStacks(k, s, LEAN),
  clovePiles: (k: Kit, s: Slot) => clovePiles(k, s, LEAN),
  milkCups: (k: Kit, s: Slot) => milkCups(k, s, LEAN),
  ruskStacks: (k: Kit, s: Slot) => ruskStacks(k, s, LEAN),
  sugarBowls: (k: Kit, s: Slot) => sugarBowls(k, s, LEAN),
  sugarStacks: (k: Kit, s: Slot) => sugarStacks(k, s, LEAN),
  tumblers: (k: Kit, s: Slot) => tumblers(k, s, LEAN),
};

/** How high an eye's heap of tea stands over its tray's floor. */
const HEAP = 2.05;

/**
 * The iron trays' tinned wells shine: brighter than the enamel round them,
 * so each eye's pale ring stands out round its dark heap.
 */
const TIN_SHINE = 1.08;

/** How far the tin reaches past its well's modules, under the rim's and the heap's edges. */
const TIN_REACH = 0.015;

/** How high food may stand within five modules of an eye: well under its heap. */
const NEAR_EYE = 1.05;

/**
 * A finder eye: a small square iron tray on the enamel, its wide flat rim
 * the dark ring, its pale tinned well the courtyard (bare), and a heap of
 * tea leaves on the core, higher than everything round it.
 */
const eyeTray = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const top = k.p("iron");
  const side = k.p("ironSide");
  const lip = k.p("ironHigh");
  const H = 0.34;
  const e = MARGIN + 0.006;
  // The rim, flat and wide, one module round the well
  k.solid.box(x0 + e, g, z0 + e, x0 + 7 - e, g + H, z0 + 1 - e, { top, side });
  k.solid.box(x0 + e, g, z0 + 6 + e, x0 + 7 - e, g + H, z0 + 7 - e, {
    top,
    side,
  });
  k.solid.box(x0 + e, g, z0 + 1 - e, x0 + 1 - e, g + H, z0 + 6 + e, {
    top,
    side,
  });
  k.solid.box(x0 + 6 + e, g, z0 + 1 - e, x0 + 7 - e, g + H, z0 + 6 + e, {
    top,
    side,
  });
  // Its rolled outer edge, a little higher
  const L = 0.14;
  const y1 = g + H + 0.1;
  for (const [ax0, az0, ax1, az1] of [
    [x0 + e, z0 + e, x0 + 7 - e, z0 + e + L],
    [x0 + e, z0 + 7 - e - L, x0 + 7 - e, z0 + 7 - e],
    [x0 + e, z0 + e, x0 + e + L, z0 + 7 - e],
    [x0 + 7 - e - L, z0 + e, x0 + 7 - e, z0 + 7 - e],
  ] as const) {
    k.solid.box(ax0, g + H, az0, ax1, y1, az1, { top: lip, side });
  }
  // Hammer marks on the rim: small patches a shade apart
  for (let i = 0; i < 26; i++) {
    const t = k.R(0.3, 6.7);
    const w = k.R(0.18, 0.3);
    const edge = Math.floor(k.rand() * 4);
    const across = k.R(0.32, 0.72);
    const [px, pz] =
      edge === 0
        ? [x0 + t, z0 + across]
        : edge === 1
          ? [x0 + t, z0 + 7 - across]
          : edge === 2
            ? [x0 + across, z0 + t]
            : [x0 + 7 - across, z0 + t];
    const c = k.p("iron", { pick: k.rand() < 0.5 ? 0 : 1, jit: 0.04 });
    quadToward(
      k.solid,
      [
        [px - w / 2, g + H + 0.004, pz - w / 2],
        [px + w / 2, g + H + 0.004, pz - w / 2],
        [px + w / 2, g + H + 0.004, pz + w / 2],
        [px - w / 2, g + H + 0.004, pz + w / 2],
      ],
      UP,
      [c, c, c, c],
    );
  }
  // The tinned well between rim and heap, polished brighter than the enamel
  const tin = k.p("court", { k: TIN_SHINE });
  const ty = g + 0.004;
  const o = TIN_REACH;
  for (const [ax0, az0, ax1, az1] of [
    [x0 + 1 - o, z0 + 1 - o, x0 + 6 + o, z0 + 2 + o],
    [x0 + 1 - o, z0 + 5 - o, x0 + 6 + o, z0 + 6 + o],
    [x0 + 1 - o, z0 + 2 + o, x0 + 2 + o, z0 + 5 - o],
    [x0 + 5 - o, z0 + 2 + o, x0 + 6 + o, z0 + 5 - o],
  ] as const) {
    quadToward(
      k.solid,
      [
        [ax0, ty, az0],
        [ax1, ty, az0],
        [ax1, ty, az1],
        [ax0, ty, az1],
      ],
      UP,
      [tin, tin, tin, tin],
    );
  }
  // A layer of the tea over the whole core, the heap of it on top, a few
  // whole leaves on the heap
  const x = x0 + 3.5;
  const z = z0 + 3.5;
  const h = HEAP - index * 0.04;
  k.solid.box(x0 + 2 + e, g, z0 + 2 + e, x0 + 5 - e, g + 0.1, z0 + 5 - e, {
    top: k.p("bed", { pick: 0 }),
    side: k.p("bed", { pick: 2 }),
  });
  teaMound(k, x, z, g, 1.42, h);
  const a0 = k.rand() * TAU;
  for (let i = 0; i < 3; i++) {
    const a = a0 + (i / 3) * TAU + k.R(-0.3, 0.3);
    leaf(
      k.solid,
      [x + Math.cos(a) * 0.06, g + h - 0.04, z + Math.sin(a) * 0.06],
      a,
      0.42,
      0.18,
      -0.42,
      k.p("teaLeaf"),
      k.p("teaLeafTip"),
    );
  }
};

/** The timing rows: a clove on each dark module (the light ones are enamel). */
const cloveLine = (k: Kit, r: number, c: number, _g: number, dark: boolean) => {
  if (!dark) return;
  const x = k.X0(c) + 0.5;
  const z = k.Z0(r) + 0.5;
  clove(k, x, z, onBed(k)(x, z), k.R(0, TAU), 0.6);
};

/** An alignment square: a ring of cloves pointing in, a star anise in its middle. */
const cloveRing = (k: Kit, ar: number, ac: number, _g: number) => {
  const y = onBed(k);
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      if (Math.max(Math.abs(r - ar), Math.abs(c - ac)) !== 2) continue;
      const x = k.X0(c) + 0.5;
      const z = k.Z0(r) + 0.5;
      clove(k, x, z, y(x, z), Math.atan2(ar - r, ac - c), 0.6);
    }
  }
  const x = k.X0(ac) + 0.5;
  const z = k.Z0(ar) + 0.5;
  starAnise(k, x, z, y(x, z), 0.42);
};

/** The quiet zone: enamel, a grain or two of sugar now and then. */
const quietEnamel = (k: Kit, r: number, c: number, g: number) => {
  if (k.hash(r * 31 + 7, c * 17 + 3) < 0.94) return;
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  for (let i = 0; i < 2; i++) {
    const s = k.R(0.05, 0.08);
    block(
      k.solid,
      k.R(x0 + IN + s, x0 + 1 - IN - s),
      k.R(z0 + IN + s, z0 + 1 - IN - s),
      g,
      s,
      s,
      s * 0.8,
      k.rand() * TAU,
      k.p("sugar"),
      k.p("sugarSide"),
    );
  }
};

/** The same list for every zone. */
const row = (
  list: readonly (readonly [(k: Kit, s: Slot) => void, number])[],
) => ({
  back: list,
  middle: list,
  front: list,
});

/** Close round an eye the enamel stays bare and the tea flat, so the eye's edges stay clean at a distance. */
const BARE_NEAR_EYE = 0;

const offEyes = (part: (k: Kit, s: Slot) => void) => (k: Kit, s: Slot) => {
  if (eyeGap(k, s) >= BARE_NEAR_EYE) part(k, s);
};

/** The dark rectangles: dark food standing on the tea, one kind a rectangle, sized to it. */
const dark: SlotTable = {
  1: row([
    [offEyes(tumblers), 2.2],
    [offEyes(clovePiles), 1.4],
    [offEyes(teaHeaps), 1.4],
    [offEyes(jaggery), 1.2],
    [offEyes(aniseHeaps), 1],
  ]),
  2: row([
    [offEyes(tumblers), 1.6],
    [offEyes(cinnamonBundle), 1.6],
    [offEyes(jaggery), 1],
    [offEyes(teaHeaps), 0.8],
    [offEyes(clovePiles), 0.8],
  ]),
  3: row([
    [offEyes(cinnamonBundle), 2.2],
    [offEyes(tumblers), 1.4],
    [offEyes(jaggery), 0.8],
    [offEyes(teaHeaps), 0.8],
  ]),
  4: row([
    [offEyes(tumblers), 2.2],
    [offEyes(teaHeaps), 1.2],
    [offEyes(jaggery), 1],
    [offEyes(cinnamonBundle), 1],
  ]),
};

/** The light rectangles: pale food on the enamel, now and then bare enamel. */
const light: SlotTable = {
  1: row([
    [offEyes(sugarStacks), 2],
    [enamel, 1.8],
    [offEyes(milkCups), 1.5],
    [offEyes(biscuitStacks), 1.4],
    [offEyes(sugarBowls), 1.2],
  ]),
  2: row([
    [offEyes(ruskStacks), 1.8],
    [offEyes(sugarStacks), 1.2],
    [offEyes(biscuitStacks), 1],
    [offEyes(milkCups), 0.8],
    [enamel, 0.8],
  ]),
  3: row([
    [offEyes(ruskStacks), 2.2],
    [offEyes(sugarStacks), 0.8],
    [offEyes(biscuitStacks), 0.8],
    [enamel, 0.4],
  ]),
  4: row([
    [offEyes(ruskStacks), 1.6],
    [offEyes(sugarBowls), 1],
    [offEyes(sugarStacks), 1],
    [offEyes(milkCups), 0.8],
  ]),
};

/** The tray round the code, the stall round the tray (chai-stall.ts), the steam. */
function stall(k: Kit) {
  bedOf(k).draw();
  const edge = trayEdge(k);
  const steams = chaiStall(k, edge);
  chaiSteam(k, steams);
}

/** Round the code: drawn with the tray (`stall`), nothing a cell. */
const plainRim = () => undefined;

const scene = islandScene(
  "chai",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: eyeTray,
      timing: cloveLine,
      align: cloveRing,
      quiet: quietEnamel,
      apron: plainRim,
      lightGround: () => undefined,
      props: stall,
    }),
  2.2,
  "counter",
);

/**
 * The angled view comes closer than the counter's, so the tray and its
 * code fill the frame (in a square frame its far corners just reach the
 * edges).
 */
const VIEW = { closer: 1.45, wide: 1.3 } as const;

export const chai: SceneDefinition = {
  ...scene,
  island: {
    setting: "counter",
    turnSeconds: 2.2,
    view: VIEW,
  },
};

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  aniseHeaps,
  bedOf,
  biscuitStacks,
  cinnamonBundle,
  cloveLine,
  clovePiles,
  cloveRing,
  enamel,
  eyeTray,
  jaggery,
  lean,
  milkCups,
  plainRim,
  quietEnamel,
  ruskStacks,
  stall,
  sugarBowls,
  sugarStacks,
  teaHeaps,
  theme,
  tumblers,
};
