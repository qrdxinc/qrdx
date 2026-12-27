import * as THREE from "three";
import {
  bengaluruCity,
  CITY_FIRST,
  type CityLandmark,
  clump,
} from "./bengaluru-city";
import type { CentreSlot } from "./centre-piece";
import {
  buildIsland,
  type EyeSlot,
  eachModule,
  type Geo,
  type IslandTheme,
  islandScene,
  type Kit,
  lamp,
  MARGIN,
  type Part,
  type Slot,
  type SlotTable,
  windowsOn,
} from "./island-kit";
import type { SceneDefinition } from "./types";

/**
 * Bengaluru, the garden city: a park in the middle of the city, on the
 * ground. Its top is the code. The dark modules are shaded lawn under the
 * park's trees: rain trees with wide umbrella crowns, gulmohar with flame-red
 * flowers, jacaranda in violet, clipped hedges with topiary, bougainvillea
 * pergolas, dark lily ponds and old bungalows under weathered tiled roofs.
 * The light modules are pale granite walks: pink trumpet trees in pale
 * bloom, jacaranda shedding pale lilac petals, beds of white flowers,
 * benches and lamps, white bungalows and bandstands. The three finder eyes
 * are plain: clipped hedges and rain trees round a pale court, a dark lily
 * pond in the middle. The one landmark is in the middle of the code, on a
 * pale terrace cleared as under a logo (centre-piece.ts): the glasshouse of
 * iron and glass under its dome, white flower beds at its corners. The
 * timing rows are avenues of trees and granite footpaths; the small
 * alignment squares are bandstands in rings of trees. Round the park the
 * city goes on (bengaluru-city.ts): a ring road with auto-rickshaws, the
 * purple metro on its viaduct, apartment blocks and glass towers fading
 * into the haze, a lake, and two landmarks of the city outside the code (a
 * glass tech tower with its floors lit, and a palace with turrets under
 * dark slate). Nothing that moves is ever over the code. No signs, no
 * logos, no text. The colour is the park's trees.
 */

export const BENGALURU_IDS = ["raintree", "gulmohar", "jacaranda"] as const;

// Tree crowns: their tops dark on dark modules (pale on light ones), their
// sides in the blossom's real colour, seen at the angle only
const GREEN = {
  top: [0x1b_3a_1d, 0x1e_40_1f, 0x18_35_19],
  side: [0x3e_7a_36, 0x48_86_3e, 0x37_70_31],
  low: 0x2c_58_2a,
};
const RED = {
  top: [0x62_0e_0c, 0x6a_10_0c, 0x5a_0c_0c],
  side: [0xe0_44_1c, 0xea_5a_20, 0xd2_36_18],
  low: 0x3c_6a_2c,
};
const VIOLET = {
  top: [0x2c_1c_46, 0x32_20_4c, 0x2a_1a_42],
  side: [0x9c_7e_d8, 0xaa_8c_e2, 0x8e_70_cc],
  low: 0x5e_4a_9a,
};

/** Three kinds of dark crown (0 the most, 1, 2) in a palette. */
const crowns = (
  a: typeof GREEN,
  b: typeof GREEN,
  c: typeof GREEN,
): Record<string, number | readonly number[]> => ({
  c0Top: a.top,
  c0Side: a.side,
  c0Low: a.low,
  c1Top: b.top,
  c1Side: b.side,
  c1Low: b.low,
  c2Top: c.top,
  c2Side: c.side,
  c2Low: c.low,
});

const theme: IslandTheme = {
  base: "raintree",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.5,
  hill: { bumps: 0.55, height: 0.5, noise: 0.35 },
  palettes: {
    raintree: {
      ...crowns(GREEN, RED, VIOLET),
      // The rain trees round the eyes and the small squares, green in every colour
      rainTop: GREEN.top,
      rainSide: GREEN.side,
      rainLow: GREEN.low,
      // The code: shaded lawn under the trees, pale granite walks
      lawn: [0x1d_3a_1e, 0x20_3f_20, 0x1a_36_1b],
      lawnSide: 0x3c_5e_30,
      // The ground under the covers shows only at the modules' seams: a
      // shade lighter, so at night (covers lifted, the ground not) they match
      path: [0xff_fe_fa, 0xfe_fc_f8],
      walkTop: [0xec_e4_d6, 0xe9_e0_d0, 0xef_e8_dc],
      pathSide: 0xc4_b8_a2,
      quiet: [0xff_fd_f8, 0xfe_fb_f6],
      joint: 0xdc_d3_c4,
      // The promenade's granite: sand flags, grey flags, pink border courses
      flagJoint: 0xe2_d6_c2,
      flagSand: [0xf4_e8_d2, 0xf2_e4_cc, 0xf6_ec_d8],
      flagGrey: [0xec_e8_e0, 0xe8_e4_dc],
      flagPink: [0xf4_e0_d6, 0xf2_dc_d0],
      pitSoil: 0x4a_3a_2c,
      pitGrass: [0x3e_6a_2e, 0x46_74_34],
      moat: 0xe6_e0_d4,
      moatSide: 0xb4_ac_9a,
      court: 0xff_fe_fb,
      courtTop: 0xf3_ef_e6,
      // The park's edge past the quiet zone, the terraces' granite banks
      rim: [0x5e_8e_44, 0x64_94_4a, 0x5a_88_40],
      rimSide: 0x4a_74_34,
      bank: 0x9a_94_88,
      bankLow: 0x76_70_66,
      soil: 0x6a_5a_48,
      earth: 0x8a_7a_62,
      trunk: 0x5a_46_36,
      // Pale trees on the walks: pink trumpet and jacaranda in bloom
      tabTop: [0xf8_df_e6, 0xfa_e6_ec, 0xf6_da_e2],
      tabSide: [0xee_9c_c0, 0xf2_b0_cc, 0xe8_90_b6],
      tabLow: 0xd8_84_a8,
      lilacTop: [0xe8_da_f2, 0xec_e0_f4, 0xe4_d6_f0],
      lilacSide: [0xa9_8a_de, 0xb6_9a_e6, 0x9c_7e_d6],
      lilacLow: 0x8a_6c_c4,
      petal: [0xe6_d8_f0, 0xea_df_f4, 0xe2_d4_ee],
      petalPink: [0xf6_d6_e2, 0xf8_de_e8, 0xf4_d2_de],
      bedBloom: [0xfb_f8_f0, 0xf6_dc_e6, 0xe8_dc_f4, 0xf8_ee_bc],
      // Bougainvillea over the pergolas: deep on top, bright down the sides
      boug: [0x4e_0a_2e, 0x56_0c_34],
      bougSide: [0xd8_28_7a, 0xe8_40_9a, 0xf0_6a_b0],
      // Hedges and topiary
      hedgeTop: [0x18_34_1a, 0x1a_38_1c],
      hedgeSide: [0x2e_62_2e, 0x34_6a_32],
      // Ponds: dark water in a dark stone kerb, lily pads
      water: 0x0c_20_2a,
      lily: [0x1c_46_24, 0x22_4e_2a],
      lotus: 0x5a_1a_3a,
      stoneTop: [0x20_24_2a, 0x24_28_2e],
      stoneSide: 0x8a_8e_94,
      // Beds of white flowers, white benches, pale stone
      white: [0xfb_f8_f0, 0xf6_f2_ea, 0xff_fa_ec],
      whiteLeaf: [0x6a_9a_50, 0x5e_8e_46],
      bench: [0xf6_f2_ea, 0xf2_ee_e4],
      benchSide: 0xa8_7a_52,
      paleStone: [0xf2_ee_e4, 0xee_e8_dc],
      paleStoneSide: 0xc8_c0_ae,
      // Old bungalows: weathered tiled roofs, cream walls, white columns
      roofTile: [0x3a_24_20, 0x40_28_22, 0x34_22_1e],
      roofTileSide: [0x9a_4e_34, 0xa8_5a_3c, 0x8a_44_2e],
      bungalow: [0xf2_e6_c8, 0xee_dc_b8, 0xf6_ec_d6],
      column: 0xfa_f6_ee,
      paleRoof: [0xf6_f2_ea, 0xf2_ec_e2],
      paleRoofSide: [0xd8_d0_c2, 0xe0_d8_ca],
      paleWalls: [0xfb_f8_f1, 0xf6_ef_e2, 0xf4_f0_ec],
      // The tech tower: blue glass, white fins, a dark roof deck
      glass: [0x5e_8e_b8, 0x68_98_c2],
      glassLow: 0x3e_6a_92,
      fin: 0xe8_ee_f2,
      deck: [0x22_26_2c, 0x26_2a_30],
      officeLit: 0xff_e8_b8,
      // The glasshouse: pale green glass on white iron, its roof tinted dark
      ghGlass: [0xa8_d8_cc, 0xb4_e0_d4],
      ghIron: 0xf4_f6_f2,
      ghTop: [0x1c_2c_2a, 0x20_30_2e],
      // The glasshouse in the middle: pale glass roofs, so straight down
      // its cleared square reads pale, as a logo's clear space
      ghRoof: [0xe4_f0_ec, 0xe8_f2_ee],
      // The palace: grey granite, pale trims, dark slate turrets
      palace: [0xb4_a8_94, 0xbc_b0_9c],
      palaceLow: 0x8e_84_74,
      palaceTrim: 0xf0_e8_d8,
      slate: [0x22_26_2e, 0x26_2a_32],
      slateSide: 0x3e_46_56,
      // Lamps
      lampPole: 0x2e_30_34,
      lampHead: 0xff_f6_e0,
      window: 0xff_d0_80,
      windowTop: 0x1f_24_30,
      door: 0x4a_33_26,
      // The city round the park (bengaluru-city.ts)
      asphalt: [0x4a_4c_52, 0x4e_50_56, 0x46_48_4e],
      asphaltSide: 0x3a_3c_40,
      roadLine: 0xf2_f0_e6,
      kerbYellow: 0xf0_c0_28,
      kerbBlack: 0x2a_2a_2c,
      pavement: [0xcc_c4_b8, 0xd2_ca_be, 0xc6_be_b2],
      pavementSide: 0xa0_98_8c,
      aptWalls: [
        0xf4_ec_dc, 0xf0_dc_c0, 0xdc_e8_ec, 0xf4_e2_b0, 0xe8_d0_c8, 0xd8_e4_d0,
        0xfa_f6_ee, 0xe4_d8_ec,
      ],
      aptTrim: 0xfa_f8_f2,
      aptRoof: [0xd8_d2_c8, 0xcc_c6_bc, 0xb8_b4_ac, 0xc4_96_82],
      solar: 0x2c_3c_5e,
      tank: [0x22_25_2a, 0x2a_2c_30],
      redTile: [0xb8_5a_3a, 0xa8_4e_32],
      shop: [0x3a_6a_9a, 0xc0_50_3a, 0x3a_8a_6a, 0xd8_a0_30, 0x8a_4a_9a],
      shopDark: 0x2c_2a_2a,
      officeGlass: [0x4a_7a_a8, 0x3e_8a_9a, 0x5a_8c_c0, 0x6a_9a_ba, 0x5a_7e_9a],
      officeTop: [0x3a_40_4a, 0x44_4a_54],
      officeFrame: [0xe0_e6_ea, 0xcc_d4_da],
      windowDay: [0x46_58_6a, 0x50_60_70],
      viaduct: [0xd4_d0_c6, 0xcc_c8_be],
      viaductSide: 0xb0_aa_a0,
      lakeWater: [0x3a_7a_96, 0x40_82_9e],
      lakeDeep: 0x2a_5e_7a,
      lakeEdge: 0xb8_b0_a0,
      rock: [0x8a_84_7a, 0x96_90_86, 0x7e_78_70],
      rockSide: 0x6e_68_60,
      cityTreeTop: [0x2a_5a_2a, 0x30_64_2e, 0x26_52_26],
      cityTreeSide: [0x3e_7a_36, 0x48_86_3e],
      cityTreeLow: 0x2c_58_2a,
      crane: 0xf0_c0_28,
      cityLawn: [0x5a_7e_3e, 0x62_86_44],
      metroPurple: 0x7b_3f_a0,
      trainRoof: 0xd8_d8_dc,
      trainGlass: 0x2a_30_3a,
      trainStripe: 0xf4_f4_f4,
      stationWall: 0xd8_d4_cc,
      stationRoof: 0xee_ec_e8,
    },
    gulmohar: {
      ...crowns(RED, GREEN, RED),
      petal: [0xf6_dc_d8, 0xf8_e4_e0, 0xf4_e0_ea],
    },
    jacaranda: {
      ...crowns(VIOLET, GREEN, VIOLET),
      lawn: [0x1e_30_22, 0x22_34_24, 0x1c_2e_20],
    },
  },
  rim: 3,
  setting: "city",
  shape: "square",
  vines: false,
};

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/**
 * At night every pale top is a quarter brighter (by day and at golden hour
 * as painted), so the light squares stay clear of the dark ones under the
 * night light.
 */
const NIGHT_LIFT = [1, 1, 1.25] as const;
/**
 * At night the dark tops (the crowns, hedges, the lily ponds and their
 * kerbs) are two fifths darker (by day and at golden hour as painted): the
 * night light lifts them as it lifts the pale ones.
 */
const NIGHT_DIM = [1, 1, 0.6] as const;
const pale = (
  k: Kit,
  key: string,
  options: { jit?: number; pick?: number } = {},
) => k.p(key, { ...options, lit: NIGHT_LIFT });

/** A pale cover over a light rectangle's ground (just above it), lifted at night like every pale top. */
function cover(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  g: number,
  key: string,
) {
  const id = pale(k, key);
  const i = MARGIN + 0.005;
  const y = g + 0.004;
  k.solid.quad(
    [
      [x0 + i, y, z0 + i],
      [x0 + i, y, z1 - i],
      [x1 - i, y, z1 - i],
      [x1 - i, y, z0 + i],
    ],
    [0, 1, 0],
    [id, id, id, id],
  );
}

/** A crown's paints; `flat` crowns (the pale ones) keep their shoulders low, so straight down they stay as pale as their tops. */
type Paint3 = { flat?: boolean; low: number; side: number; top: number };

/** A crown's paints: one of the three dark kinds, or the pale pink or lilac trees. */
function crownPaint(
  k: Kit,
  kind: 0 | 1 | 2 | "rain" | "tab" | "lilac",
): Paint3 {
  const key = typeof kind === "number" ? `c${kind}` : kind;
  const pick = Math.floor(k.rand() * 3);
  return {
    top:
      typeof kind === "number" || kind === "rain"
        ? k.p(`${key}Top`, { pick, lit: NIGHT_DIM })
        : pale(k, `${key}Top`, { pick }),
    side: k.p(`${key}Side`, { pick }),
    low: k.p(`${key}Low`),
    flat: kind === "tab" || kind === "lilac",
  };
}

/** A dark crown's kind: mostly the palette's first tree, then its second and third. */
const darkKind = (k: Kit): 0 | 1 | 2 => {
  const v = k.rand();
  return v < 0.55 ? 0 : v < 0.8 ? 1 : 2;
};

/**
 * A park tree: a short trunk and a few limbs under a crown of rounded
 * clumps, a ring of them round a broad middle one and a knot or two on
 * top; wide and shallow (an umbrella, as a rain tree's or a gulmohar's) or
 * rounder (a jacaranda's, a pink trumpet's). Straight down only the
 * clumps' tops show, all in the crown's top colour; the blossom's real
 * colour is on their sides, seen at the angle. Everything stays within
 * `rad` of (x, z).
 */
function parkTree(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  g: number,
  rad: number,
  height: number,
  paint: Paint3,
  umbrella = true,
) {
  const trunk = { top: k.p("trunk"), side: k.p("trunk") };
  const top = g + height;
  const depth = Math.min(
    height * (umbrella ? 0.5 : 0.62),
    rad * (umbrella ? 0.95 : 1.25),
  );
  const base = top - depth;
  const tw = Math.max(0.06, rad * 0.15);
  k.solid.cbox(x, z, tw, tw, g, base + depth * 0.35, trunk);
  const turn = k.rand() * Math.PI * 2;
  const sh = paint.flat ? 0.2 : 0.4;
  // A tree on one module: three clumps round a broad middle, no limbs or knot
  if (rad < 0.5) {
    const rc = rad * 0.5;
    const d = rad - rc - 0.004;
    for (let i = 0; i < 3; i++) {
      const a = turn + (i / 3) * Math.PI * 2 + k.R(-0.25, 0.25);
      const y0 = base + k.R(0, depth * 0.12);
      clump(
        geo,
        x + Math.cos(a) * d,
        z + Math.sin(a) * d,
        y0,
        y0 + depth * k.R(0.6, 0.74),
        rc,
        paint,
        6,
        sh,
      );
    }
    clump(geo, x, z, base + depth * 0.12, top, rad * 0.66, paint, 7, sh + 0.05);
    return;
  }
  const lw = tw * 0.62;
  for (let i = 0; i < 2; i++) {
    const a = turn + i * Math.PI + 0.5;
    const d = rad * 0.2;
    k.solid.cbox(
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      lw,
      lw,
      base - depth * 0.2,
      base + depth * 0.3,
      trunk,
    );
  }
  // The ring of clumps, their outer corners at `rad`
  const n = rad > 0.6 ? 6 : 5;
  const rc = rad * 0.42;
  const d = rad - rc - 0.004;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + k.R(-0.18, 0.18);
    const y0 = base + k.R(0, depth * 0.1);
    clump(
      geo,
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      y0,
      y0 + depth * k.R(0.6, 0.72),
      rc,
      paint,
      6,
      sh,
    );
  }
  // The broad middle, and a knot on top so no two crowns look alike
  clump(geo, x, z, base + depth * 0.15, top, rad * 0.62, paint, 8, sh + 0.05);
  const a = k.rand() * Math.PI * 2;
  const dd = rad * k.R(0.1, 0.3);
  clump(
    geo,
    x + Math.cos(a) * dd,
    z + Math.sin(a) * dd,
    top - depth * 0.25,
    top + depth * 0.07,
    rad * 0.28,
    paint,
    6,
  );
}

/** A clump from its middle and half-height (as a ball would be placed). */
const blob = (
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  paint: { low?: number; side: number; top: number },
  {
    segments = 6,
    squash = 1,
  }: { segments?: number; squash?: number; tiers?: number } = {},
) => clump(geo, x, z, y - r * squash, y + r * squash, r, paint, segments);

/** A tree in a rectangle, as big as it allows. */
function treeIn(
  k: Kit,
  s: Slot,
  paint: Paint3,
  scale: number,
  umbrella = true,
  geo: Geo = k.leaf,
) {
  const [x, z] = centre(s);
  const rad = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - MARGIN - 0.02;
  parkTree(k, geo, x, z, s.g, rad, (0.5 + rad * 1.1) * scale, paint, umbrella);
}

// ---------------------------------------------------------------- on the dark lawn

/** A rain tree, gulmohar or jacaranda in each module. */
const trees: Part = (k, s) =>
  eachModule(k, s, (m) =>
    treeIn(k, m, crownPaint(k, darkKind(k)), k.R(0.85, 1.25), k.rand() > 0.3),
  );

/** One big tree over the whole rectangle: a rain tree's umbrella. */
const bigTree: Part = (k, s) => {
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  if (Math.abs(w - d) < 0.5) {
    treeIn(k, s, crownPaint(k, darkKind(k)), k.R(0.9, 1.1), true);
    return;
  }
  // A long rectangle: a big tree and a small one
  const along = w > d;
  const cut = along ? s.x0 + d : s.z0 + w;
  const a: Slot = along ? { ...s, x1: cut } : { ...s, z1: cut };
  const b: Slot = along ? { ...s, x0: cut } : { ...s, z0: cut };
  treeIn(k, a, crownPaint(k, darkKind(k)), k.R(0.95, 1.1), true);
  eachModule(k, b, (m) =>
    treeIn(k, m, crownPaint(k, darkKind(k)), k.R(0.7, 1), false),
  );
};

/** Low shrubs: three or four clipped bushes. */
const shrubs: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const o = {
      top: k.p("hedgeTop"),
      side: k.p("hedgeSide"),
      low: k.p("hedgeSide"),
    };
    const spots = [
      [-0.2, -0.2],
      [0.2, -0.16],
      [-0.14, 0.2],
      [0.2, 0.2],
    ] as const;
    for (const [dx, dz] of spots) {
      if (k.rand() < 0.2) continue;
      const r = k.R(0.15, 0.2);
      blob(k.leaf, x + dx, m.g + r * 0.8, z + dz, r, o, {
        segments: 5,
        squash: 0.8,
        tiers: 3,
      });
    }
  });

/** A clipped hedge with topiary balls along it. */
const hedgeRow: Part = (k, s) => {
  const o = {
    top: k.p("hedgeTop"),
    side: k.p("hedgeSide"),
    low: k.p("hedgeSide"),
  };
  const i = 0.16;
  k.leaf.box(s.x0 + i, s.g, s.z0 + i, s.x1 - i, s.g + 0.42, s.z1 - i, o);
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    k.leaf.cbox(x, z, 0.12, 0.12, s.g + 0.42, s.g + 0.62, o);
    blob(k.leaf, x, s.g + 0.84, z, 0.26, o, {
      segments: 7,
      squash: 1,
      tiers: 4,
    });
  });
};

/** A dark lily pond in a dark stone kerb, a lotus or two. */
const pond: Part = (k, s) => {
  const stone = { top: k.p("stoneTop"), side: k.p("stoneSide") };
  const i = 0.1;
  k.solid.box(s.x0 + i, s.g, s.z0 + i, s.x1 - i, s.g + 0.1, s.z1 - i, stone);
  k.solid.box(
    s.x0 + i + 0.1,
    s.g + 0.1,
    s.z0 + i + 0.1,
    s.x1 - i - 0.1,
    s.g + 0.102,
    s.z1 - i - 0.1,
    { top: k.p("water") },
  );
  const n = Math.round(s.area * 3);
  for (let j = 0; j < n; j++) {
    const x = k.R(s.x0 + 0.38, s.x1 - 0.38);
    const z = k.R(s.z0 + 0.38, s.z1 - 0.38);
    k.solid.prism(
      x,
      z,
      s.g + 0.102,
      s.g + 0.112,
      0.13,
      6,
      k.p("lily"),
      k.p("lily"),
    );
    if (k.rand() > 0.6) {
      k.solid.prism(
        x + 0.03,
        z,
        s.g + 0.112,
        s.g + 0.17,
        0.05,
        5,
        k.p("lotus"),
        k.p("bougSide"),
      );
    }
  }
};

/** A pergola under bougainvillea: dark granite posts, the flowers deep on top and bright down its sides. */
const pergola: Part = (k, s) => {
  const post = { top: k.p("stoneTop"), side: k.p("paleStoneSide") };
  const i = 0.14;
  const H = 0.95;
  const posts = Math.max(2, Math.round(s.x1 - s.x0) + 1);
  for (let j = 0; j < posts; j++) {
    const x = s.x0 + 0.2 + (j * (s.x1 - s.x0 - 0.4)) / (posts - 1);
    for (const z of [s.z0 + 0.2, s.z1 - 0.2]) {
      k.solid.cbox(x, z, 0.08, 0.08, s.g, s.g + H, post);
    }
  }
  const top = k.p("boug");
  // The canopy, and flowers hanging down its sides in clumps
  k.leaf.box(
    s.x0 + i - 0.05,
    s.g + H,
    s.z0 + i - 0.05,
    s.x1 - i + 0.05,
    s.g + H + 0.16,
    s.z1 - i + 0.05,
    {
      top,
      side: k.p("bougSide"),
    },
  );
  const n = Math.round((s.x1 - s.x0 + s.z1 - s.z0) * 3);
  for (let j = 0; j < n; j++) {
    const side = k.p("bougSide");
    const onX = k.rand() > 0.5;
    const t = k.rand();
    const x = onX
      ? s.x0 + i + t * (s.x1 - s.x0 - 2 * i)
      : k.rand() > 0.5
        ? s.x0 + i - 0.04
        : s.x1 - i + 0.04;
    const z = onX
      ? k.rand() > 0.5
        ? s.z0 + i - 0.04
        : s.z1 - i + 0.04
      : s.z0 + i + t * (s.z1 - s.z0 - 2 * i);
    const h = k.R(0.15, 0.4);
    k.leaf.cbox(x, z, 0.12, 0.12, s.g + H - h, s.g + H + 0.02, { top, side });
  }
  // Mounds of it on top
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    blob(
      k.leaf,
      x + k.R(-0.1, 0.1),
      s.g + H + 0.2,
      z + k.R(-0.1, 0.1),
      0.26,
      { top, side: k.p("bougSide"), low: k.p("bougSide") },
      { segments: 6, squash: 0.6, tiers: 2 },
    );
  });
};

/** An old bungalow: cream walls, a verandah of white columns, a hipped roof of weathered tiles. */
const bungalow: Part = (k, s) => {
  const { x0, z0, x1, z1, g } = s;
  const i = 0.12;
  const wall = k.p("bungalow");
  const H = k.R(0.7, 0.9);
  // The plinth, the house set back behind its verandah
  k.solid.box(x0 + i, g, z0 + i, x1 - i, g + 0.12, z1 - i, {
    top: k.p("stoneTop"),
    side: k.p("paleStoneSide"),
  });
  const v = 0.32;
  k.solid.box(
    x0 + i + 0.08,
    g + 0.12,
    z0 + i + 0.08,
    x1 - i - v,
    g + 0.12 + H,
    z1 - i - v,
    {
      top: wall,
      side: wall,
    },
  );
  windowsOn(
    k,
    x0 + i + 0.08,
    z0 + i + 0.08,
    x1 - i - v,
    z1 - i - v,
    g + 0.38,
    0.26,
    false,
  );
  // Columns on the two faces the view sees
  const col = { top: k.p("column"), side: k.p("column") };
  for (let x = x0 + i + 0.12; x < x1 - i - 0.05; x += 0.36) {
    k.solid.cbox(x, z1 - i - 0.07, 0.07, 0.07, g + 0.12, g + 0.12 + H, col);
  }
  for (let z = z0 + i + 0.12; z < z1 - i - 0.05; z += 0.36) {
    k.solid.cbox(x1 - i - 0.07, z, 0.07, 0.07, g + 0.12, g + 0.12 + H, col);
  }
  // The hipped roof, in courses, over house and verandah
  let y = g + 0.12 + H;
  let ax0 = x0 + i - 0.02;
  let az0 = z0 + i - 0.02;
  let ax1 = x1 - i + 0.02;
  let az1 = z1 - i + 0.02;
  const pick = Math.floor(k.rand() * 3);
  const roof = {
    top: k.p("roofTile", { pick }),
    side: k.p("roofTileSide", { pick }),
  };
  const steps = 5;
  const span = Math.min(ax1 - ax0, az1 - az0);
  const step = (span / 2 - 0.12) / steps;
  for (let j = 0; j < steps; j++) {
    k.solid.box(ax0, y, az0, ax1, y + 0.1, az1, roof);
    y += 0.1;
    ax0 += step;
    az0 += step;
    ax1 -= step;
    az1 -= step;
  }
  k.solid.box(ax0, y, az0, ax1, y + 0.06, az1, roof);
};

/** A small kiosk under a dark octagonal roof, its counter lit. */
const kiosk: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const roof = k.p("roofTile");
    k.solid.prism(
      x,
      z,
      m.g,
      m.g + 0.5,
      0.3,
      8,
      k.p("bungalow"),
      k.p("bungalow"),
    );
    windowsOn(
      k,
      x - 0.28,
      z - 0.28,
      x + 0.28,
      z + 0.28,
      m.g + 0.2,
      0.16,
      false,
    );
    k.solid.prism(
      x,
      z,
      m.g + 0.5,
      m.g + 0.56,
      0.42,
      8,
      roof,
      k.p("roofTileSide"),
    );
    k.solid.cone(x, z, m.g + 0.56, 0.42, 0.34, 8, roof);
    // A few dark shrubs round it
    for (const [dx, dz] of [
      [-0.36, 0.34],
      [0.34, -0.36],
    ] as const) {
      blob(
        k.leaf,
        x + dx,
        m.g + 0.1,
        z + dz,
        0.1,
        { top: k.p("hedgeTop"), side: k.p("hedgeSide"), low: k.p("hedgeSide") },
        { segments: 5, squash: 1, tiers: 2 },
      );
    }
  });

// ---------------------------------------------------------------- on the pale walks

/** Fallen petals in a drift: flat patches, pale pink or pale lilac. */
const petals = (k: Kit, m: Slot, n: number) => {
  const key = k.rand() < 0.55 ? "petalPink" : "petal";
  for (let j = 0; j < n; j++) {
    const w = k.R(0.16, 0.32);
    const d = k.R(0.16, 0.32);
    const x = k.R(m.x0 + 0.06 + w / 2, m.x1 - 0.06 - w / 2);
    const z = k.R(m.z0 + 0.06 + d / 2, m.z1 - 0.06 - d / 2);
    const f = pale(k, key);
    k.solid.cbox(x, z, w, d, m.g, m.g + 0.008, { top: f, side: f });
  }
};

/** The walks: granite slabs with their joints, drifts of fallen petals. */
const walk = (k: Kit, s: Slot) =>
  eachModule(k, s, (m) => {
    const v = k.rand();
    if (v < 0.42) {
      petals(k, m, 3 + Math.floor(k.rand() * 3));
    } else if (v < 0.75) {
      // The slabs' joints, a shade darker
      const j = { top: pale(k, "joint"), side: pale(k, "joint") };
      const [x, z] = centre(m);
      k.solid.cbox(x, z, 0.9, 0.025, m.g, m.g + 0.007, j);
      k.solid.cbox(x, z, 0.025, 0.9, m.g, m.g + 0.007, j);
    }
  });

/** Low flowering shrubs in a bed: white, pale pink, pale lilac or pale yellow on top, leaves below. */
const whiteBed: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const bloom = pale(k, "bedBloom", { pick: Math.floor(k.rand() * 4) });
    const o = { top: bloom, side: bloom, low: k.p("whiteLeaf") };
    for (const [dx, dz] of [
      [-0.19, -0.19],
      [0.19, -0.19],
      [-0.19, 0.19],
      [0.19, 0.19],
    ] as const) {
      if (k.rand() < 0.12) continue;
      const r = k.R(0.16, 0.2);
      blob(k.leaf, x + dx, m.g + r * 0.72, z + dz, r, o, {
        segments: 5,
        squash: 0.75,
        tiers: 3,
      });
    }
  });

/** Nothing on the walk but its ground (its petals and joints come with the ground). */
const open: Part = () => undefined;

/** A pink trumpet tree in pale bloom. */
const pinkTree: Part = (k, s) =>
  eachModule(k, s, (m) =>
    treeIn(k, m, crownPaint(k, "tab"), k.R(0.8, 1.15), false),
  );

/** A jacaranda in pale lilac bloom, its petals on the walk. */
const lilacTree: Part = (k, s) => {
  if (s.area >= 4 && Math.abs(s.x1 - s.x0 - (s.z1 - s.z0)) < 0.5) {
    treeIn(k, s, crownPaint(k, "lilac"), k.R(0.85, 1.05), false);
    return;
  }
  eachModule(k, s, (m) =>
    treeIn(k, m, crownPaint(k, "lilac"), k.R(0.8, 1.1), false),
  );
};

/** A white bench facing the walk, a lamp beside it now and then. */
const bench: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const along = k.rand() > 0.5;
    const [x, z] = centre(m);
    const o = { top: pale(k, "bench"), side: k.p("benchSide") };
    if (along) {
      k.solid.cbox(x, z + 0.1, 0.56, 0.18, m.g + 0.12, m.g + 0.16, o);
      k.solid.cbox(x, z + 0.2, 0.56, 0.04, m.g + 0.16, m.g + 0.34, o);
      for (const dx of [-0.24, 0.24])
        k.solid.cbox(x + dx, z + 0.1, 0.04, 0.16, m.g, m.g + 0.12, o);
    } else {
      k.solid.cbox(x + 0.1, z, 0.18, 0.56, m.g + 0.12, m.g + 0.16, o);
      k.solid.cbox(x + 0.2, z, 0.04, 0.56, m.g + 0.16, m.g + 0.34, o);
      for (const dz of [-0.24, 0.24])
        k.solid.cbox(x + 0.1, z + dz, 0.16, 0.04, m.g, m.g + 0.12, o);
    }
    if (k.rand() > 0.55) lamp(k, { ...m, x0: m.x0 - 0.3, z0: m.z0 - 0.3 });
  });

/** A white bungalow under a pale roof. */
const whiteBungalow: Part = (k, s) => {
  const { x0, z0, x1, z1, g } = s;
  const i = 0.14;
  const wall = k.p("paleWalls");
  const H = k.R(0.75, 0.95);
  k.solid.box(x0 + i, g, z0 + i, x1 - i, g + H, z1 - i, {
    top: wall,
    side: wall,
  });
  windowsOn(k, x0 + i, z0 + i, x1 - i, z1 - i, g + H * 0.4, 0.24, true, wall);
  const pick = Math.floor(k.rand() * 2);
  const roof = {
    top: pale(k, "paleRoof", { pick }),
    side: k.p("paleRoofSide", { pick }),
  };
  let y = g + H;
  let ax0 = x0 + i - 0.06;
  let az0 = z0 + i - 0.06;
  let ax1 = x1 - i + 0.06;
  let az1 = z1 - i + 0.06;
  const span = Math.min(ax1 - ax0, az1 - az0);
  const step = (span / 2 - 0.1) / 4;
  for (let j = 0; j < 4; j++) {
    k.solid.box(ax0, y, az0, ax1, y + 0.1, az1, roof);
    y += 0.1;
    ax0 += step;
    az0 += step;
    ax1 -= step;
    az1 -= step;
  }
  // A white bench by its door
  k.solid.cbox(x1 - i - 0.3, z1 - 0.07, 0.36, 0.06, g, g + 0.14, {
    top: pale(k, "bench"),
  });
};

/** A white bandstand: eight slim columns under a pale roof. */
const bandstand: Part = (k, s) => {
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.12;
  const stone = { top: pale(k, "paleStone"), side: k.p("paleStoneSide") };
  k.solid.prism(x, z, s.g, s.g + 0.16, r, 8, stone.top, stone.side);
  const col = { top: k.p("column"), side: k.p("column") };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    k.solid.cbox(
      x + Math.cos(a) * r * 0.82,
      z + Math.sin(a) * r * 0.82,
      0.07,
      0.07,
      s.g + 0.16,
      s.g + 0.9,
      col,
    );
  }
  const roof = pale(k, "paleRoof");
  k.solid.prism(
    x,
    z,
    s.g + 0.9,
    s.g + 0.98,
    r * 0.98,
    8,
    roof,
    k.p("paleRoofSide"),
  );
  k.solid.cone(x, z, s.g + 0.98, r * 0.98, 0.5, 8, roof);
};

/** A pale kiosk selling tender coconuts: a white canopy over a cart, green coconuts in a heap beside. */
const coconutCart: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const wood = { top: pale(k, "bench"), side: k.p("benchSide") };
    k.solid.cbox(x, z, 0.5, 0.3, m.g + 0.12, m.g + 0.34, wood);
    for (const dx of [-0.2, 0.2])
      k.solid.cbox(x + dx, z, 0.04, 0.24, m.g, m.g + 0.12, {
        top: pale(k, "bench"),
        side: k.p("benchSide"),
      });
    // The canopy (pale on top)
    k.solid.cbox(x, z, 0.04, 0.04, m.g + 0.34, m.g + 0.72, wood);
    k.solid.cbox(x, z, 0.7, 0.62, m.g + 0.72, m.g + 0.76, {
      top: pale(k, "bench"),
      side: k.p("tabSide"),
    });
  });

// ---------------------------------------------------------------- the eyes

/**
 * The ring of an eye: a clipped hedge all round, rain trees standing in it
 * at the corners and halfway along each side.
 */
function hedgeRing(k: Kit, eye: EyeSlot) {
  const { g, x0, z0 } = eye;
  const o = {
    top: k.p("hedgeTop", { lit: NIGHT_DIM }),
    side: k.p("hedgeSide"),
    low: k.p("hedgeSide"),
  };
  const i = MARGIN + 0.01;
  const tree = (r: number, c: number, size: number) =>
    treeIn(
      k,
      {
        r: eye.r + r,
        c: eye.c + c,
        h: 1,
        w: 1,
        area: 1,
        dark: true,
        g,
        x0: x0 + c,
        z0: z0 + r,
        x1: x0 + c + 1,
        z1: z0 + r + 1,
        zone: "middle",
      },
      crownPaint(k, "rain"),
      size,
      true,
    );
  // The hedge in runs between the trees, the ring's whole width (its
  // inner face just short of the court)
  const e = 0.04;
  for (const [a, b] of [
    [1, 3],
    [4, 6],
  ] as const) {
    k.leaf.box(x0 + a, g, z0 + i, x0 + b, g + 0.5, z0 + 1 - e, o);
    k.leaf.box(x0 + a, g, z0 + 6 + e, x0 + b, g + 0.5, z0 + 7 - i, o);
    k.leaf.box(x0 + i, g, z0 + a, x0 + 1 - e, g + 0.5, z0 + b, o);
    k.leaf.box(x0 + 6 + e, g, z0 + a, x0 + 7 - i, g + 0.5, z0 + b, o);
  }
  for (const r of [0, 3, 6]) {
    for (const c of [0, 3, 6]) {
      if (r === 3 && c === 3) continue;
      const corner = r !== 3 && c !== 3;
      tree(r, c, corner ? 1.3 : k.R(1, 1.15));
    }
  }
}

/** The core of an eye: a dark lily pond in a dark stone kerb, lily pads on it. */
function lilyCore(k: Kit, eye: EyeSlot) {
  const { g, x0, z0 } = eye;
  const kerb = {
    top: k.p("stoneTop", { lit: NIGHT_DIM }),
    side: k.p("stoneSide"),
  };
  const a = 2 + MARGIN + 0.02;
  const b = 5 - MARGIN - 0.02;
  k.solid.box(x0 + a, g, z0 + a, x0 + b, g + 0.14, z0 + b, kerb);
  k.solid.box(
    x0 + a + 0.16,
    g + 0.14,
    z0 + a + 0.16,
    x0 + b - 0.16,
    g + 0.142,
    z0 + b - 0.16,
    { top: k.p("water", { lit: NIGHT_DIM }) },
  );
  for (let j = 0; j < 14; j++) {
    const x = x0 + k.R(a + 0.4, b - 0.4);
    const z = z0 + k.R(a + 0.4, b - 0.4);
    const lily = k.p("lily", { lit: NIGHT_DIM });
    k.solid.prism(x, z, g + 0.142, g + 0.15, k.R(0.1, 0.17), 6, lily, lily);
  }
}

/**
 * The court of an eye: bare pale granite (nothing may stand on it), white
 * petals fallen flat on it here and there.
 */
function whiteCourt(k: Kit, eye: EyeSlot) {
  const { g, x0, z0 } = eye;
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (core) continue;
      cover(k, x0 + c, z0 + r, x0 + c + 1, z0 + r + 1, g, "courtTop");
      if (k.rand() > 0.45) continue;
      const x = x0 + c + 0.5;
      const z = z0 + r + 0.5;
      for (let j = 0; j < 3; j++) {
        const f = pale(k, "white");
        k.solid.cbox(
          x + k.R(-0.32, 0.32),
          z + k.R(-0.32, 0.32),
          0.08,
          0.08,
          g,
          g + 0.008,
          {
            top: f,
            side: f,
          },
        );
      }
    }
  }
}

/** Lit floors round a tower's glass: a band of light on each face, at night above all. */
function floorsOn(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  every: number,
) {
  const lit = k.p("officeLit", { lit: [0.3, 0.75, 1.35] });
  const fin = k.p("fin");
  const top = k.p("deck");
  for (let y = y0 + every * 0.35; y < y1 - 0.1; y += every) {
    const h = every * 0.42;
    k.glow.box(x0 - 0.012, y, z0 - 0.012, x1 + 0.012, y + h, z1 + 0.012, {
      top,
      side: lit,
    });
    // The slab's edge between floors, white
    k.solid.box(
      x0 - 0.02,
      y + h + every * 0.1,
      z0 - 0.02,
      x1 + 0.02,
      y + h + every * 0.18,
      z1 + 0.02,
      {
        top,
        side: fin,
      },
    );
  }
}

/** The tech tower: blue glass on a dark podium, its floors lit, set back near the top, a dark roof deck and a mast. */
const techTower = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  const tall = eye.index === 0 ? 1.25 : 1;
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  const deck = k.p("deck");
  const glass = k.p("glass");
  const glassLow = k.p("glassLow");
  // The podium over the whole core
  const p0 = 2 + 0.06;
  k.solid.box(x0 + p0, g, z0 + p0, x0 + 7 - p0, g + 0.5, z0 + 7 - p0, {
    top: deck,
    side: k.p("palaceTrim"),
  });
  windowsOn(
    k,
    x0 + p0,
    z0 + p0,
    x0 + 7 - p0,
    z0 + 7 - p0,
    g + 0.14,
    0.24,
    false,
    deck,
  );
  // The shaft, then a setback
  const H1 = 5.6 * tall;
  const H2 = 2.4 * tall;
  const w1 = 1.24;
  const w2 = 0.96;
  k.solid.box(cx - w1, g + 0.5, cz - w1, cx + w1, g + 0.5 + H1, cz + w1, {
    top: deck,
    side: glass,
    low: glassLow,
  });
  floorsOn(k, cx - w1, cz - w1, cx + w1, cz + w1, g + 0.5, g + 0.5 + H1, 0.34);
  // White fins up the corners
  const fin = { top: deck, side: k.p("fin") };
  for (const [fx, fz] of [
    [cx - w1, cz - w1],
    [cx + w1, cz - w1],
    [cx - w1, cz + w1],
    [cx + w1, cz + w1],
  ] as const) {
    k.solid.cbox(fx, fz, 0.1, 0.1, g + 0.5, g + 0.5 + H1 + 0.12, fin);
  }
  const y1 = g + 0.5 + H1;
  k.solid.box(
    cx - w1 - 0.04,
    y1,
    cz - w1 - 0.04,
    cx + w1 + 0.04,
    y1 + 0.12,
    cz + w1 + 0.04,
    {
      top: deck,
      side: k.p("fin"),
    },
  );
  k.solid.box(cx - w2, y1 + 0.12, cz - w2, cx + w2, y1 + 0.12 + H2, cz + w2, {
    top: deck,
    side: glass,
    low: glassLow,
  });
  floorsOn(
    k,
    cx - w2,
    cz - w2,
    cx + w2,
    cz + w2,
    y1 + 0.12,
    y1 + 0.12 + H2,
    0.34,
  );
  // The crown: a band of fins, a dark deck with plant on it, a mast
  const y2 = y1 + 0.12 + H2;
  for (let a = -w2; a <= w2 + 1e-6; a += w2 / 3) {
    k.solid.cbox(cx + a, cz + w2, 0.05, 0.06, y2, y2 + 0.42, fin);
    k.solid.cbox(cx + w2, cz + a, 0.06, 0.05, y2, y2 + 0.42, fin);
    k.solid.cbox(cx + a, cz - w2, 0.05, 0.06, y2, y2 + 0.42, fin);
    k.solid.cbox(cx - w2, cz + a, 0.06, 0.05, y2, y2 + 0.42, fin);
  }
  k.solid.box(
    cx - w2 + 0.06,
    y2,
    cz - w2 + 0.06,
    cx + w2 - 0.06,
    y2 + 0.08,
    cz + w2 - 0.06,
    { top: deck },
  );
  k.solid.cbox(cx - 0.3, cz - 0.25, 0.5, 0.36, y2 + 0.08, y2 + 0.3, {
    top: deck,
    side: k.p("stoneSide"),
  });
  k.solid.cbox(cx + 0.35, cz + 0.3, 0.3, 0.3, y2 + 0.08, y2 + 0.24, {
    top: deck,
    side: k.p("stoneSide"),
  });
  k.solid.cbox(cx, cz, 0.06, 0.06, y2, y2 + 1.3 * tall, {
    top: deck,
    side: k.p("stoneSide"),
  });
  k.glow.cbox(cx, cz, 0.1, 0.1, y2 + 1.3 * tall, y2 + 1.4 * tall, {
    top: k.p("windowTop"),
    side: k.p("kerbYellow", { lit: [1, 1.4, 3] }),
  });
};

/** A glass panel's ribs: white iron up a face, every `step`. */
function ribs(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  step: number,
  t = 0.02,
  top = k.p("ghTop"),
) {
  const o = { top, side: k.p("ghIron") };
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    k.solid.box(x - t, y0, z1, x + t, y1, z1 + t, o);
    k.solid.box(x - t, y0, z0 - t, x + t, y1, z0, o);
  }
  for (let z = z0; z <= z1 + 1e-6; z += step) {
    k.solid.box(x1, y0, z - t, x1 + t, y1, z + t, o);
    k.solid.box(x0 - t, y0, z - t, x0, y1, z + t, o);
  }
}

/**
 * The glasshouse: two halls of iron and glass crossing on a cross-shaped
 * plinth, each under a stepped glass roof, and a tall drum over the
 * crossing under a glass dome, lit inside at night; `s` times the size of
 * one on an eye's core, its drum `drum` times as tall again. The glass is
 * pale green on its sides and pale on every roof, the iron white.
 */
function glasshouse(
  k: Kit,
  cx: number,
  cz: number,
  g: number,
  s: number,
  drum = 1,
) {
  const top = pale(k, "ghRoof");
  const glass = k.p("ghGlass");
  const iron = k.p("ghIron");
  const a = 1.42 * s;
  const b = 0.56 * s;
  const plinth = { top, side: k.p("paleStoneSide") };
  const y1 = g + 0.18 * s;
  k.solid.box(
    cx - a - 0.04 * s,
    g,
    cz - b - 0.06 * s,
    cx + a + 0.04 * s,
    y1,
    cz + b + 0.06 * s,
    plinth,
  );
  k.solid.box(
    cx - b - 0.06 * s,
    g,
    cz - a - 0.04 * s,
    cx + b + 0.06 * s,
    y1,
    cz + a + 0.04 * s,
    plinth,
  );
  const H = 1.25 * s;
  const hall = (hx0: number, hz0: number, hx1: number, hz1: number) => {
    k.solid.box(hx0, y1, hz0, hx1, y1 + H, hz1, { top, side: glass });
    ribs(k, hx0, hz0, hx1, hz1, y1, y1 + H, 0.24 * s, 0.02 * s, top);
    const lip = 0.03 * s;
    k.solid.box(
      hx0 - lip,
      y1 + H,
      hz0 - lip,
      hx1 + lip,
      y1 + H + 0.08 * s,
      hz1 + lip,
      {
        top,
        side: iron,
      },
    );
    // A roof in steps along the hall's length
    const alongX = hx1 - hx0 > hz1 - hz0;
    let y = y1 + H + 0.08 * s;
    let r0 = alongX ? hz0 : hx0;
    let r1 = alongX ? hz1 : hx1;
    const step = 0.12 * s;
    for (let j = 0; j < 4; j++) {
      if (alongX)
        k.solid.box(hx0, y, r0, hx1, y + step, r1, { top, side: glass });
      else k.solid.box(r0, y, hz0, r1, y + step, hz1, { top, side: glass });
      y += step;
      r0 += (r1 - r0) * 0.2;
      r1 -= (r1 - r0) * 0.25;
    }
  };
  hall(cx - a, cz - b, cx + a, cz + b);
  hall(cx - b, cz - a, cx + b, cz + a);
  // The drum over the crossing, glass between white ribs, under a glass dome
  const L = 0.92 * s;
  const y0 = y1 + H;
  const LH = 1.7 * s * drum;
  k.solid.prism(cx, cz, y0, y0 + LH, L, 8, top, glass);
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) / 8) * Math.PI * 2 + Math.PI / 8;
    k.solid.cbox(
      cx + Math.cos(t) * L * 0.93,
      cz + Math.sin(t) * L * 0.93,
      0.05 * s,
      0.05 * s,
      y0,
      y0 + LH,
      { top, side: iron },
    );
  }
  k.solid.prism(cx, cz, y0 + LH, y0 + LH + 0.1 * s, L + 0.06 * s, 8, top, iron);
  let dy = y0 + LH + 0.1 * s;
  for (const [f, h] of [
    [0.96, 0.24],
    [0.86, 0.24],
    [0.7, 0.22],
    [0.48, 0.2],
    [0.24, 0.16],
  ] as const) {
    k.solid.prism(cx, cz, dy, dy + h * s, L * f, 8, top, glass);
    dy += h * s;
  }
  k.solid.prism(cx, cz, dy, dy + 0.3 * s, 0.12 * s, 6, top, iron);
  k.solid.cbox(cx, cz, 0.05 * s, 0.05 * s, dy + 0.3 * s, dy + 0.9 * s, {
    top,
    side: iron,
  });
  // Lit inside at night
  k.glow.cbox(cx, cz, L * 1.3, L * 1.3, y1 + 0.12 * s, y1 + 0.72 * s, {
    top,
    side: k.p("officeLit", { lit: [0.2, 0.5, 1.3] }),
  });
}

/**
 * The middle of the code: the glasshouse, the park's centrepiece, in the
 * square cleared as a logo's modules are (centre-piece.ts). The square's
 * outer ring keeps the code; on the inner square a pale granite terrace, a
 * step up, the glasshouse, and beds of flowers in the four corners between
 * its halls.
 */
const parkCentre = (k: Kit, area: CentreSlot) => {
  const { g, size: side, x0, z0 } = area;
  const cx = x0 + side / 2;
  const cz = z0 + side / 2;
  const i = MARGIN + 0.01;
  const stone = { top: pale(k, "courtTop"), side: k.p("paleStoneSide") };
  // The square's outer ring stays the code (the kit's plain lawn and
  // paving): the glasshouse stands on the inner square only, so the reader
  // loses only the modules under it
  k.solid.box(
    x0 + 1 + i,
    g,
    z0 + 1 + i,
    x0 + side - 1 - i,
    g + 0.12,
    z0 + side - 1 - i,
    stone,
  );
  const inner = (side - 2) / 2;
  const gp = g + 0.26;
  k.solid.box(
    cx - inner + 0.08,
    g + 0.12,
    cz - inner + 0.08,
    cx + inner - 0.08,
    gp,
    cz + inner - 0.08,
    stone,
  );
  const s = (inner - 0.3) / 1.46;
  // On a small square (a short link's) the drum rises higher, so the dome
  // stands clear over the park's trees at the angle
  glasshouse(k, cx, cz, gp, s, Math.max(1, 1.4 / s));
  // Beds of white flowers in the corners between the halls, a low clipped
  // hedge round each: pale straight down, like the rest of the square
  const hedge = {
    top: pale(k, "white"),
    side: k.p("hedgeSide"),
    low: k.p("hedgeSide"),
  };
  const bloom = { side: k.p("whiteLeaf"), low: k.p("hedgeSide") };
  const near = 0.72 * s;
  const far = inner - 0.25;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const xa = cx + sx * near;
      const xb = cx + sx * far;
      const za = cz + sz * near;
      const zb = cz + sz * far;
      k.leaf.box(
        Math.min(xa, xb),
        gp,
        Math.min(za, zb),
        Math.max(xa, xb),
        gp + 0.22 * s,
        Math.max(za, zb),
        hedge,
      );
      const m = (far - near) * 0.16;
      k.leaf.box(
        Math.min(xa, xb) + m,
        gp + 0.22 * s,
        Math.min(za, zb) + m,
        Math.max(xa, xb) - m,
        gp + 0.3 * s,
        Math.max(za, zb) - m,
        { top: pale(k, "white"), side: bloom.side, low: bloom.low },
      );
    }
  }
};

/**
 * The palace: grey granite walls with pale trims and battlements, a
 * turret on each corner of the core under a dark slate cone, a tall tower
 * in the middle under a taller one, lit Tudor windows.
 */
const palace = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  const tall = eye.index === 0 ? 1.25 : 1;
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  const slate = k.p("slate");
  const wall = { top: slate, side: k.p("palace"), low: k.p("palaceLow") };
  const trim = { top: slate, side: k.p("palaceTrim") };
  const i = 0.1;
  const bx0 = x0 + 2 + i;
  const bz0 = z0 + 2 + i;
  const bx1 = x0 + 5 - i;
  const bz1 = z0 + 5 - i;
  const H = 1.7 * tall;
  k.solid.box(bx0 + 0.25, g, bz0 + 0.25, bx1 - 0.25, g + H, bz1 - 0.25, wall);
  for (let f = 0; f < 2; f++)
    windowsOn(
      k,
      bx0 + 0.25,
      bz0 + 0.25,
      bx1 - 0.25,
      bz1 - 0.25,
      g + 0.35 + f * 0.7 * tall,
      0.3,
    );
  k.solid.box(
    bx0 + 0.2,
    g + 0.62 * tall,
    bz0 + 0.2,
    bx1 - 0.2,
    g + 0.7 * tall,
    bz1 - 0.2,
    trim,
  );
  // Battlements
  for (let a = bx0 + 0.35; a < bx1 - 0.3; a += 0.3) {
    k.solid.cbox(a, bz0 + 0.3, 0.14, 0.12, g + H, g + H + 0.16, trim);
    k.solid.cbox(a, bz1 - 0.3, 0.14, 0.12, g + H, g + H + 0.16, trim);
  }
  for (let a = bz0 + 0.35; a < bz1 - 0.3; a += 0.3) {
    k.solid.cbox(bx0 + 0.3, a, 0.12, 0.14, g + H, g + H + 0.16, trim);
    k.solid.cbox(bx1 - 0.3, a, 0.12, 0.14, g + H, g + H + 0.16, trim);
  }
  // A pitched slate roof inside the battlements
  let y = g + H;
  let r0 = bz0 + 0.42;
  let r1 = bz1 - 0.42;
  for (let j = 0; j < 4; j++) {
    k.solid.box(bx0 + 0.42, y, r0, bx1 - 0.42, y + 0.14, r1, {
      top: slate,
      side: k.p("slateSide"),
    });
    y += 0.14;
    r0 += 0.16;
    r1 -= 0.16;
  }
  // Turrets on the four corners
  const turret = (
    tx: number,
    tz: number,
    h: number,
    r: number,
    cone: number,
  ) => {
    k.solid.prism(
      tx,
      tz,
      g,
      g + h,
      r,
      8,
      slate,
      k.p("palace"),
      k.p("palaceLow"),
    );
    k.solid.prism(
      tx,
      tz,
      g + h,
      g + h + 0.1,
      r + 0.06,
      8,
      slate,
      k.p("palaceTrim"),
    );
    windowsOn(
      k,
      tx - r * 0.6,
      tz - r * 0.6,
      tx + r * 0.6,
      tz + r * 0.6,
      g + h * 0.6,
      0.22,
    );
    k.solid.cone(tx, tz, g + h + 0.1, r + 0.06, cone, 8, slate, slate);
    k.solid.cbox(
      tx,
      tz,
      0.03,
      0.03,
      g + h + 0.1 + cone,
      g + h + 0.1 + cone + 0.25,
      { top: slate, side: k.p("palaceTrim") },
    );
  };
  const tr = 0.38;
  for (const [tx, tz] of [
    [bx0 + tr, bz0 + tr],
    [bx1 - tr, bz0 + tr],
    [bx0 + tr, bz1 - tr],
    [bx1 - tr, bz1 - tr],
  ] as const) {
    turret(tx, tz, 2.4 * tall, tr, 0.8 * tall);
  }
  // The middle tower
  const mr = 0.52;
  const MT = 3.8 * tall;
  k.solid.box(cx - mr, g + H, cz - mr, cx + mr, g + MT, cz + mr, wall);
  windowsOn(k, cx - mr, cz - mr, cx + mr, cz + mr, g + 2.4 * tall, 0.3);
  windowsOn(k, cx - mr, cz - mr, cx + mr, cz + mr, g + 3.1 * tall, 0.3);
  for (let a = -mr + 0.1; a < mr - 0.05; a += 0.26) {
    for (const s of [-1, 1]) {
      k.solid.cbox(
        cx + a,
        cz + s * (mr - 0.06),
        0.12,
        0.12,
        g + MT,
        g + MT + 0.16,
        trim,
      );
      k.solid.cbox(
        cx + s * (mr - 0.06),
        cz + a,
        0.12,
        0.12,
        g + MT,
        g + MT + 0.16,
        trim,
      );
    }
  }
  k.solid.cone(cx, cz, g + MT, mr * 1.2, 1.3 * tall, 8, slate, slate);
  k.solid.cbox(cx, cz, 0.04, 0.04, g + MT + 1.3 * tall, g + MT + 1.75 * tall, {
    top: slate,
    side: k.p("palaceTrim"),
  });
};

/**
 * An eye: a ring of hedge and rain trees round a court of pale granite and
 * white petals, a dark lily pond in its middle. Straight down: dark, pale,
 * dark.
 */
const eyeOf = (k: Kit, eye: EyeSlot) => {
  hedgeRing(k, eye);
  whiteCourt(k, eye);
  lilyCore(k, eye);
};

/**
 * A landmark drawn for an eye's core, stood in the city round the park
 * instead (outside the code): built about the origin in a holder `scale`
 * times its size, at (x, z).
 */
function inCity(
  k: Kit,
  build: (kit: Kit, eye: EyeSlot) => void,
  x: number,
  z: number,
  scale: number,
) {
  const holder = new THREE.Group();
  holder.position.set(x, 0, z);
  holder.scale.setScalar(scale);
  k.add(holder);
  const solid = k.geoOf({ holder, untracked: true });
  const glow = k.geoOf({
    holder,
    untracked: true,
    material: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  build(
    { ...k, solid, glow, leaf: solid },
    { c: 0, g: 0, index: 0, r: 0, x0: -3.5, z0: -3.5 },
  );
}

// ---------------------------------------------------------------- timing, alignment, quiet zone, the park's edge

const cellOf = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
): Slot => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  return {
    r,
    c,
    h: 1,
    w: 1,
    area: 1,
    dark,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
};

/** The timing rows: an avenue of trees on the dark modules, a granite footpath with lamps on the light ones. */
const avenue = (k: Kit, r: number, c: number, g: number, dark: boolean) => {
  const m = cellOf(k, r, c, g, dark);
  if (dark) {
    treeIn(k, m, crownPaint(k, 0), 1, true);
    return;
  }
  cover(k, m.x0, m.z0, m.x1, m.z1, g, "paleStone");
  if ((r + c) % 2 === 0) lamp(k, m);
};

/** An alignment square: a ring of clipped trees, a pale walk, a little dark-roofed bandstand in the middle. */
const bandstandRing = (k: Kit, ar: number, ac: number, g: number) => {
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const m = cellOf(k, r, c, g, true);
      const ringModule = Math.abs(r - ar) === 2 || Math.abs(c - ac) === 2;
      if (ringModule) {
        treeIn(k, m, crownPaint(k, "rain"), 0.75, false);
      } else if (r === ar && c === ac) {
        const [x, z] = centre(m);
        const roof = k.p("slate");
        const col = { top: roof, side: k.p("column") };
        k.solid.prism(x, z, g, g + 0.1, 0.42, 8, roof, k.p("paleStoneSide"));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          k.solid.cbox(
            x + Math.cos(a) * 0.34,
            z + Math.sin(a) * 0.34,
            0.05,
            0.05,
            g + 0.1,
            g + 0.7,
            col,
          );
        }
        k.solid.prism(x, z, g + 0.7, g + 0.76, 0.44, 8, roof, k.p("column"));
        k.solid.cone(x, z, g + 0.76, 0.44, 0.42, 8, roof, roof);
      } else {
        const [x, z] = centre(m);
        cover(k, m.x0, m.z0, m.x1, m.z1, g, "walkTop");
        for (let j = 0; j < 3; j++) {
          const f = pale(k, "white");
          k.leaf.cbox(
            x + k.R(-0.3, 0.3),
            z + k.R(-0.3, 0.3),
            0.1,
            0.1,
            g,
            g + 0.1,
            { top: f, side: f, low: k.p("whiteLeaf") },
          );
        }
      }
    }
  }
};

/**
 * The quiet zone: the park's granite promenade round the code, laid out
 * as a walk: an avenue of pink trumpet and jacaranda trees along it, their
 * petals fallen under them, benches facing the park, lamps, slabs.
 */
const promenade = (k: Kit, r: number, c: number, g: number) => {
  const { N } = k;
  const q = Math.max(-r, r - N + 1, -c, c - N + 1);
  const across = r < 0 || r >= N;
  const t = across ? c : r;
  const corner = across && (c < 0 || c >= N);
  const m = cellOf(k, r, c, g, false);
  paving(k, m, q === 1 || q === 4 ? (across ? "x" : "z") : null);
  const every = (n: number, at: number) => ((t % n) + n) % n === at;
  if (!corner && q === 2 && every(3, 0)) {
    treePit(k, m);
    if (k.hash(r * 7 + 1, c * 5 + 2) > 0.45) pinkTree(k, m);
    else lilacTree(k, m);
    return;
  }
  if (!corner && q === 1 && every(3, 1) && k.hash(r, c) > 0.3) {
    bench(k, m);
    return;
  }
  if (!corner && q === 3 && every(6, 3)) {
    lamp(k, m);
    return;
  }
  if (!corner && q === 4 && every(3, 0) && k.hash(c * 3, r * 2) > 0.5) {
    whiteBed(k, m);
    return;
  }
  // Petals blown onto the flags now and then
  if (k.rand() < 0.35) petals(k, m, 2 + Math.floor(k.rand() * 2));
};

/**
 * A promenade module's granite: a pale joint under flags laid on it. The
 * edge courses (`along` the walk, x or z) are two long pink slabs; the rest
 * four square flags, sand or grey. Every top stays pale, lifted at night.
 */
function paving(k: Kit, m: Slot, along: "x" | "z" | null) {
  cover(k, m.x0, m.z0, m.x1, m.z1, m.g, "flagJoint");
  const i = MARGIN + 0.005;
  const j = 0.025;
  const y = m.g + 0.006;
  const x0 = m.x0 + i;
  const x1 = m.x1 - i;
  const z0 = m.z0 + i;
  const z1 = m.z1 - i;
  const xm = (x0 + x1) / 2;
  const zm = (z0 + z1) / 2;
  const flag = (a0: number, b0: number, a1: number, b1: number, id: number) =>
    k.solid.quad(
      [
        [a0, y, b0],
        [a0, y, b1],
        [a1, y, b1],
        [a1, y, b0],
      ],
      [0, 1, 0],
      [id, id, id, id],
    );
  const tone = (n: number) =>
    k.hash(Math.round(m.x0 * 2) + n, Math.round(m.z0 * 2) + 3 * n) < 0.3
      ? pale(k, "flagGrey", { pick: n % 2 })
      : pale(k, "flagSand", { pick: n % 3 });
  if (along === "x") {
    const id = pale(k, "flagPink", { pick: 0 });
    flag(x0, z0, x1, zm - j, id);
    flag(x0, zm + j, x1, z1, pale(k, "flagPink", { pick: 1 }));
    return;
  }
  if (along === "z") {
    const id = pale(k, "flagPink", { pick: 0 });
    flag(x0, z0, xm - j, z1, id);
    flag(xm + j, z0, x1, z1, pale(k, "flagPink", { pick: 1 }));
    return;
  }
  flag(x0, z0, xm - j, zm - j, tone(0));
  flag(xm + j, z0, x1, zm - j, tone(1));
  flag(x0, zm + j, xm - j, z1, tone(2));
  flag(xm + j, zm + j, x1, z1, tone(3));
}

/**
 * A tree pit in the promenade: a granite kerb round dark soil and a little
 * grass, seen at the angle; straight down the tree's pale crown covers it.
 */
function treePit(k: Kit, m: Slot) {
  const [x, z] = centre(m);
  const g = m.g;
  const o = 0.2;
  const w = 0.045;
  const kerb = { top: pale(k, "paleStone"), side: k.p("paleStoneSide") };
  k.solid.box(x - o, g, z - o, x + o, g + 0.06, z - o + w, kerb);
  k.solid.box(x - o, g, z + o - w, x + o, g + 0.06, z + o, kerb);
  k.solid.box(x - o, g, z - o + w, x - o + w, g + 0.06, z + o - w, kerb);
  k.solid.box(x + o - w, g, z - o + w, x + o, g + 0.06, z + o - w, kerb);
  const soil = k.p("pitSoil");
  k.solid.box(x - o + w, g, z - o + w, x + o - w, g + 0.03, z + o - w, {
    top: soil,
    side: soil,
  });
  const grass = k.p("pitGrass", { pick: Math.floor(k.rand() * 2) });
  k.solid.cbox(x - 0.07, z + 0.06, 0.12, 0.1, g + 0.03, g + 0.045, {
    top: grass,
  });
  k.solid.cbox(x + 0.08, z - 0.07, 0.1, 0.12, g + 0.03, g + 0.045, {
    top: grass,
  });
}

/** How far ahead of the park's middle a point is, towards the angled camera. */
const AHEAD = [
  Math.sin(38 * (Math.PI / 180)),
  Math.cos(38 * (Math.PI / 180)),
] as const;

/**
 * The park's edge past the quiet zone: a clipped hedge along the
 * promenade, a strip of lawn with bougainvillea and lamps, then the kerb at
 * the road. Behind the park, big rain trees stand on that strip, as round
 * Bengaluru's parks; in front of it everything stays low, so the view
 * reaches the code over it.
 */
const parkEdge = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const out = Math.max(-Q - r, r - (N + Q - 1), -Q - c, c - (N + Q - 1));
  const m = cellOf(k, r, c, g, false);
  const [x, z] = centre(m);
  const h = k.hash(r * 13 + 2, c * 29 + 1);
  const front = x * AHEAD[0] + z * AHEAD[1] > k.HALF * 0.3;
  const hedge = {
    top: k.p("hedgeTop"),
    side: k.p("hedgeSide"),
    low: k.p("hedgeSide"),
  };
  if (out === 1) {
    k.leaf.cbox(x, z, 1, 1, g, g + 0.3, hedge);
    return;
  }
  if (out === 2) {
    if (h > 0.62) {
      blob(
        k.leaf,
        x,
        g + 0.16,
        z,
        0.26,
        { top: k.p("boug"), side: k.p("bougSide"), low: k.p("hedgeSide") },
        { segments: 6, squash: 0.8, tiers: 3 },
      );
    } else if (h > 0.5 && front) {
      lamp(k, m);
    }
    return;
  }
  // The kerb at the road, granite
  const sx = Math.abs(x) >= Math.abs(z) ? Math.sign(x) : 0;
  const sz = sx === 0 ? Math.sign(z) : 0;
  const kerb = { top: k.p("paleStone"), side: k.p("paleStoneSide") };
  if (sx !== 0)
    k.solid.box(
      sx > 0 ? m.x1 - 0.16 : m.x0,
      g,
      m.z0,
      sx > 0 ? m.x1 : m.x0 + 0.16,
      g + 0.18,
      m.z1,
      kerb,
    );
  else
    k.solid.box(
      m.x0,
      g,
      sz > 0 ? m.z1 - 0.16 : m.z0,
      m.x1,
      g + 0.18,
      sz > 0 ? m.z1 : m.z0 + 0.16,
      kerb,
    );
  if (front) {
    if (h > 0.7) lamp(k, m);
    return;
  }
  if (h > 0.42) {
    const big = h > 0.75;
    parkTree(
      k,
      k.leaf,
      x,
      z,
      g,
      big ? 1.25 : 0.9,
      big ? 3.4 : 2.6,
      crownPaint(k, 0),
      true,
    );
  } else if (h > 0.3) {
    lamp(k, m);
  }
};

// ---------------------------------------------------------------- the slot tables

const dark: SlotTable = {
  1: {
    back: [
      [trees, 6],
      [shrubs, 1.5],
      [kiosk, 0.6],
    ],
    middle: [
      [trees, 5],
      [shrubs, 1.5],
      [pond, 1],
      [kiosk, 0.5],
    ],
    front: [
      [trees, 4],
      [shrubs, 2],
      [pond, 1.2],
    ],
  },
  2: {
    back: [
      [trees, 4],
      [hedgeRow, 1.5],
      [pergola, 1.2],
    ],
    middle: [
      [trees, 3],
      [hedgeRow, 1.5],
      [pergola, 1.5],
      [pond, 1.2],
    ],
    front: [
      [trees, 2],
      [hedgeRow, 2],
      [pond, 1.5],
      [pergola, 1.5],
    ],
  },
  3: {
    back: [
      [trees, 3],
      [pergola, 2],
      [hedgeRow, 1],
    ],
    middle: [
      [trees, 3],
      [pergola, 2],
      [pond, 1.5],
    ],
    front: [
      [pergola, 2],
      [pond, 2],
      [hedgeRow, 1.5],
      [trees, 1],
    ],
  },
  4: {
    back: [
      [bigTree, 5],
      [bungalow, 2],
    ],
    middle: [
      [bigTree, 4],
      [bungalow, 2.5],
      [pond, 1],
    ],
    front: [
      [bigTree, 3],
      [bungalow, 3],
      [pond, 1.5],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [pinkTree, 2.5],
      [lilacTree, 1.5],
      [whiteBed, 1.5],
      [bench, 1.5],
      [open, 2],
    ],
    middle: [
      [pinkTree, 2],
      [lilacTree, 1.5],
      [whiteBed, 2],
      [bench, 2],
      [coconutCart, 0.5],
      [open, 2],
    ],
    front: [
      [pinkTree, 1],
      [whiteBed, 2.5],
      [bench, 2.5],
      [coconutCart, 0.8],
      [open, 3],
    ],
  },
  2: {
    back: [
      [lilacTree, 2],
      [pinkTree, 2],
      [whiteBed, 1],
    ],
    middle: [
      [lilacTree, 1.5],
      [pinkTree, 1.5],
      [whiteBed, 1.5],
      [bench, 1.5],
    ],
    front: [
      [whiteBed, 2],
      [bench, 2],
      [pinkTree, 1],
      [open, 1.5],
    ],
  },
  3: {
    back: [
      [pinkTree, 2],
      [lilacTree, 2],
      [whiteBed, 1],
    ],
    middle: [
      [pinkTree, 1.5],
      [whiteBed, 1.5],
      [bench, 1.5],
      [lilacTree, 1],
    ],
    front: [
      [whiteBed, 2],
      [bench, 2],
      [open, 1.5],
    ],
  },
  4: {
    back: [
      [whiteBungalow, 2],
      [lilacTree, 2],
      [bandstand, 1],
    ],
    middle: [
      [whiteBungalow, 2],
      [bandstand, 1.5],
      [lilacTree, 1.5],
    ],
    front: [
      [whiteBungalow, 2],
      [bandstand, 2],
      [whiteBed, 1],
    ],
  },
};

/**
 * The tech tower and the palace, in the city round the park: the tower in
 * the first blocks on the left of the view, the palace in those on the
 * right, each on a lawn of its own, well clear of the code.
 */
const cityLandmarks = (k: Kit): CityLandmark[] => {
  const first = k.HALF + theme.rim + CITY_FIRST;
  return [
    {
      x: -(first + 2.4 * k.K),
      z: -k.S * 0.2,
      r: 2.4 * k.K,
      build: (x, z) => inCity(k, techTower, x, z, 1.25 * k.K),
    },
    {
      x: first + 2.8 * k.K,
      z: -k.S * 0.3,
      r: 2.8 * k.K,
      build: (x, z) => inCity(k, palace, x, z, 1.35 * k.K),
    },
  ];
};

export const bengaluru: SceneDefinition = islandScene(
  "bengaluru",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      centre: parkCentre,
      eye: eyeOf,
      timing: avenue,
      align: bandstandRing,
      quiet: promenade,
      apron: parkEdge,
      lightGround: (k, s) => {
        cover(k, s.x0, s.z0, s.x1, s.z1, s.g, "walkTop");
        walk(k, s);
      },
      props: (k) =>
        bengaluruCity(k, { rim: theme.rim, landmarks: cityLandmarks(k) }),
    }),
  2.2,
  "city",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  avenue,
  bandstand,
  bandstandRing,
  bench,
  bigTree,
  bungalow,
  coconutCart,
  cover,
  eyeOf,
  hedgeRow,
  kiosk,
  lilacTree,
  NIGHT_DIM,
  NIGHT_LIFT,
  open,
  parkCentre,
  parkEdge,
  paving,
  pergola,
  pinkTree,
  pond,
  promenade,
  shrubs,
  theme,
  trees,
  walk,
  whiteBed,
  whiteBungalow,
  whiteCourt,
};
