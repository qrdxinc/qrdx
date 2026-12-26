import * as THREE from "three";
import type { CentreSlot } from "./centre-piece";
import {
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
import { puff } from "./land-settings";
import {
  gorseBush,
  potStack,
  ROCK_RIM,
  roundSheep,
  SEA_PALETTE,
  sea,
} from "./lighthouse-sea";
import type { SceneDefinition } from "./types";
import { cottage, roof } from "./village-houses";

/**
 * The lighthouse (QR Sekai): the rocky granite end of a headland at sea
 * level (the `sea` setting), its top the code: the mainland carries on
 * behind and to the left, the open sea in front and to the right.
 *
 * - The code: dark modules are heather, gorse, granite tors with dark
 *   weathered tops, keepers' cottages under dark slate and tarred net
 *   sheds; light modules are pale shell-sand and granite flagstones with
 *   sea thrift and campion, sheep, upturned boats, pale lobster pots,
 *   washing lines and whitewashed stores under limewashed roofs.
 * - The lighthouse: one, in the middle of the code, in a square cleared
 *   for it as a logo's space is (centre-piece.ts): a striped tower on a
 *   granite plinth in its keeper's yard, with the keeper's cottage and an
 *   oil store inside a whitewashed wall. At night its lamp glows and a
 *   soft cone of light sweeps round, drawn only past the code's square.
 * - The eyes: low whitewashed yards, the wall with dark coping on the dark
 *   ring and round corner piers, the pale yard bare, a granite tor with
 *   heather on the core. From above: a dark ring, a pale ring, a dark core.
 * - The quiet zone: a path of granite flags round the top, with lamps,
 *   benches, pots and coils of rope along it.
 * - Round it (lighthouse-sea.ts): the rock's turf and boulders down into
 *   the sea, waves breaking in foam, a jetty and a slipway, sea stacks,
 *   sailboats, buoys and gulls; the mainland's cliffs, fields, hedges,
 *   coast path and cottages.
 *
 * Dark tops stay at most `TOP_DARK` light and pale ones at least
 * `TOP_PALE`; the stripes, the whitewash and the flowers on the gorse are
 * on upright faces, which have no plan.
 */

export const LIGHTHOUSE_IDS = ["classic", "teal", "sunset"] as const;

/** Pale ground a shade brighter at night, so it stays light by moonlight. */
const NIGHT = [1, 1, 1.2] as const;

const UP = [0, 1, 0] as const;

/** Towards the angled camera. */
const CAMERA = [
  Math.sin((38 * Math.PI) / 180),
  0,
  Math.cos((38 * Math.PI) / 180),
] as const;

const BASE = {
  ...SEA_PALETTE,
  // The code's ground: dark turf under the heather, pale shell-sand, granite flags
  lawn: [0x16_1e_14, 0x18_20_16, 0x14_1c_12],
  lawnSide: 0x7a_76_6c,
  path: [0xf0_e8_d6, 0xf2_ea_da, 0xee_e6_d2],
  pathSide: 0xb0_a8_98,
  quiet: [0xe6_e2_da, 0xe8_e4_dc],
  court: 0xf0_ec_e4,
  moat: 0xee_ea_e2,
  moatSide: 0xa8_a2_96,
  // The rock: sea turf on top, granite down its sides
  rim: [0x5e_96_46, 0x66_9c_4a, 0x58_8e_42],
  rimSide: 0x8a_86_7c,
  bank: 0x92_8c_80,
  bankLow: 0x7a_74_6a,
  soil: 0x80_7a_70,
  earth: 0x66_62_5a,
  // Granite: dark weathered tops, pale grey sides; pale flags
  graniteTop: [0x30_32_36, 0x36_36_3a, 0x2c_2e_32],
  graniteSide: [0x9e_9a_92, 0xa8_a4_9c, 0x92_8e_86],
  graniteLow: 0x76_72_6a,
  slab: [0xe8_e4_dc, 0xec_e8_e0, 0xe4_e0_d8],
  slabSide: 0xb4_ae_a4,
  lichen: [0xee_e6_bc, 0xf2_f0_dc, 0xe8_ec_d8],
  // Heather and gorse
  heatherTop: [0x2e_1a_2c, 0x34_1e_30, 0x28_18_28],
  heatherSide: [0x4e_2c_4a, 0x56_30_50],
  gorseTop: [0x1a_30_16, 0x1e_34_18],
  gorseSide: [0x2a_44_20, 0x30_4a_24],
  gorseFlower: [0xf6_d0_2a, 0xf0_c4_20],
  // Pale things
  thrift: [0xf4_cc_d8, 0xf2_c8_d4, 0xf6_d6_e0],
  campion: [0xfc_fa_f4, 0xf6_f4_ee],
  wool: [0xf2_f0_e8, 0xee_ea_e0, 0xf4_f0_e4],
  woolSide: 0xe2_dc_cf,
  sheepFace: 0xe6_de_ce,
  sheepLeg: 0x3a_34_2e,
  hull: [0xf4_f2_ec, 0xf0_ee_e8],
  hullPaint: [0x2e_6a_9a, 0xc0_48_3a, 0x3a_7a_5a],
  wicker: [0xee_de_b0, 0xea_d8_a8],
  wickerSide: 0xc4_a8_70,
  rope: 0xf4_ee_dc,
  float: [0xf6_d2_b0, 0xf4_e6_b8],
  sheet: [0xfc_fa_f4, 0xd8_e8_f6, 0xf6_e0_e6, 0xf6_ee_c8],
  post: 0xf0_ec_e2,
  postSide: 0x8a_7a_66,
  bench: 0xec_e8_e0,
  lampPole: 0x2e_2a_26,
  lampHead: 0xf4_ee_dc,
  // Cottages (village-houses.ts): whitewash, slate, painted doors
  walls: [0xf6_f4_ee, 0xf2_ee_e4, 0xee_ea_de, 0xf4_ee_e0, 0xf0_f0_ea],
  wallLow: 0xb8_b2_a6,
  plinth: 0x9a_96_8e,
  sill: 0xe8_e4_dc,
  door: [0x2a_5a_8a, 0x8a_2a_26, 0x2e_6a_4a],
  geranium: 0xe0_3c_3a,
  planter: 0x6a_5a_4a,
  chimney: 0xe8_e4_dc,
  chimneyTop: 0x2a_26_24,
  window: 0xf6_dc_96,
  windowTop: 0xe8_e4_dc,
  // Slate dark enough to stay dark under the blue night light
  roofTop: [0x1a_1e_26, 0x1e_22_2a, 0x18_1c_22, 0x22_24_2a],
  roofEdge: [0x6a_74_82, 0x74_7c_88, 0x62_6c_7a, 0x7a_80_8a],
  paleRoof: [0xee_ec_e6, 0xea_e8_e2],
  paleRoofEdge: 0xb0_aa_a0,
  tar: [0x24_22_20, 0x2a_26_22],
  tarSide: [0x3a_34_2e, 0x44_3c_34],
  potDark: [0x3a_2e_20, 0x34_2a_1e],
  trough: [0x2c_2e_30, 0x30_32_34],
  troughWater: 0x1a_2a_34,
  // The lighthouses: stripes (the colour picks them), dark ledges and lantern
  stripeA: 0xc8_30_2a,
  stripeB: 0xf6_f4_ee,
  towerLow: 0xd0_cc_c4,
  ledge: [0x2a_28_26, 0x2e_2c_2a],
  lanternRoof: [0x2a_22_20, 0x26_20_1e],
  lanternEdge: 0x5a_4a_40,
  lamp: 0xff_f0_c8,
  rail: 0x3a_36_32,
  wallTop: [0x2c_2c_2e, 0x30_30_32],
  wallSide: [0xf4_f2_ec, 0xee_ec_e4],
  wallBase: 0xc8_c2_b6,
} as const;

const theme: IslandTheme = {
  base: "classic",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.6,
  // A low granite dome, the eyes on its high points
  hill: { bumps: 1, height: 1.6, noise: 0.4 },
  palettes: {
    classic: { ...BASE },
    teal: {
      ...BASE,
      stripeA: 0x1e_7e_82,
      stripeB: 0xf4_f2_ec,
      door: [0x1e_6e_72, 0x2a_4a_7a, 0x8a_5a_2a],
      roofTop: [0x10_1a_1c, 0x12_1c_1e, 0x0e_18_1a, 0x14_1e_20],
      roofEdge: [0x5a_7a_80, 0x64_82_88, 0x52_72_78, 0x6a_86_8a],
      seaShallow: [0x50_c4_b4, 0x56_c8_b8],
      seaMid: [0x26_96_a2, 0x2a_9a_a6],
      lanternRoof: [0x14_22_24, 0x16_26_28],
    },
    sunset: {
      ...BASE,
      stripeA: 0xe0_6a_2c,
      stripeB: 0xf6_ea_d4,
      door: [0x8a_3a_22, 0x2a_4a_6a, 0x6a_5a_22],
      roofTop: [0x3e_1a_10, 0x36_18_0e, 0x44_1e_12, 0x30_16_0c],
      roofEdge: [0xb8_5a_34, 0xa8_52_30, 0xc0_62_3a, 0x9c_4c_2c],
      heatherTop: [0x36_18_30, 0x3a_1a_34, 0x30_16_2c],
      heatherSide: [0x58_2a_50, 0x60_2e_56],
      lanternRoof: [0x3a_1c_12, 0x34_1a_10],
      sailCloth: [0xfa_f2_e2, 0xf2_e0_c8, 0xe8_5a_3a],
    },
  },
  rim: ROCK_RIM,
  setting: "sea",
  shape: "round",
  vines: false,
};

/** Whether a module lies within the band round an eye that must stay low. */
function byEye(k: Kit, r: number, c: number) {
  return k.eyes.some(
    (e) => r > e.r - 7 && r < e.r + 13 && c > e.c - 7 && c < e.c + 13,
  );
}

/** A slate roof's paints, one of four as the colour has them. */
function slatePaint(k: Kit) {
  const pick = Math.floor(k.rand() * 4);
  return {
    top: k.p("roofTop", { pick, jit: 0.02 }),
    edge: k.p("roofEdge", { pick }),
  };
}

// ------------------------------------------------------------------ the dark parts

/** Keepers' cottages over a dark rectangle: a row of whitewashed cottages under slate, each its own. */
const cottages: Part = (k, s) => {
  const alongX = s.w >= s.h;
  const long = alongX ? s.w : s.h;
  const deep = alongX ? s.h : s.w;
  const rows = deep > 2 ? Math.ceil(deep / 2) : 1;
  const low = byEye(k, s.r, s.c);
  for (let row = 0; row < rows; row++) {
    const d0 = Math.floor((row * deep) / rows);
    const d1 = Math.floor(((row + 1) * deep) / rows);
    let i = 0;
    while (i < long) {
      const n = Math.min(long - i, k.rand() > 0.5 && long - i >= 2 ? 2 : 1);
      const [c0, c1, r0, r1] = alongX
        ? [s.c + i, s.c + i + n, s.r + d0, s.r + d1]
        : [s.c + d0, s.c + d1, s.r + i, s.r + i + n];
      cottage(k, k.X0(c0), k.Z0(r0), k.X0(c1), k.Z0(r1), s.g, {
        boxes: true,
        chimney: k.rand() > 0.3,
        hip: k.rand() > 0.75,
        roof: slatePaint(k),
        steep: k.R(0.42, 0.55),
        storeys: !low && n === 2 && k.rand() < 0.35 ? 2 : 1,
        wall: k.p("walls", { pick: Math.floor(k.rand() * 5) }),
      });
      i += n;
    }
  }
};

/** A tarred net shed: dark timber under a dark roof, its door open. */
const shed: Part = (k, s) => {
  const tar = k.p("tar", { pick: Math.floor(k.rand() * 2) });
  const side = k.p("tarSide", { pick: Math.floor(k.rand() * 2) });
  const x0 = s.x0 + 0.14;
  const x1 = s.x1 - 0.14;
  const z0 = s.z0 + 0.14;
  const z1 = s.z1 - 0.14;
  const H = 0.62;
  k.solid.box(x0, s.g, z0, x1, s.g + H, z1, { top: tar, side, low: tar });
  roof(
    k,
    s.x0 + 0.06,
    s.z0 + 0.06,
    s.x1 - 0.06,
    s.z1 - 0.06,
    s.g + H,
    0.32,
    { top: tar, edge: side },
    side,
  );
  // Dark pots stacked by its door
  const pot = { top: k.p("potDark"), side: k.p("wickerSide") };
  k.solid.cbox(x1 - 0.16, z1 - 0.02, 0.22, 0.16, s.g, s.g + 0.12, pot);
};

/** Heather: low dark purple-brown mounds. */
const heather: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const n = 3 + Math.floor(k.rand() * 3);
    for (let i = 0; i < n; i++) {
      const r = k.R(0.16, 0.26);
      const x = m.x0 + k.R(r + 0.06, 1 - r - 0.06);
      const z = m.z0 + k.R(r + 0.06, 1 - r - 0.06);
      const leaf = {
        top: k.p("heatherTop"),
        side: k.p("heatherSide"),
        low: k.p("heatherSide"),
      };
      puff(k.leaf, x, m.g, z, r, k.R(0.12, 0.26), leaf, 0, k.rand() * 3);
    }
  });

/** Gorse: a bush or two a module, dark green, yellow flowers on the sides. */
const gorse: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const two = k.rand() > 0.6;
    if (two) {
      gorseBush(k, m.x0 + 0.3, m.z0 + 0.32, m.g, 0.24);
      gorseBush(k, m.x0 + 0.68, m.z0 + 0.66, m.g, 0.26);
    } else {
      gorseBush(k, m.x0 + 0.5, m.z0 + 0.5, m.g, k.R(0.32, 0.4));
    }
  });

/** A granite tor: flat rounded slabs piled up, their weathered tops dark. */
const tor: Part = (k, s) => {
  const x = (s.x0 + s.x1) / 2;
  const z = (s.z0 + s.z1) / 2;
  const span = Math.min(s.x1 - s.x0, s.z1 - s.z0);
  const top = k.p("graniteTop", { jit: 0.03 });
  const side = k.p("graniteSide", { jit: 0.03 });
  const low = k.p("graniteLow");
  let r = span / 2 - 0.12;
  let y = s.g;
  const layers = span > 1.5 ? 4 : 2 + Math.floor(k.rand() * 2);
  // Weathered blocks, each a little off the one under it, all inside the first
  let ox = 0;
  let oz = 0;
  for (let i = 0; i < layers; i++) {
    const h = k.R(0.14, 0.24) * (span > 1.5 ? 1.3 : 1);
    const segs = 5 + Math.floor(k.rand() * 2);
    const r0 = r;
    k.solid.prism(
      x + ox,
      z + oz,
      y,
      y + h * 0.8,
      r0,
      segs,
      top,
      side,
      i === 0 ? low : side,
    );
    k.solid.prism(
      x + ox,
      z + oz,
      y + h * 0.8,
      y + h,
      r0 * 0.86,
      segs,
      top,
      side,
    );
    y += h;
    r *= k.R(0.62, 0.78);
    const slack = r0 * 0.86 - r - 0.02;
    ox += k.R(-1, 1) * Math.max(0, slack) * 0.7;
    oz += k.R(-1, 1) * Math.max(0, slack) * 0.7;
  }
  // Loose stones round a big one
  if (span > 1.5) {
    for (let i = 0; i < 3; i++) {
      const a = k.rand() * Math.PI * 2;
      const rr = k.R(0.14, 0.2);
      const out = span / 2 - rr - 0.08;
      k.solid.prism(
        x + Math.cos(a) * out,
        z + Math.sin(a) * out,
        s.g,
        s.g + rr * 0.8,
        rr,
        7,
        top,
        side,
      );
    }
  }
};

/** A dark mixed rectangle: cottages mostly, heather and a tor now and then. */
const croft: Part = (k, s) => {
  if (s.w * s.h >= 2 && k.rand() < 0.25) {
    heather(k, s);
    return;
  }
  cottages(k, s);
};

// ------------------------------------------------------------------ the pale parts

/** Granite flags on the shell-sand, lichen on some. */
const flags: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const slab = {
      top: k.p("slab", { jit: 0.02, lit: NIGHT }),
      side: k.p("slabSide"),
    };
    const split = k.rand() > 0.5;
    const pieces: [number, number, number, number][] = split
      ? [
          [0.06, 0.06, 0.48, 0.94],
          [0.52, 0.06, 0.94, 0.5],
          [0.52, 0.54, 0.94, 0.94],
        ]
      : [
          [0.06, 0.06, 0.94, 0.46],
          [0.06, 0.5, 0.5, 0.94],
          [0.54, 0.5, 0.94, 0.94],
        ];
    for (const [u0, v0, u1, v1] of pieces) {
      k.solid.box(
        m.x0 + u0,
        m.g,
        m.z0 + v0,
        m.x0 + u1,
        m.g + 0.03,
        m.z0 + v1,
        slab,
      );
    }
    if (k.rand() > 0.4) {
      const lichen = k.p("lichen", { lit: NIGHT });
      k.solid.prism(
        m.x0 + k.R(0.2, 0.8),
        m.z0 + k.R(0.2, 0.8),
        m.g + 0.03,
        m.g + 0.036,
        k.R(0.05, 0.09),
        7,
        lichen,
        lichen,
      );
    }
  });

/** Sea thrift and campion on the shell-sand. */
const thrift: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const n = 3 + Math.floor(k.rand() * 3);
    for (let i = 0; i < n; i++) {
      const r = k.R(0.09, 0.15);
      const white = k.rand() > 0.7;
      const f = k.p(white ? "campion" : "thrift", { lit: NIGHT });
      puff(
        k.leaf,
        m.x0 + k.R(r + 0.06, 1 - r - 0.06),
        m.g,
        m.z0 + k.R(r + 0.06, 1 - r - 0.06),
        r,
        k.R(0.08, 0.14),
        { top: f, side: f, low: f },
      );
    }
  });

/** Sheep grazing, one to most modules. */
const sheep: Part = (k, s) =>
  eachModule(k, s, (m) => {
    if (s.area > 1 && k.rand() > 0.6) {
      thrift(k, m);
      return;
    }
    roundSheep(k, m.x0 + k.R(0.46, 0.54), m.z0 + k.R(0.46, 0.54), m.g);
  });

/**
 * A rowing boat drawn up on chocks, the right way up: painted sides
 * (seen at an angle), and from above only its pale insides, thwarts,
 * gunwale and oars.
 */
const boat: Part = (k, s) => {
  const alongX = s.w >= s.h;
  const L = Math.max(s.x1 - s.x0, s.z1 - s.z0) - 0.34;
  const W = Math.min(0.66, Math.min(s.x1 - s.x0, s.z1 - s.z0) - 0.36);
  const cx = (s.x0 + s.x1) / 2;
  const cz = (s.z0 + s.z1) / 2;
  const at = (
    u: number,
    v: number,
    y: number,
  ): readonly [number, number, number] =>
    alongX ? [cx + u, y, cz + v] : [cx + v, y, cz + u];
  const g = s.g;
  const dir = (
    u: number,
    v: number,
    y: number,
  ): readonly [number, number, number] => (alongX ? [u, y, v] : [v, y, u]);
  const outside = k.p("hullPaint", { pick: Math.floor(k.rand() * 3) });
  const inside = k.p("hull", { lit: NIGHT });
  const wood = k.p("bench", { lit: NIGHT });
  // Chocks under the keel
  const chock = { top: k.p("postSide") };
  for (const u of [-L * 0.25, L * 0.25]) {
    const [x, , z] = at(u, 0, g);
    k.solid.cbox(
      x,
      z,
      alongX ? 0.08 : W * 0.5,
      alongX ? W * 0.5 : 0.08,
      g,
      g + 0.08,
      chock,
    );
  }
  const n = 8;
  const yb = g + 0.08;
  const yt = g + 0.36;
  // Half its width along it: full in the middle, narrow (never a point) at the stem and stern
  const half = (t: number) =>
    Math.max(
      W * 0.08,
      (W / 2) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.6,
    );
  for (let i = 0; i < n; i++) {
    const ta = i / n;
    const tb = (i + 1) / n;
    const ua = -L / 2 + L * ta;
    const ub = -L / 2 + L * tb;
    const wa = half(ta);
    const wb = half(tb);
    // The sheer rises at the ends
    const ra = yt + 0.08 * (2 * ta - 1) ** 2;
    const rb = yt + 0.08 * (2 * tb - 1) ** 2;
    for (const sgn of [-1, 1]) {
      // Outside: from the gunwale in and down to the keel, painted
      quadToward(
        k.solid,
        [
          at(ua, sgn * wa, ra),
          at(ub, sgn * wb, rb),
          at(ub, sgn * wb * 0.45, yb),
          at(ua, sgn * wa * 0.45, yb),
        ],
        dir(0, sgn, -0.3),
        [outside, outside, outside, outside],
      );
      // Inside: a little in and up, so from above it covers the outside
      quadToward(
        k.solid,
        [
          at(ua, sgn * (wa - 0.03), ra),
          at(ub, sgn * (wb - 0.03), rb),
          at(ub, sgn * Math.max(0.02, wb * 0.45 - 0.02), yb + 0.05),
          at(ua, sgn * Math.max(0.02, wa * 0.45 - 0.02), yb + 0.05),
        ],
        UP,
        [inside, inside, inside, inside],
      );
      // The gunwale's cap
      quadToward(
        k.solid,
        [
          at(ua, sgn * wa, ra + 0.005),
          at(ub, sgn * wb, rb + 0.005),
          at(ub, sgn * (wb - 0.035), rb + 0.005),
          at(ua, sgn * (wa - 0.035), ra + 0.005),
        ],
        UP,
        [wood, wood, wood, wood],
      );
    }
    // The bottom boards
    quadToward(
      k.solid,
      [
        at(ua, -Math.max(0.02, wa * 0.45 - 0.02), yb + 0.05),
        at(ub, -Math.max(0.02, wb * 0.45 - 0.02), yb + 0.05),
        at(ub, Math.max(0.02, wb * 0.45 - 0.02), yb + 0.05),
        at(ua, Math.max(0.02, wa * 0.45 - 0.02), yb + 0.05),
      ],
      UP,
      [wood, wood, wood, wood],
    );
  }
  // Transoms closing the ends (upright)
  for (const [t, toward] of [
    [0, -1],
    [1, 1],
  ] as const) {
    const u = -L / 2 + L * t;
    const w = half(t);
    const r = yt + 0.08;
    quadToward(
      k.solid,
      [at(u, -w, r), at(u, w, r), at(u, w * 0.45, yb), at(u, -w * 0.45, yb)],
      dir(toward, 0, 0),
      [outside, outside, outside, outside],
    );
  }
  // Thwarts across it, and a pair of oars along one side
  for (const u of [-L * 0.16, L * 0.14]) {
    const w = half((u + L / 2) / L) - 0.04;
    const [x, , z] = at(u, 0, yt - 0.06);
    k.solid.cbox(
      x,
      z,
      alongX ? 0.1 : w * 2,
      alongX ? w * 2 : 0.1,
      yt - 0.1,
      yt - 0.05,
      { top: wood, side: wood },
    );
  }
  const oar = alongX ? [L * 0.7, 0.04] : [0.04, L * 0.7];
  const [ox, , oz] = at(0, -W * 0.18, yt);
  k.solid.cbox(
    ox,
    oz,
    oar[0] as number,
    oar[1] as number,
    yt - 0.04,
    yt - 0.01,
    { top: wood, side: wood },
  );
};

/** Pale lobster pots and floats, a coil of rope. */
const pots: Part = (k, s) =>
  eachModule(k, s, (m) => {
    potStack(k, m.x0 + 0.4, m.z0 + 0.42, m.g);
    const f = k.p("float", { pick: Math.floor(k.rand() * 2), lit: NIGHT });
    ball(
      k.solid,
      m.x0 + 0.72,
      m.g + 0.08,
      m.z0 + 0.74,
      0.08,
      { top: f, side: f },
      { segments: 8, tiers: 4 },
    );
  });

/** A washing line between two posts, sheets hanging from it (upright, so no plan). */
const washing: Part = (k, s) => {
  flags(k, s);
  const alongX = s.w >= s.h;
  const g = s.g;
  const a0 = (alongX ? s.x0 : s.z0) + 0.2;
  const a1 = (alongX ? s.x1 : s.z1) - 0.2;
  const m = alongX ? (s.z0 + s.z1) / 2 : (s.x0 + s.x1) / 2;
  const post = { top: k.p("post", { lit: NIGHT }), side: k.p("postSide") };
  const at = (a: number, y: number): readonly [number, number, number] =>
    alongX ? [a, y, m] : [m, y, a];
  for (const a of [a0, a1]) {
    const [x, , z] = at(a, 0);
    k.solid.cbox(x, z, 0.06, 0.06, g, g + 0.9, post);
  }
  const n = Math.max(2, Math.floor((a1 - a0) / 0.42));
  for (let i = 0; i < n; i++) {
    const u0 = a0 + 0.12 + ((a1 - a0 - 0.24) * i) / n;
    const u1 = u0 + ((a1 - a0 - 0.24) / n) * 0.8;
    const sheet = k.p("sheet", { pick: Math.floor(k.rand() * 4) });
    const y1 = g + 0.86;
    const y0 = y1 - k.R(0.32, 0.46);
    const normal = alongX ? ([0, 0, 1] as const) : ([1, 0, 0] as const);
    const back = alongX ? ([0, 0, -1] as const) : ([-1, 0, 0] as const);
    k.leaf.quad(
      [at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)],
      normal,
      [sheet, sheet, sheet, sheet],
      (y) => (y1 - y) * 0.6,
    );
    k.leaf.quad(
      [at(u0, y1), at(u1, y1), at(u1, y0), at(u0, y0)],
      back,
      [sheet, sheet, sheet, sheet],
      (y) => (y1 - y) * 0.6,
    );
  }
};

/** A whitewashed store under a limewashed roof, pale from above. */
const store: Part = (k, s) => {
  if (byEye(k, s.r, s.c)) {
    flags(k, s);
    return;
  }
  cottage(k, s.x0, s.z0, s.x1, s.z1, s.g, {
    chimney: false,
    hip: k.rand() > 0.6,
    roof: { top: k.p("paleRoof", { lit: NIGHT }), edge: k.p("paleRoofEdge") },
    steep: 0.38,
    storeys: 1,
    wall: k.p("walls", { pick: Math.floor(k.rand() * 5) }),
  });
};

/** A pale stone bench. */
function benchAt(k: Kit, x: number, z: number, g: number, alongX: boolean) {
  const b = { top: k.p("bench", { lit: NIGHT }), side: k.p("slabSide") };
  const [w, d] = alongX ? [0.62, 0.2] : [0.2, 0.62];
  k.solid.cbox(x, z, w, d, g + 0.14, g + 0.2, b);
  for (const t of [-0.22, 0.22]) {
    k.solid.cbox(
      x + (alongX ? t : 0),
      z + (alongX ? 0 : t),
      alongX ? 0.08 : 0.16,
      alongX ? 0.16 : 0.08,
      g,
      g + 0.14,
      b,
    );
  }
}

/** A lamp post on a pale foot, lit at night. */
function lampAt(k: Kit, x: number, z: number, g: number) {
  k.solid.cbox(x, z, 0.14, 0.14, g, g + 0.08, {
    top: k.p("slab", { lit: NIGHT }),
    side: k.p("slabSide"),
  });
  k.solid.cbox(x, z, 0.04, 0.04, g + 0.08, g + 0.72, { top: k.p("lampPole") });
  k.glow.cbox(x, z, 0.13, 0.13, g + 0.62, g + 0.8, {
    top: k.p("lampHead", { lit: [1, 1.2, 3] }),
    side: k.p("window", { lit: [1.6, 3.2, 5] }),
  });
}

// ------------------------------------------------------------------ the eyes and the lighthouse

/**
 * A whitewashed wall round a square `n` modules across from (x0, z0), on
 * its outer ring of modules: round piers at its corners, a gateway in the
 * middle of the two sides towards the camera. Its coping is dark (an
 * eye's dark ring from above), or, given `byCode`, dark over the code's
 * dark modules and whitewashed over its light ones, module by module, so
 * from above the wall is the code it stands on.
 */
function yardWall(
  k: Kit,
  x0: number,
  z0: number,
  n: number,
  g: number,
  WH: number,
  pier: number,
  byCode = false,
) {
  const dark = k.p("wallTop");
  const pale = k.p("wallSide");
  const copingAt = (x: number, z: number) =>
    !byCode || k.isDark(Math.floor(z + k.N / 2), Math.floor(x + k.N / 2))
      ? dark
      : pale;
  const side = k.p("wallSide");
  const low = k.p("wallBase");
  /** A wall along x or z on the ring's row or column `at`, a gateway in its middle if asked. */
  const run = (alongX: boolean, at: number, gate: boolean) => {
    const base = alongX ? x0 : z0;
    const mid = base + n / 2;
    // Module by module when the coping follows the code, else one length
    const cuts = byCode
      ? Array.from({ length: n - 2 }, (_, j) => [base + 1 + j, base + 2 + j])
      : [[base + 1, base + n - 1]];
    const pieces: [number, number][] = [];
    for (const [c0, c1] of cuts as [number, number][]) {
      if (gate && c0 < mid + 0.38 && c1 > mid - 0.38) {
        if (c0 < mid - 0.38) pieces.push([c0, mid - 0.38]);
        if (c1 > mid + 0.38) pieces.push([mid + 0.38, c1]);
      } else pieces.push([c0, c1]);
    }
    for (const [s0, s1] of pieces) {
      const m = (s0 + s1) / 2;
      const coping = alongX ? copingAt(m, at + 0.5) : copingAt(at + 0.5, m);
      const wall = { top: coping, side, low };
      const lip = { top: coping, side: coping };
      if (alongX) {
        k.solid.box(s0, g, at + 0.24, s1, g + WH, at + 0.76, wall);
        // Its coping, a lip along the top
        k.solid.box(s0, g + WH, at + 0.2, s1, g + WH + 0.07, at + 0.8, lip);
      } else {
        k.solid.box(at + 0.24, g, s0, at + 0.76, g + WH, s1, wall);
        k.solid.box(at + 0.2, g + WH, s0, at + 0.8, g + WH + 0.07, s1, lip);
      }
    }
  };
  run(true, z0, false);
  run(true, z0 + n - 1, true);
  run(false, x0, false);
  run(false, x0 + n - 1, true);
  for (const [cx, cz] of [
    [x0 + 0.5, z0 + 0.5],
    [x0 + n - 0.5, z0 + 0.5],
    [x0 + 0.5, z0 + n - 0.5],
    [x0 + n - 0.5, z0 + n - 0.5],
  ] as const) {
    const coping = copingAt(cx, cz);
    k.solid.prism(cx, cz, g, g + pier, 0.4, 10, coping, side, low);
    k.solid.cone(cx, cz, g + pier, 0.44, 0.4, 10, coping);
  }
}

/**
 * An eye: a low whitewashed yard, its wall with dark coping on the dark
 * ring (low round piers at its corners), the pale yard bare, and on the
 * core a clitter of granite boulders on dark turf, their weathered tops
 * dark (heather there read lighter than rock by moonlight and cost the
 * long link its read at 160 px at night). From above: a dark ring, a pale
 * ring, a dark core. The lighthouse stands in the middle of the code.
 */
const yardEye = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  yardWall(k, x0, z0, 7, g, 0.52, 0.7);
  const top = k.p("graniteTop", { jit: 0.03 });
  const side = k.p("graniteSide", { jit: 0.03 });
  const low = k.p("graniteLow");
  // A boulder a module, a bigger one piled in the middle; each kept 0.02
  // inside the dark core, so none leans over the pale ring round it
  const inCore = (v: number, from: number, rr: number) =>
    Math.min(Math.max(v, from + 2 + rr + 0.02), from + 5 - rr - 0.02);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const middle = r === 1 && c === 1;
      const rr = middle ? 0.62 : k.R(0.48, 0.58);
      const slack = 0.6 - rr;
      const x = inCore(x0 + 2.5 + c + k.R(-slack, slack) * 0.5, x0, rr);
      const z = inCore(z0 + 2.5 + r + k.R(-slack, slack) * 0.5, z0, rr);
      const h = middle ? 0.5 : k.R(0.22, 0.42);
      const segs = 6 + Math.floor(k.rand() * 2);
      k.solid.prism(x, z, g, g + h * 0.75, rr, segs, top, side, low);
      k.solid.prism(x, z, g + h * 0.75, g + h, rr * 0.82, segs, top, side);
      if (middle) {
        const r2 = rr * 0.7;
        k.solid.prism(x, z, g + h, g + h + 0.26, r2, segs, top, side);
        k.solid.prism(
          x,
          z,
          g + h + 0.26,
          g + h + 0.34,
          r2 * 0.8,
          segs,
          top,
          side,
        );
      }
    }
  }
};

/**
 * The lighthouse, in the middle of the code, in the square cleared for it
 * as a logo's is (centre-piece.ts): a striped tower on a round granite
 * plinth in its keeper's yard, a low whitewashed wall round the square,
 * the keeper's cottage against the left wall and an oil store at the
 * back. From above the square stays the code wherever the piece leaves
 * it (the yard's turf and shell-sand, the wall's coping), so few of its
 * modules read wrong; the tower is a dark disc in a pale ring (no square
 * ring round it, so nothing there looks like an eye). Its lamp glows at
 * night and one soft beam sweeps round, drawn only past the code's square.
 */
const lighthouseCentre = (k: Kit, slot: CentreSlot) => {
  const { g, x0, z0, size: n } = slot;
  // Sized with its square: 1 for the 7-module square of a short link
  const u = n / 7;
  yardWall(k, x0, z0, n, g, 0.42 * Math.sqrt(u), 0.7 * Math.sqrt(u), true);
  const x = x0 + n / 2;
  const z = z0 + n / 2;
  // The plinth: granite, flagged on top
  const ph = 1.44 * u;
  const PH = 0.4 * Math.sqrt(u);
  k.solid.prism(
    x,
    z,
    g,
    g + PH,
    ph * 1.04,
    16,
    k.p("slab", { lit: NIGHT }),
    k.p("graniteSide"),
    k.p("graniteLow"),
  );
  // The keeper's cottage against the left wall, an oil store at the back
  const w = Math.max(1, Math.floor(x - ph - x0 - 1));
  const long = Math.max(2, Math.round(3 * u));
  const along = z0 + Math.floor((n - long) / 2);
  cottage(k, x0 + 1, along, x0 + 1 + w, along + long, g, {
    boxes: true,
    chimney: true,
    hip: false,
    roof: slatePaint(k),
    steep: 0.5,
    storeys: u > 1.4 ? 2 : 1,
    wall: k.p("walls", { pick: 0 }),
  });
  const sw = Math.max(2, Math.round(2 * u));
  const sd = Math.max(1, Math.floor(z - ph - z0 - 1));
  cottage(k, x0 + n - 1 - sw, z0 + 1, x0 + n - 1, z0 + 1 + sd, g, {
    chimney: false,
    hip: true,
    roof: { top: k.p("paleRoof", { lit: NIGHT }), edge: k.p("paleRoofEdge") },
    steep: 0.38,
    storeys: 1,
    wall: k.p("walls", { pick: 1 }),
  });
  // The tower: striped tiers, each a little narrower, their ledges dark
  const tiers = 8;
  const th = 0.86 * u;
  const ledge = k.p("ledge");
  let y = g + PH;
  let r = 1.36 * u;
  for (let i = 0; i < tiers; i++) {
    const stripe = k.p(i % 2 === 0 ? "stripeA" : "stripeB");
    k.solid.prism(
      x,
      z,
      y,
      y + th,
      r,
      16,
      ledge,
      stripe,
      i === 0 ? k.p("towerLow") : stripe,
    );
    // A small window on the side towards the camera now and then
    if (i % 3 === 1) {
      const wx = x + CAMERA[0] * (r + 0.004);
      const wz = z + CAMERA[2] * (r + 0.004);
      k.glow.cbox(wx, wz, 0.16 * u, 0.16 * u, y + th * 0.3, y + th * 0.72, {
        top: ledge,
        side: k.p("window", { lit: [1.6, 3.2, 5] }),
      });
    }
    y += th;
    r *= 0.955;
  }
  // The gallery, its railing, the lantern and its dark roof
  const gr = r + 0.3 * u;
  k.solid.prism(x, z, y, y + 0.1 * u, gr, 16, ledge, k.p("lanternEdge"));
  y += 0.1 * u;
  const posts = 16;
  const rail = k.p("rail");
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    k.solid.cbox(
      x + Math.cos(a) * (gr - 0.05),
      z + Math.sin(a) * (gr - 0.05),
      0.035 * u,
      0.035 * u,
      y,
      y + 0.3 * u,
      { top: rail },
    );
  }
  for (let i = 0; i < posts; i++) {
    const a0 = (i / posts) * Math.PI * 2;
    const a1 = ((i + 1) / posts) * Math.PI * 2;
    const rr = gr - 0.05;
    const p0 = [x + Math.cos(a0) * rr, z + Math.sin(a0) * rr] as const;
    const p1 = [x + Math.cos(a1) * rr, z + Math.sin(a1) * rr] as const;
    // The rail: a thin dark band (upright faces and a narrow dark top)
    k.solid.quad(
      [
        [p0[0], y + 0.25 * u, p0[1]],
        [p0[0], y + 0.3 * u, p0[1]],
        [p1[0], y + 0.3 * u, p1[1]],
        [p1[0], y + 0.25 * u, p1[1]],
      ],
      [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)],
      [rail, rail, rail, rail],
    );
  }
  const lr = r * 0.64;
  const LH = 0.84 * u;
  const base = 0.16 * u;
  k.solid.prism(
    x,
    z,
    y,
    y + base,
    lr + 0.05 * u,
    12,
    ledge,
    k.p("lanternEdge"),
  );
  k.glow.prism(
    x,
    z,
    y + base,
    y + base + LH,
    lr,
    12,
    k.p("lanternRoof"),
    k.p("lamp", { lit: [1.1, 1.6, 4.2] }),
  );
  // Its glazing bars
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 12;
    k.solid.cbox(
      x + Math.cos(a) * (lr + 0.01),
      z + Math.sin(a) * (lr + 0.01),
      0.04 * u,
      0.04 * u,
      y + base,
      y + base + LH,
      { top: ledge, side: k.p("lanternEdge") },
    );
  }
  const lamp = y + base + LH / 2;
  y += base + LH;
  const capTop = k.p("lanternRoof");
  k.solid.prism(
    x,
    z,
    y,
    y + 0.07 * u,
    lr + 0.14 * u,
    12,
    capTop,
    k.p("lanternEdge"),
  );
  ball(
    k.solid,
    x,
    y + 0.07 * u,
    z,
    lr + 0.07 * u,
    { top: capTop, side: capTop },
    { segments: 12, squash: 0.75, tiers: 6 },
  );
  k.solid.cone(
    x,
    z,
    y + 0.07 * u + (lr + 0.07 * u) * 0.7,
    0.09 * u,
    0.4 * u,
    8,
    capTop,
  );
  // The beam at night
  beam(k, x, lamp, z, 0);
};

/**
 * A lamp's beam, turning: a long soft cone of light from the lamp,
 * brightest along its middle and fading to nothing at its sides, at its
 * far end and where it starts, drawn only past the side of the code's
 * square it leaves by (its geometry is cut there every frame), so it
 * never lies over the code or its quiet zone. Night only.
 */
function beam(k: Kit, lx: number, ly: number, lz: number, index: number) {
  const { HALF, S } = k;
  // Past the quiet zone and a cell more
  const edge = HALF + 1.2;
  const reach = 2.2 * S;
  const spread = 0.13;
  // Rows of four triangles, each cut into at most two
  const ROWS = 6;
  const slots = ROWS * 4 * 2 * 3;
  const positions = new Float32Array(slots * 3);
  const colours = new Float32Array(slots * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  // Light occludes nothing: left out of the ambient-occlusion pass, which
  // draws every mesh with its own material (a beam in it came out dark)
  mesh.onBeforeRender = (_renderer, scene) => {
    geometry.setDrawRange(
      0,
      scene.overrideMaterial ? 0 : Number.POSITIVE_INFINITY,
    );
  };
  type P = [number, number];
  /** Keeps the part of a polygon past one side of the square (Sutherland–Hodgman). */
  const clip = (poly: P[], axis: 0 | 1, sign: number): P[] => {
    const out: P[] = [];
    const inside = (p: P) => sign * p[axis] >= edge;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i] as P;
      const b = poly[(i + 1) % poly.length] as P;
      const ia = inside(a);
      const ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (sign * edge - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  };
  const set = (time: number) => {
    const turn = (k.motion ? time * 0.42 : 0.6) + index * 2.1;
    const dx = Math.cos(turn);
    const dz = Math.sin(turn);
    // Which side of the square the beam leaves by
    const tx =
      dx === 0 ? Number.POSITIVE_INFINITY : ((dx > 0 ? HALF : -HALF) - lx) / dx;
    const tz =
      dz === 0 ? Number.POSITIVE_INFINITY : ((dz > 0 ? HALF : -HALF) - lz) / dz;
    const axis: 0 | 1 = tx < tz ? 0 : 1;
    const sign = axis === 0 ? Math.sign(dx) : Math.sign(dz);
    positions.fill(0);
    colours.fill(0);
    const corner = (p: P, j: number) => {
      const d = Math.hypot(p[0] - lx, p[1] - lz);
      // Fading out along it, across it from its middle, and in from the cut
      const along = Math.max(0, 1 - d / reach) ** 1.4;
      let off = Math.atan2(p[1] - lz, p[0] - lx) - turn;
      off = Math.atan2(Math.sin(off), Math.cos(off));
      const across = d < 1e-6 ? 1 : Math.max(0, 1 - Math.abs(off) / spread);
      const past = Math.min(1, Math.max(0, (sign * p[axis] - edge) / 2.5));
      const f = along * across * past * past * (3 - 2 * past);
      positions.set([p[0], ly - d * 0.035, p[1]], j * 3);
      colours.set([0.7 * f, 0.64 * f, 0.46 * f], j * 3);
    };
    // Rows across the cone (a side, its middle, the other side), each
    // triangle cut at the square's side
    const at = (a: number, t: number): P => [
      lx + Math.cos(a) * t,
      lz + Math.sin(a) * t,
    ];
    let j = 0;
    for (let i = 0; i < ROWS; i++) {
      const t0 = (reach * i) / ROWS;
      const t1 = (reach * (i + 1)) / ROWS;
      const l0 = at(turn - spread, t0);
      const c0 = at(turn, t0);
      const r0 = at(turn + spread, t0);
      const l1 = at(turn - spread, t1);
      const c1 = at(turn, t1);
      const r1 = at(turn + spread, t1);
      for (const tri of [
        [l0, c0, c1],
        [l0, c1, l1],
        [c0, r0, r1],
        [c0, r1, c1],
      ] as P[][]) {
        const poly = clip(tri, axis, sign);
        const first = poly[0];
        for (let n = 1; first && n + 1 < poly.length && j + 3 <= slots; n++) {
          corner(first, j++);
          corner(poly[n] as P, j++);
          corner(poly[n + 1] as P, j++);
        }
      }
    }
    // The unused corners sit on its far end, past the square (no area, no light)
    const end = at(turn, reach);
    for (; j < slots; j++) {
      positions.set([end[0], ly - reach * 0.035, end[1]], j * 3);
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  };
  set(0);
  k.onLight((light) => {
    mesh.visible = light === "night";
  });
  k.add(mesh);
  k.mover({ object: mesh, update: set });
}

// ------------------------------------------------------------------ the rest of the code

/** A timing module: heather or a small tor on a dark one, flags on a light one. */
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
  if (dark) {
    if ((r + c) % 2 === 0) heather(k, m);
    else tor(k, m);
    return;
  }
  flags(k, m);
};

/**
 * An alignment pattern: a sheepfold. A dry-stone wall with a dark coping
 * round the dark ring, pale flags and two sheep inside, a dark stone trough
 * of water in the middle.
 */
const sheepfold = (k: Kit, ar: number, ac: number, g: number) => {
  const wall = {
    top: k.p("graniteTop"),
    side: k.p("graniteSide"),
    low: k.p("graniteLow"),
  };
  const x0 = k.X0(ac - 2);
  const z0 = k.Z0(ar - 2);
  const H = 0.42;
  // The wall fills its ring of modules (a thin ring blurs away in a small code)
  const coping = { top: k.p("wallTop"), side: k.p("wallTop") };
  for (const [a0, b0, a1, b1] of [
    [0.06, 0.06, 4.94, 0.94],
    [0.06, 4.06, 4.94, 4.94],
    [0.06, 0.94, 0.94, 4.06],
    [4.06, 0.94, 4.94, 4.06],
  ] as const) {
    k.solid.box(x0 + a0, g, z0 + b0, x0 + a1, g + H, z0 + b1, wall);
    k.solid.box(
      x0 + a0,
      g + H,
      z0 + b0,
      x0 + a1,
      g + H + 0.06,
      z0 + b1,
      coping,
    );
  }
  for (let r = ar - 1; r <= ar + 1; r++) {
    for (let c = ac - 1; c <= ac + 1; c++) {
      if (r === ar && c === ac) continue;
      const m: Slot = {
        area: 1,
        c,
        dark: false,
        g,
        h: 1,
        r,
        w: 1,
        x0: k.X0(c),
        x1: k.X0(c) + 1,
        z0: k.Z0(r),
        z1: k.Z0(r) + 1,
        zone: "middle",
      };
      if ((r * 3 + c) % 4 === 0) roundSheep(k, m.x0 + 0.5, m.z0 + 0.5, g);
      else flags(k, m);
    }
  }
  const tx = k.X0(ac) + 0.5;
  const tz = k.Z0(ar) + 0.5;
  k.solid.cbox(tx, tz, 0.8, 0.5, g, g + 0.26, {
    top: k.p("trough"),
    side: k.p("graniteSide"),
  });
  k.solid.cbox(tx, tz, 0.64, 0.34, g + 0.26, g + 0.262, {
    top: k.p("troughWater"),
  });
};

/** The path round the top (the quiet zone): granite flags, lamps, benches, pots and rope along its edge. */
const ringPath = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const slab = {
    top: k.p("quiet", { jit: 0.02, lit: NIGHT }),
    side: k.p("slabSide"),
  };
  for (const [a, b] of [
    [0.05, 0.49],
    [0.51, 0.95],
  ] as const) {
    const wide = (r + c) % 3 === 0;
    if (wide) {
      k.solid.box(x0 + 0.05, g, z0 + a, x0 + 0.95, g + 0.02, z0 + b, slab);
      continue;
    }
    for (const [u, v] of [
      [0.05, 0.49],
      [0.51, 0.95],
    ] as const) {
      k.solid.box(x0 + u, g, z0 + a, x0 + v, g + 0.02, z0 + b, slab);
    }
  }
  const outer = r === -Q || r === N + Q - 1 || c === -Q || c === N + Q - 1;
  if (!outer) return;
  const alongX = r === -Q || r === N + Q - 1;
  const along = alongX ? c : r;
  const beat = (((along + 2) % 7) + 7) % 7;
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  if (byEye(k, r, c)) {
    if (beat === 3) potStack(k, x - 0.1, z, g);
    return;
  }
  if (beat === 0) lampAt(k, x, z, g);
  else if (beat === 2) benchAt(k, x, z, g, alongX);
  else if (beat === 4) potStack(k, x - 0.1, z, g);
  else if (beat === 5) {
    const f = k.p("thrift", { lit: NIGHT });
    puff(k.leaf, x, g, z, 0.16, 0.12, { top: f, side: f, low: f });
  }
};

// ------------------------------------------------------------------ the tables

const dark: SlotTable = {
  1: {
    back: [
      [heather, 2],
      [gorse, 1.4],
      [tor, 1.2],
      [cottages, 1.4],
    ],
    middle: [
      [heather, 2],
      [gorse, 1.5],
      [cottages, 1.4],
      [tor, 1],
    ],
    front: [
      [heather, 2],
      [tor, 1.4],
      [gorse, 1.4],
      [cottages, 1],
    ],
  },
  2: {
    back: [
      [cottages, 3],
      [shed, 1],
      [heather, 1.4],
      [tor, 1],
    ],
    middle: [
      [cottages, 2.6],
      [heather, 1.4],
      [gorse, 1],
      [shed, 0.8],
    ],
    front: [
      [cottages, 2],
      [tor, 1.4],
      [heather, 1.4],
      [shed, 0.6],
    ],
  },
  3: {
    back: [
      [croft, 3],
      [tor, 1.2],
      [gorse, 1],
    ],
    middle: [
      [croft, 3],
      [heather, 1.2],
      [tor, 0.8],
    ],
    front: [
      [croft, 2.4],
      [tor, 1.4],
      [gorse, 1.2],
    ],
  },
  4: {
    back: [
      [croft, 3],
      [tor, 1],
      [heather, 1],
    ],
    middle: [
      [croft, 3],
      [heather, 1],
      [gorse, 0.8],
    ],
    front: [
      [croft, 2.4],
      [tor, 1.2],
      [heather, 1],
    ],
  },
};

const light: SlotTable = {
  1: {
    back: [
      [flags, 2],
      [thrift, 2],
      [sheep, 0.9],
      [pots, 0.5],
    ],
    middle: [
      [flags, 2],
      [thrift, 1.8],
      [sheep, 1],
      [pots, 0.6],
    ],
    front: [
      [thrift, 2],
      [flags, 2],
      [sheep, 0.8],
      [pots, 0.5],
    ],
  },
  2: {
    back: [
      [flags, 1.5],
      [thrift, 1.4],
      [sheep, 1.2],
      [boat, 1],
      [washing, 0.6],
    ],
    middle: [
      [boat, 1.2],
      [flags, 1.2],
      [sheep, 1.2],
      [washing, 0.8],
      [pots, 0.8],
    ],
    front: [
      [thrift, 1.6],
      [boat, 1.2],
      [sheep, 1],
      [flags, 1],
    ],
  },
  3: {
    back: [
      [store, 1.4],
      [sheep, 1.2],
      [flags, 1],
      [washing, 0.8],
    ],
    middle: [
      [store, 1.2],
      [boat, 1],
      [sheep, 1],
      [thrift, 1],
      [washing, 0.8],
    ],
    front: [
      [thrift, 1.4],
      [boat, 1.2],
      [sheep, 1.2],
      [store, 0.8],
    ],
  },
  4: {
    back: [
      [store, 1.6],
      [sheep, 1.2],
      [washing, 0.8],
      [thrift, 1],
    ],
    middle: [
      [store, 1.4],
      [sheep, 1.2],
      [boat, 1],
      [thrift, 1],
    ],
    front: [
      [sheep, 1.4],
      [thrift, 1.4],
      [store, 1],
      [boat, 1],
    ],
  },
};

export const lighthouse: SceneDefinition = islandScene(
  "lighthouse",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: yardEye,
      centre: lighthouseCentre,
      timing: timingPiece,
      align: sheepfold,
      quiet: ringPath,
      groundLit: NIGHT,
      apron: (k, r, c, g) => sea.apron(k, r, c, g),
      lightGround: () => undefined,
      props: (k) => sea.props(k),
    }),
  2.2,
  "sea",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  theme,
  heather,
  gorse,
  tor,
  cottages,
  shed,
  croft,
  flags,
  thrift,
  sheep,
  pots,
  boat,
  washing,
  store,
  yardEye,
  lighthouseCentre,
  timingPiece,
  sheepfold,
  ringPath,
  NIGHT,
};
