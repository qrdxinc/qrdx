import * as THREE from "three";
import type { CentreSlot } from "./centre-piece";
import {
  bigBlossom,
  buildIsland,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandScene,
  type Kit,
  LIT,
  type Part,
  type Slot,
  type SlotTable,
} from "./island-kit";
import { ball } from "./island-settings";
import { LAND_PALETTE, puff } from "./land-settings";
import type { SceneDefinition } from "./types";
import { type CottageLook, cottage, roof } from "./village-houses";
import { VALLEY_PALETTE, valley } from "./village-valley";

/**
 * The hill village (QR Sekai): a village of plastered houses on a terraced
 * hillside in a valley, standing on the ground (the `valley` setting: the
 * land's light, seen from lower and further out).
 *
 * - The code: dark modules are the houses' roofs (tiles, slate or old
 *   brown tiles; the colour picks them), dark kitchen gardens and fruit
 *   trees; light modules are the pale cobbled lanes and little squares,
 *   with thatched cottages, wells, market stalls under pale awnings,
 *   haystacks and lamps. The hill's terraces (the kit's `hill`) step the
 *   village up to the back, retaining walls between them.
 * - The windmill: one, in the middle of the code, in a square cleared for
 *   it as a logo's space is (centre-piece.ts): a white tower mill under a
 *   dark cap on a grassy knoll in a cobbled square, its sails turning
 *   inside the square.
 * - The eyes: low rings of dry-stone wall round a pale threshing floor,
 *   with a dark kitchen garden on the core. From above: a dark ring, a
 *   pale ring, a dark core.
 * - The quiet zone: a pale cobbled lane round the village, with lamps,
 *   benches, pots of white flowers and troughs; past it the village's
 *   kitchen gardens and orchards on their terraces.
 * - Round it (village-valley.ts): terraced fields and hamlets, forest, a
 *   river with a stone bridge, the mountains behind, and morning mist in
 *   the valley.
 *
 * Dark tops stay at most `TOP_DARK` light and pale ones at least
 * `TOP_PALE`: a roof's slopes are all of a house that shows from above.
 */

export const VILLAGE_IDS = ["mixed", "terracotta", "slate"] as const;

/** Pale ground a shade brighter at night, so the lanes stay light by moonlight. */
const NIGHT = [1, 1, 1.2] as const;

const BASE = {
  ...LAND_PALETTE,
  ...VALLEY_PALETTE,
  // The code's ground: dark garden earth under the houses, pale cobbles between
  lawn: [0x14_1a_0e, 0x16_1c_10, 0x12_18_0c],
  lawnSide: 0x8a_7e_68,
  path: [0xee_e8_da, 0xf0_ea_de, 0xea_e4_d4],
  pathSide: 0xb2_a6_90,
  quiet: [0xdc_d6_c6, 0xde_d8_c8],
  court: 0xf2_ec_de,
  moat: 0xf0_ea_dc,
  moatSide: 0xa8_9c_86,
  // The terraces' retaining walls and the island's grass
  rim: [0x6c_a0_46, 0x72_a6_4a, 0x66_9a_42],
  rimSide: 0x8c_80_6a,
  bank: 0x9c_90_7a,
  bankLow: 0x80_74_60,
  soil: 0x6a_52_3a,
  earth: 0x5a_44_30,
  // Houses
  wallLow: 0xb8_a8_90,
  plinth: 0xa8_9e_8e,
  sill: 0xe8_e0_d0,
  door: [0x5a_3a_28, 0x3a_5a_6c, 0x6c_2e_24],
  geranium: 0xe0_3c_3a,
  planter: 0x8a_5a_3a,
  chimney: 0xb0_6a_4a,
  chimneyTop: 0x2a_22_1e,
  window: 0xf6_dc_96,
  windowTop: 0xe8_e0_d0,
  // Dark gardens: fruit trees, rows of greens
  darkLeafTop: [0x14_28_14, 0x18_2c_16, 0x12_24_12],
  darkLeafSide: [0x22_3e_1e, 0x26_44_20],
  trunk: 0x5a_42_2c,
  vegLeaf: [0x1e_3c_1c, 0x24_44_20],
  soilDark: 0x2c_22_18,
  // Pale things
  thatch: [0xf2_e6_b8, 0xf4_e8_be, 0xf0_e2_b0],
  thatchEdge: 0xb8_96_58,
  stone: [0xee_e8_dc, 0xea_e4_d6],
  stoneSide: 0xb4_aa_9a,
  straw: [0xf2_e2_aa, 0xf0_de_a0],
  strawSide: 0xd0_b0_70,
  awning: [0xf6_f0_e6, 0xf2_cc_c4, 0xcc_de_f0],
  awningPole: 0x8a_6a_4a,
  crate: 0xc8_9a_62,
  fruit: [0xe0_4a_2a, 0xf0_b0_2a, 0x7a_b0_3a],
  bench: 0xf0_ea_de,
  potTop: 0xf0_d8_c4,
  potSide: 0xc8_8a_62,
  whiteFlower: [0xfc_fa_f4, 0xf8_f4_ea],
  water: 0xd6_ea_f2,
  lampPole: 0x2e_2a_26,
  lampHead: 0xf4_ee_dc,
  // The tower mills
  millWall: 0xf6_f2_ea,
  millWallLow: 0xd8_d0_c2,
  millLedge: 0x2e_2a_26,
  millCap: [0x3a_2c_24, 0x36_2a_22],
  millCapEdge: 0x6a_4e_3a,
  millBase: [0x2a_28_24, 0x2e_2c_28],
  millBaseSide: 0x7a_72_66,
  sail: 0xf2_ea_d8,
  sailFrame: 0x34_26_1c,
  ringWall: [0x2c_2a_26, 0x30_2e_2a],
  ringWallSide: [0x8a_80_72, 0x7e_74_66],
  ringWallLow: 0x5e_56_4a,
} as const;

const theme: IslandTheme = {
  base: "mixed",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.2,
  // A hillside: terraces stepping up to the back, the eyes on hilltops
  hill: { bumps: 0.9, height: 3, noise: 0.45 },
  palettes: {
    mixed: {
      ...BASE,
      roofTop: [0x4a_1a_0e, 0x3c_1c_10, 0x1e_24_2c, 0x46_14_14],
      roofEdge: [0xc0_5a_34, 0xa8_52_34, 0x6a_78_88, 0xb8_44_3a],
      walls: [0xf4_ee_e2, 0xf2_e0_c2, 0xf0_d2_b4, 0xe6_e2_d6, 0xf6_e4_b8],
    },
    terracotta: {
      ...BASE,
      roofTop: [0x40_16_08, 0x3a_14_06, 0x46_1a_0a, 0x38_12_06],
      roofEdge: [0xc8_60_38, 0xbc_58_32, 0xd0_68_3c, 0xb4_52_30],
      walls: [0xf2_d8_a8, 0xee_c8_98, 0xf4_e2_c4, 0xe8_bc_8c, 0xf6_ea_d2],
      millCap: [0x5a_22_16, 0x52_1e_14],
      sail: 0xf0_dc_b8,
    },
    slate: {
      ...BASE,
      roofTop: [0x20_26_30, 0x26_2c_36, 0x1c_22_2a, 0x2c_30_38],
      roofEdge: [0x6a_78_8a, 0x74_80_90, 0x60_6e_80, 0x7a_84_94],
      walls: [0xd8_d4_cc, 0xc8_c2_b8, 0xe2_de_d4, 0xbc_b6_ac, 0xee_ea_e0],
      millCap: [0x26_2c_36, 0x2a_30_3a],
      sail: 0xe6_e4_de,
      thatch: [0xec_e6_d8, 0xe8_e2_d2, 0xee_e8_dc],
      thatchEdge: 0x9a_92_84,
    },
  },
  rim: 4,
  setting: "valley",
  shape: "square",
  vines: false,
};

/** Towards the angled camera. */
const CAMERA = [
  Math.sin((38 * Math.PI) / 180),
  0,
  Math.cos((38 * Math.PI) / 180),
] as const;

/** Whether a module lies within the band round an eye that must stay low (so its low walled garden stays in sight). */
function byEye(k: Kit, r: number, c: number) {
  return k.eyes.some(
    (e) => r > e.r - 7 && r < e.r + 13 && c > e.c - 7 && c < e.c + 13,
  );
}

/** A roof's paints, one of four (tiles, old tiles, slate, red) as the colour has them. */
function roofPaint(k: Kit) {
  const pick = Math.floor(k.rand() * 4);
  return {
    top: k.p("roofTop", { pick, jit: 0.02 }),
    edge: k.p("roofEdge", { pick }),
  };
}

/** A house's look: how many storeys (fewer near an eye), its wall and its roof. */
function houseLook(k: Kit, r: number, c: number, span: number): CottageLook {
  // One storey or two (shadows from taller ones would grey the pale lanes)
  const low = byEye(k, r, c);
  const storeys = !low && k.rand() < (span > 1.5 ? 0.55 : 0.4) ? 2 : 1;
  return {
    boxes: true,
    chimney: k.rand() > 0.35,
    hip: k.rand() > 0.7,
    roof: roofPaint(k),
    steep: k.R(0.38, 0.5),
    storeys,
    wall: k.p("walls", { pick: Math.floor(k.rand() * 5) }),
  };
}

// ------------------------------------------------------------------ the dark parts

/**
 * Houses over a dark rectangle: a row of them, one or two modules each and
 * as deep as the rectangle (two rows when it's deeper than two), each its
 * own height, wall and roof.
 */
const houses: Part = (k, s) => {
  const alongX = s.w >= s.h;
  const long = alongX ? s.w : s.h;
  const deep = alongX ? s.h : s.w;
  const rows = deep > 2 ? Math.ceil(deep / 2) : 1;
  for (let row = 0; row < rows; row++) {
    const d0 = Math.floor((row * deep) / rows);
    const d1 = Math.floor(((row + 1) * deep) / rows);
    let i = 0;
    while (i < long) {
      const n = Math.min(long - i, k.rand() > 0.55 && long - i >= 2 ? 2 : 1);
      const [c0, c1, r0, r1] = alongX
        ? [s.c + i, s.c + i + n, s.r + d0, s.r + d1]
        : [s.c + d0, s.c + d1, s.r + i, s.r + i + n];
      const x0 = k.X0(c0);
      const z0 = k.Z0(r0);
      const x1 = k.X0(c1);
      const z1 = k.Z0(r1);
      cottage(
        k,
        x0,
        z0,
        x1,
        z1,
        s.g,
        houseLook(k, r0, c0, Math.max(x1 - x0, z1 - z0)),
      );
      i += n;
    }
  }
};

/** A barn over a bigger dark rectangle: one long roof on timber walls, its big doors open. */
const barn: Part = (k, s) => {
  const timber = k.p("barnWall", { pick: Math.floor(k.rand() * 2) });
  const ridge = cottage(
    k,
    s.x0,
    s.z0,
    s.x1,
    s.z1,
    s.g,
    {
      chimney: false,
      cheap: true,
      hip: false,
      roof: roofPaint(k),
      steep: 0.36,
      storeys: 2,
      wall: timber,
    },
    { ins: 0.12 },
  );
  void ridge;
  const door = { top: k.p("door", { pick: 0 }) };
  const alongX = s.w >= s.h;
  const H = 0.2 + 0.44 * 2;
  if (alongX)
    k.solid.cbox(
      (s.x0 + s.x1) / 2,
      s.z1 - 0.12 + 0.015,
      0.5,
      0.03,
      s.g,
      s.g + H * 0.72,
      door,
    );
  else
    k.solid.cbox(
      s.x1 - 0.12 + 0.015,
      (s.z0 + s.z1) / 2,
      0.03,
      0.5,
      s.g,
      s.g + H * 0.72,
      door,
    );
};

/** Fruit trees in a dark garden: dark rounded crowns on short trunks, one a module. */
const orchard: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const x = (m.x0 + m.x1) / 2 + k.R(-0.03, 0.03);
    const z = (m.z0 + m.z1) / 2 + k.R(-0.03, 0.03);
    const leaf = {
      top: k.p("darkLeafTop"),
      side: k.p("darkLeafSide"),
      low: k.p("darkLeafSide"),
    };
    const tall = k.R(0.35, 0.75);
    k.solid.cbox(x, z, 0.08, 0.08, m.g, m.g + tall, {
      top: leaf.top,
      side: k.p("trunk"),
    });
    puff(
      k.leaf,
      x,
      m.g + tall - 0.1,
      z,
      0.38,
      k.R(0.5, 0.75),
      leaf,
      0.2,
      k.rand() * 3,
    );
    puff(
      k.leaf,
      x + k.R(-0.08, 0.08),
      m.g + tall + 0.2,
      z + k.R(-0.08, 0.08),
      0.28,
      0.4,
      leaf,
      0,
      k.rand() * 3,
    );
  });

/** A kitchen garden: dark earth in rows of cabbages and beans on canes. */
const kitchen: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const leaf = {
      top: k.p("vegLeaf"),
      side: k.p("vegLeaf"),
      low: k.p("soilDark"),
    };
    const beans = k.rand() > 0.6;
    for (let i = 0; i < 3; i++) {
      const z = m.z0 + 0.2 + i * 0.3;
      if (beans) {
        k.leaf.cbox((m.x0 + m.x1) / 2, z, 0.8, 0.12, m.g, m.g + k.R(0.4, 0.6), {
          ...leaf,
          sway: [m.g, 0.6],
        });
      } else {
        for (let j = 0; j < 3; j++) {
          puff(
            k.leaf,
            m.x0 + 0.2 + j * 0.3,
            m.g,
            z,
            0.13,
            0.16,
            leaf,
            0,
            i + j,
          );
        }
      }
    }
  });

/** A dark mixed rectangle: mostly houses, now and then a garden among them. */
const lane: Part = (k, s) => {
  if (s.w * s.h >= 2 && k.rand() < 0.2) {
    orchard(k, s);
    return;
  }
  houses(k, s);
};

// ------------------------------------------------------------------ the pale parts

/** Cobbles: a few pale setts on the lane, now and then a drain or a step. */
const cobbles: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const stone = { top: k.p("stone", { lit: NIGHT }), side: k.p("stoneSide") };
    for (let i = 0; i < 3; i++) {
      k.solid.cbox(
        m.x0 + k.R(0.15, 0.85),
        m.z0 + k.R(0.15, 0.85),
        k.R(0.12, 0.2),
        k.R(0.1, 0.16),
        m.g,
        m.g + 0.018,
        stone,
      );
    }
  });

/** A thatched cottage: pale straw roof, its walls whitewashed. */
const thatched: Part = (k, s) => {
  const alongX = s.w >= s.h;
  const n = alongX ? s.w : s.h;
  for (let i = 0; i < n; i += 2) {
    const step = Math.min(2, n - i);
    const [x0, z0, x1, z1] = alongX
      ? [k.X0(s.c + i), s.z0, k.X0(s.c + i + step), s.z1]
      : [s.x0, k.Z0(s.r + i), s.x1, k.Z0(s.r + i + step)];
    const thatch = k.p("thatch", { lit: NIGHT });
    cottage(k, x0, z0, x1, z1, s.g, {
      chimney: false,
      hip: true,
      roof: { top: thatch, edge: k.p("thatchEdge") },
      steep: 0.5,
      storeys: 1,
      wall: k.p("walls", { pick: 0 }),
    });
  }
};

/** A market stall: a pale striped awning over a counter of fruit and crates. */
function stallAt(k: Kit, m: Slot) {
  const x0 = m.x0 + 0.1;
  const x1 = m.x1 - 0.1;
  const z0 = m.z0 + 0.1;
  const z1 = m.z1 - 0.1;
  const g = m.g;
  const pole = { top: k.p("awningPole"), side: k.p("awningPole") };
  for (const [x, z] of [
    [x0 + 0.06, z0 + 0.06],
    [x1 - 0.06, z0 + 0.06],
    [x0 + 0.06, z1 - 0.06],
    [x1 - 0.06, z1 - 0.06],
  ] as const) {
    k.solid.cbox(x, z, 0.04, 0.04, g, g + 0.62, pole);
  }
  k.solid.box(x0 + 0.1, g, z0 + 0.2, x1 - 0.1, g + 0.3, z1 - 0.2, {
    top: k.p("crate"),
    side: k.p("crate"),
  });
  for (let i = 0; i < 6; i++) {
    k.solid.cbox(
      x0 + 0.18 + (i % 3) * 0.2,
      z0 + 0.3 + Math.floor(i / 3) * 0.22,
      0.12,
      0.12,
      g + 0.3,
      g + 0.36,
      { top: k.p("fruit"), side: k.p("fruit") },
    );
  }
  const stripe = k.p("awning", {
    pick: 1 + Math.floor(k.rand() * 2),
    lit: NIGHT,
  });
  const plain = k.p("awning", { pick: 0, lit: NIGHT });
  roof(
    k,
    x0,
    z0,
    x1,
    z1,
    g + 0.62,
    0.22,
    { top: plain, edge: stripe },
    stripe,
    {
      courses: 1,
    },
  );
}

/** Market stalls along a lane. */
const market: Part = (k, s) =>
  eachModule(k, s, (m) => (k.rand() < 0.6 ? stallAt(k, m) : cobbles(k, m)));

/** A well: a pale stone ring under a little pale roof on posts. */
const well: Part = (k, s) => {
  const x = (s.x0 + s.x1) / 2;
  const z = (s.z0 + s.z1) / 2;
  const g = s.g;
  const stone = { top: k.p("stone", { lit: NIGHT }), side: k.p("stoneSide") };
  k.solid.prism(x, z, g, g + 0.3, 0.32, 10, stone.top, stone.side);
  k.solid.prism(
    x,
    z,
    g + 0.3,
    g + 0.31,
    0.22,
    10,
    k.p("water", { lit: NIGHT }),
    stone.side,
  );
  const post = { top: k.p("stone", { lit: NIGHT }), side: k.p("awningPole") };
  k.solid.cbox(x - 0.28, z, 0.05, 0.05, g + 0.3, g + 0.75, post);
  k.solid.cbox(x + 0.28, z, 0.05, 0.05, g + 0.3, g + 0.75, post);
  const pale = k.p("thatch", { lit: NIGHT });
  roof(
    k,
    x - 0.4,
    z - 0.3,
    x + 0.4,
    z + 0.3,
    g + 0.75,
    0.22,
    { top: pale, edge: k.p("thatchEdge") },
    k.p("awningPole"),
  );
};

/** A haystack or two: pale rounded stacks of straw. */
const hay: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const x = (m.x0 + m.x1) / 2 + k.R(-0.05, 0.05);
    const z = (m.z0 + m.z1) / 2 + k.R(-0.05, 0.05);
    const straw = k.p("straw", { lit: NIGHT });
    ball(
      k.solid,
      x,
      m.g + 0.22,
      z,
      0.36,
      { top: straw, side: k.p("strawSide") },
      {
        segments: 9,
        squash: 1.15,
        tiers: 5,
      },
    );
  });

/** A lamp on a pale stone foot, lit at night. */
function lampAt(k: Kit, x: number, z: number, g: number) {
  k.solid.cbox(x, z, 0.14, 0.14, g, g + 0.08, {
    top: k.p("stone", { lit: NIGHT }),
    side: k.p("stoneSide"),
  });
  k.solid.cbox(x, z, 0.04, 0.04, g + 0.08, g + 0.72, { top: k.p("lampPole") });
  k.glow.cbox(x, z, 0.13, 0.13, g + 0.62, g + 0.8, {
    top: k.p("lampHead", { lit: LIT.lamp }),
    side: k.p("window", { lit: LIT.window }),
  });
}

/** A little square: cobbles, a lamp, a bench and pots of white flowers. */
const square: Part = (k, s) => {
  cobbles(k, s);
  const x = (s.x0 + s.x1) / 2;
  const z = (s.z0 + s.z1) / 2;
  lampAt(k, s.x0 + 0.3, s.z0 + 0.3, s.g);
  benchAt(k, x, z + 0.15, s.g);
  potAt(k, s.x1 - 0.3, s.z1 - 0.3, s.g);
};

/** A pale stone bench, along x. */
function benchAt(k: Kit, x: number, z: number, g: number) {
  const b = { top: k.p("bench", { lit: NIGHT }), side: k.p("stoneSide") };
  k.solid.box(x - 0.32, g + 0.14, z - 0.1, x + 0.32, g + 0.2, z + 0.1, b);
  k.solid.cbox(x - 0.24, z, 0.08, 0.16, g, g + 0.14, b);
  k.solid.cbox(x + 0.24, z, 0.08, 0.16, g, g + 0.14, b);
}

/** A pale terracotta pot of white flowers. */
function potAt(k: Kit, x: number, z: number, g: number) {
  k.solid.prism(
    x,
    z,
    g,
    g + 0.2,
    0.15,
    8,
    k.p("potTop", { lit: NIGHT }),
    k.p("potSide"),
  );
  const white = k.p("whiteFlower", { lit: NIGHT });
  puff(
    k.leaf,
    x,
    g + 0.18,
    z,
    0.15,
    0.16,
    { top: white, side: white, low: white },
    0,
    x + z,
  );
}

/** Blossom trees and haystacks stand clear of the eyes; near one, cobbles take their place. */
const guard =
  (part: Part, low: Part): Part =>
  (k, s) =>
    k.eyes.some(
      (e) =>
        s.r + s.h > e.r - 7 &&
        s.r < e.r + 13 &&
        s.c + s.w > e.c - 7 &&
        s.c < e.c + 13,
    )
      ? low(k, s)
      : part(k, s);

// ------------------------------------------------------------------ the eyes, the mill, timing, alignment, the lane

/**
 * An eye: a ring of dry-stone wall on the dark ring (low round piers at
 * its corners, gateways at the front and the right), the pale threshing
 * floor inside it bare, and a dark kitchen garden on the core, rows of
 * cabbages and beans. From above: a dark ring, a pale ring, a dark core.
 * The windmill stands in the middle of the code.
 */
const gardenEye = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  const wall = {
    top: k.p("ringWall"),
    side: k.p("ringWallSide"),
    low: k.p("ringWallLow"),
  };
  const WH = 0.72;
  const inset = 0.1;
  /** A wall run along x or z on module row/column `at` (its near edge), a gateway in module 3 if asked. */
  const run = (alongX: boolean, at: number, gate: boolean) => {
    const a0 = alongX ? x0 + 1 : z0 + 1;
    const a1 = alongX ? x0 + 6 : z0 + 6;
    const pieces: [number, number][] = gate
      ? [
          [a0, a0 + 2.12],
          [a0 + 2.88, a1],
        ]
      : [[a0, a1]];
    for (const [s0, s1] of pieces) {
      if (alongX)
        k.solid.box(
          s0,
          g,
          at + inset + 0.1,
          s1,
          g + WH,
          at + 1 - inset - 0.1,
          wall,
        );
      else
        k.solid.box(
          at + inset + 0.1,
          g,
          s0,
          at + 1 - inset - 0.1,
          g + WH,
          s1,
          wall,
        );
      // Coping stones along the top
      const n = Math.max(1, Math.round((s1 - s0) / 0.34));
      for (let i = 0; i < n; i++) {
        const m = s0 + ((i + 0.5) * (s1 - s0)) / n;
        const h = g + WH + k.R(0.05, 0.11);
        if (alongX) k.solid.cbox(m, at + 0.5, 0.26, 0.6, g + WH, h, wall);
        else k.solid.cbox(at + 0.5, m, 0.6, 0.26, g + WH, h, wall);
      }
    }
    if (gate) {
      // A lintel over the gateway
      const m = (alongX ? x0 : z0) + 3.5;
      if (alongX)
        k.solid.box(
          m - 0.5,
          g + WH + 0.1,
          at + 0.2,
          m + 0.5,
          g + WH + 0.26,
          at + 0.8,
          wall,
        );
      else
        k.solid.box(
          at + 0.2,
          g + WH + 0.1,
          m - 0.5,
          at + 0.8,
          g + WH + 0.26,
          m + 0.5,
          wall,
        );
    }
  };
  run(true, z0, false);
  run(true, z0 + 6, true);
  run(false, x0, false);
  run(false, x0 + 6, true);
  // Low round piers at the corners, capped with stone
  const cap = k.p("ringWall");
  for (const [cx, cz] of [
    [x0 + 0.5, z0 + 0.5],
    [x0 + 6.5, z0 + 0.5],
    [x0 + 0.5, z0 + 6.5],
    [x0 + 6.5, z0 + 6.5],
  ] as const) {
    k.solid.prism(cx, cz, g, g + 0.92, 0.42, 10, wall.top, wall.side, wall.low);
    k.solid.cone(cx, cz, g + 0.92, 0.46, 0.26, 10, cap);
  }
  // The kitchen garden on the core
  kitchen(k, {
    area: 9,
    c: eye.c + 2,
    dark: true,
    g,
    h: 3,
    r: eye.r + 2,
    w: 3,
    x0: x0 + 2,
    x1: x0 + 5,
    z0: z0 + 2,
    z1: z0 + 5,
    zone: "middle",
  });
};

/**
 * The windmill, in the middle of the code, in the square cleared for it
 * as a logo's is (centre-piece.ts): a white tower mill in tiers under a
 * dark cap, on a dark stone base on its knoll, a round terrace raised in
 * the middle of the square behind a retaining wall like the hillside's.
 * The knoll's top is the code (dark garden earth, pale cobbles), so from
 * above only the mill's own disc reads otherwise; its sails turn towards
 * the camera inside the square.
 */
const millCentre = (k: Kit, slot: CentreSlot) => {
  const { g, x0, z0, size: n } = slot;
  // Sized with its square: 1 for the 7-module square of a short link
  const u = n / 7;
  const x = x0 + n / 2;
  const z = z0 + n / 2;
  // The knoll: the modules near the middle raised a step, each its colour
  const KH = 0.36 * u;
  const bank = k.p("bank");
  const bankLow = k.p("bankLow");
  for (let r = 1; r < n - 1; r++) {
    for (let c = 1; c < n - 1; c++) {
      if (Math.hypot(c + 0.5 - n / 2, r + 0.5 - n / 2) > 2.6 * u) continue;
      const dark = k.isDark(slot.r + r, slot.c + c);
      const top = dark
        ? k.p("lawn", { jit: 0.03 })
        : k.p("path", { jit: 0.012, lit: NIGHT });
      k.solid.box(x0 + c, g, z0 + r, x0 + c + 1, g + KH, z0 + r + 1, {
        top,
        side: bank,
        low: bankLow,
      });
    }
  }
  let y = g + KH;
  // The dark stone base, the white tower in tiers
  k.solid.prism(
    x,
    z,
    y,
    y + 0.3 * u,
    1.7 * u,
    12,
    k.p("millBase"),
    k.p("millBaseSide"),
  );
  y += 0.3 * u;
  const ledge = k.p("millLedge");
  const white = k.p("millWall");
  const whiteLow = k.p("millWallLow");
  let r = 1.45 * u;
  const tiers = 5;
  const th = 0.95 * u;
  for (let i = 0; i < tiers; i++) {
    k.solid.prism(
      x,
      z,
      y,
      y + th,
      r,
      14,
      ledge,
      white,
      i === 0 ? whiteLow : white,
    );
    // A window on the side towards the camera, its sill as dark as the ledge
    if (i > 0) {
      const wx = x + CAMERA[0] * (r + 0.005);
      const wz = z + CAMERA[2] * (r + 0.005);
      k.glow.cbox(wx, wz, 0.18 * u, 0.18 * u, y + th * 0.3, y + th * 0.7, {
        top: ledge,
        side: k.p("window", { lit: LIT.window }),
      });
    }
    y += th;
    r *= 0.93;
  }
  // The gallery and the cap
  k.solid.prism(
    x,
    z,
    y,
    y + 0.09 * u,
    r + 0.24 * u,
    14,
    ledge,
    k.p("millCapEdge"),
  );
  y += 0.09 * u;
  const capTop = k.p("millCap");
  ball(
    k.solid,
    x,
    y,
    z,
    r + 0.08 * u,
    { top: capTop, side: k.p("millCapEdge") },
    {
      segments: 12,
      squash: 0.8,
      tiers: 6,
    },
  );
  k.solid.cone(
    x,
    z,
    y + (r + 0.08 * u) * 0.8 - 0.05 * u,
    0.09 * u,
    0.36 * u,
    6,
    capTop,
  );
  // The sails, a mesh of their own turning about the hub, towards the camera
  const holder = new THREE.Group();
  const sails = k.geoOf({ holder, untracked: true });
  const L = 2.9 * u;
  const frame = k.p("sailFrame");
  const cloth = k.p("sail");
  const blade = (a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const at = (p: number, v: number, w: number) =>
      [c * p - s * v, s * p + c * v, w] as const;
    const slab = (
      u0: number,
      v0: number,
      u1: number,
      v1: number,
      d: number,
      paint: number,
    ) => {
      const ids = [paint, paint, paint, paint] as const;
      sails.quad(
        [at(u0, v0, d), at(u1, v0, d), at(u1, v1, d), at(u0, v1, d)],
        [0, 0, 1],
        ids,
      );
      sails.quad(
        [at(u0, v1, -d), at(u1, v1, -d), at(u1, v0, -d), at(u0, v0, -d)],
        [0, 0, -1],
        ids,
      );
    };
    // The stock, then the sail's lattice and cloth beside it
    const wide = 0.6 * u;
    slab(-0.05 * u, 0, 0.05 * u, L, 0.035 * u, frame);
    slab(0.05 * u, L * 0.2, wide, L * 0.97, 0.01 * u, cloth);
    for (let j = 0; j < 7; j++) {
      const v = L * (0.22 + j * 0.125);
      slab(0.05 * u, v, wide + 0.02 * u, v + 0.035 * u, 0.016 * u, frame);
    }
    slab(wide - 0.02 * u, L * 0.2, wide + 0.02 * u, L * 0.97, 0.016 * u, frame);
  };
  for (let i = 0; i < 4; i++) blade((i * Math.PI) / 2);
  const hubR = r + 0.22 * u;
  holder.position.set(x + CAMERA[0] * hubR, y + 0.12 * u, z + CAMERA[2] * hubR);
  holder.rotation.y = (38 * Math.PI) / 180;
  k.sails(
    holder,
    [x0 + 0.04, z0 + 0.04, x0 + n - 0.04, z0 + n - 0.04],
    (time) => {
      holder.rotation.z = k.motion ? -time * 0.9 : 0.35;
    },
  );
};

/** A timing module: a small house on a dark one, cobbles with a lamp now and then on a light one. */
const timingPiece = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  if (dark) {
    cottage(k, x0, z0, x0 + 1, z0 + 1, g, {
      boxes: false,
      chimney: k.rand() > 0.5,
      hip: k.rand() > 0.5,
      roof: roofPaint(k),
      steep: 0.45,
      storeys: 1,
      wall: k.p("walls", { pick: Math.floor(k.rand() * 5) }),
    });
    return;
  }
  const m: Slot = {
    area: 1,
    c,
    dark,
    g,
    h: 1,
    r,
    w: 1,
    x0,
    x1: x0 + 1,
    z0,
    z1: z0 + 1,
    zone: "middle",
  };
  cobbles(k, m);
  if ((r + c) % 4 === 0) lampAt(k, x0 + 0.5, z0 + 0.5, g);
};

/**
 * An alignment pattern: a little square of houses (the dark ring), a pale
 * cobbled square inside with benches, and a well house with a dark roof in
 * the middle.
 */
const wellSquare = (k: Kit, ar: number, ac: number, g: number) => {
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const ring = Math.max(Math.abs(r - ar), Math.abs(c - ac));
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      if (ring === 2) {
        cottage(k, x0, z0, x0 + 1, z0 + 1, g, {
          boxes: false,
          chimney: (r + c) % 3 === 0,
          hip: (r * 7 + c) % 2 === 0,
          roof: roofPaint(k),
          steep: 0.45,
          storeys: 1 + ((r * 3 + c) % 2),
          wall: k.p("walls", { pick: (r + 2 * c) % 5 }),
        });
      } else if (ring === 1) {
        const stone = {
          top: k.p("stone", { lit: NIGHT }),
          side: k.p("stoneSide"),
        };
        k.solid.cbox(x0 + 0.5, z0 + 0.5, 0.5, 0.5, g, g + 0.015, stone);
      }
    }
  }
  // The well house in the middle: a dark roof on four posts over the well
  const x0 = k.X0(ac);
  const z0 = k.Z0(ar);
  const stone = { top: k.p("stone", { lit: NIGHT }), side: k.p("stoneSide") };
  k.solid.prism(
    x0 + 0.5,
    z0 + 0.5,
    g,
    g + 0.26,
    0.3,
    10,
    stone.top,
    stone.side,
  );
  const post = { top: k.p("roofTop", { pick: 1 }), side: k.p("awningPole") };
  for (const [px, pz] of [
    [0.14, 0.14],
    [0.86, 0.14],
    [0.14, 0.86],
    [0.86, 0.86],
  ] as const) {
    k.solid.cbox(x0 + px, z0 + pz, 0.06, 0.06, g, g + 0.6, post);
  }
  roof(
    k,
    x0 + 0.05,
    z0 + 0.05,
    x0 + 0.95,
    z0 + 0.95,
    g + 0.6,
    0.4,
    roofPaint(k),
    k.p("awningPole"),
    { hip: true },
  );
};

/** The lane round the village (the quiet zone): pale cobbles, lamps, benches and pots along it. */
const ringLane = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const stone = { top: k.p("stone", { lit: NIGHT }), side: k.p("stoneSide") };
  // Setts, four a module, the joints between them a shade darker
  for (const [a, b] of [
    [0.05, 0.49],
    [0.51, 0.95],
  ] as const) {
    for (const [u, v] of [
      [0.05, 0.49],
      [0.51, 0.95],
    ] as const) {
      k.solid.box(x0 + u, g, z0 + a, x0 + v, g + 0.014, z0 + b, stone);
    }
  }
  // Things along its outer edge, every few modules
  const outer = r === -Q || r === N + Q - 1 || c === -Q || c === N + Q - 1;
  if (!outer) return;
  const along = r === -Q || r === N + Q - 1 ? c : r;
  const beat = (((along + 3) % 6) + 6) % 6;
  const corner = (r === -Q || r === N + Q - 1) && (c === -Q || c === N + Q - 1);
  if (corner) {
    potAt(k, x0 + 0.5, z0 + 0.5, g);
    return;
  }
  if (byEye(k, r, c)) {
    if (beat === 2) potAt(k, x0 + 0.5, z0 + 0.5, g);
    return;
  }
  if (beat === 0) lampAt(k, x0 + 0.5, z0 + 0.5, g);
  else if (beat === 3) {
    const alongX = r === -Q || r === N + Q - 1;
    if (alongX) benchAt(k, x0 + 0.5, z0 + 0.5, g);
    else {
      const b = { top: k.p("bench", { lit: NIGHT }), side: k.p("stoneSide") };
      k.solid.box(
        x0 + 0.4,
        g + 0.14,
        z0 + 0.18,
        x0 + 0.6,
        g + 0.2,
        z0 + 0.82,
        b,
      );
      k.solid.cbox(x0 + 0.5, z0 + 0.26, 0.16, 0.08, g, g + 0.14, b);
      k.solid.cbox(x0 + 0.5, z0 + 0.74, 0.16, 0.08, g, g + 0.14, b);
    }
  } else if (beat === 5) potAt(k, x0 + 0.5, z0 + 0.5, g);
  else if (beat === 1) {
    // A stone trough of white flowers
    const b = { top: k.p("bench", { lit: NIGHT }), side: k.p("stoneSide") };
    k.solid.box(x0 + 0.2, g, z0 + 0.2, x0 + 0.8, g + 0.18, z0 + 0.8, b);
    const white = k.p("whiteFlower", { lit: NIGHT });
    for (const [u, v] of [
      [0.35, 0.35],
      [0.65, 0.4],
      [0.45, 0.66],
    ] as const) {
      puff(
        k.leaf,
        x0 + u,
        g + 0.16,
        z0 + v,
        0.14,
        0.14,
        { top: white, side: white, low: white },
        0,
        u + v,
      );
    }
  }
};

// ------------------------------------------------------------------ the tables

const dark: SlotTable = {
  1: {
    back: [
      [houses, 4],
      [orchard, 1],
      [kitchen, 0.6],
    ],
    middle: [
      [houses, 4],
      [kitchen, 0.8],
      [orchard, 0.8],
    ],
    front: [
      [houses, 4],
      [orchard, 1],
      [kitchen, 0.6],
    ],
  },
  2: {
    back: [
      [houses, 4],
      [orchard, 1],
      [kitchen, 0.6],
    ],
    middle: [
      [houses, 4],
      [kitchen, 0.8],
      [lane, 1],
    ],
    front: [
      [houses, 4],
      [orchard, 1],
      [lane, 1],
    ],
  },
  3: {
    back: [
      [houses, 3],
      [barn, 1],
      [lane, 1.5],
    ],
    middle: [
      [houses, 3],
      [lane, 1.5],
      [barn, 0.8],
    ],
    front: [
      [houses, 3],
      [lane, 1.5],
      [orchard, 0.6],
    ],
  },
  4: {
    back: [
      [houses, 3],
      [lane, 2],
      [barn, 0.8],
    ],
    middle: [
      [houses, 3],
      [lane, 2],
      [barn, 0.6],
    ],
    front: [
      [houses, 3],
      [lane, 2],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [cobbles, 3],
      [hay, 0.6],
      [square, 0.4],
      [thatched, 0.6],
    ],
    middle: [
      [cobbles, 3],
      [market, 0.8],
      [square, 0.5],
      [thatched, 0.6],
    ],
    front: [
      [cobbles, 3],
      [square, 0.6],
      [market, 0.6],
      [hay, 0.4],
    ],
  },
  2: {
    back: [
      [cobbles, 2],
      [thatched, 1.5],
      [hay, 0.8],
      [market, 0.6],
    ],
    middle: [
      [cobbles, 2],
      [market, 1.2],
      [thatched, 1.2],
      [well, 0.5],
    ],
    front: [
      [cobbles, 2.5],
      [market, 1],
      [thatched, 1],
    ],
  },
  3: {
    back: [
      [thatched, 2],
      [cobbles, 1.5],
      [market, 1],
    ],
    middle: [
      [market, 1.5],
      [thatched, 1.5],
      [cobbles, 1.5],
      [well, 0.6],
    ],
    front: [
      [cobbles, 2],
      [thatched, 1.5],
      [market, 1.2],
    ],
  },
  4: {
    back: [
      [thatched, 2],
      [market, 1.5],
      [bigBlossom, 1],
      [cobbles, 1],
    ],
    middle: [
      [market, 2],
      [thatched, 1.5],
      [well, 0.8],
      [bigBlossom, 0.8],
    ],
    front: [
      [thatched, 1.5],
      [market, 1.5],
      [cobbles, 1.5],
    ],
  },
};

for (const zone of ["back", "middle", "front"] as const) {
  for (const area of [1, 2, 3, 4] as const) {
    light[area][zone] = light[area][zone].map(([part, w]) => [
      part === bigBlossom || part === hay ? guard(part, cobbles) : part,
      w,
    ]);
  }
}

export const village: SceneDefinition = islandScene(
  "village",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: gardenEye,
      centre: millCentre,
      timing: timingPiece,
      align: wellSquare,
      quiet: ringLane,
      groundLit: NIGHT,
      apron: (k, r, c, g) => valley.apron(k, r, c, g, theme.rim),
      lightGround: () => undefined,
      props: (k) => valley.props(k, theme),
    }),
  2.2,
  "valley",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  barn,
  cobbles,
  gardenEye,
  hay,
  houses,
  kitchen,
  lane,
  market,
  millCentre,
  NIGHT,
  orchard,
  ringLane,
  square,
  thatched,
  theme,
  timingPiece,
  well,
  wellSquare,
};
