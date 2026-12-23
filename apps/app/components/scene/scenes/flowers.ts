import { flowersGarden, GARDEN_PALETTE } from "./flowers-garden";
import {
  bigBlossom,
  buildIsland,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandScene,
  type Kit,
  MARGIN,
  type Part,
  pond,
  type Slot,
  type SlotTable,
  smallBlossom,
  tufts,
} from "./island-kit";
import { ball } from "./island-settings";
import { LAND_PALETTE } from "./land-settings";
import type { SceneDefinition } from "./types";

/**
 * A walled cottage garden on the ground. Its top is the code: the dark
 * modules are its beds, deep green and planted with dark-topped things
 * (crimson roses, delphiniums, hollyhocks, lavender, clipped yew, a pond,
 * pergolas under dark climbing roses, a copper beech), the light modules
 * its paths of warm gravel and its pale things (white foxgloves, blush
 * peonies, white hydrangeas, beehives, white benches, a birdbath, blossom
 * trees, a white gazebo). The three finder eyes are clipped yew garden
 * rooms: a yew hedge round a gravel court, a clipped obelisk at each
 * corner and a tall spiral topiary in the middle. The timing rows are yew
 * cones and white roses; the small alignment squares are hedge rings
 * round white roses and a rose obelisk. Round the code a broad gravel
 * walk, then a striped lawn and a deep border along a brick wall hung with
 * climbing roses, a glasshouse against it and a potting shed in the
 * corner; outside, an orchard, a pond, a meadow and fields, and the hills
 * beyond (land-settings.ts). Bees and butterflies stay outside the code.
 * The colour is the flowers'.
 */

export const FLOWERS_IDS = ["rose", "lilac", "sunset"] as const;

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
      // The code: deep green beds, warm gravel paths
      lawn: [0x1c_36_1e, 0x1f_3a_22, 0x1a_33_1d],
      lawnSide: 0x3a_5e_2e,
      path: [0xf1_e5_c8, 0xf3_e8_ce, 0xef_e2_c3],
      pathSide: 0xc8_ae_86,
      quiet: [0xf0_e3_c6, 0xf2_e6_ca],
      flag: [0xf1_e5_c8, 0xf3_e8_ce, 0xef_e2_c3, 0xf0_e4_c6],
      moat: 0xf2_e6_cc,
      moatSide: 0xc8_ae_86,
      court: 0xf4_ea_d4,
      // Dry-stone terraces, the soil under them
      bank: 0xb4_a2_82,
      bankLow: 0x96_84_66,
      soil: 0x6a_4c_34,
      earth: 0x5a_40_2c,
      // The lawn inside the wall
      rim: [0x6c_a8_46, 0x72_ae_4a],
      rimSide: 0x5a_86_3a,
      stripe: 0x86_bc_58,
      // Clipped yew
      yewTop: [0x17_2e_1a, 0x19_32_1c, 0x16_2c_19],
      yewSide: 0x2a_50_2c,
      yewLow: 0x20_40_24,
      // Roses: dark tops, the colour's sides
      roseTop: [0x6a_0e_22, 0x5e_0c_1e, 0x74_12_28],
      roseSide: [0xd8_3a_62, 0xe8_5a_7a, 0xc8_2a_4e],
      roseLeafTop: [0x1e_3a_1c, 0x22_40_20],
      roseLeaf: 0x3a_66_2e,
      roseLeafLow: 0x2a_4c_24,
      // Delphiniums and hollyhocks
      delphTop: [0x1c_26_5a, 0x22_2a_62],
      delphSide: [0x3a_5a_d0, 0x5a_72_e0, 0x6a_5a_d8],
      hollyTop: [0x3a_0e_2a, 0x2a_0c_22],
      hollySide: [0xe0_6a_9a, 0xb8_3a_6a, 0xf0_9a_b8],
      lavTop: [0x3a_2a_5c, 0x34_26_54],
      lavSide: 0x8a_70_c8,
      beechTop: [0x3a_18_20, 0x42_1c_24],
      beechSide: 0x7a_34_3a,
      beechLow: 0x5a_26_2c,
      bedSoil: [0x34_26_1a, 0x3a_2a_1e],
      kale: [0x1e_34_32, 0x22_3a_36],
      kaleSide: 0x3e_6a_62,
      pergolaTop: 0x2e_22_1c,
      pergolaSide: 0x6a_4c_36,
      // Pale things: their tops pale, their sides the colour's
      foxTop: [0xfb_f4_f2, 0xfa_f0_f2],
      foxSide: [0xf0_b0_c8, 0xe8_9a_bc, 0xf6_d0_de],
      peonyTop: [0xf8_d8_e2, 0xfa_e0_e8],
      peonySide: 0xe8_8a_aa,
      hydTop: [0xf6_f4_fa, 0xf0_f2_fa],
      hydSide: [0xd6_dc_f2, 0xe6_e0_f4],
      silver: [0xe6_ea_dc, 0xea_ee_e0],
      silverSide: 0xa8_b4_98,
      whiteRose: [0xfc_f8_f2, 0xfb_f6_ee],
      whiteRoseSide: 0xf0_e2_dc,
      paleStone: [0xf2_ee_e4, 0xee_ea_e0],
      paleStoneSide: 0xd2_ca_b8,
      paleWater: 0xd8_ee_f4,
      bench: 0xf8_f6_f0,
      benchSide: 0xe0_dc_d2,
      hive: [0xfb_f8_f0, 0xf6_f2_e8],
      hiveSide: 0xe6_de_cc,
      flower: [0xfb_f8_f0, 0xf8_e6_ec, 0xfb_f0_c8, 0xee_e6_f6],
      bloomTop: [0xfb_ec_f2, 0xfc_f0_f4, 0xfa_e8_ee],
      bloomSide: 0xf2_b6_ca,
      bloomLow: 0xe0_94_b0,
      water: 0x14_30_36,
      lily: 0x1e_40_26,
      stoneTop: 0x30_34_36,
      stoneSide: 0x8a_86_7a,
      stoneLow: 0x6a_66_5c,
    },
    // Deep violet beds, lilac pales
    lilac: {
      roseTop: [0x3a_1a_4c, 0x34_16_44, 0x42_1e_54],
      roseSide: [0xa8_6a_d8, 0xc0_8a_e6, 0x8e_5a_c8],
      hollyTop: [0x2a_14_3a, 0x24_10_32],
      hollySide: [0xc8_9a_e8, 0x9a_6a_d0, 0xe0_c4_f2],
      delphTop: [0x22_1c_54, 0x1c_1a_4a],
      delphSide: [0x6a_5a_e0, 0x8a_7a_ec, 0x4a_5a_d0],
      lavTop: [0x2e_1e_50, 0x2a_1c_4a],
      lavSide: 0x9a_7a_d8,
      beechTop: [0x2e_1a_34, 0x34_1e_3a],
      beechSide: 0x5e_3a_6a,
      beechLow: 0x44_28_4e,
      foxSide: [0xd8_c0_f0, 0xc4_a8_e8, 0xe8_dc_f6],
      peonyTop: [0xec_e0_f6, 0xf0_e6_f8],
      peonySide: 0xb8_9a_e0,
      hydSide: [0xd0_c8_f0, 0xdc_d0_f4],
      bloomTop: [0xf2_ec_fb, 0xf4_f0_fc, 0xef_ea_f9],
      bloomSide: 0xc8_b4_ec,
      bloomLow: 0xa6_8c_d8,
      climber: [0xc0_9a_e8, 0xa8_7a_d8, 0xe0_d0_f6],
      flower: [0xfb_f8_f0, 0xee_e6_f8, 0xf2_ec_fa, 0xe6_e0_f6],
    },
    // Burgundy beds, butter pales, coral sides
    sunset: {
      roseTop: [0x5a_0e_1a, 0x4e_0c_16, 0x64_12_1e],
      roseSide: [0xf0_6a_4a, 0xf8_8a_5a, 0xe0_4a_3a],
      hollyTop: [0x4a_10_14, 0x3e_0c_12],
      hollySide: [0xf8_9a_5a, 0xf0_6a_3a, 0xfa_c0_6a],
      delphTop: [0x2a_1a_3a, 0x24_16_34],
      delphSide: [0xd8_4a_5a, 0xf0_7a_4a, 0xb8_3a_5a],
      lavTop: [0x4a_16_24, 0x42_14_20],
      lavSide: 0xd0_5a_5a,
      foxTop: [0xfb_f2_d4, 0xfa_ee_cc],
      foxSide: [0xf8_c0_6a, 0xf6_a8_5a, 0xfa_d8_8a],
      peonyTop: [0xf8_ea_b0, 0xfa_ee_bc],
      peonySide: 0xf0_a0_5a,
      hydTop: [0xfb_f4_dc, 0xfa_f0_d0],
      hydSide: [0xf6_e0_a8, 0xf8_e8_bc],
      bloomTop: [0xfb_f0_d4, 0xfc_f2_dc, 0xfa_ec_cc],
      bloomSide: 0xf6_b8_8a,
      bloomLow: 0xe8_9a_6a,
      climber: [0xf0_7a_4a, 0xf8_a0_5a, 0xfa_c8_7a],
      flower: [0xfb_f4_d8, 0xf8_ea_b8, 0xfb_f8_f0, 0xf6_e4_c8],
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

// ------------------------------------------------------------------ plants

/** A rose bush: a mound of leaves, blooms on it; dark-topped, or white for a pale square. */
function roseBush(
  k: Kit,
  x: number,
  z: number,
  g: number,
  size: number,
  pale = false,
) {
  const leaf = {
    top: k.p(pale ? "whiteRose" : "roseLeafTop"),
    side: k.p("roseLeaf"),
    low: k.p("roseLeafLow"),
    sway: [g, 1.4] as const,
  };
  const w = 0.6 * size;
  k.leaf.cbox(x, z, w, w, g, g + 0.3 * size, leaf);
  k.leaf.cbox(
    x + k.R(-0.04, 0.04) * size,
    z + k.R(-0.04, 0.04) * size,
    w * 0.7,
    w * 0.7,
    g + 0.3 * size,
    g + 0.46 * size,
    leaf,
  );
  const bloom = {
    top: k.p(pale ? "whiteRose" : "roseTop"),
    side: k.p(pale ? "whiteRoseSide" : "roseSide"),
    sway: [g, 1.4] as const,
  };
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + k.R(-0.3, 0.3);
    const d = i === 0 ? 0 : k.R(0.12, 0.2) * size;
    const top = i === 0 ? 0.46 : i % 2 ? 0.3 : 0.38;
    const y = g + top * size;
    const b = k.R(0.1, 0.13) * size;
    k.leaf.cbox(
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      b,
      b,
      y - 0.02,
      y + 0.07 * size,
      bloom,
    );
  }
}

/** A spire of flowers (delphinium, foxglove, lupin) on a foot of leaves. */
function spire(
  k: Kit,
  x: number,
  z: number,
  g: number,
  h: number,
  w: number,
  keys: { leaf: string; side: string; top: string },
) {
  const leafTop = k.p(keys.leaf);
  k.leaf.cbox(x, z, w * 2.3, w * 2.3, g, g + h * 0.16, {
    top: leafTop,
    side: k.p("roseLeaf"),
    low: k.p("roseLeafLow"),
    sway: [g, h * 1.5],
  });
  const top = k.p(keys.top);
  const side = k.p(keys.side);
  const n = 6;
  let y = g + h * 0.16;
  const step = (h * 0.84) / n;
  for (let i = 0; i < n; i++) {
    const ww = w * (1.15 - (i / n) * 0.75);
    k.leaf.cbox(x, z, ww, ww, y, y + step * 0.92, {
      top,
      side,
      sway: [g, h * 1.5],
    });
    y += step;
  }
}

/** A hollyhock: a tall stalk ringed with flat round flowers. */
function hollyhock(k: Kit, x: number, z: number, g: number, h: number) {
  const top = k.p("hollyTop");
  const side = k.p("hollySide");
  k.leaf.cbox(x, z, 0.36, 0.36, g, g + 0.22, {
    top: k.p("roseLeafTop"),
    side: k.p("roseLeaf"),
    sway: [g, h * 1.4],
  });
  k.leaf.cbox(x, z, 0.05, 0.05, g, g + h, {
    top,
    side: k.p("roseLeaf"),
    sway: [g, h * 1.4],
  });
  for (let y = g + h * 0.35; y < g + h - 0.05; y += 0.15) {
    const r = 0.11 * (1 - ((y - g) / h) * 0.45);
    k.leaf.prism(x, z, y, y + 0.06, r, 6, top, side);
  }
}

/** Mounds of lavender in a row. */
function lavender(k: Kit, x: number, z: number, g: number, r: number) {
  const top = k.p("lavTop");
  const side = k.p("lavSide");
  const low = k.p("roseLeaf");
  k.leaf.prism(x, z, g, g + 0.16, r, 8, k.p("lavTop"), low);
  k.leaf.prism(x, z, g + 0.16, g + 0.3, r * 0.95, 8, top, side);
  k.leaf.prism(x, z, g + 0.3, g + 0.38, r * 0.7, 8, top, side);
}

/** A clipped yew: a block with a softened top, or a cone. */
function yewBlock(k: Kit, s: Slot, h = 0.72) {
  const o = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  k.solid.box(
    s.x0 + 0.08,
    s.g,
    s.z0 + 0.08,
    s.x1 - 0.08,
    s.g + h,
    s.z1 - 0.08,
    o,
  );
  k.solid.box(
    s.x0 + 0.16,
    s.g + h,
    s.z0 + 0.16,
    s.x1 - 0.16,
    s.g + h + 0.1,
    s.z1 - 0.16,
    o,
  );
}

function yewCone(
  k: Kit,
  x: number,
  z: number,
  g: number,
  w: number,
  h: number,
) {
  const o = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const n = 6;
  for (let i = 0; i < n; i++) {
    const ww = w * (1 - (i / n) * 0.82);
    k.solid.cbox(x, z, ww, ww, g + (i * h) / n, g + ((i + 1) * h) / n, o);
  }
}

// ------------------------------------------------------------------ dark parts

const roses: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    roseBush(k, x, z, m.g, k.R(1.05, 1.35));
    tufts(k, m.x0, m.z0, m.g, false);
  });

const delphiniums: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const low = byEye(k, m);
    const spots = [
      [0.3, 0.32],
      [0.68, 0.4],
      [0.42, 0.7],
    ] as const;
    for (const [u, v] of spots) {
      spire(
        k,
        m.x0 + u,
        m.z0 + v,
        m.g,
        low ? k.R(0.6, 0.8) : k.R(0.95, 1.4),
        0.13,
        {
          leaf: "roseLeafTop",
          side: "delphSide",
          top: "delphTop",
        },
      );
    }
  });

const hollyhocks: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const low = byEye(k, m);
    for (const [u, v] of [
      [0.28, 0.3],
      [0.7, 0.36],
      [0.38, 0.72],
      [0.72, 0.74],
    ] as const) {
      hollyhock(
        k,
        m.x0 + u,
        m.z0 + v,
        m.g,
        low ? k.R(0.7, 0.9) : k.R(1.2, 1.7),
      );
    }
  });

const lavenders: Part = (k, s) =>
  eachModule(k, s, (m) => {
    for (const [u, v] of [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.28, 0.72],
      [0.72, 0.72],
    ] as const) {
      lavender(k, m.x0 + u, m.z0 + v, m.g, 0.2);
    }
  });

/** A mixed bed: roses, spires, lavender, a module each. */
const mixedBed: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const pick = k.rand();
    if (pick < 0.3) roses(k, m);
    else if (pick < 0.55) delphiniums(k, m);
    else if (pick < 0.75) lavenders(k, m);
    else hollyhocks(k, m);
  });

/** A kitchen bed: dark soil in rows of kale and red cabbage. */
const kitchenBed: Part = (k, s) => {
  k.solid.box(
    s.x0 + 0.06,
    s.g,
    s.z0 + 0.06,
    s.x1 - 0.06,
    s.g + 0.08,
    s.z1 - 0.06,
    {
      top: k.p("bedSoil"),
      side: k.p("pergolaSide"),
    },
  );
  const alongX = s.x1 - s.x0 >= s.z1 - s.z0;
  const rows = Math.round((alongX ? s.z1 - s.z0 : s.x1 - s.x0) * 2);
  const len = alongX ? s.x1 - s.x0 : s.z1 - s.z0;
  for (let i = 0; i < rows; i++) {
    const across = (i + 0.5) / rows;
    const n = Math.round(len * 2.5);
    const cabbage = i % 2 === 1;
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const x = alongX
        ? s.x0 + 0.1 + t * (len - 0.2)
        : s.x0 + 0.1 + across * (s.x1 - s.x0 - 0.2);
      const z = alongX
        ? s.z0 + 0.1 + across * (s.z1 - s.z0 - 0.2)
        : s.z0 + 0.1 + t * (len - 0.2);
      const o = cabbage
        ? { top: k.p("lavTop"), side: k.p("lavSide"), low: k.p("roseLeaf") }
        : { top: k.p("kale"), side: k.p("kaleSide"), low: k.p("roseLeaf") };
      ball(k.leaf, x, s.g + 0.15, z, 0.13, o, {
        segments: 6,
        squash: 0.8,
        tiers: 3,
      });
    }
  }
};

const yews: Part = (k, s) => yewBlock(k, s, byEye(k, s) ? 0.55 : 0.75);

const yewBalls: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    ball(
      k.solid,
      x,
      m.g + 0.36,
      z,
      0.36,
      { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") },
      { segments: 8, squash: 1, tiers: 6 },
    );
  });

/** A pergola thick with dark climbing roses. */
const pergola: Part = (k, s) => {
  const { x0, z0, x1, z1, g } = s;
  const h = byEye(k, s) ? 1.05 : 1.35;
  const post = { top: k.p("pergolaTop"), side: k.p("pergolaSide") };
  const alongX = x1 - x0 >= z1 - z0;
  const len = alongX ? x1 - x0 : z1 - z0;
  const n = Math.max(2, Math.round(len / 1.2) + 1);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    for (const side of [0, 1]) {
      const px = alongX
        ? x0 + 0.16 + t * (x1 - x0 - 0.32)
        : side
          ? x1 - 0.16
          : x0 + 0.16;
      const pz = alongX
        ? side
          ? z1 - 0.16
          : z0 + 0.16
        : z0 + 0.16 + t * (z1 - z0 - 0.32);
      k.solid.cbox(px, pz, 0.1, 0.1, g, g + h, post);
    }
  }
  // Beams along, rafters across
  if (alongX) {
    k.solid.box(
      x0 + 0.08,
      g + h,
      z0 + 0.1,
      x1 - 0.08,
      g + h + 0.08,
      z0 + 0.22,
      post,
    );
    k.solid.box(
      x0 + 0.08,
      g + h,
      z1 - 0.22,
      x1 - 0.08,
      g + h + 0.08,
      z1 - 0.1,
      post,
    );
  } else {
    k.solid.box(
      x0 + 0.1,
      g + h,
      z0 + 0.08,
      x0 + 0.22,
      g + h + 0.08,
      z1 - 0.08,
      post,
    );
    k.solid.box(
      x1 - 0.22,
      g + h,
      z0 + 0.08,
      x1 - 0.1,
      g + h + 0.08,
      z1 - 0.08,
      post,
    );
  }
  const leaf = {
    top: k.p("roseLeafTop"),
    side: k.p("roseLeaf"),
    low: k.p("roseLeafLow"),
    sway: [g, 3] as const,
  };
  const bloom = {
    top: k.p("roseTop"),
    side: k.p("roseSide"),
    sway: [g, 3] as const,
  };
  // Climbing roses up the posts and over the top
  for (let i = 0; i < 12 * (len / 2); i++) {
    const x = k.R(x0 + 0.2, x1 - 0.2);
    const z = k.R(z0 + 0.2, z1 - 0.2);
    const w = k.R(0.22, 0.4);
    const y = g + h + k.R(0.04, 0.14);
    k.leaf.cbox(
      Math.min(x1 - 0.06 - w / 2, Math.max(x0 + 0.06 + w / 2, x)),
      Math.min(z1 - 0.06 - w / 2, Math.max(z0 + 0.06 + w / 2, z)),
      w,
      w,
      y - 0.1,
      y + 0.06,
      leaf,
    );
    if (k.rand() > 0.35) {
      k.leaf.cbox(
        Math.min(x1 - 0.12, Math.max(x0 + 0.12, x + k.R(-0.1, 0.1))),
        Math.min(z1 - 0.12, Math.max(z0 + 0.12, z + k.R(-0.1, 0.1))),
        0.1,
        0.1,
        y + 0.04,
        y + 0.11,
        bloom,
      );
    }
  }
  // Roses hanging down the long sides
  for (let i = 0; i < 6 * len; i++) {
    const t = k.rand();
    const side = k.rand() > 0.5;
    const x = alongX
      ? x0 + 0.15 + t * (x1 - x0 - 0.3)
      : side
        ? x1 - 0.14
        : x0 + 0.14;
    const z = alongX
      ? side
        ? z1 - 0.14
        : z0 + 0.14
      : z0 + 0.15 + t * (z1 - z0 - 0.3);
    const drop = k.R(0.2, 0.7);
    k.leaf.cbox(x, z, 0.12, 0.12, g + h - drop, g + h, {
      top: k.p("roseLeafTop"),
      side: k.p(k.rand() > 0.5 ? "roseSide" : "roseLeaf"),
      sway: [g, 3],
    });
  }
};

/** A copper beech: a broad dark crown on a short trunk. */
const beech: Part = (k, s) => {
  if (byEye(k, s)) return pond(k, s);
  const [x, z] = centre(s);
  const g = s.g;
  k.solid.cbox(x, z, 0.26, 0.26, g, g + 0.8, { top: k.p("trunk") });
  const o = {
    top: k.p("beechTop"),
    side: k.p("beechSide"),
    low: k.p("beechLow"),
    sway: [g, 3] as const,
  };
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  const r = Math.min(w, d) / 2 - 0.1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + k.R(-0.3, 0.3);
    const off = i === 0 ? 0 : r * 0.42;
    const cx = Math.min(
      s.x1 - 0.05 - r * 0.55,
      Math.max(
        s.x0 + 0.05 + r * 0.55,
        x + Math.cos(a) * off * (w / Math.min(w, d)),
      ),
    );
    const cz = Math.min(
      s.z1 - 0.05 - r * 0.55,
      Math.max(
        s.z0 + 0.05 + r * 0.55,
        z + Math.sin(a) * off * (d / Math.min(w, d)),
      ),
    );
    ball(
      k.leaf,
      cx,
      g + 1.35 + (i === 0 ? 0.3 : k.R(-0.1, 0.15)),
      cz,
      r * (i === 0 ? 0.9 : 0.55),
      o,
      {
        segments: 8,
        squash: 0.75,
        tiers: 5,
      },
    );
  }
};

/** A pond with water lilies, reeds at one corner. */
const lilyPond: Part = (k, s) => {
  pond(k, s);
  const top = k.p("roseTop");
  const side = k.p("roseSide");
  for (let i = 0; i < Math.round(s.area * 1.5); i++) {
    const x = k.R(s.x0 + 0.4, s.x1 - 0.4);
    const z = k.R(s.z0 + 0.4, s.z1 - 0.4);
    k.solid.cbox(x, z, 0.12, 0.12, s.g + 0.08, s.g + 0.14, { top, side });
  }
  for (let i = 0; i < 6; i++) {
    const x = s.x0 + 0.16 + k.rand() * 0.2;
    const z = s.z0 + 0.16 + k.rand() * 0.2;
    k.leaf.cbox(x, z, 0.04, 0.04, s.g, s.g + k.R(0.35, 0.6), {
      top: k.p("roseLeafTop"),
      side: k.p("roseLeaf"),
      sway: [s.g, 1],
    });
  }
};

// ------------------------------------------------------------------ pale parts

/** Gravel with now and then a few pale flowers or a stepping stone. */
const gravel = (k: Kit, s: Slot) => {
  for (let r = s.r; r < s.r + s.h; r++) {
    for (let c = s.c; c < s.c + s.w; c++) {
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      // Pebbles: a few pale specks a shade apart
      for (let i = 0; i < 3; i++) {
        const x = x0 + k.R(0.12, 0.88);
        const z = z0 + k.R(0.12, 0.88);
        k.solid.cbox(x, z, 0.1, 0.08, s.g, s.g + 0.012, {
          top: k.p("paleStone"),
          side: k.p("paleStoneSide"),
        });
      }
    }
  }
};

const foxgloves: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const low = byEye(k, m);
    for (const [u, v] of [
      [0.32, 0.3],
      [0.7, 0.42],
      [0.4, 0.72],
    ] as const) {
      spire(
        k,
        m.x0 + u,
        m.z0 + v,
        m.g,
        low ? k.R(0.6, 0.8) : k.R(0.9, 1.25),
        0.13,
        {
          leaf: "silver",
          side: "foxSide",
          top: "foxTop",
        },
      );
    }
  });

/** Peonies: round mounds, their tops covered in pale blooms. */
const peonies: Part = (k, s) =>
  eachModule(k, s, (m) => {
    for (const [u, v] of [
      [0.3, 0.3],
      [0.7, 0.34],
      [0.5, 0.7],
    ] as const) {
      const x = m.x0 + u;
      const z = m.z0 + v;
      const o = {
        top: k.p("peonyTop"),
        side: k.p("roseLeaf"),
        low: k.p("roseLeafLow"),
        sway: [m.g, 1.2] as const,
      };
      k.leaf.prism(x, z, m.g, m.g + 0.24, 0.2, 8, o.top, o.side, o.low);
      k.leaf.prism(
        x,
        z,
        m.g + 0.24,
        m.g + 0.34,
        0.16,
        8,
        o.top,
        k.p("peonySide"),
      );
    }
  });

/** White hydrangeas: mopheads, pale on top. */
const hydrangeas: Part = (k, s) => {
  const o = {
    top: k.p("hydTop"),
    side: k.p("hydSide"),
    low: k.p("roseLeaf"),
  };
  eachModule(k, s, (m) => {
    for (const [u, v] of [
      [0.32, 0.32],
      [0.68, 0.38],
      [0.45, 0.68],
    ] as const) {
      ball(k.leaf, m.x0 + u, m.g + 0.3, m.z0 + v, k.R(0.2, 0.25), o, {
        segments: 8,
        squash: 0.9,
        tiers: 5,
      });
    }
  });
};

const whiteRoses: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    roseBush(k, x, z, m.g, k.R(1, 1.3), true);
  });

/** A white beehive on legs, its roof pale. */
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
  const hive = { top: k.p("hive"), side: k.p("hive"), low: k.p("hiveSide") };
  k.solid.cbox(x, z, 0.5, 0.5, g + 0.2, g + 0.3, hive);
  for (let i = 0; i < 3; i++) {
    const w = i % 2 ? 0.56 : 0.5;
    k.solid.cbox(x, z, w, w, g + 0.3 + i * 0.16, g + 0.46 + i * 0.16, hive);
  }
  let y = g + 0.78;
  for (const w of [0.66, 0.5, 0.32]) {
    k.solid.cbox(x, z, w, w, y, y + 0.08, {
      top: k.p("hive"),
      side: k.p("hiveSide"),
    });
    y += 0.08;
  }
  // The entrance, on the side the camera sees
  k.solid.box(x - 0.12, g + 0.3, z + 0.25, x + 0.12, g + 0.34, z + 0.27, {
    top: k.p("hive"),
    side: k.p("pergolaTop"),
  });
};

/** A white bench along the rectangle. */
const bench: Part = (k, s) => {
  const { x0, z0, x1, z1, g } = s;
  const alongX = x1 - x0 >= z1 - z0;
  const o = { top: k.p("bench"), side: k.p("bench"), low: k.p("benchSide") };
  const [cx, cz] = centre(s);
  const L = Math.min(1.5, (alongX ? x1 - x0 : z1 - z0) - 0.3);
  const w = alongX ? L : 0.36;
  const d = alongX ? 0.36 : L;
  k.solid.cbox(cx, cz, w, d, g + 0.2, g + 0.26, o);
  for (const t of [-0.45, 0.45]) {
    const lx = alongX ? cx + t * L : cx;
    const lz = alongX ? cz : cz + t * L;
    k.solid.cbox(
      lx,
      lz,
      alongX ? 0.06 : 0.32,
      alongX ? 0.32 : 0.06,
      g,
      g + 0.2,
      o,
    );
  }
  // The back, on the side away from the camera
  const bx = alongX ? cx : cx - 0.15;
  const bz = alongX ? cz - 0.15 : cz;
  k.solid.cbox(
    bx,
    bz,
    alongX ? L : 0.05,
    alongX ? 0.05 : L,
    g + 0.26,
    g + 0.56,
    o,
  );
};

/** A stone birdbath with pale water. */
const birdbath: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const stone = k.p("paleStone");
  const side = k.p("paleStoneSide");
  k.solid.prism(x, z, g, g + 0.06, 0.26, 8, stone, side);
  k.solid.prism(x, z, g + 0.06, g + 0.42, 0.1, 8, stone, side);
  k.solid.prism(x, z, g + 0.42, g + 0.52, 0.34, 10, stone, stone);
  k.solid.prism(x, z, g + 0.52, g + 0.53, 0.27, 10, k.p("paleWater"), side);
  tufts(k, s.x0, s.z0, g, true);
};

/** A white gazebo: eight posts under a pale domed roof. */
const gazebo: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.08;
  const white = k.p("bench");
  const whiteSide = k.p("benchSide");
  k.solid.prism(
    x,
    z,
    g,
    g + 0.1,
    r * 0.94,
    8,
    k.p("paleStone"),
    k.p("paleStoneSide"),
  );
  const h = byEye(k, s) ? 0.95 : 1.25;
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

/** A standard rose: a pale ball of blooms on a stem, in a pale pot. */
const standard: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  k.solid.prism(
    x,
    z,
    g,
    g + 0.2,
    0.2,
    8,
    k.p("paleStone"),
    k.p("paleStoneSide"),
  );
  k.solid.cbox(x, z, 0.05, 0.05, g + 0.2, g + 0.7, {
    top: k.p("whiteRose"),
    side: k.p("trunk"),
  });
  ball(
    k.leaf,
    x,
    g + 0.82,
    z,
    0.26,
    { top: k.p("whiteRose"), side: k.p("roseSide"), low: k.p("roseLeaf") },
    { segments: 8, squash: 0.9, tiers: 5 },
  );
};

/** Pale flowers over the gravel, thick (a pale bed). */
const paleBed: Part = (k, s) =>
  eachModule(k, s, (m) => {
    tufts(k, m.x0, m.z0, m.g, true);
    tufts(k, m.x0, m.z0, m.g, true);
  });

// ------------------------------------------------------------------ the eyes, timing, alignment, quiet, rim

/**
 * A yew garden room: a clipped yew hedge on the ring with an arch on each
 * side the camera sees, a clipped obelisk on each corner, the gravel court
 * bare, and in the middle a spiral topiary on a clipped yew plinth.
 */
const gardenRoom = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.25 : 1;
  const yew = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const i = 0.08;
  const HH = 1.1;
  const hedgeRun = (ax0: number, az0: number, ax1: number, az1: number) => {
    k.solid.box(ax0, g, az0, ax1, g + HH, az1, yew);
    k.solid.box(
      ax0 + 0.08,
      g + HH,
      az0 + 0.08,
      ax1 - 0.08,
      g + HH + 0.1,
      az1 - 0.08,
      yew,
    );
  };
  // Back and left runs whole; front and right with an arch in the middle
  hedgeRun(x0 + i, z0 + i, x1 - i, z0 + 1 - i);
  hedgeRun(x0 + i, z0 + 1 - i, x0 + 1 - i, z1 - i);
  const arch = 0.78;
  for (const [ax0, ax1] of [
    [x0 + 1 - i, x0 + 3],
    [x0 + 4, x1 - 1 + i],
  ] as const) {
    hedgeRun(ax0, z1 - 1 + i, ax1, z1 - i);
  }
  k.solid.box(x0 + 3, g + arch, z1 - 1 + i, x0 + 4, g + HH, z1 - i, yew);
  k.solid.box(
    x0 + 3.08,
    g + HH,
    z1 - 1 + i + 0.08,
    x0 + 3.92,
    g + HH + 0.1,
    z1 - i - 0.08,
    yew,
  );
  for (const [az0, az1] of [
    [z0 + 1 - i, z0 + 3],
    [z0 + 4, z1 - 1 + i],
  ] as const) {
    hedgeRun(x1 - 1 + i, az0, x1 - i, az1);
  }
  k.solid.box(x1 - 1 + i, g + arch, z0 + 3, x1 - i, g + HH, z0 + 4, yew);
  k.solid.box(
    x1 - 1 + i + 0.08,
    g + HH,
    z0 + 3.08,
    x1 - i - 0.08,
    g + HH + 0.1,
    z0 + 3.92,
    yew,
  );
  // A clipped obelisk on each corner, a ball on its tip
  for (const [tx, tz] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ] as const) {
    yewCone(k, tx + 0.5, tz + 0.5, g + HH + 0.1, 0.8, 1.25 * tall);
    ball(
      k.solid,
      tx + 0.5,
      g + HH + 0.1 + 1.25 * tall + 0.12,
      tz + 0.5,
      0.13,
      yew,
      {
        segments: 6,
        tiers: 4,
      },
    );
  }
  // The spiral topiary on its plinth
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  k.solid.box(x0 + 2 + i, g, z0 + 2 + i, x0 + 5 - i, g + 0.5, z0 + 5 - i, yew);
  k.solid.box(
    x0 + 2.16,
    g + 0.5,
    z0 + 2.16,
    x0 + 4.84,
    g + 0.6,
    z0 + 4.84,
    yew,
  );
  const H = 4.3 * tall;
  const R0 = 1.22;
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

/** The timing rows: clipped yew cones on dark modules, white roses on light ones. */
const conesAndRoses = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
) => {
  const x = k.X0(c) + 0.5;
  const z = k.Z0(r) + 0.5;
  if (dark) yewCone(k, x, z, g, 0.82, 0.95);
  else roseBush(k, x, z, g, 0.9, true);
};

/** An alignment pattern: a box hedge ring, white roses, a rose obelisk in the middle. */
const roseRing = (k: Kit, ar: number, ac: number, g: number) => {
  const X0 = k.X0;
  const Z0 = k.Z0;
  const box = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const t = 0.05;
  const h = 0.5;
  k.solid.box(
    X0(ac - 2) + t,
    g,
    Z0(ar - 2) + t,
    X0(ac + 3) - t,
    g + h,
    Z0(ar - 1) - t,
    box,
  );
  k.solid.box(
    X0(ac - 2) + t,
    g,
    Z0(ar + 2) + t,
    X0(ac + 3) - t,
    g + h,
    Z0(ar + 3) - t,
    box,
  );
  k.solid.box(
    X0(ac - 2) + t,
    g,
    Z0(ar - 1) - t,
    X0(ac - 1) - t,
    g + h,
    Z0(ar + 2) + t,
    box,
  );
  k.solid.box(
    X0(ac + 2) + t,
    g,
    Z0(ar - 1) - t,
    X0(ac + 3) - t,
    g + h,
    Z0(ar + 2) + t,
    box,
  );
  for (let r = ar - 1; r <= ar + 1; r++) {
    for (let c = ac - 1; c <= ac + 1; c++) {
      if (r === ar && c === ac) continue;
      roseBush(k, X0(c) + 0.5, Z0(r) + 0.5, g, 0.85, true);
    }
  }
  // The obelisk: a dark wooden frame wound with dark roses
  const x = X0(ac) + 0.5;
  const z = Z0(ar) + 0.5;
  const leaf = {
    top: k.p("roseLeafTop"),
    side: k.p("roseLeaf"),
    low: k.p("roseLeafLow"),
  };
  const bloom = { top: k.p("roseTop"), side: k.p("roseSide") };
  // On a clipped box plinth that fills the middle module, so from above
  // the pattern's dark middle is whole
  k.solid.cbox(x, z, 0.9, 0.9, g, g + 0.32, box);
  const n = 7;
  const y0 = g + 0.32;
  for (let i = 0; i < n; i++) {
    const w = 0.66 * (1 - (i / n) * 0.8);
    k.solid.cbox(
      x,
      z,
      w,
      w,
      y0 + i * 0.2,
      y0 + (i + 1) * 0.2,
      i % 2 ? bloom : leaf,
    );
  }
  k.solid.cbox(x, z, 0.06, 0.06, y0 + n * 0.2, y0 + n * 0.2 + 0.25, {
    top: k.p("pergolaTop"),
    side: k.p("pergolaSide"),
  });
};

/**
 * The stone walk round the code: pale flags laid one, two or four to a
 * module, and white urns of roses in a slow rhythm along its outer edge.
 */
const gravelWalk = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const { N } = k;
  const lay = k.hash(r * 13 + 1, c * 29 + 11);
  const flag = (a0: number, b0: number, a1: number, b1: number) => {
    const f = k.p("flag");
    k.solid.box(x0 + a0, g, z0 + b0, x0 + a1, g + 0.035, z0 + b1, {
      top: f,
      side: k.p("paleStoneSide"),
    });
  };
  const m = 0.05;
  const s = 0.3 + 0.4 * k.hash(r * 7 + 2, c * 3 + 5);
  if (lay < 0.3) {
    flag(m, m, 1 - m, 1 - m);
  } else if (lay < 0.6) {
    flag(m, m, s - 0.025, 1 - m);
    flag(s + 0.025, m, 1 - m, 1 - m);
  } else if (lay < 0.85) {
    flag(m, m, 1 - m, s - 0.025);
    flag(m, s + 0.025, 1 - m, 1 - m);
  } else {
    flag(m, m, 0.475, 0.475);
    flag(0.525, m, 1 - m, 0.475);
    flag(m, 0.525, 0.475, 1 - m);
    flag(0.525, 0.525, 1 - m, 1 - m);
  }
  // The walk's outer edge: an urn of white roses every few modules
  const ring = Math.max(-1 - r, r - N, -1 - c, c - N);
  const along = ring === -1 - r || ring === r - N ? c : r;
  if (ring === k.Q - 1 && (along + 2) % 5 === 0) {
    const x = x0 + 0.5;
    const z = z0 + 0.5;
    k.solid.prism(
      x,
      z,
      g + 0.035,
      g + 0.12,
      0.3,
      8,
      k.p("paleStone"),
      k.p("paleStoneSide"),
    );
    k.solid.prism(
      x,
      z,
      g + 0.12,
      g + 0.22,
      0.17,
      8,
      k.p("paleStone"),
      k.p("paleStoneSide"),
    );
    k.solid.prism(
      x,
      z,
      g + 0.22,
      g + 0.46,
      0.3,
      8,
      k.p("paleStone"),
      k.p("paleStoneSide"),
    );
    ball(
      k.leaf,
      x,
      g + 0.56,
      z,
      0.3,
      {
        top: k.p("whiteRose"),
        side: k.p("whiteRoseSide"),
        low: k.p("roseLeaf"),
      },
      { segments: 8, squash: 0.7, tiers: 4 },
    );
    return;
  }
};

// ------------------------------------------------------------------ the slot tables

const dark: SlotTable = {
  1: {
    back: [
      [hollyhocks, 3],
      [delphiniums, 3],
      [roses, 2],
      [yewBalls, 1.5],
    ],
    middle: [
      [roses, 3],
      [delphiniums, 2.5],
      [lavenders, 2],
      [yewBalls, 1.5],
      [hollyhocks, 1],
    ],
    front: [
      [roses, 3.5],
      [lavenders, 3],
      [yewBalls, 2],
      [delphiniums, 1],
    ],
  },
  2: {
    back: [
      [yews, 2],
      [mixedBed, 3],
      [delphiniums, 2],
      [hollyhocks, 2],
    ],
    middle: [
      [mixedBed, 3],
      [yews, 2],
      [lavenders, 2],
      [kitchenBed, 1.5],
    ],
    front: [
      [lavenders, 3],
      [roses, 2.5],
      [yews, 2],
      [kitchenBed, 1.5],
    ],
  },
  3: {
    back: [
      [pergola, 4],
      [mixedBed, 2],
      [yews, 1.5],
    ],
    middle: [
      [pergola, 3],
      [mixedBed, 2],
      [kitchenBed, 2],
      [lavenders, 1.5],
    ],
    front: [
      [kitchenBed, 3],
      [lavenders, 3],
      [roses, 2],
      [pergola, 1],
    ],
  },
  4: {
    back: [
      [beech, 3],
      [pergola, 3],
      [lilyPond, 2],
      [mixedBed, 2],
    ],
    middle: [
      [lilyPond, 3],
      [pergola, 3],
      [beech, 2],
      [kitchenBed, 2],
    ],
    front: [
      [lilyPond, 3],
      [kitchenBed, 3],
      [lavenders, 2],
      [pergola, 1],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [foxgloves, 3],
      [peonies, 2],
      [gravel, 2],
      [whiteRoses, 1.5],
      [beehive, 1],
    ],
    middle: [
      [gravel, 3],
      [peonies, 2],
      [whiteRoses, 1.5],
      [foxgloves, 1.5],
      [birdbath, 0.6],
      [beehive, 0.8],
      [standard, 0.6],
    ],
    front: [
      [gravel, 3.5],
      [whiteRoses, 1.5],
      [peonies, 1.5],
      [beehive, 1],
      [birdbath, 0.6],
      [standard, 0.8],
    ],
  },
  2: {
    back: [
      [foxgloves, 2],
      [hydrangeas, 2],
      [bench, 1],
      [paleBed, 1.5],
      [gravel, 1.5],
    ],
    middle: [
      [gravel, 2.5],
      [bench, 1.5],
      [hydrangeas, 1.5],
      [peonies, 1.5],
      [paleBed, 1.5],
    ],
    front: [
      [gravel, 3],
      [bench, 2],
      [paleBed, 1.5],
      [whiteRoses, 1],
    ],
  },
  3: {
    back: [
      [smallBlossom, 2],
      [hydrangeas, 2],
      [foxgloves, 1.5],
      [bench, 1],
    ],
    middle: [
      [gravel, 2],
      [hydrangeas, 2],
      [bench, 1.5],
      [smallBlossom, 1.5],
    ],
    front: [
      [gravel, 2.5],
      [bench, 2],
      [paleBed, 1.5],
      [hydrangeas, 1],
    ],
  },
  4: {
    back: [
      [bigBlossom, 3],
      [gazebo, 2],
      [hydrangeas, 2],
    ],
    middle: [
      [gazebo, 2.5],
      [bigBlossom, 2],
      [hydrangeas, 2],
      [gravel, 1.5],
    ],
    front: [
      [gazebo, 2],
      [gravel, 2.5],
      [hydrangeas, 1.5],
      [bench, 1.5],
    ],
  },
};

/** Big blossom and the gazebo stand clear of the eyes; elsewhere they keep their height. */
const guard =
  (part: Part, low: Part): Part =>
  (k, s) =>
    byEye(k, s) ? low(k, s) : part(k, s);

for (const size of [1, 2, 3, 4] as const) {
  for (const zone of ["back", "middle", "front"] as const) {
    light[size][zone] = light[size][zone].map(([part, w]) => [
      part === bigBlossom || part === smallBlossom
        ? guard(part, hydrangeas)
        : part,
      w,
    ]);
  }
}

export const flowers: SceneDefinition = islandScene(
  "flowers",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: gardenRoom,
      timing: conesAndRoses,
      align: roseRing,
      quiet: gravelWalk,
      apron: (k, r, c, g) => flowersGarden.apron(k, r, c, g, theme.rim),
      lightGround: (k, s) => gravel(k, s),
      props: (k) => flowersGarden.props(k, theme),
    }),
  2.2,
  "land",
);

void MARGIN;
