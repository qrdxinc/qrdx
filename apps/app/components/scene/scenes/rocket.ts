import type { CentreSlot } from "./centre-piece";
import {
  buildIsland,
  type EyeSlot,
  eachModule,
  type Geo,
  type IslandTheme,
  islandScene,
  type Kit,
  LIT,
  MARGIN,
  type Part,
  type Slot,
  type SlotTable,
} from "./island-kit";
import { dome, face, frustum, rocketSite } from "./rocket-site";
import type { SceneDefinition } from "./types";

/**
 * A launch site on a coast, on the ground. Its top is the code. The dark
 * modules are tarmac: fuel tanks under dark caps, solar panels and arrays,
 * hangars under dark barrel roofs with their doors lit. The light modules
 * are pale concrete: white radar dishes pointing up, white pipe runs,
 * white observatory domes and bare concrete pads. The three finder eyes
 * are plain: low scorched blast walls round pale pad concrete, a dark
 * launch mount in the middle. The one landmark is in the middle of the
 * code, on a pale pad cleared as under a logo (centre-piece.ts): a rocket
 * on its launch mount, a dark nose cone, colour bands round a white body,
 * two boosters and fins, its red gantry beside it with three arms, a flame
 * trench, and a lightning mast at each back corner. The timing rows are
 * solar panels and white pipe runs; the small alignment squares are
 * landing pads, a dark lander on each. Round the site (rocket-site.ts):
 * launch gantries with blinking lights, the sea on one side, a control
 * hill with tracking dishes behind, the assembly building, and far behind
 * an empty launch pad and tower (one rocket only: the one in the middle);
 * at night the moon and a ringed planet low in the sky. Nothing that moves
 * is ever over the code. No names, logos, flags or text. The colour is the
 * rocket's (and the planet's).
 */

export const ROCKET_IDS = ["night", "mars", "nebula"] as const;

/**
 * Pale tops a quarter brighter at night; dark tops a fifth darker by day
 * and two fifths darker at night (golden hour as painted). The long link
 * reads at 160 px on every colour and light only with that much between
 * them (measured: without, the night colour by day and every colour at
 * night read only from 170 px).
 */
const NIGHT_LIFT = [1, 1, 1.25] as const;
const DARK_LIT = [0.8, 1, 0.6] as const;
/** The middle rocket's body at night: floodlit from its masts. */
const FLOODLIT = [1, 1, 1.7] as const;

const theme: IslandTheme = {
  base: "night",
  crystals: false,
  depth: 0.9,
  flow: null,
  foot: 1.2,
  hill: { bumps: 0.35, height: 0.35, noise: 0.12 },
  palettes: {
    night: {
      // The code: dark tarmac, pale concrete
      lawn: [0x1a_1c_20, 0x1c_1e_22, 0x18_1a_1e],
      lawnSide: 0x3a_3c_42,
      path: [0xfe_fd_fa, 0xfd_fc_f8],
      pathSide: 0xb8_b4_aa,
      quiet: [0xfe_fd_fa, 0xfc_fb_f6],
      moat: 0xee_ec_e6,
      moatSide: 0xa8_a4_9a,
      court: 0xfe_fd_fa,
      concrete: [0xf2_f0_ea, 0xef_ed_e6, 0xf4_f2_ec],
      joint: 0xe2_df_d6,
      padTop: [0xf6_f4_ee, 0xf4_f2_ec],
      padMark: 0xe6_e2_d8,
      // The site's apron past the quiet zone, the terraces' banks, the foot
      rim: [0x9c_9a_94, 0xa2_9f_98, 0x98_96_90],
      rimSide: 0x7c_7a_74,
      bank: 0x8a_86_80,
      bankLow: 0x6e_6a_64,
      soil: 0x6a_5e_4e,
      earth: 0x8a_7e_68,
      // The rockets: a white body, colour bands and fins, a dark nose
      body: [0xf6_f4_ee, 0xf2_f0_ea],
      bodyLow: 0xd6_d2_ca,
      band: 0xc8_32_28,
      band2: 0x24_3c_86,
      fin: 0xc8_32_28,
      nose: [0x12_16_2a, 0x14_18_2e],
      bell: 0x2a_2c_32,
      bellSide: 0x4a_4c_54,
      porthole: 0xff_e4_a8,
      mount: [0x22_24_2a, 0x24_26_2c],
      mountSide: 0x5a_5e_66,
      scorch: [0x10_11_14, 0x12_13_16],
      mast: 0xc8_c8_c4,
      // Service towers and gantries: red-orange steel, dark decks
      steel: [0xc8_4e_2a, 0xd0_56_2e],
      steelLow: 0x9a_3a_22,
      deck: [0x22_24_2a, 0x26_28_2e],
      beacon: 0xff_3a_2a,
      // Fuel tanks, solar panels, hangars
      tank: [0xee_ee_ea, 0xe6_e6_e2, 0xf2_f2_ee],
      tankLow: 0xc0_c0_bc,
      cap: [0x1c_1e_24, 0x20_22_28],
      solar: [0x14_1c_36, 0x16_20_3c, 0x12_1a_32],
      solarLine: 0x2a_36_58,
      solarEdge: 0x8a_90_9c,
      post: 0x8a_8e_96,
      roof: [0x22_26_2e, 0x26_2a_32, 0x20_24_2c],
      roofSide: 0x46_4c_58,
      hangar: [0xe8_e6_e0, 0xde_dc_d6, 0xe4_e2_da],
      hangarLow: 0xc0_be_b6,
      door: 0xff_e0_a8,
      hut: [0xd8_d4_cc, 0xe0_dc_d4],
      // Dishes, pipes, domes: white
      dish: [0xfa_fa_f6, 0xf6_f6_f2],
      dishSide: 0xc8_c8_c4,
      pipe: [0xf6_f6_f2, 0xf2_f2_ee],
      pipeSide: 0xc4_c4_c0,
      dome: [0xfa_fa_f6, 0xf6_f6_f2],
      domeLow: 0xc8_c8_c2,
      domeSeam: 0xe8_e8_e2,
      // The landers in the alignment squares
      padRing: [0x24_26_2c, 0x26_28_2e],
      lander: [0x1e_20_26, 0x22_24_2a],
      foil: [0xd8_a8_3a, 0xe0_b2_44],
      // Lamps
      lampPole: 0x2e_30_34,
      lampHead: 0xff_f6_e0,
      window: 0xff_d4_8a,
      windowTop: 0x1f_24_30,
      // Round the site (rocket-site.ts)
      scrub: [0xb4_ae_84, 0xb0_ab_80, 0xb8_b1_87, 0xae_aa_7e],
      scrubDark: [0x6a_74_42, 0x72_7c_48, 0x62_6c_3e],
      sand: [0xec_dc_b8, 0xe8_d6_b0, 0xf0_e2_c0],
      sandSide: 0xc8_b4_8c,
      wetSand: 0xc6_b2_8a,
      sea: [0x2a_76_a2, 0x2e_7c_a8],
      seaNear: [0x4a_a6_b8, 0x52_ae_be],
      seaDeep: [0x1c_56_86, 0x1e_5a_8a],
      foam: [0xf4_f8_f8, 0xe8_f2_f4],
      asphalt: [0x4a_4c_52, 0x4e_50_56, 0x46_48_4e],
      roadLine: 0xf2_f0_e6,
      gravel: [0xb8_b0_a0, 0xb0_a8_98],
      grass: [0x6e_8e_48, 0x76_96_4e, 0x66_86_42],
      grassSide: 0x58_74_3a,
      palm: [0x3e_6e_2e, 0x46_78_34],
      palmTrunk: 0x8a_70_52,
      wall: [0xf2_f0_ea, 0xe8_e6_de, 0xee_ec_e4],
      wallLow: 0xc8_c4_ba,
      glass: [0x2e_3a_4c, 0x34_42_56],
      vab: [0xe6_e4_de, 0xdc_da_d4],
      vabPanel: [0xb4_b8_c0, 0xa8_ac_b4],
      vabRoof: 0x5a_5e_66,
      sphere: [0xf2_f2_ee, 0xea_ea_e6],
      moon: [0xe8_e6_de, 0xdc_da_d2],
      moonDark: 0xb0_ae_a8,
      planet: [0x8e_aa_d6, 0xb8_cc_e8, 0x7a_94_c4],
      planetRing: [0xe8_dc_c0, 0xd8_cc_b0],
    },
    // Blue fins and nose stripe, rust bands; a Mars-brown planet, red dust on the sides
    mars: {
      band: 0xb8_56_1a,
      band2: 0x6a_32_1a,
      fin: 0x32_62_d8,
      nose: [0x2a_16_10, 0x30_1a_12],
      bodyLow: 0xd8_b4_9a,
      hangarLow: 0xc8_9a_80,
      tankLow: 0xc8_a0_88,
      rimSide: 0x9a_5a_3a,
      bankLow: 0x8a_4e_34,
      scrub: [0xc4_96_70, 0xc0_92_6c, 0xc8_9a_74, 0xbe_90_6a],
      sand: [0xe8_c0_9c, 0xe4_ba_94, 0xec_c6_a4],
      sandSide: 0xc0_8c_66,
      planet: [0xb8_64_3a, 0xd0_8a_5a, 0xa0_54_30],
      planetRing: [0xe0_c0_a0, 0xd4_b0_90],
    },
    // Orange fins, violet bands; a purple-pink planet
    nebula: {
      band: 0x7a_30_8e,
      band2: 0xd0_4a_9a,
      fin: 0xf2_7a_1e,
      nose: [0x24_14_3a, 0x28_16_40],
      planet: [0xc8_7a_d8, 0xe8_a8_d8, 0xa8_62_c0],
      planetRing: [0xf0_d0_f0, 0xe4_c0_e8],
    },
  },
  rim: 3,
  setting: "coast",
  shape: "square",
  vines: false,
};

type V3 = readonly [number, number, number];
const DEG = Math.PI / 180;

/** A pale top's paint: lifted at night. */
const pale = (k: Kit, key: string, pick?: number) =>
  k.p(
    key,
    pick === undefined ? { lit: NIGHT_LIFT } : { lit: NIGHT_LIFT, pick },
  );
/** A dark top's paint: darker at night. */
const dark = (k: Kit, key: string, pick?: number) =>
  k.p(key, pick === undefined ? { lit: DARK_LIT } : { lit: DARK_LIT, pick });

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/**
 * A fin: a plate from the body (radius `r`) out to `r + reach` at angle
 * `a`, its root from yr0 to yr1, its tip from yt0 to yt1, `t` thick; the
 * top edge in `top`, the rest in `side`.
 */
function fin(
  geo: Geo,
  x: number,
  z: number,
  a: number,
  r: number,
  reach: number,
  root: readonly [number, number],
  tip: readonly [number, number],
  t: number,
  paint: { side: number; top: number },
) {
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  const px = -uz * (t / 2);
  const pz = ux * (t / 2);
  const P = (u: number, y: number, s: number): V3 => [
    x + ux * u + px * s,
    y,
    z + uz * u + pz * s,
  ];
  const r1 = r + reach;
  // Both faces
  for (const s of [-1, 1]) {
    face(
      geo,
      [P(r, root[0], s), P(r1, tip[0], s), P(r1, tip[1], s), P(r, root[1], s)],
      paint.side,
      [px * s, 0, pz * s],
    );
  }
  // The top edge, sloping down to the tip
  face(
    geo,
    [P(r, root[1], -1), P(r, root[1], 1), P(r1, tip[1], 1), P(r1, tip[1], -1)],
    paint.top,
    [ux * (root[1] - tip[1]), reach, uz * (root[1] - tip[1])],
  );
  // The tip's edge
  face(
    geo,
    [P(r1, tip[0], -1), P(r1, tip[0], 1), P(r1, tip[1], 1), P(r1, tip[1], -1)],
    paint.side,
    [ux, 0, uz],
  );
}

// ---------------------------------------------------------------- the dark parts

/** A fuel tank: a white drum, a colour band, a dark domed cap. */
function tank(k: Kit, x: number, z: number, g: number, r: number, h: number) {
  const side = k.p("tank");
  const low = k.p("tankLow");
  const cap = dark(k, "cap");
  const band = k.p("band2");
  frustum(k.solid, x, z, g, g + h * 0.72, r, r, 10, side, { low });
  frustum(k.solid, x, z, g + h * 0.72, g + h * 0.82, r, r, 10, band);
  frustum(k.solid, x, z, g + h * 0.82, g + h, r, r, 10, side, { top: cap });
  frustum(k.solid, x, z, g + h, g + h + r * 0.35, r, r * 0.35, 10, cap, {
    top: cap,
  });
}

const fuelTank: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    tank(k, x, z, m.g, k.R(0.3, 0.36), k.R(0.7, 1.05));
  });

/**
 * Solar panels: one long panel along each row of the rectangle, tilted to
 * face the sun on the camera's side, on posts. Dark navy, a few cell
 * lines; seen from above every part of it is dark.
 */
const solarPanels: Part = (k, s) => {
  const along = s.w >= s.h;
  const rows = along ? s.h : s.w;
  const top = dark(k, "solar");
  const line = dark(k, "solarLine");
  const edge = k.p("solarEdge");
  const post = k.p("post");
  const i = MARGIN + 0.04;
  for (let row = 0; row < rows; row++) {
    // Each row: a panel across the rectangle's length, tilted towards +z (or +x)
    const a0 = (along ? s.x0 : s.z0) + i;
    const a1 = (along ? s.x1 : s.z1) - i;
    const b0 = (along ? s.z0 : s.x0) + row + i;
    const b1 = b0 + 1 - 2 * i;
    const hi = s.g + 0.5;
    const lo = s.g + 0.2;
    const P = (a: number, b: number, y: number): V3 =>
      along ? [a, y, b] : [b, y, a];
    const out: V3 = along ? [0, 1, 0.5] : [0.5, 1, 0];
    face(
      k.solid,
      [P(a0, b0, hi), P(a1, b0, hi), P(a1, b1, lo), P(a0, b1, lo)],
      top,
      out,
    );
    // Cell lines across it
    const n = Math.max(2, Math.round((a1 - a0) / 0.45));
    for (let j = 1; j < n; j++) {
      const a = a0 + ((a1 - a0) * j) / n;
      face(
        k.solid,
        [
          P(a - 0.012, b0, hi + 0.004),
          P(a + 0.012, b0, hi + 0.004),
          P(a + 0.012, b1, lo + 0.004),
          P(a - 0.012, b1, lo + 0.004),
        ],
        line,
        out,
      );
    }
    // The front edge and the back edge
    face(
      k.solid,
      [
        P(a0, b1, lo),
        P(a1, b1, lo),
        P(a1, b1, lo - 0.04),
        P(a0, b1, lo - 0.04),
      ],
      edge,
      along ? [0, 0, 1] : [1, 0, 0],
    );
    face(
      k.solid,
      [
        P(a0, b0, hi),
        P(a1, b0, hi),
        P(a1, b0, hi - 0.04),
        P(a0, b0, hi - 0.04),
      ],
      edge,
      along ? [0, 0, -1] : [-1, 0, 0],
    );
    // Posts under it
    for (const a of [a0 + 0.12, (a0 + a1) / 2, a1 - 0.12]) {
      const [px, , pz] = P(a, (b0 + b1) / 2, 0);
      k.solid.cbox(px, pz, 0.05, 0.05, s.g, s.g + 0.34, { top, side: post });
    }
  }
};

/** A hangar: pale walls under a dark barrel roof, its big doors on the camera's sides lit. */
const hangar: Part = (k, s) => {
  const along = s.w >= s.h;
  const i = MARGIN + 0.08;
  const x0 = s.x0 + i;
  const x1 = s.x1 - i;
  const z0 = s.z0 + i;
  const z1 = s.z1 - i;
  const wall = k.p("hangar");
  const low = k.p("hangarLow");
  const roof = dark(k, "roof");
  const roofSide = k.p("roofSide");
  const h = 0.62 + Math.min(s.w, s.h) * 0.12;
  const g = s.g;
  k.solid.box(x0, g, z0, x1, g + h, z1, { top: roof, side: wall, low });
  // The barrel roof over the short span, a little past the walls
  const o = MARGIN - 0.005;
  const a0 = (along ? s.z0 : s.x0) + o + 0.04;
  const a1 = (along ? s.z1 : s.x1) - o - 0.04;
  const b0 = (along ? s.x0 : s.z0) + o + 0.04;
  const b1 = (along ? s.x1 : s.z1) - o - 0.04;
  const rise = (a1 - a0) * 0.28;
  const seg = 6;
  const P = (a: number, b: number, y: number): V3 =>
    along ? [b, y, a] : [a, y, b];
  const arc = (j: number) => {
    const t = j / seg;
    return [a0 + (a1 - a0) * t, g + h + Math.sin(t * Math.PI) * rise] as const;
  };
  for (let j = 0; j < seg; j++) {
    const [p0, y0] = arc(j);
    const [p1, y1] = arc(j + 1);
    const mid = (p0 + p1) / 2 - (a0 + a1) / 2;
    face(
      k.solid,
      [P(p0, b0, y0), P(p1, b0, y1), P(p1, b1, y1), P(p0, b1, y0)],
      roof,
      along ? [0, 1, mid] : [mid, 1, 0],
    );
    // The gable ends
    for (const [b, n] of [
      [b0, -1],
      [b1, 1],
    ] as const) {
      face(
        k.solid,
        [P(p0, b, g + h), P(p1, b, g + h), P(p1, b, y1), P(p0, b, y0)],
        wall,
        along ? [n, 0, 0] : [0, 0, n],
      );
    }
  }
  // Eaves under the roof's edge
  k.solid.box(
    along ? b0 : a0,
    g + h - 0.05,
    along ? a0 : b0,
    along ? b1 : a1,
    g + h,
    along ? a1 : b1,
    { top: roof, side: roofSide },
  );
  // Big doors on the long side facing the camera, and on its gable end facing it
  const door = k.p("door", { lit: [0.32, 0.5, 1.6] });
  const dh = h * 0.78;
  if (along) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.4));
    for (let j = 0; j < n; j++) {
      const c = x0 + ((j + 0.5) * (x1 - x0)) / n;
      face(
        k.glow,
        [
          [c - 0.32, g, z1 + 0.012],
          [c + 0.32, g, z1 + 0.012],
          [c + 0.32, g + dh, z1 + 0.012],
          [c - 0.32, g + dh, z1 + 0.012],
        ],
        door,
        [0, 0, 1],
      );
    }
    face(
      k.glow,
      [
        [x1 + 0.012, g, (z0 + z1) / 2 - 0.3],
        [x1 + 0.012, g, (z0 + z1) / 2 + 0.3],
        [x1 + 0.012, g + dh, (z0 + z1) / 2 + 0.3],
        [x1 + 0.012, g + dh, (z0 + z1) / 2 - 0.3],
      ],
      door,
      [1, 0, 0],
    );
  } else {
    const n = Math.max(1, Math.round((z1 - z0) / 1.4));
    for (let j = 0; j < n; j++) {
      const c = z0 + ((j + 0.5) * (z1 - z0)) / n;
      face(
        k.glow,
        [
          [x1 + 0.012, g, c - 0.32],
          [x1 + 0.012, g, c + 0.32],
          [x1 + 0.012, g + dh, c + 0.32],
          [x1 + 0.012, g + dh, c - 0.32],
        ],
        door,
        [1, 0, 0],
      );
    }
    face(
      k.glow,
      [
        [(x0 + x1) / 2 - 0.3, g, z1 + 0.012],
        [(x0 + x1) / 2 + 0.3, g, z1 + 0.012],
        [(x0 + x1) / 2 + 0.3, g + dh, z1 + 0.012],
        [(x0 + x1) / 2 - 0.3, g + dh, z1 + 0.012],
      ],
      door,
      [0, 0, 1],
    );
  }
};

/** A low utility hut with a dark flat roof and a lit window. */
const hut: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const w = k.R(0.55, 0.75);
    const d = k.R(0.5, 0.7);
    const h = k.R(0.32, 0.42);
    k.solid.cbox(x, z, w, d, m.g, m.g + h, {
      top: dark(k, "roof"),
      side: k.p("hut"),
      low: k.p("hangarLow"),
    });
    k.glow.box(
      x - 0.1,
      m.g + h * 0.45,
      z + d / 2,
      x + 0.1,
      m.g + h * 0.75,
      z + d / 2 + 0.01,
      {
        top: dark(k, "roof"),
        side: k.p("window", { lit: LIT.window }),
      },
    );
  });

/** A row of fuel tanks, or a tank by a hut. */
const tanksOrHut: Part = (k, s) =>
  eachModule(k, s, (m) => (k.rand() < 0.75 ? fuelTank(k, m) : hut(k, m)));

// ---------------------------------------------------------------- the light parts

/** The pale ground of a light rectangle: concrete slabs, lifted at night. */
function slab(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  g: number,
  key = "concrete",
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

/** A white radar dish pointing up on a short pedestal, its feed on a mast over it. */
function radarDish(k: Kit, x: number, z: number, g: number, r: number) {
  const top = pale(k, "dish");
  const side = k.p("dishSide");
  frustum(k.solid, x, z, g, g + r * 0.55, r * 0.3, r * 0.22, 8, side, {
    top: side,
  });
  const y0 = g + r * 0.55;
  const y1 = y0 + r * 0.45;
  frustum(k.solid, x, z, y0, y1, r * 0.25, r, 12, top, { inward: true });
  frustum(k.solid, x, z, y0 - 0.02, y1 - 0.02, r * 0.25, r, 12, side);
  frustum(k.solid, x, z, y0, y0 + 0.002, 0.001, r * 0.25, 12, top, { top });
  k.solid.cbox(x, z, 0.04, 0.04, y0, y1 + r * 0.55, { top, side });
  k.solid.cbox(x, z, r * 0.22, r * 0.22, y1 + r * 0.5, y1 + r * 0.62, {
    top,
    side,
  });
}

const dishes: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    radarDish(k, x, z, m.g, k.R(0.36, 0.42));
  });

/** White pipe runs along the rectangle on low supports. */
function pipeRun(
  k: Kit,
  s: Slot,
  along: boolean,
  count = 2 + Math.floor(k.rand() * 2),
) {
  const top = pale(k, "pipe");
  const side = k.p("pipeSide");
  const i = MARGIN + 0.02;
  const a0 = (along ? s.x0 : s.z0) + i;
  const a1 = (along ? s.x1 : s.z1) - i;
  const b0 = (along ? s.z0 : s.x0) + 0.25;
  const b1 = (along ? s.z1 : s.x1) - 0.25;
  const across = along ? s.h : s.w;
  const n = count * across;
  const y = s.g + 0.16;
  for (let j = 0; j < n; j++) {
    const b = n === 1 ? (b0 + b1) / 2 : b0 + ((b1 - b0) * j) / (n - 1);
    const r = 0.06;
    if (along) k.solid.box(a0, y, b - r, a1, y + 2 * r, b + r, { top, side });
    else k.solid.box(b - r, y, a0, b + r, y + 2 * r, a1, { top, side });
  }
  // Supports across them
  const len = a1 - a0;
  const m = Math.max(2, Math.round(len / 0.9) + 1);
  for (let j = 0; j < m; j++) {
    const a = a0 + 0.04 + ((len - 0.08) * j) / (m - 1);
    if (along)
      k.solid.box(a - 0.03, s.g, b0 - 0.1, a + 0.03, y, b1 + 0.1, {
        top,
        side,
      });
    else
      k.solid.box(b0 - 0.1, s.g, a - 0.03, b1 + 0.1, y, a + 0.03, {
        top,
        side,
      });
  }
}

const pipes: Part = (k, s) => pipeRun(k, s, s.w >= s.h);

/** A white observatory dome on a drum. */
function observatory(k: Kit, x: number, z: number, g: number, r: number) {
  const top = pale(k, "dome");
  const low = k.p("domeLow");
  frustum(k.solid, x, z, g, g + r * 0.55, r, r, 14, top, { low });
  dome(k.solid, x, z, g + r * 0.55, r, 14, 3, { top }, 40 * DEG);
}

const domes: Part = (k, s) => {
  if (s.area >= 4) {
    const [x, z] = centre(s);
    const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - MARGIN - 0.12;
    observatory(k, x, z, s.g, r);
    return;
  }
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    observatory(k, x, z, m.g, 0.36);
  });
};

/** A bare concrete pad: a slab a little proud of the ground, pale ring marks, white bollards at its corners. */
const concretePad: Part = (k, s) => {
  const top = pale(k, "padTop");
  const side = k.p("pathSide");
  const i = MARGIN + 0.04;
  k.solid.box(s.x0 + i, s.g, s.z0 + i, s.x1 - i, s.g + 0.05, s.z1 - i, {
    top,
    side,
  });
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.3;
  const mark = pale(k, "padMark");
  for (let j = 0; j < 16; j++) {
    const a0 = (j / 16) * Math.PI * 2;
    const a1 = ((j + 0.6) / 16) * Math.PI * 2;
    const y = s.g + 0.054;
    face(
      k.solid,
      [
        [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r],
        [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r],
        [x + Math.cos(a1) * (r - 0.07), y, z + Math.sin(a1) * (r - 0.07)],
        [x + Math.cos(a0) * (r - 0.07), y, z + Math.sin(a0) * (r - 0.07)],
      ],
      mark,
      [0, 1, 0],
    );
  }
  const post = pale(k, "pipe");
  for (const [bx, bz] of [
    [s.x0 + i + 0.1, s.z0 + i + 0.1],
    [s.x1 - i - 0.1, s.z0 + i + 0.1],
    [s.x0 + i + 0.1, s.z1 - i - 0.1],
    [s.x1 - i - 0.1, s.z1 - i - 0.1],
  ] as const) {
    k.solid.cbox(bx, bz, 0.08, 0.08, s.g, s.g + 0.22, {
      top: post,
      side: k.p("pipeSide"),
    });
  }
};

const open: Part = () => undefined;

// ---------------------------------------------------------------- the eyes

/** The pad's court: bare pale concrete, laid flat (nothing may stand on it). */
function padCourt(k: Kit, eye: EyeSlot) {
  const { g, x0, z0 } = eye;
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (!core) slab(k, x0 + c, z0 + r, x0 + c + 1, z0 + r + 1, g, "padTop");
    }
  }
}

/** A lightning mast: a slim pole, a dark cap and a spike. */
function mast(k: Kit, x: number, z: number, g: number, h: number, w = 1) {
  const cap = dark(k, "deck");
  k.solid.cbox(x, z, 0.09 * w, 0.09 * w, g, g + h, {
    top: cap,
    side: k.p("mast"),
  });
  k.solid.cbox(x, z, 0.26 * w, 0.26 * w, g + h, g + h + 0.08 * w, {
    top: cap,
    side: k.p("steel"),
  });
  k.solid.cbox(x, z, 0.03 * w, 0.03 * w, g + h + 0.08 * w, g + h + 0.5 * w, {
    top: cap,
    side: k.p("mast"),
  });
}

/**
 * The gantry: a red lattice on four legs, girders every storey, X braces
 * on the two faces the camera sees, a dark deck on top with a short jib
 * and a red light.
 */
function gantry(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  g: number,
  h: number,
  storey: number,
) {
  const steel = k.p("steel");
  const low = k.p("steelLow");
  const deck = dark(k, "deck");
  const o = { top: deck, side: steel, low };
  const t = (x1 - x0) * 0.08;
  for (const [x, z] of [
    [x0, z0],
    [x1 - t, z0],
    [x0, z1 - t],
    [x1 - t, z1 - t],
  ] as const) {
    k.solid.box(x, g, z, x + t, g + h, z + t, o);
  }
  const gt = t * 0.7;
  for (let y = g + storey; y < g + h - 0.1; y += storey) {
    k.solid.box(x0, y, z0, x1, y + gt, z0 + gt, o);
    k.solid.box(x0, y, z1 - gt, x1, y + gt, z1, o);
    k.solid.box(x0, y, z0, x0 + gt, y + gt, z1, o);
    k.solid.box(x1 - gt, y, z0, x1, y + gt, z1, o);
    // X braces on the +x and +z faces
    for (const [ax, az, bx, bz, n] of [
      [x0, z1, x1, z1, [0, 0, 1]],
      [x1, z0, x1, z1, [1, 0, 0]],
    ] as const) {
      const ya = y - storey + gt;
      const yb = y;
      const w = gt * 0.7;
      face(
        k.solid,
        [
          [ax, ya, az],
          [ax, ya + w, az],
          [bx, yb + w, bz],
          [bx, yb, bz],
        ],
        steel,
        n,
      );
      face(
        k.solid,
        [
          [ax, yb, az],
          [ax, yb + w, az],
          [bx, ya + w, bz],
          [bx, ya, bz],
        ],
        steel,
        n,
      );
    }
  }
  // The deck, a jib across it and a red light
  const w = x1 - x0;
  k.solid.box(x0 - gt, g + h, z0 - gt, x1 + gt, g + h + gt * 1.4, z1 + gt, o);
  k.solid.box(
    x0 - w * 0.45,
    g + h + gt * 1.4,
    (z0 + z1) / 2 - gt * 0.6,
    x1 + w * 0.45,
    g + h + gt * 2.6,
    (z0 + z1) / 2 + gt * 0.6,
    o,
  );
  k.glow.cbox(
    (x0 + x1) / 2,
    (z0 + z1) / 2,
    gt * 1.6,
    gt * 1.6,
    g + h + gt * 2.6,
    g + h + gt * 4.4,
    { top: deck, side: k.p("beacon", { lit: [0.8, 1, 2.4] }) },
  );
}

/**
 * The rocket on its pad, standing from `y` (its engines' feet), `R`
 * round and `H` tall to its nose's foot: a white core in colour bands
 * under a dark nose, two boosters at its sides (across the view) under
 * dark nose cones, four small fins at its foot, lit portholes high up.
 */
function padRocket(
  k: Kit,
  x: number,
  z: number,
  y: number,
  R: number,
  H: number,
) {
  // Floodlit at night
  const body = k.p("body", { lit: FLOODLIT });
  const low = k.p("bodyLow", { lit: FLOODLIT });
  const band = k.p("band", { lit: FLOODLIT });
  const band2 = k.p("band2", { lit: FLOODLIT });
  const nose = dark(k, "nose");
  const bell = dark(k, "bell");
  const bellSide = k.p("bellSide");
  const seg = 16;
  const yb = y + R * 0.5;
  // The engines' bells, under the core and the boosters
  frustum(k.solid, x, z, y, yb, R * 0.78, R * 0.5, 12, bell, {
    low: bellSide,
  });
  // The core, bottom to top: a dark skirt, white, bands, white, a band, white
  const rows: readonly [number, number, number][] = [
    [0, 0.05, band2],
    [0.05, 0.46, body],
    [0.46, 0.5, band],
    [0.5, 0.56, band2],
    [0.56, 0.86, body],
    [0.86, 0.89, band],
    [0.89, 1, body],
  ];
  for (const [a, b, id] of rows) {
    frustum(k.solid, x, z, yb + a * H, yb + b * H, R, R, seg, id, {
      low: a === 0.05 ? low : id,
    });
  }
  k.solid.cone(x, z, yb + H, R * 1.001, R * 2.4, seg, nose, nose);
  // The boosters
  for (const s of [-1, 1]) {
    const bx = x + s * R * 1.48;
    const br = R * 0.48;
    const bh = H * 0.52;
    frustum(k.solid, bx, z, y, yb, br * 0.8, br * 0.5, 10, bell, {
      low: bellSide,
    });
    frustum(k.solid, bx, z, yb, yb + bh, br, br, 12, body, { low });
    frustum(
      k.solid,
      bx,
      z,
      yb + bh * 0.82,
      yb + bh * 0.88,
      br * 1.01,
      br * 1.01,
      12,
      band,
    );
    k.solid.cone(bx, z, yb + bh, br * 1.001, br * 2, 12, nose, nose);
    // Struts to the core
    k.solid.box(
      Math.min(x, bx) + R * 0.4,
      yb + bh * 0.2,
      z - R * 0.06,
      Math.max(x, bx) - R * 0.4,
      yb + bh * 0.24,
      z + R * 0.06,
      { top: body, side: low },
    );
  }
  // Fins at the foot, on the free sides (towards and away from the view)
  const finPaint = { side: k.p("fin"), top: nose };
  for (const a of [90 * DEG, 270 * DEG]) {
    fin(
      k.solid,
      x,
      z,
      a,
      R - 0.02,
      R * 0.75,
      [yb, yb + H * 0.16],
      [y + R * 0.1, yb + H * 0.04],
      R * 0.12,
      finPaint,
    );
  }
  // Two portholes towards the camera, lit at night
  const port = k.p("porthole", { lit: [0.6, 0.9, 2] });
  for (const da of [-0.32, 0.32]) {
    const a = 52 * DEG + da;
    const px = x + Math.cos(a) * (R + 0.01);
    const pz = z + Math.sin(a) * (R + 0.01);
    const t = R * 0.13;
    const tx = -Math.sin(a) * t;
    const tz = Math.cos(a) * t;
    const py = yb + 0.8 * H;
    face(
      k.glow,
      [
        [px - tx, py - t, pz - tz],
        [px + tx, py - t, pz + tz],
        [px + tx, py + t, pz + tz],
        [px - tx, py + t, pz - tz],
      ],
      port,
      [Math.cos(a), 0, Math.sin(a)],
    );
  }
}

/**
 * The middle of the code: the one rocket on its pad, on a pale terrace of
 * pad concrete cleared as a logo's modules are (centre-piece.ts). The
 * terrace's outer ring stays bare; inside it a dark launch mount, the
 * flame trench running out towards the sea, the rocket, its gantry beside
 * it (behind, away from the view) with arms to the rocket, and two
 * lightning masts at the back corners.
 */
const launchPad = (k: Kit, area: CentreSlot) => {
  const { g, size: side, x0, z0 } = area;
  const x1 = x0 + side;
  const z1 = z0 + side;
  // u: the inner square's size over a short link's (5 modules)
  const u = (side - 2) / 5;
  const cx = x0 + side / 2;
  const cz = z0 + side / 2;
  const i = MARGIN + 0.01;
  const gp = g + 0.12;
  k.solid.box(x0 + i, g, z0 + i, x1 - i, gp, z1 - i, {
    top: pale(k, "padTop"),
    side: k.p("joint"),
  });
  // Joints between the pad's slabs, pale, on the inner square only
  const joint = pale(k, "joint");
  for (let j = 1; j < side - 1; j++) {
    for (const along of ["x", "z"] as const) {
      const at = (along === "x" ? z0 : x0) + j + 0.5;
      const a = along === "x" ? x0 + 1.05 : z0 + 1.05;
      const b = along === "x" ? x1 - 1.05 : z1 - 1.05;
      if (along === "x")
        k.solid.quad(
          [
            [a, gp + 0.003, at - 0.015],
            [a, gp + 0.003, at + 0.015],
            [b, gp + 0.003, at + 0.015],
            [b, gp + 0.003, at - 0.015],
          ],
          [0, 1, 0],
          [joint, joint, joint, joint],
        );
      else
        k.solid.quad(
          [
            [at - 0.015, gp + 0.003, a],
            [at - 0.015, gp + 0.003, b],
            [at + 0.015, gp + 0.003, b],
            [at + 0.015, gp + 0.003, a],
          ],
          [0, 1, 0],
          [joint, joint, joint, joint],
        );
    }
  }
  // The flame trench, out towards the sea (−x): a dark channel from the
  // mount to the terrace's ring, scorched wider where it leaves the mount
  const soot = dark(k, "scorch");
  const flat = (xa: number, xb: number, za: number, zb: number, y: number) =>
    k.solid.quad(
      [
        [xa, y, za],
        [xa, y, zb],
        [xb, y, zb],
        [xb, y, za],
      ],
      [0, 1, 0],
      [soot, soot, soot, soot],
    );
  flat(x0 + 1.12, cx, cz - 0.4 * u, cz + 0.4 * u, gp + 0.006);
  flat(cx - 1.75 * u, cx, cz - 0.62 * u, cz + 0.62 * u, gp + 0.005);
  // The mount: a dark launch table, the trench's grate dark in its top
  const m = 2.4 * u;
  const mh = 0.5 * u;
  k.solid.cbox(cx, cz, m, m, gp, gp + mh, {
    top: dark(k, "mount"),
    side: k.p("mountSide"),
  });
  // The rocket
  // Tall enough on a short link to stand over everything at card size
  const R = 0.46 * u;
  const H = Math.max(8, 6.6 * u);
  padRocket(k, cx, cz, gp + mh, R, H);
  // The gantry behind it (−z), its arms reaching to the rocket
  const gw = 1.05 * u;
  const gz1 = cz - m / 2 - 0.12 * u;
  const gz0 = gz1 - gw;
  const top = gp + mh + R * 0.5 + H;
  gantry(
    k,
    cx - gw / 2,
    gz0,
    cx + gw / 2,
    gz1,
    gp,
    top - gp - 0.3 * u,
    0.5 * u,
  );
  const arm = {
    top: dark(k, "deck"),
    side: k.p("steel"),
    low: k.p("steelLow"),
  };
  for (const f of [0.38, 0.72, 0.93]) {
    const y = gp + mh + R * 0.5 + H * f;
    k.solid.box(
      cx - 0.14 * u,
      y,
      gz1,
      cx + 0.14 * u,
      y + 0.12 * u,
      cz - R * 0.9,
      arm,
    );
  }
  // Two lightning masts at the back corners, floodlights on them
  const lamp = {
    top: dark(k, "deck"),
    side: k.p("lampHead", { lit: LIT.lamp }),
  };
  for (const s of [-1, 1]) {
    const mx = cx + s * 2.05 * u;
    const mz = cz - 2.05 * u;
    mast(k, mx, mz, gp, top - gp + 0.4 * u, u);
    k.glow.cbox(
      mx,
      mz,
      0.2 * u,
      0.2 * u,
      gp + H * 0.45,
      gp + H * 0.45 + 0.14 * u,
      lamp,
    );
  }
};

/**
 * An eye: a blast pit. Its ring a low wall of dark scorched concrete, its
 * court bare pale pad concrete, its core the pit's dark grate. Seen
 * straight down: dark, pale, dark.
 */
const eyeOf = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  const wall = { top: dark(k, "scorch"), side: k.p("mountSide") };
  const i = MARGIN + 0.02;
  const e = 0.03;
  const h = 0.32;
  k.solid.box(x0 + i, g, z0 + i, x0 + 7 - i, g + h, z0 + 1 - e, wall);
  k.solid.box(x0 + i, g, z0 + 6 + e, x0 + 7 - i, g + h, z0 + 7 - i, wall);
  k.solid.box(x0 + i, g, z0 + 1 - e, x0 + 1 - e, g + h, z0 + 6 + e, wall);
  k.solid.box(x0 + 6 + e, g, z0 + 1 - e, x0 + 7 - i, g + h, z0 + 6 + e, wall);
  padCourt(k, eye);
  // The pit: a dark plate, its grate's bars a little proud of it
  const plate = { top: dark(k, "mount"), side: k.p("mountSide") };
  k.solid.box(
    x0 + 2 + e,
    g,
    z0 + 2 + e,
    x0 + 5 - e,
    g + 0.12,
    z0 + 5 - e,
    plate,
  );
  const bars = { top: dark(k, "bell"), side: k.p("bellSide") };
  for (let j = 0; j < 6; j++) {
    const z = z0 + 2.3 + j * 0.48;
    k.solid.box(x0 + 2.2, g + 0.12, z, x0 + 4.8, g + 0.17, z + 0.1, bars);
  }
};

// ---------------------------------------------------------------- timing, alignment, quiet zone, the rim

const cellOf = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  isDark: boolean,
): Slot => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  return {
    r,
    c,
    h: 1,
    w: 1,
    area: 1,
    dark: isDark,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
};

/** The timing rows: a solar panel on each dark module, a white pipe run along the row on each light one. */
const timing = (k: Kit, r: number, c: number, g: number, isDark: boolean) => {
  const m = cellOf(k, r, c, g, isDark);
  if (isDark) {
    solarPanels(k, m);
    return;
  }
  slab(k, m.x0, m.z0, m.x1, m.z1, g);
  // Along the row (r = 6) or down the column (c = 6)
  pipeRun(k, m, r === 6, 1);
};

/** An alignment square: a landing pad, its dark ring, a pale ring, a dark lander in the middle. */
const landingPad = (k: Kit, ar: number, ac: number, g: number) => {
  const ring = dark(k, "padRing");
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const m = cellOf(k, r, c, g, true);
      const outer = Math.abs(r - ar) === 2 || Math.abs(c - ac) === 2;
      if (outer) {
        const i = MARGIN + 0.02;
        k.solid.box(m.x0 + i, g, m.z0 + i, m.x1 - i, g + 0.05, m.z1 - i, {
          top: ring,
          side: k.p("mountSide"),
        });
      } else if (r === ar && c === ac) {
        lander(k, m.x0 + 0.5, m.z0 + 0.5, g);
      } else {
        slab(k, m.x0, m.z0, m.x1, m.z1, g, "padTop");
      }
    }
  }
};

/** A lander: a gold-foil body on four splayed legs, a dark deck on top. */
function lander(k: Kit, x: number, z: number, g: number) {
  const top = dark(k, "lander");
  const foil = k.p("foil");
  const leg = k.p("post");
  k.solid.cbox(x, z, 0.5, 0.5, g + 0.2, g + 0.5, { top, side: foil });
  frustum(k.solid, x, z, g + 0.5, g + 0.62, 0.3, 0.2, 8, top, { top });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const fx = x + sx * 0.36;
    const fz = z + sz * 0.36;
    k.solid.cbox(fx, fz, 0.12, 0.12, g, g + 0.03, { top, side: leg });
    face(
      k.solid,
      [
        [x + sx * 0.2, g + 0.3, z + sz * 0.2],
        [fx, g + 0.03, fz],
        [fx + sx * 0.03, g + 0.03, fz - sz * 0.03],
        [x + sx * 0.2 + sx * 0.03, g + 0.3, z + sz * 0.2 - sz * 0.03],
      ],
      top,
      [sx, 1, sz],
    );
  }
}

/**
 * The quiet zone: the site's pale concrete apron round the code: slabs,
 * a white pipe corridor along one ring, white bollards and a few small
 * pale dishes. Every top stays pale, lifted at night.
 */
const apronQuiet = (k: Kit, r: number, c: number, g: number) => {
  const { N } = k;
  const q = Math.max(-r, r - N + 1, -c, c - N + 1);
  const across = r < 0 || r >= N;
  const corner = across && (c < 0 || c >= N);
  const t = across ? c : r;
  const m = cellOf(k, r, c, g, false);
  slab(k, m.x0, m.z0, m.x1, m.z1, g);
  if (corner) return;
  const every = (n: number, at: number) => ((t % n) + n) % n === at;
  if (q === 3) {
    pipeRun(k, m, across, 1);
    return;
  }
  if (q === 2 && every(9, 4) && k.hash(r * 3 + 1, c * 7) > 0.3) {
    const [x, z] = centre(m);
    radarDish(k, x, z, g, 0.3);
    return;
  }
  if (q === 1 && every(4, 1)) {
    const [x, z] = centre(m);
    k.solid.cbox(x, z, 0.1, 0.1, g, g + 0.24, {
      top: pale(k, "pipe"),
      side: k.p("pipeSide"),
    });
  }
};

/** How far ahead of the site's middle a point is, towards the angled camera. */
const AHEAD = [Math.sin(38 * DEG), Math.cos(38 * DEG)] as const;

/**
 * The site's apron past the quiet zone: a fence on its outer edge, and
 * on the back sides launch gantries with blinking lights at the top
 * (rocket-site.ts draws the blinking); floodlight poles; in front
 * everything stays low, so the view reaches the code over it.
 */
const rimOf = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const out = Math.max(-Q - r, r - (N + Q - 1), -Q - c, c - (N + Q - 1));
  const m = cellOf(k, r, c, g, false);
  const [x, z] = centre(m);
  const front = x * AHEAD[0] + z * AHEAD[1] > k.HALF * 0.2;
  if (out === 3) {
    // The fence: posts and a rail
    const post = { top: k.p("post"), side: k.p("post") };
    k.solid.cbox(x, z, 0.06, 0.06, g, g + 0.5, post);
    const alongX = Math.abs(z) > Math.abs(x);
    if (alongX)
      k.solid.box(m.x0, g + 0.42, z - 0.015, m.x1, g + 0.46, z + 0.015, post);
    else
      k.solid.box(x - 0.015, g + 0.42, m.z0, x + 0.015, g + 0.46, m.z1, post);
    return;
  }
  if (out !== 2 || front) return;
  const h = k.hash(r * 13 + 2, c * 29 + 1);
  if (h > 0.86) {
    k.solid.cbox(x, z, 0.07, 0.07, g, g + 2.2, { top: k.p("lampPole") });
    k.glow.cbox(x, z, 0.36, 0.16, g + 2.2, g + 2.4, {
      top: k.p("lampPole"),
      side: k.p("lampHead", { lit: LIT.lamp }),
    });
  }
};

// ---------------------------------------------------------------- the slot tables

const darkTable: SlotTable = {
  1: {
    back: [
      [fuelTank, 2],
      [solarPanels, 3],
      [hut, 1],
    ],
    middle: [
      [fuelTank, 2],
      [solarPanels, 3],
      [hut, 1],
    ],
    front: [
      [fuelTank, 1.5],
      [solarPanels, 3],
      [hut, 1],
    ],
  },
  2: {
    back: [
      [solarPanels, 4],
      [tanksOrHut, 1.5],
    ],
    middle: [
      [solarPanels, 4],
      [tanksOrHut, 1.5],
    ],
    front: [
      [solarPanels, 4],
      [tanksOrHut, 1],
    ],
  },
  3: {
    back: [
      [solarPanels, 2],
      [tanksOrHut, 2],
    ],
    middle: [
      [solarPanels, 2.5],
      [tanksOrHut, 1.5],
    ],
    front: [
      [solarPanels, 3],
      [tanksOrHut, 1],
    ],
  },
  4: {
    back: [
      [hangar, 4],
      [solarPanels, 2],
    ],
    middle: [
      [hangar, 3],
      [solarPanels, 3],
    ],
    front: [
      [solarPanels, 3],
      [hangar, 2],
    ],
  },
};

const lightTable: SlotTable = {
  1: {
    back: [
      [dishes, 3],
      [domes, 1],
      [open, 2],
    ],
    middle: [
      [dishes, 2.5],
      [domes, 1],
      [open, 2.5],
    ],
    front: [
      [dishes, 2],
      [open, 3],
    ],
  },
  2: {
    back: [
      [pipes, 3],
      [dishes, 1.5],
    ],
    middle: [
      [pipes, 3],
      [dishes, 1.5],
      [open, 1],
    ],
    front: [
      [pipes, 3],
      [open, 1.5],
    ],
  },
  3: {
    back: [
      [pipes, 2],
      [dishes, 2],
    ],
    middle: [
      [pipes, 2.5],
      [dishes, 1.5],
    ],
    front: [
      [pipes, 2.5],
      [open, 1.5],
    ],
  },
  4: {
    back: [
      [domes, 3],
      [concretePad, 2],
    ],
    middle: [
      [domes, 2.5],
      [concretePad, 2.5],
    ],
    front: [
      [concretePad, 3],
      [domes, 1.5],
    ],
  },
};

export const rocket: SceneDefinition = islandScene(
  "rocket",
  (context) =>
    buildIsland(context, {
      theme,
      dark: darkTable,
      light: lightTable,
      centre: launchPad,
      eye: eyeOf,
      timing,
      align: landingPad,
      quiet: apronQuiet,
      apron: rimOf,
      lightGround: (k, s) => slab(k, s.x0, s.z0, s.x1, s.z1, s.g),
      props: (k) => rocketSite(k, { rim: theme.rim }),
    }),
  2.2,
  "coast",
);

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  apronQuiet,
  concretePad,
  dishes,
  domes,
  eyeOf,
  fuelTank,
  hangar,
  hut,
  landingPad,
  launchPad,
  open,
  pipes,
  rimOf,
  slab,
  solarPanels,
  tanksOrHut,
  theme,
  timing,
};
