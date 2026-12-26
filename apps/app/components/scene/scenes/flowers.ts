import { flowersGarden, GARDEN_PALETTE } from "./flowers-garden";
import {
  bigBlossom,
  buildIsland,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandScene,
  type Kit,
  type Part,
  type Slot,
  type SlotTable,
} from "./island-kit";
import { ball, quadToward } from "./island-settings";
import { LAND_PALETTE, puff } from "./land-settings";
import type { SceneDefinition } from "./types";

/**
 * A walled flower garden on the ground. Its top is the code: the dark
 * modules are beds of dark flowers in bloom over dark leaves (deep red
 * roses, dahlias, near-black tulips, purple salvia), the light modules
 * pale flowers on pale gravel (white roses, cream tulips, white cosmos,
 * baby's breath) and now and then a pale thing (a birdbath, a beehive, a
 * white bench, a white gazebo). From above the beds are dark and the
 * gravel and pale flowers light; from the angle the beds are a mass of
 * blooms in the colour's colours. The three finder eyes are clipped yew
 * garden rooms: crenellated hedge walls with arches cut through, a pale
 * gravel court and a spiral topiary on a clipped drum in the middle. The
 * timing rows are standard roses and white rose bushes; the small
 * alignment squares are rings of roses round white roses and a rose
 * obelisk. Round the code a flagged walk with mossy joints, white benches,
 * pots of white flowers, stone spheres and sundials, edged in variegated
 * box; then a striped lawn and a deep border along a brick wall, a
 * glasshouse and a potting shed; outside, an orchard, a pond, the meadow
 * and fields, and the hills (land-settings.ts). Bees and butterflies stay
 * outside the code. The colour is the dark flowers'.
 */

export const FLOWERS_IDS = ["rose", "lilac", "sunset"] as const;

/** Pale tops a shade brighter at night, so the light modules stay light by moonlight. */
const NIGHT = [1, 1, 1.25] as const;

const theme: IslandTheme = {
  base: "rose",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.2,
  hill: { bumps: 0.35, height: 1.3, noise: 0.35 },
  palettes: {
    rose: {
      ...LAND_PALETTE,
      ...GARDEN_PALETTE,
      // The code's ground: dark leaves in the beds, warm gravel between
      lawn: [0x0a_16_0a, 0x0c_1a_0c, 0x08_14_08],
      lawnSide: 0x2e_4a_26,
      path: [0xf1_e5_c8, 0xf3_e8_ce, 0xef_e2_c3],
      pathSide: 0xc8_ae_86,
      // The walk: pale flags, faint moss in the joints
      quiet: [0xd8_e0_c6, 0xda_e2_c8],
      flag: [0xf2_ea_d6, 0xee_e8_dc, 0xf4_ec_d8, 0xea_e6_da],
      moat: 0xf2_e6_cc,
      moatSide: 0xc8_ae_86,
      court: 0xf4_ea_d4,
      bank: 0xb4_a2_82,
      bankLow: 0x96_84_66,
      soil: 0x6a_4c_34,
      earth: 0x5a_40_2c,
      bedSoil: [0x34_26_1a, 0x3a_2a_1e],
      // The lawn inside the wall
      rim: [0x6c_a8_46, 0x72_ae_4a],
      rimSide: 0x5a_86_3a,
      stripe: 0x86_bc_58,
      // Leaves under the dark blooms
      leafTop: [0x0c_1c_0c, 0x0e_20_0e, 0x0a_1a_0a],
      leafSide: [0x3a_64_2e, 0x42_6e_32],
      leafLow: 0x2a_4a_24,
      roseLeaf: 0x3a_66_2e,
      roseLeafLow: 0x2a_4c_24,
      // Clipped yew (the garden rooms)
      yewTop: [0x17_2e_1a, 0x19_32_1c, 0x16_2c_19],
      yewSide: [0x36_64_36, 0x3c_6c_3a, 0x32_5e_32],
      yewLow: 0x26_4a_28,
      // The dark blooms: deep tops, their colour on the sides
      roseTop: [0x80_06_1c, 0x74_04_18, 0x88_08_20],
      roseSide: [0xd8_26_48, 0xe6_40_5c, 0xc4_1a_3a],
      roseLow: 0x8a_14_2c,
      dahliaTop: [0x6c_06_1a, 0x60_04_16],
      dahliaSide: [0xa8_0e_2c, 0xb8_18_36],
      dahliaLow: 0x6a_0a_1e,
      tulipTop: [0x2e_0a_36, 0x26_08_2e],
      tulipSide: [0x5a_1a_68, 0x4e_14_5c],
      tulipLow: 0x3a_10_44,
      salviaTop: [0x36_16_78, 0x30_14_6e, 0x3a_18_80],
      // Lupins and delphiniums: tall spikes
      lupinTop: [0x2a_16_5e, 0x24_12_54],
      lupinSide: [0x5a_3c_b4, 0x4e_34_a6],
      lupinLow: 0x34_1e_70,
      lavSide: 0x8a_70_c8,
      // The pale blooms: pale tops and sides, green stems
      whiteRoseTop: [0xfc_f8_f2, 0xfb_f6_ee],
      whiteRoseSide: [0xf4_e6_e2, 0xf8_ee_ea],
      whiteRoseLow: 0xe6_d4_ce,
      silver: [0xd8_e4_c8, 0xdc_e6_cc],
      silverSide: 0x6a_96_52,
      creamTop: [0xfb_f3_da, 0xf8_ee_d0],
      creamSide: [0xf4_e4_be, 0xf0_dc_b0],
      creamLow: 0xe0_cc_9c,
      cosmosTop: [0xfe_fc_f8, 0xfc_f8_f4],
      cosmosSide: 0xf0_ea_e6,
      cosmosLow: 0xe4_dc_d6,
      cosmosEye: 0xf8_e6_9a,
      breathTop: [0xfa_f8_f2, 0xf6_f6_f0],
      breathSide: 0xe6_e8_de,
      breathLow: 0xd8_dc_cc,
      stem: 0x5a_8a_40,
      // Pale stone, white paint, the walk's things
      paleStone: [0xf2_ee_e4, 0xee_ea_e0],
      paleStoneSide: 0xd2_ca_b8,
      paleWater: 0xd8_ee_f4,
      bench: 0xf8_f6_f0,
      benchSide: 0xe0_dc_d2,
      hive: [0xfb_f8_f0, 0xf6_f2_e8],
      hiveSide: 0xe6_de_cc,
      potTop: 0xf2_d6_c0,
      potSide: [0xd0_8a_62, 0xc8_80_58],
      brass: 0xec_dc_b0,
      boxTop: [0xb8_cc_78, 0xc4_d4_84, 0xae_c4_70],
      boxSide: [0x4e_7e_34, 0x58_88_3a],
      boxTip: [0xf2_ee_c4, 0xee_ea_b8],
      bloomTop: [0xfb_ec_f2, 0xfc_f0_f4, 0xfa_e8_ee],
      bloomSide: 0xf2_b6_ca,
      bloomLow: 0xe0_94_b0,
    },
    // Violet, plum and lavender-blue flowers, lilac-white pales
    lilac: {
      roseTop: [0x4c_14_6e, 0x44_12_64, 0x52_16_76],
      roseSide: [0xb0_6a_e6, 0xc4_86_f0, 0x9a_56_d8],
      roseLow: 0x6a_34_90,
      dahliaTop: [0x3e_0e_4e, 0x34_0a_44],
      dahliaSide: [0x7e_2a_a0, 0x8e_36_b0],
      dahliaLow: 0x52_1a_6a,
      tulipTop: [0x24_0a_36, 0x1e_08_2e],
      tulipSide: [0x4a_1e_72, 0x40_18_64],
      tulipLow: 0x30_12_4a,
      salviaTop: [0x2a_1c_80, 0x26_1a_76, 0x2e_1e_88],
      // Lupins and delphiniums: tall spikes
      lupinTop: [0x1e_16_58, 0x1a_12_4e],
      lupinSide: [0x48_40_b8, 0x40_38_a8],
      lupinLow: 0x2a_22_74,
      lavSide: 0x9a_7a_d8,
      whiteRoseTop: [0xfa_f6_fc, 0xf8_f4_fc],
      whiteRoseSide: [0xec_e0_f6, 0xf2_ea_f8],
      creamTop: [0xf4_ee_fa, 0xf2_ec_f8],
      creamSide: [0xe0_d2_f0, 0xd8_c8_ec],
      cosmosTop: [0xfa_f6_fe, 0xf8_f4_fc],
      bloomTop: [0xf2_ec_fb, 0xf4_f0_fc, 0xef_ea_f9],
      bloomSide: 0xc8_b4_ec,
      bloomLow: 0xa6_8c_d8,
      climber: [0xc0_9a_e8, 0xa8_7a_d8, 0xe0_d0_f6],
    },
    // Scarlet, flame and burgundy flowers, butter pales
    sunset: {
      roseTop: [0x7a_10_04, 0x70_0e_04, 0x82_12_06],
      roseSide: [0xf0_5a_22, 0xf8_7a_30, 0xe8_44_1a],
      roseLow: 0xb0_3a_14,
      dahliaTop: [0x62_10_02, 0x58_0e_02],
      dahliaSide: [0xe8_4a_10, 0xf0_62_18],
      dahliaLow: 0x8a_26_08,
      tulipTop: [0x4a_08_1a, 0x40_06_16],
      tulipSide: [0x9a_12_30, 0x8a_0e_2a],
      tulipLow: 0x5a_0a_1e,
      salviaTop: [0x6a_08_20, 0x60_06_1c],
      // Lupins and delphiniums: tall spikes
      lupinTop: [0x50_0a_26, 0x48_08_22],
      lupinSide: [0xa8_22_48, 0x98_1c_40],
      lupinLow: 0x5e_10_2c,
      lavSide: 0xd0_5a_5a,
      whiteRoseTop: [0xfc_f6_e6, 0xfb_f2_de],
      whiteRoseSide: [0xf8_e6_cc, 0xf6_e0_c0],
      creamTop: [0xfb_f0_c8, 0xfa_ec_bc],
      creamSide: [0xf6_dc_a0, 0xf2_d4_90],
      cosmosTop: [0xfe_f8_ec, 0xfc_f4_e4],
      bloomTop: [0xfb_f0_d4, 0xfc_f2_dc, 0xfa_ec_cc],
      bloomSide: 0xf6_b8_8a,
      bloomLow: 0xe8_9a_6a,
      climber: [0xf0_7a_4a, 0xf8_a0_5a, 0xfa_c8_7a],
      border: [
        0xf0_6a_3a, 0xf8_b0_3a, 0xe0_3a_4a, 0xfa_d0_5a, 0xc8_3a_5a, 0xfb_f4_e8,
      ],
    },
  },
  rim: 4,
  setting: "land",
  shape: "square",
  vines: false,
};

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/**
 * How much each bloom carries: 2 for a short link's few large modules, 0
 * for a long link's many small ones (fewer facets, fewer heads), 1 between.
 */
const detailOf = (k: Kit) => (k.N <= 33 ? 2 : k.N <= 45 ? 1 : 0);

/** Towards the angled camera, for the flat stems. */
const CAMERA = [
  Math.sin((38 * Math.PI) / 180),
  0,
  Math.cos((38 * Math.PI) / 180),
] as const;

interface Bloom {
  low: number;
  side: number;
  top: number;
}

/** A bloom's three paints: `<kind>Top`, `<kind>Side`, `<kind>Low` (pale ones a shade brighter at night). */
function bloomOf(k: Kit, kind: string, pale = false): Bloom {
  const lit = pale ? { lit: NIGHT } : {};
  return {
    top: k.p(`${kind}Top`, lit),
    side: k.p(`${kind}Side`, lit),
    low: k.p(`${kind}Low`, lit),
  };
}

/** A thin flat stem from the ground to a head, turned to the camera (nothing of it shows from above). */
function stem(k: Kit, x: number, z: number, g: number, y: number) {
  const s = k.p("stem");
  const w = 0.012;
  quadToward(
    k.leaf,
    [
      [x - w * CAMERA[2], g, z + w * CAMERA[0]],
      [x - w * CAMERA[2], y, z + w * CAMERA[0]],
      [x + w * CAMERA[2], y, z - w * CAMERA[0]],
      [x + w * CAMERA[2], g, z - w * CAMERA[0]],
    ],
    CAMERA,
    [s, s, s, s],
  );
}

/**
 * A mound of leaves under the blooms: a square bed of dark leaves, or a
 * rounded bush of grey-green leaves for white flowers (pale all over, as
 * much of it shows from above).
 */
function mound(k: Kit, m: Slot, h: number, pale: boolean) {
  const [x, z] = centre(m);
  if (pale) {
    const silver = k.p("silver", { lit: NIGHT });
    puff(
      k.leaf,
      x,
      m.g,
      z,
      0.42,
      h + 0.12,
      { top: silver, side: silver, low: silver },
      0,
      m.r + m.c,
    );
    return;
  }
  // A rounded cushion of dark leaves; its sides stay dark, since from above
  // the band shows between the heads
  const low = k.p("leafLow");
  puff(
    k.leaf,
    x,
    m.g,
    z,
    0.45,
    h + 0.1,
    { top: k.p("leafTop"), side: low, low },
    0,
    m.r * 3 + m.c,
  );
}

/** Where a module's heads go: a quincunx, or four. */
function spots(k: Kit, five: boolean, d: number) {
  const out: [number, number][] = [
    [-d, -d],
    [d, -d],
    [-d, d],
    [d, d],
  ];
  if (five) out.push([0, 0]);
  return out.map(
    ([u, v]) =>
      [u + k.R(-0.03, 0.03), v + k.R(-0.03, 0.03)] as [number, number],
  );
}

// ------------------------------------------------------------------ the beds

/**
 * A rounded head: stacked discs, narrowing as they rise. From the angle their
 * bright sides make a ball of petals; from above only their tops show.
 */
function head(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  segs: number,
  b: Bloom,
) {
  const tiers = detailOf(k) === 0 ? 2 : 3;
  const rise = [0.42, 0.32, 0.2];
  const wide = [1, 0.74, 0.42];
  let at = y;
  for (let i = 0; i < tiers; i++) {
    const top = at + r * rise[i];
    k.leaf.prism(x, z, at, top, r * wide[i], segs, b.top, b.side, b.low);
    at = top;
  }
}

/** Roses: rounded heads over a bush of leaves, each bush its own height. */
function roseBed(k: Kit, m: Slot, pale: boolean) {
  const det = detailOf(k);
  const b = bloomOf(k, pale ? "whiteRose" : "rose", pale);
  const base = k.R(0.06, 0.36);
  mound(k, m, base, pale);
  const [cx, cz] = centre(m);
  const crown = base + 0.1 + (pale ? 0.02 : 0);
  const segs = det === 2 ? 7 : det === 1 ? 6 : 5;
  const r = det === 0 ? 0.17 : 0.15;
  for (const [u, v] of spots(k, det > 0, 0.19)) {
    const middle = u === 0 && v === 0;
    const y = m.g + crown * (middle ? 0.9 : 0.6) + k.R(-0.02, 0.03);
    head(k, cx + u, cz + v, y, middle ? r * 1.1 : r, segs, b);
  }
}

/**
 * Spikes (hollyhocks, foxgloves, lupins and delphiniums): tiers of bells up a
 * stem, narrowing to a tip, out of a low mound of leaves.
 */
function spikeBed(k: Kit, m: Slot, pale: boolean) {
  const det = detailOf(k);
  const kinds = pale
    ? ["whiteRose", "cream", "whiteRose"]
    : ["rose", "tulip", "lupin", "dahlia"];
  const b = bloomOf(k, kinds[Math.floor(k.rand() * kinds.length)], pale);
  mound(k, m, 0.06, pale);
  const [cx, cz] = centre(m);
  const at: [number, number][] =
    det === 0
      ? [
          [-0.17, -0.12],
          [0.17, 0.12],
        ]
      : [
          [-0.2, -0.17],
          [0.2, -0.06],
          [-0.05, 0.21],
        ];
  const tiers = det === 2 ? 6 : det === 1 ? 5 : 4;
  const segs = det === 0 ? 5 : 6;
  for (const [u, v] of at) {
    const x = cx + u + k.R(-0.02, 0.02);
    const z = cz + v + k.R(-0.02, 0.02);
    const y0 = m.g + 0.14;
    const tall = k.R(0.7, 1.35);
    const step = tall / tiers;
    const r0 = k.R(0.11, 0.13);
    stem(k, x, z, m.g, y0 + tall);
    for (let i = 0; i < tiers; i++) {
      const r = r0 * (1 - (0.6 * i) / tiers);
      const y = y0 + i * step;
      k.leaf.prism(x, z, y, y + step * 0.82, r, segs, b.top, b.side, b.low);
    }
    k.leaf.cone(x, z, y0 + tall, r0 * 0.4, step * 1.1, segs, b.top);
  }
}

/** A standard rose: a ball of leaves and blooms on a stem, out of a low mound. */
function standardBed(k: Kit, m: Slot, pale: boolean) {
  const det = detailOf(k);
  const b = bloomOf(k, pale ? "whiteRose" : "rose", pale);
  mound(k, m, 0.05, pale);
  const [x, z] = centre(m);
  const y = m.g + k.R(0.55, 0.95);
  stem(k, x, z, m.g, y + 0.1);
  const leaf = pale ? k.p("silver", { lit: NIGHT }) : k.p("leafLow");
  const ball = { top: pale ? leaf : k.p("leafTop"), side: leaf, low: leaf };
  puff(k.leaf, x, y, z, 0.3, 0.34, ball, 0.12, k.rand() * 3);
  const segs = det === 0 ? 5 : 6;
  const heads: [number, number][] =
    det === 0
      ? [
          [-0.13, -0.08],
          [0.13, -0.06],
          [0, 0.14],
        ]
      : [
          [-0.14, -0.12],
          [0.14, -0.1],
          [-0.12, 0.13],
          [0.13, 0.12],
        ];
  for (const [u, v] of heads) {
    head(k, x + u, z + v, y + 0.16, 0.11, segs, b);
  }
  head(k, x, z, y + 0.27, 0.12, segs, b);
}

/** Now and then a spike or a standard among a bed's plants, so the bed has height. */
function tallAmong(
  k: Kit,
  m: Slot,
  pale: boolean,
  fn: (k: Kit, m: Slot) => void,
) {
  const pick = k.rand();
  const spikes = pale ? 0.16 : 0.22;
  const standards = pale ? 0.08 : 0.1;
  if (pick < spikes) spikeBed(k, m, pale);
  else if (pick < spikes + standards) standardBed(k, m, pale);
  else fn(k, m);
}

/** Dahlias: broad flat heads, a darker eye in each. */
function dahliaBed(k: Kit, m: Slot) {
  const det = detailOf(k);
  const b = bloomOf(k, "dahlia");
  mound(k, m, 0.1, false);
  const [cx, cz] = centre(m);
  for (const [u, v] of [
    [-0.17, -0.15],
    [0.19, -0.08],
    [-0.02, 0.19],
  ] as const) {
    const x = cx + u + k.R(-0.02, 0.02);
    const z = cz + v + k.R(-0.02, 0.02);
    const y = m.g + k.R(0.16, 0.26);
    const r = k.R(0.2, 0.23);
    k.leaf.prism(x, z, y, y + 0.06, r, det === 0 ? 6 : 9, b.top, b.side, b.low);
    if (det > 0) {
      k.leaf.prism(x, z, y + 0.06, y + 0.1, r * 0.62, 7, b.top, b.side);
      k.leaf.prism(x, z, y + 0.1, y + 0.12, r * 0.28, 5, b.low, b.low);
    }
  }
}

/** Tulips: a cup on a stem each, close together. */
function tulipBed(k: Kit, m: Slot, pale: boolean) {
  const det = detailOf(k);
  const b = bloomOf(k, pale ? "cream" : "tulip", pale);
  if (!pale) mound(k, m, 0.08, false);
  const [cx, cz] = centre(m);
  const heads: [number, number][] =
    det === 0
      ? spots(k, false, 0.2)
      : [
          [-0.22, -0.2],
          [0.04, -0.24],
          [0.24, -0.04],
          [-0.2, 0.06],
          [0.04, 0.04],
          [0.22, 0.22],
          [-0.12, 0.25],
        ];
  for (const [u, v] of heads) {
    const x = cx + u;
    const z = cz + v;
    const y = m.g + k.R(0.2, 0.32);
    stem(k, x, z, m.g, y);
    const r = det === 0 ? 0.12 : 0.1;
    k.leaf.prism(x, z, y, y + 0.16, r, det === 2 ? 6 : 5, b.top, b.side, b.low);
  }
}

/** Salvia (lavender in the lilac): spires of small flowers out of a mound of leaves. */
function salviaBed(k: Kit, m: Slot) {
  const det = detailOf(k);
  mound(k, m, 0.12, false);
  const [cx, cz] = centre(m);
  const colour = k.p("salviaTop");
  const n = det === 0 ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k.R(-0.25, 0.25);
    const d = i === 0 ? 0 : k.R(0.2, 0.28);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    k.leaf.cone(
      x,
      z,
      m.g + 0.1,
      det === 0 ? 0.12 : 0.1,
      k.R(0.32, 0.46),
      det === 0 ? 4 : 5,
      colour,
    );
  }
}

/** White cosmos: open flowers (petals round a butter eye) on stems, over feathery leaves. */
function cosmosBed(k: Kit, m: Slot) {
  const det = detailOf(k);
  const petal = k.p("cosmosTop", { lit: NIGHT });
  const eye = k.p("cosmosEye", { lit: NIGHT });
  const [cx, cz] = centre(m);
  mound(k, m, k.R(0.02, 0.12), true);
  const n = det === 0 ? 4 : det === 1 ? 5 : 6;
  const petals = det === 0 ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k.R(-0.3, 0.3);
    const d = i === 0 ? 0 : k.R(0.2, 0.26);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    const y = m.g + k.R(0.26, 0.5);
    stem(k, x, z, m.g + 0.1, y);
    const reach = k.R(0.1, 0.12);
    const turn = k.rand() * Math.PI;
    for (let j = 0; j < petals; j++) {
      const t = turn + (j / petals) * Math.PI * 2;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const w = 0.028;
      const lift = 0.02;
      quadToward(
        k.leaf,
        [
          [x + c * 0.02 - s * w * 0.5, y, z + s * 0.02 + c * w * 0.5],
          [x + c * reach - s * w, y + lift, z + s * reach + c * w],
          [x + c * reach + s * w, y + lift, z + s * reach - c * w],
          [x + c * 0.02 + s * w * 0.5, y, z + s * 0.02 - c * w * 0.5],
        ],
        [0, 1, 0],
        [petal, petal, petal, petal],
      );
    }
    k.leaf.prism(x, z, y - 0.005, y + 0.03, 0.035, 5, eye, eye);
  }
}

/** Baby's breath: low clouds of tiny white flowers. */
function breathBed(k: Kit, m: Slot) {
  const det = detailOf(k);
  const b = bloomOf(k, "breath", true);
  const [cx, cz] = centre(m);
  const tall = k.R(0.24, 0.6);
  if (det === 0) {
    puff(k.leaf, cx, m.g + 0.04, cz, 0.4, tall, b, 0, k.rand());
    return;
  }
  for (const [u, v, r, h] of [
    [-0.14, -0.12, 0.27, 1],
    [0.16, 0.06, 0.27, 0.75],
    [-0.08, 0.2, 0.22, 0.6],
  ] as const) {
    puff(k.leaf, cx + u, m.g + 0.04, cz + v, r, tall * h, b, 0, k.rand() * 3);
  }
  // The tiny flowers stand proud of the cloud, so it doesn't read as a stone
  for (let i = 0; i < 9; i++) {
    const a = k.R(0, Math.PI * 2);
    const d = k.R(0, 0.3);
    const y = m.g + tall * k.R(0.85, 1.1);
    k.leaf.cbox(
      cx + Math.cos(a) * d,
      cz + Math.sin(a) * d,
      0.05,
      0.05,
      y,
      y + 0.04,
      b,
    );
  }
}

/** A bed of one kind over a rectangle: dark flowers drift by kind, as they're planted. */
const darkBed =
  (fn: (k: Kit, m: Slot) => void): Part =>
  (k, s) =>
    eachModule(k, s, (m) => tallAmong(k, m, false, fn));

const roses: Part = darkBed((k, m) => roseBed(k, m, false));
const dahlias: Part = darkBed(dahliaBed);
const tulips: Part = darkBed((k, m) => tulipBed(k, m, false));
const salvias: Part = darkBed(salviaBed);
/** A mixed bed: a different flower in each module. */
const mixed: Part = darkBed((k, m) => {
  const pick = k.rand();
  if (pick < 0.35) roseBed(k, m, false);
  else if (pick < 0.55) dahliaBed(k, m);
  else if (pick < 0.75) salviaBed(k, m);
  else tulipBed(k, m, false);
});

// ------------------------------------------------------------------ the pale parts

/** Gravel: a few pale pebbles, now and then a stepping stone. */
const gravel: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const stone = {
      top: k.p("paleStone", { lit: NIGHT }),
      side: k.p("paleStoneSide"),
    };
    if (k.rand() < 0.25) {
      k.solid.cbox(m.x0 + 0.5, m.z0 + 0.5, 0.56, 0.5, m.g, m.g + 0.025, stone);
      return;
    }
    for (let i = 0; i < 2; i++) {
      k.solid.cbox(
        m.x0 + k.R(0.15, 0.85),
        m.z0 + k.R(0.15, 0.85),
        0.11,
        0.08,
        m.g,
        m.g + 0.015,
        stone,
      );
    }
  });

/** A bed of pale flowers: like the dark ones, spikes and standards stand among them. */
const paleBed =
  (fn: (k: Kit, m: Slot) => void): Part =>
  (k, s) =>
    eachModule(k, s, (m) => tallAmong(k, m, true, fn));

const whiteRoses: Part = paleBed((k, m) => roseBed(k, m, true));
const creamTulips: Part = paleBed((k, m) => tulipBed(k, m, true));
const cosmos: Part = paleBed(cosmosBed);
const breath: Part = paleBed(breathBed);

/** A white beehive on legs. */
const beehive: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const legs = { top: k.p("benchSide") };
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    k.solid.cbox(x + dx * 0.18, z + dz * 0.18, 0.05, 0.05, g, g + 0.2, legs);
  }
  const white = k.p("hive", { lit: NIGHT });
  const hive = { top: white, side: white, low: k.p("hiveSide") };
  k.solid.cbox(x, z, 0.5, 0.5, g + 0.2, g + 0.3, hive);
  for (let i = 0; i < 3; i++) {
    const w = i % 2 ? 0.56 : 0.5;
    k.solid.cbox(x, z, w, w, g + 0.3 + i * 0.16, g + 0.46 + i * 0.16, hive);
  }
  let y = g + 0.78;
  for (const w of [0.66, 0.5, 0.32]) {
    k.solid.cbox(x, z, w, w, y, y + 0.08, {
      top: white,
      side: k.p("hiveSide"),
    });
    y += 0.08;
  }
};

/** A white bench along a rectangle, its back away from the camera. */
function benchAt(
  k: Kit,
  cx: number,
  cz: number,
  g: number,
  L: number,
  alongX: boolean,
  backSign = -1,
) {
  const white = k.p("bench", { lit: NIGHT });
  const o = { top: white, side: white, low: k.p("benchSide") };
  const w = alongX ? L : 0.34;
  const d = alongX ? 0.34 : L;
  k.solid.cbox(cx, cz, w, d, g + 0.2, g + 0.25, o);
  for (const t of [-0.44, 0.44]) {
    k.solid.cbox(
      alongX ? cx + t * L : cx,
      alongX ? cz : cz + t * L,
      alongX ? 0.06 : 0.3,
      alongX ? 0.3 : 0.06,
      g,
      g + 0.2,
      o,
    );
  }
  const bx = alongX ? cx : cx + backSign * 0.14;
  const bz = alongX ? cz + backSign * 0.14 : cz;
  k.solid.cbox(
    bx,
    bz,
    alongX ? L : 0.05,
    alongX ? 0.05 : L,
    g + 0.25,
    g + 0.52,
    o,
  );
}

const bench: Part = (k, s) => {
  const [cx, cz] = centre(s);
  const alongX = s.x1 - s.x0 >= s.z1 - s.z0;
  const L = Math.min(1.5, (alongX ? s.x1 - s.x0 : s.z1 - s.z0) - 0.3);
  benchAt(k, cx, cz, s.g, L, alongX);
};

/** A stone birdbath with pale water. */
const birdbath: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const stone = k.p("paleStone", { lit: NIGHT });
  const side = k.p("paleStoneSide");
  k.solid.prism(x, z, g, g + 0.06, 0.26, 8, stone, side);
  k.solid.prism(x, z, g + 0.06, g + 0.42, 0.1, 8, stone, side);
  k.solid.prism(x, z, g + 0.42, g + 0.52, 0.34, 10, stone, stone);
  k.solid.prism(
    x,
    z,
    g + 0.52,
    g + 0.53,
    0.27,
    10,
    k.p("paleWater", { lit: NIGHT }),
    side,
  );
};

/** A white gazebo: eight posts under a pale domed roof. */
const gazebo: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.08;
  const white = k.p("bench", { lit: NIGHT });
  const whiteSide = k.p("benchSide");
  k.solid.prism(
    x,
    z,
    g,
    g + 0.1,
    r * 0.94,
    8,
    k.p("paleStone", { lit: NIGHT }),
    k.p("paleStoneSide"),
  );
  const h = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
    k.solid.cbox(
      x + Math.cos(a) * r * 0.82,
      z + Math.sin(a) * r * 0.82,
      0.07,
      0.07,
      g + 0.1,
      g + h,
      { top: white, side: white },
    );
  }
  k.solid.prism(x, z, g + h, g + h + 0.1, r, 8, white, whiteSide);
  let y = g + h + 0.1;
  for (let i = 0; i < 5; i++) {
    const rr = r * (0.92 - i * 0.18);
    k.solid.prism(x, z, y, y + 0.12, Math.max(0.06, rr), 8, white, white);
    y += 0.12;
  }
  k.solid.prism(x, z, y, y + 0.22, 0.04, 6, white, whiteSide);
};

/** A standard white rose: a ball of blooms on a stem, in a pale pot. */
const standard: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const b = bloomOf(k, "whiteRose", true);
  k.solid.prism(
    x,
    z,
    g,
    g + 0.2,
    0.2,
    8,
    k.p("potTop", { lit: NIGHT }),
    k.p("potSide"),
  );
  k.solid.cbox(x, z, 0.05, 0.05, g + 0.2, g + 0.62, {
    top: b.top,
    side: k.p("stem"),
  });
  puff(k.leaf, x, g + 0.6, z, 0.3, 0.4, b, 0.12, k.rand());
};

// ------------------------------------------------------------------ the eyes, timing, alignment, the walk

/**
 * A yew garden room: a clipped yew hedge on the ring, crenellated, with
 * an arch cut through it on the two sides the camera sees and a taller
 * pier with a ball on each corner; the pale gravel court bare; in the
 * middle a spiral topiary on a round clipped drum.
 */
const gardenRoom = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.25 : 1;
  const yew = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const i = 0.08;
  const HH = 1.15;
  const AH = 0.86;
  /** A hedge run from (a0) to (a1) along x or z, `at` its line's near edge, an arch in module 3 if asked. */
  const run = (
    alongX: boolean,
    at: number,
    a0: number,
    a1: number,
    arch: boolean,
  ) => {
    const seg = (s0: number, s1: number, y0: number, y1: number) =>
      alongX
        ? k.solid.box(s0, g + y0, at, s1, g + y1, at + 1 - 2 * i, yew)
        : k.solid.box(at, g + y0, s0, at + 1 - 2 * i, g + y1, s1, yew);
    const origin = alongX ? x0 : z0;
    if (!arch) seg(a0, a1, 0, HH);
    else {
      const o0 = origin + 3.16;
      const o1 = origin + 3.84;
      seg(a0, o0, 0, HH);
      seg(o1, a1, 0, HH);
      // Over the opening, its top rounded in two steps
      seg(o0, o1, AH, HH);
      seg(o0, o0 + 0.1, AH - 0.14, AH);
      seg(o1 - 0.1, o1, AH - 0.14, AH);
    }
    // Crenels: a merlon on each module of the run between the corners
    for (let m = 1; m < 6; m++) {
      const c0 = origin + m + 0.2;
      seg(c0, c0 + 0.6, HH, HH + 0.24);
    }
  };
  run(true, z0 + i, x0 + i, x1 - i, false);
  run(false, x0 + i, z0 + 1 - i, z1 - 1 + i, false);
  run(true, z1 - 1 + i, x0 + i, x1 - i, true);
  run(false, x1 - 1 + i, z0 + 1 - i, z1 - 1 + i, true);
  // A pier on each corner, a yew ball on it
  for (const [tx, tz] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ] as const) {
    k.solid.box(
      tx + 0.06,
      g,
      tz + 0.06,
      tx + 0.94,
      g + HH + 0.5,
      tz + 0.94,
      yew,
    );
    ball(k.solid, tx + 0.5, g + HH + 0.82, tz + 0.5, 0.36 * tall, yew, {
      segments: 8,
      tiers: 6,
    });
  }
  // The spiral topiary on its drum
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  k.solid.prism(cx, cz, g, g + 0.5, 1.44, 14, yew.top, yew.side, yew.low);
  k.solid.prism(cx, cz, g + 0.5, g + 0.6, 1.28, 14, yew.top, yew.side);
  const H = 4.3 * tall;
  const R0 = 1.15;
  const T = Math.round(34 * tall);
  const turns = 3.4;
  let y = g + 0.6;
  const dh = H / T;
  for (let t = 0; t < T; t++) {
    const u = t / T;
    const rc = R0 * (1 - u) ** 0.9 + 0.07;
    const a = u * Math.PI * 2 * turns;
    const e = rc * 0.3;
    k.solid.prism(
      cx + Math.cos(a) * e,
      cz + Math.sin(a) * e,
      y,
      y + dh * 1.05,
      rc * 0.8,
      10,
      yew.top,
      yew.side,
      yew.low,
    );
    k.solid.prism(cx, cz, y, y + dh * 1.05, rc * 0.55, 8, yew.top, yew.low);
    y += dh;
  }
  ball(k.solid, cx, y + 0.18, cz, 0.2, yew, { segments: 8, tiers: 5 });
};

/** The timing rows: standard roses on dark modules, white rose bushes on light ones. */
const timingPiece = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const m: Slot = {
    r,
    c,
    h: 1,
    w: 1,
    dark,
    area: 1,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
  if (!dark) {
    roseBed(k, m, true);
    return;
  }
  // A standard rose: a ball of dark blooms on a stem, over dark leaves
  mound(k, m, 0.08, false);
  const b = bloomOf(k, "rose");
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  k.solid.cbox(x, z, 0.06, 0.06, g + 0.08, g + 0.62, {
    top: k.p("leafTop"),
    side: k.p("trunk"),
  });
  const leaves = {
    top: k.p("leafTop"),
    side: k.p("leafLow"),
    low: k.p("leafLow"),
  };
  puff(k.leaf, x, g + 0.58, z, 0.4, 0.4, leaves, 0.16, (r + c) * 0.7);
  const det = detailOf(k);
  const heads = det === 0 ? 4 : 6;
  for (let i = 0; i < heads; i++) {
    const a = (i / heads) * Math.PI * 2 + (r + c) * 0.7;
    const top = i === heads - 1 && det > 0;
    const d = top ? 0 : 0.24;
    const y = g + (top ? 0.9 : 0.78);
    k.leaf.prism(
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      y,
      y + 0.1,
      0.13,
      det === 0 ? 5 : 6,
      b.top,
      b.side,
      b.low,
    );
  }
};

/** An alignment pattern: a ring of roses round white roses, a rose obelisk in the middle. */
const roseRing = (k: Kit, ar: number, ac: number, g: number) => {
  const slot = (r: number, c: number, dark: boolean): Slot => {
    const x0 = k.X0(c);
    const z0 = k.Z0(r);
    return {
      r,
      c,
      h: 1,
      w: 1,
      dark,
      area: 1,
      g,
      x0,
      z0,
      x1: x0 + 1,
      z1: z0 + 1,
      zone: "middle",
    };
  };
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const ring = Math.max(Math.abs(r - ar), Math.abs(c - ac));
      if (ring === 2) roseBed(k, slot(r, c, true), false);
      else if (ring === 1) roseBed(k, slot(r, c, false), true);
    }
  }
  // The obelisk: a dark frame wound with roses, on a clipped plinth that
  // fills the middle module (from above the pattern's middle is whole)
  const x = k.X0(ac) + 0.5;
  const z = k.Z0(ar) + 0.5;
  const leaf = {
    top: k.p("leafTop"),
    side: k.p("leafSide"),
    low: k.p("leafLow"),
  };
  const b = bloomOf(k, "rose");
  k.solid.cbox(x, z, 0.9, 0.9, g, g + 0.3, leaf);
  const n = 7;
  const y0 = g + 0.3;
  for (let i = 0; i < n; i++) {
    const w = 0.62 * (1 - (i / n) * 0.8);
    k.solid.cbox(
      x,
      z,
      w,
      w,
      y0 + i * 0.19,
      y0 + (i + 1) * 0.19,
      i % 2 ? { top: b.top, side: b.side, low: b.low } : leaf,
    );
  }
};

/**
 * The walk round the code: pale flags laid one, two or four to a module
 * with faint moss in the joints; along its outer edge, in a slow rhythm,
 * white benches, pale pots of white flowers and stone spheres, a sundial
 * at each corner.
 */
const walk = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const { N, Q } = k;
  const stone = k.p("paleStoneSide");
  const flag = (a0: number, b0: number, a1: number, b1: number) => {
    const pick = Math.floor(k.hash(r * 5 + a0 * 7, c * 11 + b0 * 3) * 4);
    k.solid.box(x0 + a0, g, z0 + b0, x0 + a1, g + 0.03, z0 + b1, {
      top: k.p("flag", { pick, lit: NIGHT }),
      side: stone,
    });
  };
  const lay = k.hash(r * 13 + 1, c * 29 + 11);
  const m = 0.04;
  const j = 0.03;
  const s = 0.3 + 0.4 * k.hash(r * 7 + 2, c * 3 + 5);
  if (lay < 0.3) flag(m, m, 1 - m, 1 - m);
  else if (lay < 0.6) {
    flag(m, m, s - j, 1 - m);
    flag(s + j, m, 1 - m, 1 - m);
  } else if (lay < 0.85) {
    flag(m, m, 1 - m, s - j);
    flag(m, s + j, 1 - m, 1 - m);
  } else {
    flag(m, m, 0.5 - j, 0.5 - j);
    flag(0.5 + j, m, 1 - m, 0.5 - j);
    flag(m, 0.5 + j, 0.5 - j, 1 - m);
    flag(0.5 + j, 0.5 + j, 1 - m, 1 - m);
  }
  // The walk's outer edge
  const ring = Math.max(-1 - r, r - N, -1 - c, c - N);
  if (ring !== Q - 1) return;
  const top = g + 0.03;
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  const northSouth = r < 0 || r >= N;
  const eastWest = c < 0 || c >= N;
  const pale = { top: k.p("paleStone", { lit: NIGHT }), side: stone };
  if (northSouth && eastWest) {
    // A sundial: a stepped base, a pillar, a dial and its gnomon
    k.solid.cbox(x, z, 0.8, 0.8, top, top + 0.08, pale);
    k.solid.prism(x, z, top + 0.08, top + 0.62, 0.15, 8, pale.top, stone);
    const brass = k.p("brass", { lit: NIGHT });
    k.solid.prism(x, z, top + 0.62, top + 0.66, 0.3, 12, brass, brass);
    quadToward(
      k.solid,
      [
        [x - 0.2, top + 0.66, z],
        [x - 0.2, top + 0.68, z],
        [x + 0.15, top + 0.88, z],
        [x + 0.2, top + 0.66, z],
      ],
      [0, 0, 1],
      [brass, brass, brass, brass],
    );
    return;
  }
  const along = northSouth ? c : r;
  const beat = (((along + 3) % 6) + 6) % 6;
  if (beat === 0) {
    // A white bench along the walk, its back to the box edging
    const back = northSouth ? (r < 0 ? -1 : 1) : c < 0 ? -1 : 1;
    benchAt(k, x, z, top, 0.86, northSouth, back);
  } else if (beat === 2 || beat === 4) {
    // A terracotta pot (its rim pale) brimming with white flowers
    const rim = k.p("potTop", { lit: NIGHT });
    const side = k.p("potSide");
    k.solid.prism(x, z, top, top + 0.12, 0.2, 10, rim, side);
    k.solid.prism(x, z, top + 0.12, top + 0.26, 0.25, 10, rim, side);
    k.solid.prism(x, z, top + 0.26, top + 0.32, 0.3, 10, rim, side);
    puff(
      k.leaf,
      x,
      top + 0.28,
      z,
      0.29,
      0.26,
      bloomOf(k, "breath", true),
      0,
      along,
    );
  } else if (beat === 3) {
    // A stone sphere on a square plinth
    k.solid.cbox(x, z, 0.46, 0.46, top, top + 0.06, pale);
    k.solid.cbox(x, z, 0.36, 0.36, top + 0.06, top + 0.3, pale);
    ball(
      k.solid,
      x,
      top + 0.55,
      z,
      0.26,
      { top: pale.top, side: pale.top, low: stone },
      {
        segments: 9,
        tiers: 5,
      },
    );
  }
};

// ------------------------------------------------------------------ the slot tables

const dark: SlotTable = {
  1: {
    back: [
      [roses, 3],
      [salvias, 2],
      [dahlias, 2],
      [tulips, 1.5],
    ],
    middle: [
      [roses, 3],
      [dahlias, 2],
      [salvias, 2],
      [tulips, 1.5],
    ],
    front: [
      [roses, 3],
      [tulips, 2],
      [salvias, 2],
      [dahlias, 1.5],
    ],
  },
  2: {
    back: [
      [roses, 3],
      [salvias, 2],
      [dahlias, 2],
      [mixed, 1],
    ],
    middle: [
      [roses, 3],
      [tulips, 2],
      [dahlias, 2],
      [mixed, 1],
    ],
    front: [
      [roses, 3],
      [salvias, 2],
      [tulips, 2],
      [mixed, 1],
    ],
  },
  3: {
    back: [
      [roses, 3],
      [salvias, 2.5],
      [mixed, 2],
    ],
    middle: [
      [roses, 3],
      [dahlias, 2],
      [mixed, 2],
    ],
    front: [
      [roses, 3],
      [tulips, 2],
      [mixed, 2],
    ],
  },
  4: {
    back: [
      [mixed, 3],
      [roses, 3],
      [salvias, 2],
    ],
    middle: [
      [mixed, 3],
      [roses, 3],
      [dahlias, 2],
    ],
    front: [
      [mixed, 3],
      [roses, 2.5],
      [tulips, 2],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [gravel, 2],
      [whiteRoses, 2],
      [creamTulips, 1.5],
      [cosmos, 1.5],
      [breath, 1.5],
      [beehive, 0.4],
    ],
    middle: [
      [gravel, 2.5],
      [whiteRoses, 2],
      [cosmos, 1.5],
      [breath, 1.5],
      [creamTulips, 1.2],
      [birdbath, 0.4],
      [standard, 0.4],
    ],
    front: [
      [gravel, 3],
      [whiteRoses, 1.5],
      [breath, 1.5],
      [cosmos, 1.2],
      [creamTulips, 1.2],
      [birdbath, 0.3],
    ],
  },
  2: {
    back: [
      [whiteRoses, 2],
      [gravel, 2],
      [creamTulips, 1.5],
      [cosmos, 1.5],
      [bench, 0.5],
    ],
    middle: [
      [gravel, 2.5],
      [breath, 1.5],
      [whiteRoses, 1.5],
      [cosmos, 1.5],
      [bench, 0.6],
    ],
    front: [
      [gravel, 3],
      [breath, 1.5],
      [creamTulips, 1.5],
      [bench, 0.6],
    ],
  },
  3: {
    back: [
      [whiteRoses, 2],
      [cosmos, 1.5],
      [gravel, 1.5],
      [bench, 0.5],
    ],
    middle: [
      [gravel, 2],
      [breath, 1.5],
      [creamTulips, 1.5],
      [bench, 0.6],
    ],
    front: [
      [gravel, 2.5],
      [whiteRoses, 1.5],
      [cosmos, 1.5],
      [bench, 0.5],
    ],
  },
  4: {
    back: [
      [bigBlossom, 1.5],
      [gazebo, 1.5],
      [whiteRoses, 2],
      [gravel, 1.5],
    ],
    middle: [
      [gazebo, 1.5],
      [gravel, 2],
      [cosmos, 1.5],
      [breath, 1.5],
    ],
    front: [
      [gravel, 2.5],
      [gazebo, 1],
      [creamTulips, 1.5],
      [whiteRoses, 1.5],
    ],
  },
};

/** Whether a rectangle lies within five modules of an eye's 9×9 (its things stay low there). */
function byEye(k: Kit, s: Slot) {
  return k.eyes.some(
    (e) =>
      s.r + s.h > e.r - 6 &&
      s.r < e.r + 13 &&
      s.c + s.w > e.c - 6 &&
      s.c < e.c + 13,
  );
}

/** Blossom trees and the gazebo stand clear of the eyes; there white roses take their place. */
const guard =
  (part: Part, low: Part): Part =>
  (k, s) =>
    byEye(k, s) ? low(k, s) : part(k, s);

for (const zone of ["back", "middle", "front"] as const) {
  light[4][zone] = light[4][zone].map(([part, w]) => [
    part === bigBlossom || part === gazebo ? guard(part, whiteRoses) : part,
    w,
  ]);
}

export const flowers: SceneDefinition = islandScene(
  "flowers",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: gardenRoom,
      timing: timingPiece,
      align: roseRing,
      quiet: walk,
      groundLit: NIGHT,
      apron: (k, r, c, g) => flowersGarden.apron(k, r, c, g, theme.rim),
      lightGround: () => undefined,
      props: (k) => flowersGarden.props(k, theme),
    }),
  2.2,
  "land",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  theme,
  roses,
  dahlias,
  tulips,
  salvias,
  mixed,
  gravel,
  whiteRoses,
  creamTulips,
  cosmos,
  breath,
  beehive,
  birdbath,
  standard,
  bench,
  gazebo,
  gardenRoom,
  timingPiece,
  roseRing,
  walk,
  NIGHT,
};
