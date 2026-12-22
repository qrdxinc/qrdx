import {
  bigBlossom,
  blossoms,
  boulder,
  buildIsland,
  bush,
  darkHouse,
  flock,
  hedge,
  type IslandTheme,
  islandScene,
  lamp,
  lawn,
  meadow,
  oak,
  oneSheep,
  paleHouse,
  pine,
  pines,
  pond,
  type SlotTable,
  smallBlossom,
  stall,
  windmill,
} from "./island-kit";
import type { SceneDefinition } from "./types";

/**
 * Three castles on a sky island. The island's top is the code: dark
 * modules are a dark lawn with pines, oaks, hedges, boulders, ponds and
 * houses under dark roofs; light modules are pale paths and meadow with
 * pale cottages, blossom trees, sheep, market stalls and a windmill or
 * two. The hill rises to the back, and each finder eye is a castle on its
 * own plateau inside a pale moat: dark walls with battlements, four
 * corner towers and a keep under a tall spire. The timing rows are walls
 * between them and the small alignment squares are hedge gardens. Under
 * the island hangs a cliff in strata with vines and glowing crystals;
 * three streams pour off its front; balloons, birds and little floating
 * rocks drift round it. The colour is the spires', the castle stone's and
 * the blossom's.
 */

export const CASTLE_IDS = ["royal", "rose", "teal"] as const;

const theme: IslandTheme = {
  base: "royal",
  crystals: true,
  depth: 1,
  flow: {
    kind: "fall",
    deep: [0.42, 0.72, 0.85],
    night: [0.12, 0.2, 0.42],
    foam: [0.98, 1, 1],
  },
  hill: { bumps: 0.9, height: 3.2, noise: 0.9 },
  palettes: {
    // Deep blue spires on navy stone, pink blossom (the approved island)
    royal: {},
    // Plum stone under deep rose spires, rose blossom
    rose: {
      castleTop: 0x34_22_2e,
      castleSide: 0x6a_4a_5c,
      castleLow: 0x52_38_48,
      spireTop: 0x3a_14_28,
      spireSide: 0x5e_1e_3e,
      bloomTop: [0xfd_ea_f1, 0xfc_e6_ee, 0xfe_ee_f4],
      bloomSide: 0xf0_9c_bc,
      bloomLow: 0xdc_7a_a2,
      darkRoof: [0x3e_1e_2c, 0x2e_22_38, 0x44_24_24, 0x2c_2a_3c],
      darkRoofSide: [0x6e_34_4c, 0x4c_3e_60, 0x70_3c_36, 0x48_48_66],
      balloon: [
        0xe0_60_8a, 0xf6_e6_d6, 0x3a_62_d0, 0xf4_c3_d2, 0xa8_3a_5e, 0xff_ce_9a,
        0x5a_82_e0, 0xfb_f6_ec,
      ],
    },
    // Slate-teal stone under deep teal spires, lilac blossom
    teal: {
      castleTop: 0x1c_30_34,
      castleSide: 0x3c_60_66,
      castleLow: 0x2e_4c_52,
      spireTop: 0x0c_2c_30,
      spireSide: 0x12_4a_4e,
      bloomTop: [0xf2_ee_fb, 0xf4_f0_fc, 0xef_ea_f9],
      bloomSide: 0xc8_b4_ec,
      bloomLow: 0xa6_8c_d8,
      darkRoof: [0x1a_36_38, 0x2c_24_3e, 0x1e_2e_3a, 0x24_3a_30],
      darkRoofSide: [0x2e_5e_60, 0x4c_3e_6a, 0x34_50_64, 0x3c_60_50],
      balloon: [
        0x2a_9a_98, 0xf0_c0_40, 0x8e_4a_d0, 0xf4_f1_ea, 0x62_c4_bc, 0xff_a2_4a,
        0xc8_b4_ec, 0xf6_e6_a8,
      ],
    },
  },
  rim: 3,
  shape: "square",
  vines: true,
};

/** Dark rectangles: a forest at the back, houses towards the front. */
const dark: SlotTable = {
  1: {
    back: [
      [pine, 6],
      [bush, 1.5],
      [boulder, 1],
      [lawn, 1.5],
    ],
    middle: [
      [pine, 4.5],
      [bush, 2.5],
      [lawn, 2],
      [boulder, 1],
    ],
    front: [
      [pine, 3],
      [bush, 2.5],
      [lawn, 2.5],
      [boulder, 1.5],
    ],
  },
  2: {
    back: [
      [pines, 5],
      [hedge, 2],
      [darkHouse, 3],
    ],
    middle: [
      [darkHouse, 7],
      [hedge, 1.5],
      [pines, 1.5],
    ],
    front: [
      [darkHouse, 7],
      [hedge, 1.5],
      [pines, 1.5],
    ],
  },
  3: {
    back: [
      [darkHouse, 6],
      [hedge, 2],
      [pines, 2],
    ],
    middle: [
      [darkHouse, 6],
      [hedge, 2],
      [pines, 2],
    ],
    front: [
      [darkHouse, 6],
      [hedge, 2],
      [pines, 2],
    ],
  },
  4: {
    back: [
      [oak, 5],
      [pond, 2],
      [darkHouse, 3],
    ],
    middle: [
      [darkHouse, 6],
      [pond, 2],
      [oak, 2],
    ],
    front: [
      [darkHouse, 6],
      [pond, 2],
      [oak, 2],
    ],
  },
};

/** Light rectangles: meadow and blossom at the back, a village at the front. */
const light: SlotTable = {
  1: {
    back: [
      [meadow, 5],
      [smallBlossom, 2],
      [oneSheep, 2],
      [paleHouse, 0.8],
      [lamp, 0.4],
    ],
    middle: [
      [meadow, 5],
      [smallBlossom, 2],
      [oneSheep, 2],
      [paleHouse, 0.8],
      [lamp, 0.4],
    ],
    front: [
      [meadow, 4],
      [paleHouse, 2.5],
      [smallBlossom, 1.5],
      [oneSheep, 1],
      [lamp, 1],
    ],
  },
  2: {
    back: [
      [paleHouse, 2.5],
      [stall, 1],
      [blossoms, 3],
      [flock, 3],
    ],
    middle: [
      [paleHouse, 2.5],
      [stall, 1],
      [blossoms, 3],
      [flock, 3],
    ],
    front: [
      [paleHouse, 5],
      [stall, 3],
      [blossoms, 1],
      [flock, 1],
    ],
  },
  3: {
    back: [
      [paleHouse, 5],
      [stall, 2],
      [blossoms, 3],
    ],
    middle: [
      [paleHouse, 5],
      [stall, 2],
      [blossoms, 3],
    ],
    front: [
      [paleHouse, 5],
      [stall, 2],
      [blossoms, 3],
    ],
  },
  4: {
    back: [
      [windmill, 3],
      [paleHouse, 3.5],
      [bigBlossom, 2.5],
      [flock, 1],
    ],
    middle: [
      [windmill, 3],
      [paleHouse, 3.5],
      [bigBlossom, 2.5],
      [flock, 1],
    ],
    front: [
      [windmill, 3],
      [paleHouse, 3.5],
      [bigBlossom, 2.5],
      [flock, 1],
    ],
  },
};

export const castle: SceneDefinition = islandScene("castle", (context) =>
  buildIsland(context, { theme, dark, light }),
);
