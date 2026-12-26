import * as THREE from "three";
import {
  buildIsland,
  bush,
  darkHouse,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandScene,
  type Kit,
  lamp,
  MARGIN,
  type Part,
  paleHouse,
  type Slot,
  type SlotTable,
  stall,
  windowsOn,
} from "./island-kit";
import { townSetting } from "./island-settings";
import type { SceneDefinition } from "./types";

/**
 * A festival island on Diwali night. Its top is the code: the dark modules
 * are a deep courtyard floor with clay lamps, lanterns on posts, bronze
 * bowls of floating lamps, potted shrubs and houses under dark roofs; the
 * light modules are a pale floor with pale rangoli, pale houses, sweet
 * stalls, plates of sweets and white-painted lamps. The three finder eyes
 * are lit havelis round pale courtyards: walls with rows of lit windows
 * and strings of lights, corner towers under small domes, and a tall
 * central hall under a domed pavilion. The timing rows are lanterns and
 * low pale walls lined with lamps; the small alignment squares are rings
 * of lamps round a tiered lamp stand. Round the code a paved edge with
 * lamp posts and pots of marigolds. The square is the middle of an old
 * town on the ground (island-settings.ts, `townSetting`, dressed for the
 * festival): a street round it, bending lanes, houses of every width and
 * height with arched windows, balconies, roof terraces, water tanks and
 * now and then a domed pavilion; marigold torans over the doors, paper
 * lanterns from the balconies, lamps on the parapets, rangoli before the
 * doors, strings of lights across the street; neem trees in courtyards;
 * the town going on up the hill into the haze. Paper lanterns rise from
 * its roofs at night and fireworks burst far behind it, never over the
 * code. No figures, no places of worship,
 * no writing. The colour is the rangoli's and the houses'.
 */

export const DIWALI_IDS = ["kumkum", "peacock", "marigold"] as const;

const theme: IslandTheme = {
  base: "kumkum",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.5,
  hill: { bumps: 0.6, height: 1.4, noise: 0.5 },
  palettes: {
    kumkum: {
      lawn: [0x3a_1c_1c, 0x40_1e_1e, 0x36_1a_1a],
      lawnSide: 0x6a_34_2c,
      // The code: a deep floor, a warm pale sandstone one
      path: [0xf0_d8_b4, 0xf2_dc_ba, 0xee_d4_ae],
      pathSide: 0xd4_b0_86,
      quiet: [0xf2_dc_bc, 0xf4_e0_c2],
      moat: 0xf0_dc_c0,
      moatSide: 0xd8_bc_94,
      court: 0xf4_e2_c6,
      // The square's paved edge, and the town's streets
      rim: 0xd8_b8_92,
      rimSide: 0xb0_8a_64,
      street: [0xc8_a2_7c, 0xd0_aa_84, 0xc0_9a_76],
      lane: [0xc0_9c_78, 0xc6_a2_7e, 0xb8_94_70],
      streetSide: 0x8a_6a_4e,
      // The town's houses: limewash in old, softened colours, pale terraces
      townWalls: [
        0xe4_9a_84, 0xf4_e8_d4, 0x8a_b2_d4, 0xf0_c8_8a, 0xe8_b2_b8, 0xa6_c8_a2,
      ],
      terrace: 0xe2_c4_a2,
      coping: 0xf4_e6_d0,
      plinth: 0xb0_80_5e,
      townDome: 0xf6_ea_d8,
      townDomeSide: 0xe0_c8_a8,
      windowDark: 0x3a_26_22,
      bank: 0xc8_7a_4a,
      bankLow: 0xa8_60_3a,
      rimLeaf: 0x4f_8a_3a,
      rimLeafSide: 0x3f_74_30,
      rimLeafLow: 0x30_5e_26,
      rimFlower: [0xf0_a0_20, 0xf6_c0_30, 0xe0_70_10, 0xff_f0_c0],
      // Sandstone under it, warm lights hanging below, marigold garlands
      soil: 0x8a_4a_2a,
      earth: 0xc8_7a_4a,
      sand: 0xe0_a0_70,
      sandLow: 0xc8_8a_5a,
      rock: 0xb0_6a_4a,
      deep: 0x6a_3a_3a,
      tip: 0x3a_22_30,
      crystal: [0xff_b0_50, 0xff_7a_a8],
      vine: 0xf0_a0_20,
      vineLow: 0xe0_80_10,
      vineFlower: 0xff_f0_c0,
      stream: 0xd8_ec_f4,
      streamSide: 0xb0_d4_e2,
      // Clay lamps, bronze, lanterns
      clay: [0x4a_24_18, 0x52_2a_1c, 0x44_20_16],
      claySide: 0x9a_52_32,
      paleClay: [0xf4_ea_dc, 0xf2_e6_d6],
      paleClaySide: 0xe0_a8_7a,
      bronze: 0x3a_2a_18,
      bronzeSide: 0x9a_7a_3a,
      water: 0x16_24_3a,
      post: 0x2a_1e_1c,
      postSide: 0x4a_36_30,
      pot: 0x4a_24_18,
      potSide: 0xb0_5a_32,
      flame: 0xff_b0_40,
      window: 0xe8_a0_50,
      lantern: 0xff_9a_3a,
      // Rangoli powders on the pale floor
      powder: [0xf8_d4_dc, 0xfb_ee_c0, 0xff_ff_ff, 0xf6_dc_c8],
      powderSide: 0xe8_b0_bc,
      // Sweets on pale plates
      plate: 0xf6_f2_ea,
      plateSide: 0xd8_cc_b8,
      sweet: [0xf6_d2_7a, 0xfb_f4_e8, 0xf8_e0_a8],
      sweetSide: 0xe0_a8_4a,
      // Houses in bright limewash under dark roofs, pale ones under pale
      walls: [
        0xe8_6a_7a, 0xf0_b0_3a, 0x5a_9a_c8, 0xe0_8a_5a, 0x9a_c0_6a, 0xc8_7a_b8,
      ],
      darkRoof: [0x3a_1e_22, 0x2a_22_3a, 0x3e_24_1a, 0x22_32_30],
      darkRoofSide: [0x6a_34_3c, 0x48_3e_66, 0x6e_3e_2a, 0x3a_5a_54],
      // The havelis
      haveli: 0xd8_8a_6a,
      haveliLow: 0xb8_6a_4e,
      haveliTop: 0x3a_24_22,
      domeTop: 0x2e_1c_20,
      domeSide: 0x6a_3a_3a,
      door: 0x3a_22_18,
      // Neem trees: broad crowns in a deep green
      neemTop: [0x1a_40_20, 0x1e_46_24, 0x18_3c_1e],
      neemSide: 0x2c_64_2c,
      neemLow: 0x22_52_26,
      balloon: [
        0xe8_4a_5a, 0xf6_c0_30, 0xf0_a0_20, 0xfb_f4_e4, 0xc8_3a_6a, 0xff_d0_80,
        0x8a_3a_8a, 0xf6_e6_a8,
      ],
    },
    // Peacock blues and greens
    peacock: {
      powder: [0xd4_ec_f4, 0xd8_f0_e0, 0xff_ff_ff, 0xe4_dc_f6],
      powderSide: 0x9a_c8_d8,
      walls: [
        0x3a_8a_b8, 0x2a_9a_8a, 0x6a_5a_c8, 0xe0_b0_3a, 0x4a_aa_7a, 0x8a_c8_d8,
      ],
      darkRoof: [0x12_2a_3a, 0x1a_32_2a, 0x24_1e_3a, 0x14_34_36],
      darkRoofSide: [0x2a_4e_6a, 0x2e_5a_4a, 0x48_3e_6a, 0x2a_5e_60],
      haveli: 0x7a_a8_b8,
      haveliLow: 0x5a_8a_9a,
      haveliTop: 0x1a_28_30,
      domeTop: 0x12_24_2e,
      domeSide: 0x2a_4e_5e,
      // The town: a blue city, its lanterns in peacock colours
      townWalls: [
        0x7a_a8_d0, 0x9a_c4_e0, 0x6a_98_c4, 0xe8_ee_f0, 0x5e_8c_bc, 0xb0_d0_e8,
      ],
      terrace: 0xd4_dc_e0,
      coping: 0xee_f2_f4,
      plinth: 0x9a_a4_ac,
      townDome: 0xf0_f4_f6,
      townDomeSide: 0xcc_d8_e2,
      kandil: [0x2a_9d_8f, 0x3a_8a_d8, 0xf6_c0_30, 0x8a_6a_e0],
      neemTop: [0x16_3e_30, 0x1a_44_34, 0x14_3a_2c],
      neemSide: 0x26_62_4a,
      neemLow: 0x1e_50_3c,
      crystal: [0x8f_f3_ff, 0x8a_ff_c8],
      balloon: [
        0x2a_9a_8a, 0x3a_8a_b8, 0xf6_c0_30, 0xfb_f4_e4, 0x6a_5a_c8, 0x8a_c8_d8,
        0x4a_aa_7a, 0xf6_e6_a8,
      ],
    },
    // Marigold yellows and oranges
    marigold: {
      powder: [0xfb_ee_b8, 0xfc_e4_c0, 0xff_ff_ff, 0xf8_f0_cc],
      powderSide: 0xe8_c0_6a,
      walls: [
        0xf0_b0_3a, 0xe8_8a_2a, 0xf6_d0_5a, 0xd8_6a_3a, 0xe8_c0_7a, 0xc8_8a_4a,
      ],
      darkRoof: [0x3a_22_12, 0x2e_22_1a, 0x44_26_14, 0x2a_2a_1e],
      darkRoofSide: [0x6e_44_22, 0x5a_44_30, 0x7a_46_22, 0x4e_4e_36],
      haveli: 0xe8_b0_6a,
      haveliLow: 0xc8_8e_4e,
      haveliTop: 0x3a_26_16,
      domeTop: 0x30_20_12,
      domeSide: 0x6e_46_22,
      // The town: a golden sandstone city
      street: [0xd4_ac_74, 0xdc_b4_7e, 0xcc_a4_6c],
      lane: [0xcc_a4_6c, 0xd2_aa_72, 0xc4_9c_64],
      streetSide: 0xa8_80_50,
      townWalls: [
        0xe8_c0_7a, 0xf6_ea_d0, 0xdc_b0_6a, 0xf4_e2_b8, 0xd8_a8_62, 0xfa_f0_dc,
      ],
      terrace: 0xe6_c8_90,
      coping: 0xf6_e4_b8,
      plinth: 0xc0_94_5a,
      townDome: 0xf4_e0_b0,
      townDomeSide: 0xd8_b8_7a,
      kandil: [0xff_6a_3d, 0xe8_45_7a, 0xff_d0_5a, 0xd8_3a_3a],
      crystal: [0xff_c0_40, 0xff_e0_90],
      balloon: [
        0xf0_a0_20, 0xf6_c0_30, 0xe0_70_10, 0xfb_f4_e4, 0xd8_6a_3a, 0xff_d0_80,
        0xe8_c0_7a, 0xf6_e6_a8,
      ],
    },
  },
  rim: 3,
  setting: "town",
  shape: "square",
  vines: false,
};

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/** The havelis' windows, calmer at night than the kit's so their shapes read small. */
const CALM = [1.5, 2.6, 3] as const;

/** A flame: two crossed upright planes of glow (nothing of it seen from straight above). */
function flame(k: Kit, x: number, z: number, y: number, h: number, w: number) {
  const id = k.p("flame", { lit: [2.2, 2.8, 4.5] });
  const tip = k.p("window", { lit: [1.6, 2, 3.2] });
  const ids = [id, tip, tip, id] as const;
  const a = w / 2;
  k.glow.quad(
    [
      [x - a, y, z],
      [x - a * 0.15, y + h, z],
      [x + a * 0.15, y + h, z],
      [x + a, y, z],
    ],
    [0, 0, 1],
    ids,
  );
  k.glow.quad(
    [
      [x + a, y, z],
      [x + a * 0.15, y + h, z],
      [x - a * 0.15, y + h, z],
      [x - a, y, z],
    ],
    [0, 0, -1],
    ids,
  );
  k.glow.quad(
    [
      [x, y, z - a],
      [x, y + h, z - a * 0.15],
      [x, y + h, z + a * 0.15],
      [x, y, z + a],
    ],
    [1, 0, 0],
    ids,
  );
  k.glow.quad(
    [
      [x, y, z + a],
      [x, y + h, z + a * 0.15],
      [x, y + h, z - a * 0.15],
      [x, y, z - a],
    ],
    [-1, 0, 0],
    ids,
  );
}

/** A clay lamp, dark clay (or white-painted on a pale module), its flame lit. */
function diya(k: Kit, x: number, z: number, g: number, pale = false, size = 1) {
  const top = k.p(pale ? "paleClay" : "clay");
  const side = k.p(pale ? "paleClaySide" : "claySide");
  const w = 0.2 * size;
  k.solid.cbox(x, z, w, w * 0.8, g, g + 0.05 * size, { top, side });
  k.solid.cbox(x, z, w * 1.2, w, g + 0.05 * size, g + 0.09 * size, {
    top,
    side,
  });
  flame(k, x, z, g + 0.09 * size, 0.2 * size, 0.08 * size);
}

// ---------------------------------------------------------------- on the dark floor

const diyas: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const n = 3 + Math.floor(k.rand() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k.rand() * 0.3;
      diya(k, x + Math.cos(a) * 0.26, z + Math.sin(a) * 0.26, m.g);
    }
  });

/** A dark post with a lantern hanging from its arm. */
const lanternPost: Part = (k, s) => {
  const [x, z] = centre(s);
  const o = { top: k.p("post"), side: k.p("postSide") };
  k.solid.cbox(x - 0.18, z, 0.08, 0.08, s.g, s.g + 1.1, o);
  k.solid.box(
    x - 0.22,
    s.g + 1.05,
    z - 0.04,
    x + 0.22,
    s.g + 1.12,
    z + 0.04,
    o,
  );
  k.solid.cbox(x + 0.16, z, 0.03, 0.03, s.g + 0.86, s.g + 1.05, o);
  k.glow.cbox(x + 0.16, z, 0.2, 0.2, s.g + 0.56, s.g + 0.86, {
    top: k.p("windowTop"),
    side: k.p("lantern", { lit: [1.4, 2.2, 4] }),
    skipBottom: false,
    bottom: k.p("lantern", { lit: [1.4, 2.2, 4] }),
  });
  k.solid.cbox(x + 0.16, z, 0.26, 0.26, s.g + 0.86, s.g + 0.92, o);
};

/** A wide bronze bowl of water with lamps floating in it. */
const urli: Part = (k, s) => {
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.12;
  const top = k.p("bronze");
  const side = k.p("bronzeSide");
  k.solid.prism(x, z, s.g, s.g + 0.12, r * 0.7, 8, top, side);
  k.solid.prism(x, z, s.g + 0.12, s.g + 0.3, r, 8, top, side);
  k.solid.prism(
    x,
    z,
    s.g + 0.3,
    s.g + 0.31,
    r * 0.86,
    8,
    k.p("water"),
    k.p("water"),
  );
  const n = 3 + Math.floor(r * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    diya(
      k,
      x + Math.cos(a) * r * 0.5,
      z + Math.sin(a) * r * 0.5,
      s.g + 0.31,
      false,
      0.9,
    );
  }
};

/** A clay pot with a dark shrub. */
const potted: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    k.solid.prism(x, z, m.g, m.g + 0.32, 0.26, 8, k.p("pot"), k.p("potSide"));
    const o = {
      top: k.p("oakTop"),
      side: k.p("oakSide"),
      low: k.p("oakLow"),
      sway: [m.g, 1.4] as const,
    };
    k.leaf.cbox(x, z, 0.62, 0.62, m.g + 0.32, m.g + 0.7, o);
    k.leaf.cbox(x, z, 0.36, 0.36, m.g + 0.7, m.g + 0.86, o);
  });

/** A neem in a module: a short trunk under a broad, rounded crown of deep green clumps. */
const neemTree = (k: Kit, s: Slot, scale: number) => {
  const [x, z] = centre(s);
  const w = Math.min(s.x1 - s.x0, s.z1 - s.z0);
  k.solid.cbox(x, z, 0.12, 0.12, s.g, s.g + 0.42 * scale, {
    top: k.p("trunk"),
  });
  const o = {
    top: k.p("neemTop"),
    side: k.p("neemSide"),
    low: k.p("neemLow"),
    sway: [s.g, 1.6 * scale] as const,
  };
  const y = s.g + 0.34 * scale;
  k.leaf.cbox(x, z, 0.6 * w, 0.6 * w, y, y + 0.16 * scale, o);
  k.leaf.cbox(x, z, 0.86 * w, 0.86 * w, y + 0.1 * scale, y + 0.36 * scale, o);
  k.leaf.cbox(x, z, 0.74 * w, 0.74 * w, y + 0.36 * scale, y + 0.5 * scale, o);
  // Clumps on top, each its own height
  for (const [dx, dz, ww, hh] of [
    [-0.17, -0.15, 0.36, 0.62],
    [0.18, -0.12, 0.32, 0.58],
    [-0.12, 0.18, 0.34, 0.6],
    [0.16, 0.17, 0.3, 0.56],
    [0, 0, 0.4, 0.7],
  ] as const) {
    k.leaf.cbox(
      x + dx * w,
      z + dz * w,
      ww * w,
      ww * w,
      y + 0.4 * scale,
      y + hh * scale * k.R(0.94, 1.06),
      o,
    );
  }
};

const trees: Part = (k, s) =>
  eachModule(k, s, (m) => neemTree(k, m, k.R(1, 1.4)));

// ---------------------------------------------------------------- on the pale floor

/** A rangoli on a pale module: petals round a dot, in pale powders. */
function rangoliOn(k: Kit, m: Slot, y = m.g, h = 0.02) {
  const [x, z] = centre(m);
  const pick = Math.floor(k.rand() * 4);
  const a = k.p("powder", { pick });
  const b = k.p("powder", { pick: (pick + 1) % 4 });
  const side = k.p("powderSide");
  k.solid.cbox(x, z, 0.16, 0.16, y, y + h, { top: b, side });
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const r = i % 2 ? 0.3 : 0.24;
    k.solid.cbox(
      x + Math.cos(t) * r,
      z + Math.sin(t) * r,
      0.12,
      0.12,
      y,
      y + h,
      {
        top: i % 2 ? a : b,
        side,
      },
    );
  }
}

const rangoli: Part = (k, s) => eachModule(k, s, (m) => rangoliOn(k, m));

/** White-painted lamps on a pale module. */
const paleDiyas: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    rangoliOn(k, m);
    for (const [dx, dz] of [
      [-0.28, -0.28],
      [0.28, 0.28],
    ] as const) {
      diya(k, x + dx, z + dz, m.g + 0.02, true);
    }
  });

/** A pale plate of sweets. */
const sweets: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    k.solid.prism(
      x,
      z,
      m.g,
      m.g + 0.05,
      0.4,
      8,
      k.p("plate"),
      k.p("plateSide"),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.solid.prism(
        x + Math.cos(a) * 0.2,
        z + Math.sin(a) * 0.2,
        m.g + 0.05,
        m.g + 0.15,
        0.08,
        6,
        k.p("sweet"),
        k.p("sweetSide"),
      );
    }
    k.solid.prism(
      x,
      z,
      m.g + 0.05,
      m.g + 0.17,
      0.09,
      6,
      k.p("sweet"),
      k.p("sweetSide"),
    );
  });

// ---------------------------------------------------------------- the havelis, timing and alignment

/**
 * A haveli for a finder eye: walls round its courtyard with rows of lit
 * windows and strings of lights under the parapet, corner towers under
 * small domes, a tall central hall on the core under a domed pavilion,
 * the courtyard's floor laid with a flush pale rangoli.
 */
const haveli = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.2 : 1;
  const i = 0.07;
  const wall = {
    top: k.p("haveliTop"),
    side: k.p("haveli"),
    low: k.p("haveliLow"),
  };
  const WH = 1.5 * tall;
  const ring = (ax0: number, az0: number, ax1: number, az1: number) => {
    k.solid.box(ax0, g, az0, ax1, g + WH, az1, wall);
    windowsOn(
      k,
      ax0,
      az0,
      ax1,
      az1,
      g + 0.6 * tall,
      0.26,
      true,
      undefined,
      CALM,
    );
    lightsOn(k, ax0, az0, ax1, az1, g + WH - 0.08);
  };
  ring(x0 + i, z0 + i, x1 - i, z0 + 1 - i);
  ring(x0 + i, z1 - 1 + i, x1 - i, z1 - i);
  ring(x0 + i, z0 + 1 - i, x0 + 1 - i, z1 - 1 + i);
  ring(x1 - 1 + i, z0 + 1 - i, x1 - i, z1 - 1 + i);
  // Corner towers under small domes: round palace domes (a squat half-ball
  // in tiers, like the oven's), never a stepped spire
  const dome = (x: number, z: number, y: number, r: number, h: number) => {
    const top = k.p("domeTop");
    const side = k.p("domeSide");
    const tiers = 8;
    for (let t = 0; t < tiers; t++) {
      const a = t / tiers;
      const b = (t + 1) / tiers;
      k.solid.prism(
        x,
        z,
        y + a * h,
        y + b * h,
        Math.max(0.06, r * Math.sqrt(1 - a * a * 0.94)),
        12,
        top,
        side,
      );
    }
    k.solid.prism(
      x,
      z,
      y + h,
      y + h + 0.18 * h,
      Math.max(0.03, r * 0.06),
      6,
      top,
      side,
    );
    return y + h * 1.18;
  };
  const TH = 2.4 * tall;
  for (const [tx, tz] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ] as const) {
    k.solid.box(tx + i, g, tz + i, tx + 1 - i, g + TH, tz + 1 - i, wall);
    windowsOn(
      k,
      tx + i,
      tz + i,
      tx + 1 - i,
      tz + 1 - i,
      g + TH * 0.66,
      0.22,
      true,
      undefined,
      CALM,
    );
    lightsOn(k, tx + i, tz + i, tx + 1 - i, tz + 1 - i, g + TH - 0.08);
    dome(tx + 0.5, tz + 0.5, g + TH, 0.46, 0.55 * tall);
  }
  // The gate on the face towards the camera
  const door = { top: k.p("door"), side: k.p("door") };
  if (index === 1)
    k.solid.box(
      x0 + 3.1,
      g,
      z1 - i - 0.01,
      x0 + 3.9,
      g + 1,
      z1 - i + 0.005,
      door,
    );
  else
    k.solid.box(
      x1 - i - 0.01,
      g,
      z0 + 3.1,
      x1 - i + 0.005,
      g + 1,
      z0 + 3.9,
      door,
    );
  // The central hall
  const HH = 3.4 * tall;
  const kx0 = x0 + 2 + i;
  const kz0 = z0 + 2 + i;
  const kx1 = x0 + 5 - i;
  const kz1 = z0 + 5 - i;
  k.solid.box(kx0, g, kz0, kx1, g + HH, kz1, wall);
  for (let f = 0; f < 2; f++)
    windowsOn(
      k,
      kx0,
      kz0,
      kx1,
      kz1,
      g + 0.7 + f * 1.4 * tall,
      0.3,
      true,
      undefined,
      CALM,
    );
  lightsOn(k, kx0, kz0, kx1, kz1, g + HH - 0.1);
  // Its terrace: a parapet, four slim pillars and a dome on them
  const pillar = { top: k.p("haveliTop"), side: k.p("haveli") };
  const y = g + HH;
  for (const [px, pz] of [
    [kx0 + 0.55, kz0 + 0.55],
    [kx1 - 0.55, kz0 + 0.55],
    [kx0 + 0.55, kz1 - 0.55],
    [kx1 - 0.55, kz1 - 0.55],
  ] as const) {
    k.solid.cbox(px, pz, 0.16, 0.16, y, y + 0.9 * tall, pillar);
  }
  k.solid.box(
    kx0 + 0.3,
    y + 0.9 * tall,
    kz0 + 0.3,
    kx1 - 0.3,
    y + 1.04 * tall,
    kz1 - 0.3,
    wall,
  );
  dome(x0 + 3.5, z0 + 3.5, y + 1.04 * tall, 1.1, 1.2 * tall);
  // A rangoli laid flush in the courtyard's floor (it stays the floor from above)
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const courtCell = !(r >= 2 && r <= 4 && c >= 2 && c <= 4);
      if (!courtCell) continue;
      const m: Slot = {
        r: eye.r + r,
        c: eye.c + c,
        h: 1,
        w: 1,
        area: 1,
        dark: false,
        g,
        x0: x0 + c,
        z0: z0 + r,
        x1: x0 + c + 1,
        z1: z0 + r + 1,
        zone: "middle",
      };
      rangoliOn(k, m, g, 0.004);
    }
  }
};

/** Small lights strung under a wall's top, on its four faces. */
function lightsOn(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
) {
  const bulb = {
    top: k.p("windowTop"),
    side: k.p("lantern", { lit: [1.1, 1.6, 2.2] }),
  };
  const step = 0.25;
  for (let x = x0 + 0.12; x < x1 - 0.08; x += step) {
    const sag = 0.05 * Math.sin(((x - x0) / step) * Math.PI);
    k.glow.box(
      x - 0.03,
      y - sag - 0.06,
      z1,
      x + 0.03,
      y - sag,
      z1 + 0.02,
      bulb,
    );
    k.glow.box(
      x - 0.03,
      y - sag - 0.06,
      z0 - 0.02,
      x + 0.03,
      y - sag,
      z0,
      bulb,
    );
  }
  for (let z = z0 + 0.12; z < z1 - 0.08; z += step) {
    const sag = 0.05 * Math.sin(((z - z0) / step) * Math.PI);
    k.glow.box(
      x1,
      y - sag - 0.06,
      z - 0.03,
      x1 + 0.02,
      y - sag,
      z + 0.03,
      bulb,
    );
    k.glow.box(
      x0 - 0.02,
      y - sag - 0.06,
      z - 0.03,
      x0,
      y - sag,
      z + 0.03,
      bulb,
    );
  }
}

/** The timing rows: lanterns on dark modules, low pale walls lined with lamps on light ones. */
const lanternsAndWalls = (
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
    area: 1,
    dark,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
  if (dark) {
    lanternPost(k, m);
    return;
  }
  const o = { top: k.p("wallTop"), side: k.p("wallSide") };
  const alongX = r === 6;
  if (alongX)
    k.solid.box(
      x0 + MARGIN,
      g,
      z0 + 0.26,
      x0 + 1 - MARGIN,
      g + 0.4,
      z0 + 0.74,
      o,
    );
  else
    k.solid.box(
      x0 + 0.26,
      g,
      z0 + MARGIN,
      x0 + 0.74,
      g + 0.4,
      z0 + 1 - MARGIN,
      o,
    );
  diya(k, x0 + 0.5, z0 + 0.5, g + 0.4, true);
};

/** An alignment square: lamps on its dark ring, pale rangoli inside, a tiered lamp stand in the middle. */
const lampRing = (k: Kit, ar: number, ac: number, g: number) => {
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      const m: Slot = {
        r,
        c,
        h: 1,
        w: 1,
        area: 1,
        dark: false,
        g,
        x0,
        z0,
        x1: x0 + 1,
        z1: z0 + 1,
        zone: "middle",
      };
      const ringModule = Math.abs(r - ar) === 2 || Math.abs(c - ac) === 2;
      if (ringModule) {
        diya(k, x0 + 0.3, z0 + 0.5, g);
        diya(k, x0 + 0.7, z0 + 0.5, g);
      } else if (r === ar && c === ac) {
        const x = x0 + 0.5;
        const z = z0 + 0.5;
        const top = k.p("bronze");
        const side = k.p("bronzeSide");
        let y = g;
        for (const [rad, h] of [
          [0.4, 0.12],
          [0.12, 0.5],
          [0.32, 0.06],
          [0.1, 0.4],
          [0.24, 0.06],
          [0.08, 0.3],
          [0.16, 0.05],
        ] as const) {
          k.solid.prism(x, z, y, y + h, rad, 8, top, side);
          y += h;
          if (h < 0.1 && rad > 0.15) {
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
              flame(
                k,
                x + Math.cos(a) * rad * 0.8,
                z + Math.sin(a) * rad * 0.8,
                y,
                0.14,
                0.06,
              );
            }
          }
        }
        flame(k, x, z, y, 0.2, 0.08);
      } else {
        rangoliOn(k, m);
      }
    }
  }
};

/** The quiet zone: the pale floor, dotted with rangoli and a white lamp now and then. */
const quietFloor = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const m: Slot = {
    r,
    c,
    h: 1,
    w: 1,
    area: 1,
    dark: false,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
  const h = k.hash(r * 31 + 7, c * 17 + 3);
  if (h > 0.9) paleDiyas(k, m);
  else if (h > 0.84) sweets(k, m);
  else if (h > 0.7) rangoliOn(k, m);
};

/** The square's paved edge round the code: a lamp post here and there, pots of marigolds. */
const pavedEdge = (k: Kit, r: number, c: number, g: number) => {
  const h = k.hash(r * 7 + 5, c * 11 + 3);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  if (h > 0.93) {
    lanternPost(k, {
      r,
      c,
      h: 1,
      w: 1,
      area: 1,
      dark: true,
      g,
      x0,
      z0,
      x1: x0 + 1,
      z1: z0 + 1,
      zone: "middle",
    });
    return;
  }
  if (h > 0.84) {
    const x = x0 + 0.5;
    const z = z0 + 0.5;
    k.solid.prism(x, z, g, g + 0.3, 0.28, 8, k.p("pot"), k.p("potSide"));
    for (let i = 0; i < 5; i++) {
      const f = k.p("rimFlower");
      k.leaf.cbox(
        x + k.R(-0.16, 0.16),
        z + k.R(-0.16, 0.16),
        0.14,
        0.14,
        g + 0.28,
        g + 0.42,
        {
          top: f,
          side: f,
          low: k.p("rimLeafLow"),
          sway: [g, 0.6],
        },
      );
    }
  }
};

/**
 * Fireworks far behind the island, high in the sky: seen over it at an
 * angle, out of the frame from straight above, never over the code. Only
 * at night, only with motion.
 */
function fireworks(k: Kit) {
  const { S, R, rand } = k;
  const bursts = 5;
  const sparks = 36;
  const swarm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xff_ff_ff, fog: false }),
    bursts * sparks,
  );
  swarm.frustumCulled = false;
  const palette = [
    0xff_c0_50, 0xff_6a_8a, 0x8a_d8_ff, 0xff_f0_c0, 0xb0_ff_8a, 0xff_9a_3a,
  ];
  const list = Array.from({ length: bursts }, (_, b) => {
    // Behind the island (towards its back corner), far off and high
    const a = -Math.PI * 0.75 + R(-0.7, 0.7);
    const rad = S * R(1.35, 1.8);
    return {
      x: Math.cos(a) * rad,
      z: Math.sin(a) * rad,
      y: S * R(0.35, 0.7),
      period: R(3.2, 4.6),
      phase: b * 0.9 + rand(),
      colour: palette[b % palette.length] as number,
      dirs: Array.from({ length: sparks }, () => {
        const u = rand() * 2 - 1;
        const t = rand() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        return [s * Math.cos(t), u, s * Math.sin(t)] as const;
      }),
    };
  });
  const colour = new THREE.Color();
  for (const [b, burst] of list.entries()) {
    for (let i = 0; i < sparks; i++)
      swarm.setColorAt(
        b * sparks + i,
        colour.setHex(burst.colour).multiplyScalar(3),
      );
  }
  let night = false;
  k.onLight((light) => {
    night = light === "night";
    swarm.visible = night && k.motion;
  });
  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  k.mover({
    object: swarm,
    update: (time) => {
      for (const [b, burst] of list.entries()) {
        const life = ((time + burst.phase) % burst.period) / burst.period;
        const grow = 1 - (1 - Math.min(1, life * 1.6)) ** 3;
        const spread = (3 + S * 0.06) * grow;
        const fade = life < 0.75 ? 1 : 1 - (life - 0.75) / 0.25;
        for (const [i, [dx, dy, dz]] of burst.dirs.entries()) {
          at.set(
            burst.x + dx * spread,
            burst.y + dy * spread - life * life * 2,
            burst.z + dz * spread,
          );
          sc.setScalar(Math.max(0.001, fade));
          swarm.setMatrixAt(b * sparks + i, m.compose(at, q, sc));
        }
      }
      swarm.instanceMatrix.needsUpdate = true;
      swarm.visible = night && k.motion;
    },
  });
}

const dark: SlotTable = {
  1: {
    back: [
      [diyas, 4],
      [trees, 2],
      [bush, 1.5],
      [potted, 1.5],
    ],
    middle: [
      [diyas, 5],
      [lanternPost, 1.5],
      [potted, 1.5],
      [bush, 1],
    ],
    front: [
      [diyas, 5],
      [lanternPost, 2],
      [potted, 1.5],
    ],
  },
  2: {
    back: [
      [trees, 3],
      [darkHouse, 3],
      [diyas, 2],
    ],
    middle: [
      [darkHouse, 5],
      [diyas, 2],
      [urli, 1.5],
    ],
    front: [
      [darkHouse, 5],
      [diyas, 2],
      [urli, 1.5],
    ],
  },
  3: {
    back: [
      [darkHouse, 4],
      [trees, 2],
      [diyas, 1],
    ],
    middle: [
      [darkHouse, 5],
      [diyas, 2],
    ],
    front: [
      [darkHouse, 5],
      [diyas, 2],
    ],
  },
  4: {
    back: [
      [urli, 3],
      [darkHouse, 3],
    ],
    middle: [
      [urli, 3],
      [darkHouse, 4],
    ],
    front: [
      [urli, 3],
      [darkHouse, 4],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [rangoli, 5],
      [paleDiyas, 2],
      [sweets, 1],
      [lamp, 0.6],
    ],
    middle: [
      [rangoli, 5],
      [paleDiyas, 2],
      [sweets, 1.5],
      [lamp, 0.6],
    ],
    front: [
      [rangoli, 4],
      [paleDiyas, 2],
      [paleHouse, 1.5],
      [lamp, 1],
    ],
  },
  2: {
    back: [
      [rangoli, 3],
      [paleHouse, 2],
      [stall, 1],
    ],
    middle: [
      [rangoli, 2],
      [paleHouse, 2.5],
      [stall, 2],
    ],
    front: [
      [paleHouse, 3],
      [stall, 3],
      [rangoli, 1],
    ],
  },
  3: {
    back: [
      [paleHouse, 3],
      [rangoli, 2],
      [stall, 1],
    ],
    middle: [
      [paleHouse, 3],
      [stall, 2],
      [rangoli, 1],
    ],
    front: [
      [paleHouse, 3],
      [stall, 2],
      [rangoli, 1],
    ],
  },
  4: {
    back: [
      [paleHouse, 3],
      [rangoli, 3],
    ],
    middle: [
      [paleHouse, 3],
      [stall, 2],
      [rangoli, 2],
    ],
    front: [
      [paleHouse, 3],
      [stall, 2],
      [rangoli, 2],
    ],
  },
};

export const diwali: SceneDefinition = islandScene(
  "diwali",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: haveli,
      timing: lanternsAndWalls,
      align: lampRing,
      quiet: quietFloor,
      apron: pavedEdge,
      lightGround: () => undefined,
      props: (k) => {
        townSetting(k, {
          rim: theme.rim,
          windows: [0.6, 1.4, 2.2],
          lights: [0.9, 1.4, 2.2],
          festival: true,
        });
        fireworks(k);
      },
    }),
  2.2,
  "town",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  CALM,
  diyas,
  fireworks,
  lampRing,
  lanternPost,
  lanternsAndWalls,
  lightsOn,
  neemTree,
  paleDiyas,
  pavedEdge,
  potted,
  quietFloor,
  rangoli,
  rangoliOn,
  sweets,
  theme,
  trees,
  urli,
};
