import * as THREE from "three";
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
import { leaf, orb, pizzaKitchen } from "./pizza-kitchen";
import type { SceneDefinition } from "./types";

/**
 * A pizza on its board on a pizzeria's counter, a wood-fired oven glowing
 * behind it (pizza-kitchen.ts). Its top is the code, and all of it is real
 * pizza at a pizza's own size, nothing built and nothing in miniature. The
 * dark modules are tomato sauce with dark food on it: pepperoni slices,
 * black olive rings, basil leaves, sausage crumbles, strips of green and red
 * pepper, red onion, a charred bubble. The light modules are melted
 * mozzarella, one soft sheet over all of them with browned bubbles, and on
 * it pale food: mushroom slices, onion rings, yellow pepper, fresh
 * mozzarella, drops of oil. The finder eyes are food too: a square of
 * overlapping pepperoni slices round a bare ring of mozzarella, and on the
 * core a heap of black olives or a fat stack of pepperoni. The timing rows
 * are lines of olive rings and the small alignment squares pepperoni
 * rosettes. Round the code the pizza runs on to a puffed crust, golden to
 * browned and charred in spots, steam rising off it. The colour is the
 * sauce's (tomato, pesto or a dark truffle cream); the backdrop picks the
 * counter, the board and the wall.
 */

export const PIZZA_IDS = ["tomato", "basil", "truffle"] as const;

const theme: IslandTheme = {
  base: "tomato",
  crystals: false,
  depth: 0.8,
  // The eyes are food piled a little higher than the toppings round them,
  // not buildings: their cores top what's near them on the code by this much
  eyeRise: 0.6,
  flow: null,
  foot: 1.1,
  // A pizza is flat
  hill: { bumps: 0, height: 0, noise: 0 },
  setting: "counter",
  // The backdrop picks the kitchen: its wall, its counter and the board,
  // each a different tone so the pizza stands out as the brightest, warmest thing
  backdrops: {
    // White tiles, a dark slate counter, a pale ash board
    paper: {
      tile: [0xf6_f4_f0, 0xee_ec_e6, 0xfa_f8_f4, 0xe6_e2_da],
      grout: 0xc4_c0_b8,
      worktop: [0x4a_4e_54, 0x44_48_4e, 0x50_54_5a],
      worktopSide: 0x2a_2c_30,
      worktopGrain: 0x5a_5e_64,
      woodBoard: 0xec_e2_d2,
      woodBoardSide: 0xc8_b8_a0,
      woodBoardGrain: 0xdc_ce_b8,
    },
    // Blue-grey tiles, grey stone, an oak board
    mist: {
      tile: [0xc8_d2_d8, 0xbc_c8_d0, 0xd2_da_de, 0xb0_be_c8],
      grout: 0x8a_96_a0,
      worktop: [0x8e_94_98, 0x86_8c_90, 0x96_9c_a0],
      worktopSide: 0x5e_64_68,
      worktopGrain: 0x7a_80_84,
      woodBoard: 0xc8_9a_62,
      woodBoardSide: 0x9a_6e_40,
      woodBoardGrain: 0xb0_82_4e,
    },
    // Rose and cream tiles, pale veined marble, a dark walnut board
    blush: {
      tile: [0xf2_d8_c8, 0xea_c8_b4, 0xf6_e4_d8, 0xe2_bc_a8],
      grout: 0xf6_ee_e4,
      worktop: [0xec_ea_e8, 0xe4_e2_e0, 0xf0_ee_ec],
      worktopSide: 0xb8_b4_b0,
      worktopGrain: 0xc0_bc_bc,
      woodBoard: 0x6a_42_2a,
      woodBoardSide: 0x4a_2e_1c,
      woodBoardGrain: 0x58_36_22,
    },
    // Green tiles, pale limestone, a walnut board
    sage: {
      tile: [0x6a_9a_7a, 0x5e_8e_6e, 0x78_a6_86, 0x52_82_64],
      grout: 0xe6_e2_d4,
      worktop: [0xe8_e4_d8, 0xe0_dc_d0, 0xec_e8_de],
      worktopSide: 0xa8_a2_94,
      worktopGrain: 0xcc_c6_b8,
      woodBoard: 0x6e_46_2c,
      woodBoardSide: 0x4e_30_1c,
      woodBoardGrain: 0x5a_38_22,
    },
    // Red brick, a dark walnut counter, a pale ash board
    dusk: {
      tile: [0xa0_4a_36, 0x94_42_30, 0xac_54_3e, 0x86_3a_2a],
      grout: 0x6a_5a_50,
      worktop: [0x4a_30_20, 0x44_2c_1c, 0x52_36_24],
      worktopSide: 0x2a_1a_10,
      worktopGrain: 0x3a_24_16,
      woodBoard: 0xec_e2_d2,
      woodBoardSide: 0xc8_b8_a0,
      woodBoardGrain: 0xdc_ce_b8,
    },
    // Dark brick, slate, an oak board
    night: {
      tile: [0x4a_2a_24, 0x42_26_20, 0x52_30_28, 0x3a_22_1c],
      grout: 0x24_1a_16,
      worktop: [0x3a_3e_44, 0x34_38_3e, 0x40_44_4a],
      worktopSide: 0x1e_20_24,
      worktopGrain: 0x4a_4e_54,
      woodBoard: 0xc8_9a_62,
      woodBoardSide: 0x9a_6e_40,
      woodBoardGrain: 0xb0_82_4e,
    },
  },
  palettes: {
    tomato: {
      // The code's ground: sauce on the dark modules, cheese on the light
      lawn: [0x5a_1a_12, 0x60_1c_12, 0x56_18_10],
      lawnSide: 0x9a_2c_18,
      path: [0xf7_e9_bf, 0xf9_ed_c8, 0xf4_e4_b4],
      pathSide: 0xe8_c9_8a,
      quiet: [0xf8_ec_c8, 0xfa_f0_d2],
      // The eyes' pale rings, mozzarella: a warm cream, not white (at night
      // white came out greyer, its blue over the top of the light, and cost
      // the long link its read at 160 px; measured 65, 75 with these)
      moat: 0xff_fc_d0,
      moatSide: 0xe2_cf_9e,
      court: 0xff_ff_d0,
      // The melted mozzarella over the light modules
      cheese: [0xfa_ee_cc, 0xf8_e8_c0, 0xfb_f2_d8, 0xf6_e4_b6],
      // Round the code the sauce shows between the cheese
      rim: [0x7a_1e_12, 0x82_22_14, 0x74_1c_10],
      rimSide: 0x5a_16_0e,
      bank: 0xe2_a8_60,
      bankLow: 0xc9_8a_44,
      // The pizza's side down to the board: golden, browned at its foot
      soil: 0xd8_9a_52,
      earth: 0xa8_66_2a,
      sand: 0xf0_d6_a0,
      sandLow: 0xe0_bd_82,
      rock: 0xcf_9e_62,
      deep: 0xa8_72_3e,
      tip: 0x6e_46_24,
      // Dark food (dark tops; the sides, unseen from above, as bright as the food is)
      pep: [0x84_22_14, 0x7c_1e_12, 0x8a_26_16],
      pepRim: 0x5a_14_0c,
      pepSide: 0xc0_3c_22,
      pepSpot: 0x90_2a_18,
      olive: 0x22_1c_20,
      oliveSide: 0x3a_32_38,
      oliveHole: 0x12_0e_10,
      basil: [0x1e_5e_22, 0x22_62_24, 0x1c_58_20],
      basilSide: 0x3a_8a_30,
      basilTip: 0x24_62_24,
      sausage: [0x4a_2c_1a, 0x52_32_1e],
      sausageSide: 0x62_3c_26,
      greenPep: 0x1e_4e_16,
      greenPepSide: 0x4a_9a_30,
      redPep: 0x7a_14_0e,
      redPepSide: 0xd8_3a_22,
      redOnion: 0x5a_1e_4a,
      redOnionSide: 0xd8_b4_d6,
      burnt: 0x2e_1e_16,
      burntSide: 0x6a_44_26,
      herb: [0x2a_3a_16, 0x30_42_1a],
      // Pale food on the cheese (pale tops)
      toast: [0xf3_dc_aa, 0xf0_d4_9c],
      toastHigh: 0xee_d2_9c,
      toastSide: 0xc8_8a_44,
      mozz: [0xfd_fb_f6, 0xfb_f8_f0],
      mozzSide: 0xef_e6_d4,
      mushroom: [0xf0_e4_cc, 0xee_e0_c6],
      mushroomSide: 0x8a_68_48,
      onion: [0xf4_e6_f2, 0xf2_e2_ee],
      onionSide: 0x9a_3a_7a,
      yellowPep: 0xf8_e2_7a,
      yellowPepSide: 0xd8_a8_2a,
      oilDrop: 0xf8_d0_80,
      // The crust: pale gold at its lip, browned to its foot, charred in spots
      crustLip: 0xf2_c8_7c,
      crustGold: 0xe2_a2_4e,
      crustBrown: 0xc0_78_32,
      crustFoot: 0x8a_50_22,
      char: 0x5a_30_16,
      // The kitchen round the board (real size); the backdrop picks the
      // counter, the board and the wall (the golden hour's own look here)
      woodBoard: 0x6a_42_2a,
      woodBoardSide: 0x4a_2e_1c,
      woodBoardGrain: 0x58_36_22,
      worktop: [0xec_ea_e8, 0xe4_e2_e0, 0xf0_ee_ec],
      worktopSide: 0xb8_b4_b0,
      worktopGrain: 0xc0_bc_bc,
      flour: [0xfb_f8_f2, 0xf6_f2_ea],
      tile: [0xf2_d8_c8, 0xea_c8_b4, 0xf6_e4_d8, 0xe2_bc_a8],
      grout: 0xf6_ee_e4,
      shelf: 0x8a_5a_36,
      shelfSide: 0x6a_42_26,
      shelfJar: 0xe8_ee_e4,
      shelfJarIn: [0xc8_3a_22, 0xe8_c0_5a, 0x6a_8a_3a, 0xd8_a0_3a],
      plate: 0xf4_f0_e6,
      windowFrame: 0xf2_ee_e6,
      windowPane: 0xff_f2_da,
      // The oven: a brick dome, a plaster face, a brick arch, the fire
      ovenBrick: [0xb0_5a_3c, 0xa2_4e_34, 0xbc_66_46, 0x94_46_2e],
      ovenMortar: 0xd8_c8_b0,
      ovenFace: 0xf0_e6_d6,
      ovenArch: 0xa0_4c_32,
      ovenLedge: 0xd0_c4_b0,
      ovenSoot: 0x2a_1e_1a,
      ovenMouth: 0x14_0c_0a,
      ovenFloor: 0x6a_2a_10,
      ember: [0xff_5a_1a, 0xff_7a_28, 0xe8_3a_10],
      fire: [0xe8_4a_14, 0xff_7a_20, 0xff_a8_34, 0xff_dc_6a],
      wood: 0x5a_3a_24,
      woodEnd: 0xc0_92_5e,
      window: 0xff_a0_40,
      flame: 0xff_b0_40,
      // On the counter
      tomatoReal: 0xd8_2e_1c,
      tomatoRealLow: 0x9a_1e_12,
      tomatoSheen: 0xff_d2_c4,
      calyx: 0x3a_7a_2a,
      crateWood: 0xd0_aa_74,
      crateWoodSide: 0xa8_80_50,
      cheeseCut: 0xf4_dc_8a,
      cheeseFleck: 0xfa_ee_bc,
      rind: 0xb8_88_3a,
      slate: 0x3a_3e_44,
      bowl: 0xf4_f0_e6,
      bowlSide: 0x3a_6a_9a,
      oliveGreen: 0x6a_7a_2a,
      oliveBlack: 0x2a_22_2a,
      burlap: 0xc8_b0_86,
      burlapSide: 0xb0_98_6e,
      steel: 0xd8_dc_e0,
      steelSide: 0x9a_a0_a8,
      handle: 0x8a_5a_36,
      chilli: [0xb0_2a_16, 0xd8_4a_22, 0x8a_1e_10],
      lid: 0xc8_cc_d0,
      glassSheen: 0xf8_fa_fc,
      pot: 0xc0_6a_40,
      potSide: 0xa8_5a_34,
      potSoil: 0x3a_28_1c,
      basilLeaf: [0x3a_8a_30, 0x46_9a_38, 0x2f_7a_2a],
      basilLeafTip: 0x5a_aa_44,
      basilStem: 0x4a_7a_2a,
      doughReal: 0xf2_e2_c4,
      doughRealLow: 0xe0_cc_a8,
      garlic: 0xf4_ee_e2,
      garlicSide: 0xd8_c8_b4,
      pin: 0xd8_b0_7a,
      pinEnd: 0xb8_8a_52,
      oil: 0x9a_96_2a,
      oilLow: 0x6a_6a_1a,
      oilCap: 0x2a_2a_2a,
      pizzaBox: 0xec_e2_cc,
      pizzaBoxSide: 0xd8_c8_a8,
      pizzaBoxEdge: 0xc4_b0_8a,
    },
    // Pesto under the cheese
    basil: {
      lawn: [0x1e_3a_1a, 0x22_40_1c, 0x1a_34_16],
      lawnSide: 0x3a_6a_2a,
      rim: [0x3a_6a_22, 0x40_72_26, 0x36_64_20],
      rimSide: 0x2a_4a_18,
      basil: [0x14_32_18, 0x18_38_1a, 0x12_2e_14],
      basilSide: 0x2a_5a_26,
      basilTip: 0x16_36_18,
      herb: [0x14_22_0e, 0x18_28_10],
    },
    // A dark truffle cream: truffle slices for pepperoni, mushrooms on the cheese
    truffle: {
      lawn: [0x2a_20_18, 0x30_24_1a, 0x26_1c_14],
      lawnSide: 0x5a_44_30,
      rim: [0xf0_e0_c0, 0xec_da_b6, 0xf4_e6_ca],
      rimSide: 0xc8_b4_90,
      pep: [0x3a_2a_20, 0x42_30_24, 0x36_26_1c],
      pepRim: 0x22_18_12,
      pepSide: 0x6a_50_3a,
      pepSpot: 0x4a_38_2a,
      redPep: 0x3a_1a_14,
      redPepSide: 0x8a_3a_22,
    },
  },
  rim: 3,
  shape: "round",
  vines: false,
};

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;
/** How far a part keeps inside its rectangle: a little past the kit's margin. */
const IN = MARGIN + 0.02;

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

// ---------------------------------------------------------------- shapes

/**
 * A flat piece: its outline (in order round `fan`, or round its middle)
 * from `y0` up to `y1`, its top's middle lifted `dome` and painted `mid`.
 */
function slab(
  geo: Geo,
  outline: readonly V2[],
  y0: number,
  y1: number,
  top: number,
  side: number,
  { dome = 0, fan, mid = top }: { dome?: number; fan?: V2; mid?: number } = {},
) {
  const n = outline.length;
  let fx = 0;
  let fz = 0;
  if (fan) {
    [fx, fz] = fan;
  } else {
    for (const [x, z] of outline) {
      fx += x / n;
      fz += z / n;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = outline[i] as V2;
    const b = outline[(i + 1) % n] as V2;
    const area = (a[0] - fx) * (b[1] - fz) - (a[1] - fz) * (b[0] - fx);
    if (Math.abs(area) > 1e-9) {
      triToward(
        geo,
        [a[0], y1, a[1]],
        [b[0], y1, b[1]],
        [fx, y1 + dome, fz],
        UP,
        [top, top, mid],
      );
    }
    if (y1 - y0 > 1e-4) {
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
}

/** A round outline, `r` across from its middle, each point pulled in up to `wobble` of it. */
function roundOutline(
  k: Kit,
  x: number,
  z: number,
  r: number,
  n: number,
  wobble = 0,
): V2[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const rr = r * (1 - wobble * k.rand());
    return [x + Math.cos(a) * rr, z + Math.sin(a) * rr] as V2;
  });
}

/**
 * A flat ring, or a piece of one, from `r0` to `r1` round (x, z) between the
 * angles `a0` and `a1`: an olive ring, a strip of pepper, an onion ring.
 */
function arc(
  geo: Geo,
  x: number,
  z: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  paint: { inner?: number; side: number; top: number },
  segments = 8,
) {
  const { top, side } = paint;
  const inner = paint.inner ?? side;
  const at = (r: number, a: number, y: number): V3 => [
    x + Math.cos(a) * r,
    y,
    z + Math.sin(a) * r,
  ];
  for (let i = 0; i < segments; i++) {
    const t0 = a0 + ((a1 - a0) * i) / segments;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / segments;
    const tm = (t0 + t1) / 2;
    quadToward(
      geo,
      [at(r0, t0, y1), at(r1, t0, y1), at(r1, t1, y1), at(r0, t1, y1)],
      UP,
      [top, top, top, top],
    );
    quadToward(
      geo,
      [at(r1, t0, y0), at(r1, t1, y0), at(r1, t1, y1), at(r1, t0, y1)],
      [Math.cos(tm), 0, Math.sin(tm)],
      [side, side, side, side],
    );
    if (r0 > 1e-3) {
      quadToward(
        geo,
        [at(r0, t0, y0), at(r0, t1, y0), at(r0, t1, y1), at(r0, t0, y1)],
        [-Math.cos(tm), 0, -Math.sin(tm)],
        [inner, inner, inner, inner],
      );
    }
  }
  if (a1 - a0 < TAU - 1e-6) {
    for (const [t, s] of [
      [a0, -1],
      [a1, 1],
    ] as const) {
      quadToward(
        geo,
        [at(r0, t, y0), at(r1, t, y0), at(r1, t, y1), at(r0, t, y1)],
        [-Math.sin(t) * s, 0, Math.cos(t) * s],
        [side, side, side, side],
      );
    }
  }
}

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

// ---------------------------------------------------------------- the food

/**
 * A pepperoni slice: its middle dark red, its rim curled up a little and
 * crisp, spots of fat on it, its cut side bright.
 */
function pepperoniSlice(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  thick = 0.05,
) {
  const top = k.p("pep");
  const side = k.p("pepSide");
  const rim = k.p("pepRim");
  const n = r > 0.7 ? 18 : 12;
  k.solid.prism(x, z, y, y + thick, r * 0.8, n, top, side);
  arc(
    k.solid,
    x,
    z,
    r * 0.76,
    r,
    0,
    TAU,
    y,
    y + thick + 0.035,
    { top: rim, side, inner: rim },
    n,
  );
  const spot = k.p("pepSpot");
  const spots = Math.round(2 + r * 5);
  for (let i = 0; i < spots; i++) {
    const a = k.rand() * TAU;
    const d = k.R(0.05, 0.55) * r;
    const s = k.R(0.05, 0.09) * Math.min(1.6, 0.6 + r);
    k.solid.cbox(
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      s,
      s * k.R(0.7, 1.3),
      y + thick,
      y + thick + 0.006,
      { top: spot },
    );
  }
  return y + thick + 0.035;
}

/** A black olive sliced into a ring, lying flat. */
function oliveRing(k: Kit, x: number, z: number, y: number, r = 0.28) {
  arc(
    k.solid,
    x,
    z,
    r * 0.42,
    r,
    0,
    TAU,
    y,
    y + 0.08,
    { top: k.p("olive"), side: k.p("oliveSide"), inner: k.p("oliveHole") },
    10,
  );
}

/** A whole black olive, lying on its side. */
function wholeOlive(k: Kit, x: number, z: number, y: number, r = 0.3) {
  const top = k.p("olive");
  orb(
    k.solid,
    x,
    y + r * 0.78,
    z,
    r,
    { top, side: top, low: k.p("oliveSide") },
    { rings: 5, segments: 10, squash: 0.78 },
  );
}

/**
 * A sprig of basil: leaves round a stem's end, each with its midrib,
 * tilted up a little; `size` across (it keeps inside its own square).
 */
function basilSprig(k: Kit, x: number, z: number, y: number, size: number) {
  const n = size > 1.5 ? 5 : size > 1.1 ? 4 : 3;
  const a0 = k.rand() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + k.R(-0.25, 0.25);
    const length = size * k.R(0.38, 0.42);
    leaf(
      k.solid,
      [
        x + Math.cos(a) * 0.02 * size,
        y + i * 0.012,
        z + Math.sin(a) * 0.02 * size,
      ],
      a,
      length,
      length * 0.62,
      k.R(0.06, 0.18),
      k.p("basil"),
      k.p("basilTip"),
    );
  }
  k.solid.cbox(x, z, 0.07 * size, 0.07 * size, y - 0.02, y + 0.05, {
    top: k.p("basil"),
    side: k.p("basilSide"),
  });
}

/** A strip of pepper or a ring of onion: a piece of a ring, lying flat. */
function strip(
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  width: number,
  span: number,
  keys: { side: string; top: string },
) {
  const a0 = k.rand() * TAU;
  arc(
    k.solid,
    x,
    z,
    r - width,
    r,
    a0,
    a0 + span,
    y,
    y + 0.06,
    { top: k.p(keys.top), side: k.p(keys.side) },
    Math.max(4, Math.round(span * 3)),
  );
}

/** A bubble of cheese charred black (dark: only on the sauce). */
function burntBubble(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("burnt");
  const side = k.p("burntSide");
  k.solid.prism(x, z, y, y + r * 0.3, r, 9, top, side);
  k.solid.prism(x, z, y + r * 0.3, y + r * 0.5, r * 0.66, 9, top, side);
}

/** A bubble of cheese, toasted golden on top and browned round its sides. */
function blister(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("toast");
  const side = k.p("toastSide");
  k.solid.prism(x, z, y, y + r * 0.35, r, 9, top, side);
  k.solid.prism(x, z, y + r * 0.35, y + r * 0.6, r * 0.7, 9, top, side);
  k.solid.prism(
    x,
    z,
    y + r * 0.6,
    y + r * 0.7,
    r * 0.38,
    9,
    k.p("toastHigh"),
    side,
  );
}

/** A slice of mushroom, its cap's round and its stem, lying flat. */
function mushroomSlice(k: Kit, x: number, z: number, y: number, R: number) {
  const turn = k.rand() * TAU;
  const local: V2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    local.push([Math.cos(a) * R, Math.sin(a) * R * 0.9]);
  }
  local.push(
    [-R * 0.4, -R * 0.08],
    [-R * 0.32, -R * 0.78],
    [R * 0.32, -R * 0.78],
    [R * 0.4, -R * 0.08],
  );
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const outline = local.map(
    ([u, v]) => [x + u * c - v * s, z + u * s + v * c] as V2,
  );
  slab(k.solid, outline, y, y + 0.06, k.p("mushroom"), k.p("mushroomSide"), {
    fan: [x - 0.1 * R * s, z + 0.1 * R * c],
  });
}

/** Fresh mozzarella torn and melted into a soft white pool. */
function mozzarellaPool(k: Kit, x: number, z: number, y: number, r: number) {
  slab(
    k.solid,
    roundOutline(k, x, z, r, 12, 0.18),
    y,
    y + 0.05,
    k.p("mozz"),
    k.p("mozzSide"),
    { dome: 0.05 },
  );
}

/** Drops of oil on the cheese. */
function oilDrops(k: Kit, m: Slot, y: (x: number, z: number) => number) {
  const n = 2 + Math.floor(k.rand() * 3);
  for (let i = 0; i < n; i++) {
    const r = k.R(0.04, 0.08);
    const x = k.R(m.x0 + IN + r, m.x1 - IN - r);
    const z = k.R(m.z0 + IN + r, m.z1 - IN - r);
    const at = y(x, z);
    k.solid.prism(
      x,
      z,
      at - 0.01,
      at + 0.012,
      r,
      6,
      k.p("oilDrop"),
      k.p("oilDrop"),
    );
  }
}

/** Little flecks of oregano on the sauce. */
function herbs(k: Kit, s: Slot) {
  const n = Math.round(s.area * 2);
  for (let i = 0; i < n; i++) {
    const w = k.R(0.04, 0.07);
    k.solid.cbox(
      k.R(s.x0 + IN + w, s.x1 - IN - w),
      k.R(s.z0 + IN + w, s.z1 - IN - w),
      w,
      w * k.R(0.5, 1),
      s.g,
      s.g + 0.012,
      { top: k.p("herb") },
    );
  }
}

// ---------------------------------------------------------------- the cheese

/** The melted cheese's heights over the ground: at its edge, and in its middle. */
const SHEET = { edge: 0.02, low: 0.06, high: 0.12, pull: 0.3 } as const;

interface Sheet {
  /** The cheese's top at a point (the ground where there's none) */
  at: (x: number, z: number) => number;
  cheesy: (r: number, c: number) => boolean;
  draw: () => void;
}

const sheets = new WeakMap<Kit, Sheet>();

/**
 * The melted mozzarella: one sheet over every light module of the code,
 * its quiet zone and the pizza round it out to the crust, soft in the middle and
 * sloping down to the sauce at its edge, its corners rounded where it
 * meets the sauce on two sides. It is the cheese the light modules are, so
 * it runs on from module to module without a seam, like the ground under
 * it (not a part placed in a module). Never on a dark module, an eye's
 * pale moat or courtyard (kept bare), or under the crust.
 */
function sheetOf(k: Kit): Sheet {
  const known = sheets.get(k);
  if (known) return known;
  const inside = crustInside(k);
  const { N, Q } = k;
  const byEye = (r: number, c: number) =>
    k.eyes.some(
      (e) => r >= e.r - 1 && r <= e.r + 7 && c >= e.c - 1 && c <= e.c + 7,
    );
  const cheesy = (r: number, c: number) => {
    if (!k.inIsland(r, c)) return false;
    const inCode = r >= -Q && c >= -Q && r < N + Q && c < N + Q;
    if (!inCode) {
      const x = k.X0(c) + 0.5;
      const z = k.Z0(r) + 0.5;
      // Cheese right out to the crust (under its inside edge)
      return Math.hypot(x, z) <= inside + 0.2;
    }
    const role = k.role(r, c);
    if (role === "quiet") return !byEye(r, c);
    if (role === "data" || role === "timing" || role === "align") {
      return !k.isDark(r, c);
    }
    return false;
  };
  const height = (i: number, j: number) => {
    const cols = i % 2 === 0 ? [i / 2 - 1, i / 2] : [(i - 1) / 2];
    const rows = j % 2 === 0 ? [j / 2 - 1, j / 2] : [(j - 1) / 2];
    for (const r of rows) {
      for (const c of cols) if (!cheesy(r, c)) return SHEET.edge;
    }
    const x = k.X0(0) + i / 2;
    const z = k.Z0(0) + j / 2;
    if (Math.hypot(x, z) > inside - 0.35) return SHEET.edge;
    return (
      SHEET.low +
      (SHEET.high - SHEET.low) * smooth(k, x * 0.9 + 31, z * 0.9 + 57)
    );
  };
  const at = (x: number, z: number) => {
    const c = Math.floor(x - k.X0(0));
    const r = Math.floor(z - k.Z0(0));
    const g = k.G(r, c);
    if (!cheesy(r, c)) return g;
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
      id = k.p("cheese", {
        pick: Math.min(3, Math.floor(k.hash(i * 3 + 1, j * 5 + 2) * 4)),
      });
      paints.set(key, id);
    }
    return id;
  };
  const draw = () => {
    const reach = Math.ceil(k.HALF * 1.6) + 4;
    for (let r = -reach; r < N + reach; r++) {
      for (let c = -reach; c < N + reach; c++) {
        if (!cheesy(r, c)) continue;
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
        // A corner with sauce on both its sides is rounded off
        for (const [a, b] of [
          [0, 0],
          [2, 0],
          [0, 2],
          [2, 2],
        ] as const) {
          const side = !cheesy(r, c + (a === 0 ? -1 : 1));
          const end = !cheesy(r + (b === 0 ? -1 : 1), c);
          if (side && end) {
            const p = (pts[a] as V3[])[b] as V3;
            (pts[a] as V3[])[b] = [
              p[0] + (a === 0 ? SHEET.pull : -SHEET.pull),
              g + SHEET.edge,
              p[2] + (b === 0 ? SHEET.pull : -SHEET.pull),
            ];
          }
        }
        const P = (a: number, b: number) => (pts[a] as V3[])[b] as V3;
        const I = (a: number, b: number) => (ids[a] as number[])[b] as number;
        // Four quarters, each cut from its corner to the middle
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
      }
    }
  };
  const sheet = { at, cheesy, draw };
  sheets.set(k, sheet);
  return sheet;
}

// ---------------------------------------------------------------- on the sauce

/** Along a rectangle's longer side: its length, how many modules, and a point at `t` of it. */
function along(s: Slot) {
  const long = s.x1 - s.x0 >= s.z1 - s.z0;
  const length = long ? s.x1 - s.x0 : s.z1 - s.z0;
  const width = long ? s.z1 - s.z0 : s.x1 - s.x0;
  const point = (t: number): [number, number] =>
    long ? [s.x0 + t, (s.z0 + s.z1) / 2] : [(s.x0 + s.x1) / 2, s.z0 + t];
  return { angle: long ? 0 : Math.PI / 2, length, point, width };
}

/** Pepperoni: one slice a module, overlapping along a strip; one big slice on a square. */
function pepperoni(k: Kit, s: Slot) {
  herbs(k, s);
  const { length, point, width } = along(s);
  const r = width / 2 - IN;
  if (width >= 2) {
    // Big slices, overlapping along the rectangle
    const n = Math.max(1, Math.round(length / width));
    for (let i = 0; i < n; i++) {
      const t =
        n === 1 ? length / 2 : r + IN + ((length - 2 * (r + IN)) * i) / (n - 1);
      const [x, z] = point(t);
      pepperoniSlice(k, x, z, s.g + i * 0.06, r, 0.06);
    }
    return;
  }
  const n = Math.round(length);
  for (let i = 0; i < n; i++) {
    const t =
      n === 1
        ? 0.5
        : r + IN + 0.08 + ((length - 2 * (r + IN + 0.08)) * i) / (n - 1);
    const [x, z] = point(t);
    pepperoniSlice(k, x, z, s.g + (i % 2) * 0.06, r);
  }
}

/** Black olives: rings, and a whole one now and then. */
function olives(k: Kit, s: Slot) {
  herbs(k, s);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x0 = s.x0 + c;
      const z0 = s.z0 + r;
      if (k.rand() < 0.2) {
        wholeOlive(k, x0 + 0.5, z0 + 0.5, s.g, 0.26);
      } else if (k.rand() < 0.55) {
        oliveRing(
          k,
          x0 + 0.5 + k.R(-0.08, 0.08),
          z0 + 0.5 + k.R(-0.08, 0.08),
          s.g,
          0.3,
        );
      } else {
        oliveRing(k, x0 + 0.31, z0 + 0.31, s.g, 0.22);
        oliveRing(k, x0 + 0.69, z0 + 0.69, s.g, 0.22);
      }
    }
  }
}

/** Basil: a sprig on a module or a square, a long leaf along a strip. */
function basil(k: Kit, s: Slot) {
  herbs(k, s);
  const { angle, length, point, width } = along(s);
  if (length === width) {
    const [x, z] = centre(s);
    basilSprig(k, x, z, s.g + 0.03, width - 2 * IN);
    return;
  }
  // Leaves along the strip, pointing out from its middle both ways
  const [x, z] = point(length / 2);
  const half = length / 2 - IN - 0.04;
  for (const dir of [0, Math.PI]) {
    leaf(
      k.solid,
      [x, s.g + 0.04 + (dir ? 0.012 : 0), z],
      angle + dir,
      half,
      Math.min(width - 2 * IN, half * 0.85),
      0.06,
      k.p("basil"),
      k.p("basilTip"),
    );
  }
  k.solid.cbox(x, z, 0.08, 0.08, s.g, s.g + 0.06, {
    top: k.p("basil"),
    side: k.p("basilSide"),
  });
}

/** Sausage crumbled over the sauce. */
function sausage(k: Kit, s: Slot) {
  herbs(k, s);
  const n = Math.round(s.area * 4);
  for (let i = 0; i < n; i++) {
    const r = k.R(0.09, 0.15);
    orb(
      k.solid,
      k.R(s.x0 + IN + r, s.x1 - IN - r),
      s.g + r * 0.45,
      k.R(s.z0 + IN + r, s.z1 - IN - r),
      r,
      { top: k.p("sausage"), side: k.p("sausage"), low: k.p("sausageSide") },
      { rings: 3, segments: 6, squash: 0.7 },
    );
  }
}

/** Strips of green or red pepper. */
function peppers(k: Kit, s: Slot) {
  herbs(k, s);
  const keys =
    k.rand() < 0.6
      ? { top: "greenPep", side: "greenPepSide" }
      : { top: "redPep", side: "redPepSide" };
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      strip(
        k,
        s.x0 + c + 0.5,
        s.z0 + r + 0.5,
        s.g,
        0.4,
        0.1,
        k.R(2, 3.2),
        keys,
      );
    }
  }
}

/** Rings of red onion on the sauce. */
function redOnion(k: Kit, s: Slot) {
  herbs(k, s);
  const keys = { top: "redOnion", side: "redOnionSide" };
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      strip(k, x, z, s.g, 0.4, 0.08, k.R(2.4, 4), keys);
      strip(k, x, z, s.g, 0.25, 0.07, k.R(2, 3.6), keys);
    }
  }
}

/** A bubble of cheese charred black on the sauce. */
function charred(k: Kit, s: Slot) {
  herbs(k, s);
  const [x, z] = centre(s);
  burntBubble(k, x, z, s.g, Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - IN - 0.08);
}

// ---------------------------------------------------------------- on the cheese

/** Where a light rectangle's food sits: on the cheese. */
const onCheese = (k: Kit) => {
  const sheet = sheetOf(k);
  return (x: number, z: number) => sheet.at(x, z) - 0.015;
};

/** The cheese, calm: a browned bubble here and there. */
function cheese(k: Kit, s: Slot) {
  const y = onCheese(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      if (k.rand() > 0.45) continue;
      const rr = k.R(0.11, 0.2);
      const x = k.R(s.x0 + c + IN + rr, s.x0 + c + 1 - IN - rr);
      const z = k.R(s.z0 + r + IN + rr, s.z0 + r + 1 - IN - rr);
      blister(k, x, z, y(x, z), rr);
    }
  }
}

function mushrooms(k: Kit, s: Slot) {
  const y = onCheese(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      if (s.area > 1 && k.rand() < 0.35) continue;
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      mushroomSlice(k, x, z, y(x, z), 0.38);
    }
  }
}

function onions(k: Kit, s: Slot) {
  const y = onCheese(k);
  const keys = { top: "onion", side: "onionSide" };
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      strip(k, x, z, y(x, z), 0.4, 0.07, k.R(2.6, 4.2), keys);
      if (k.rand() < 0.6)
        strip(k, x, z, y(x, z), 0.26, 0.06, k.R(2, 3.6), keys);
    }
  }
}

function yellowPepper(k: Kit, s: Slot) {
  const y = onCheese(k);
  const keys = { top: "yellowPep", side: "yellowPepSide" };
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      strip(k, x, z, y(x, z), 0.4, 0.1, k.R(1.8, 2.8), keys);
    }
  }
}

/** Fresh mozzarella: one soft pool over the rectangle's square, or one a module. */
function mozzarella(k: Kit, s: Slot) {
  const y = onCheese(k);
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  if (w === d) {
    const [x, z] = centre(s);
    mozzarellaPool(k, x, z, y(x, z), w / 2 - IN - 0.02);
    return;
  }
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      mozzarellaPool(k, x, z, y(x, z), 0.4);
    }
  }
}

function oil(k: Kit, s: Slot) {
  cheese(k, s);
  oilDrops(k, s, onCheese(k));
}

// ---------------------------------------------------------------- the eyes, timing and alignment

/**
 * A square of pepperoni slices round a ring's middle line, `side` across
 * from (x0, z0): a slice every half module, every other one lying over
 * its neighbours.
 */
function pepperoniSquare(
  k: Kit,
  x0: number,
  z0: number,
  side: number,
  y: number,
  r: number,
) {
  const n = side * 8;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 4 * side;
    const leg = Math.floor(t / side);
    const u = t - leg * side;
    const [x, z] =
      leg === 0
        ? [x0 + u, z0]
        : leg === 1
          ? [x0 + side, z0 + u]
          : leg === 2
            ? [x0 + side - u, z0 + side]
            : [x0, z0 + side - u];
    pepperoniSlice(k, x, z, y + (i % 2) * 0.07, r, 0.06);
  }
}

/** A heap of black olives on an eye's core, a basil leaf tucked in its top. */
function oliveHeap(k: Kit, x: number, z: number, y: number) {
  const r = 0.3;
  const layers = [
    [1.0, 10, 0],
    [0.42, 4, 0],
    [0.7, 7, 0.4],
    [0.25, 3, 0.78],
    [0, 1, 1.12],
  ] as const;
  for (const [ring, count, lift] of layers) {
    const a0 = k.rand() * TAU;
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / count) * TAU;
      wholeOlive(
        k,
        x + Math.cos(a) * ring + k.R(-0.03, 0.03),
        z + Math.sin(a) * ring + k.R(-0.03, 0.03),
        y + lift,
        r,
      );
    }
  }
  leaf(
    k.solid,
    [x, y + 1.12 + r * 1.4, z],
    k.rand() * TAU,
    0.55,
    0.34,
    0.12,
    k.p("basil"),
    k.p("basilTip"),
  );
}

/** A fat stack of pepperoni on an eye's core, olives and basil on its top. */
function pepperoniStack(k: Kit, x: number, z: number, y: number) {
  let at = y;
  for (let i = 0; i < 10; i++) {
    const r = k.R(1.12, 1.26);
    at = pepperoniSlice(
      k,
      x + k.R(-0.08, 0.08),
      z + k.R(-0.08, 0.08),
      at - 0.01,
      r,
      0.05,
    );
  }
  const a0 = k.rand() * TAU;
  for (let i = 0; i < 3; i++) {
    const a = a0 + (i / 3) * TAU;
    wholeOlive(
      k,
      x + Math.cos(a) * 0.42,
      z + Math.sin(a) * 0.42,
      at - 0.02,
      0.28,
    );
  }
  basilSprig(k, x, z, at + 0.02, 1.1);
}

/**
 * A finder eye in food: overlapping pepperoni slices round its dark ring,
 * its mozzarella courtyard left bare, and on its core a heap of black
 * olives or a fat stack of pepperoni, piled a little higher than the rest.
 */
const eyeFood = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  pepperoniSquare(k, x0 + 0.5, z0 + 0.5, 6, g, 0.5 - IN);
  if (index === 1) pepperoniStack(k, x0 + 3.5, z0 + 3.5, g);
  else oliveHeap(k, x0 + 3.5, z0 + 3.5, g);
};

/** The timing rows: a line of olive rings on the dark modules (the light ones are cheese). */
const oliveLine = (k: Kit, r: number, c: number, g: number, dark: boolean) => {
  if (dark) oliveRing(k, k.X0(c) + 0.5, k.Z0(r) + 0.5, g, 0.34);
};

/** An alignment square: a rosette of pepperoni round it, one slice and an olive in its middle. */
const rosette = (k: Kit, ar: number, ac: number, g: number) => {
  pepperoniSquare(k, k.X0(ac - 2) + 0.5, k.Z0(ar - 2) + 0.5, 4, g, 0.5 - IN);
  const x = k.X0(ac) + 0.5;
  const z = k.Z0(ar) + 0.5;
  const top = pepperoniSlice(k, x, z, g, 0.5 - IN, 0.06);
  wholeOlive(k, x, z, top - 0.03, 0.24);
};

/** The quiet zone: cheese, a browned bubble or a mushroom slice now and then. */
const quietCheese = (k: Kit, r: number, c: number, _g: number) => {
  const h = k.hash(r * 31 + 7, c * 17 + 3);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const y = onCheese(k);
  if (h > 0.97) {
    mushroomSlice(k, x0 + 0.5, z0 + 0.5, y(x0 + 0.5, z0 + 0.5), 0.36);
  } else if (h > 0.8) {
    const rr = k.R(0.12, 0.2);
    const x = k.R(x0 + IN + rr, x0 + 1 - IN - rr);
    const z = k.R(z0 + IN + rr, z0 + 1 - IN - rr);
    blister(k, x, z, y(x, z), rr);
  }
};

/** The crust's inside: just past the code and quiet zone's corners. */
const crustInside = (k: Kit) => k.HALF * Math.SQRT2 + 0.15;

/**
 * Round the code the pizza runs on, free of the code: the cheese sheet
 * (`sheetOf`) out to the crust, and food on it at its own size (pepperoni
 * as big as the code's biggest slices), close together like a well-topped
 * pizza, kept off the quiet zone and inside the crust.
 */
function pizzaRound(
  k: Kit,
  /**
   * Generate's toppings (components/scene/generated): what lies round the
   * code instead of this scene's mix, each a name drawn here or its own
   * `draw`. Left out, this scene's own mix.
   */
  foods?: readonly RoundFood[],
) {
  const sheet = sheetOf(k);
  const on = (x: number, z: number) => sheet.at(x, z) - 0.015;
  const inside = crustInside(k);
  const taken = new Set<number>();
  const key = (r: number, c: number) => (r + 500) * 2000 + (c + 500);
  const reach = Math.ceil(k.HALF * 1.6) + 4;
  for (let r = -reach; r < k.N + reach; r++) {
    for (let c = -reach; c < k.N + reach; c++) {
      if (!k.inIsland(r, c) || taken.has(key(r, c))) continue;
      const x = k.X0(c) + 0.5 + k.R(-0.25, 0.25);
      const z = k.Z0(r) + 0.5 + k.R(-0.25, 0.25);
      const h = k.hash(r * 13 + 5, c * 29 + 11);
      if (h < 0.22) continue;
      const what = foods
        ? k.weighted<[string, number]>(
            foods.map((f) => [[f.name, k.R(f.size[0], f.size[1])], f.weight]),
          )
        : k.weighted<[string, number]>([
            [["pepperoni", k.R(0.85, 1.2)], 5],
            [["olives", 0.8], 2.4],
            [["basil", k.R(0.75, 1.05)], 1.6],
            [["mushroom", k.R(0.55, 0.75)], 2],
            [["onion", k.R(0.5, 0.7)], 1.2],
            [["pepper", k.R(0.5, 0.7)], 1.4],
            [["sausage", 0.7], 1.4],
            [["bubble", k.R(0.25, 0.4)], 1.6],
            [["burnt", k.R(0.28, 0.4)], 0.8],
          ]);
      const [name, rad] = what;
      // Off the quiet zone, inside the crust
      if (Math.max(Math.abs(x), Math.abs(z)) - rad < k.HALF + 0.12) continue;
      if (Math.hypot(x, z) + rad > inside + 0.05) continue;
      const spread = Math.round(rad);
      for (let dr = -spread; dr <= spread; dr++) {
        for (let dc = -spread; dc <= spread; dc++)
          taken.add(key(r + dr, c + dc));
      }
      const y = on(x, z);
      const own = foods?.find((f) => f.name === name)?.draw;
      if (own) own(k, x, z, y, rad);
      else if (name === "pepperoni") pepperoniSlice(k, x, z, y, rad, 0.06);
      else if (name === "olives") {
        const a0 = k.rand() * TAU;
        const n = k.rand() < 0.5 ? 3 : 4;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * TAU + k.R(-0.3, 0.3);
          const d = k.R(0.36, 0.46);
          const px = x + Math.cos(a) * d;
          const pz = z + Math.sin(a) * d;
          if (k.rand() < 0.2) wholeOlive(k, px, pz, on(px, pz), 0.27);
          else oliveRing(k, px, pz, on(px, pz), k.R(0.3, 0.36));
        }
      } else if (name === "basil") basilSprig(k, x, z, y + 0.03, rad * 2);
      else if (name === "mushroom") mushroomSlice(k, x, z, y, rad);
      else if (name === "onion") {
        strip(k, x, z, y, rad, 0.11, k.R(2.6, 4.2), {
          top: "redOnion",
          side: "redOnionSide",
        });
        if (k.rand() < 0.6) {
          strip(k, x, z, y + 0.02, rad * 0.62, 0.1, k.R(2, 3.4), {
            top: "redOnion",
            side: "redOnionSide",
          });
        }
      } else if (name === "pepper") {
        const kind = k.pick(["greenPep", "redPep", "yellowPep"]);
        for (let i = 0; i < 2; i++) {
          const px = x + k.R(-0.2, 0.2);
          const pz = z + k.R(-0.2, 0.2);
          strip(k, px, pz, on(px, pz) + i * 0.02, rad, 0.15, k.R(1.6, 2.6), {
            top: kind,
            side: `${kind}Side`,
          });
        }
      } else if (name === "sausage") {
        for (let i = 0; i < 7; i++) {
          const rr = k.R(0.13, 0.2);
          const a = k.rand() * TAU;
          const d = k.R(0, rad - rr);
          const px = x + Math.cos(a) * d;
          const pz = z + Math.sin(a) * d;
          orb(
            k.solid,
            px,
            sheet.at(px, pz) + rr * 0.3,
            pz,
            rr,
            {
              top: k.p("sausage"),
              side: k.p("sausage"),
              low: k.p("sausageSide"),
            },
            { rings: 3, segments: 6, squash: 0.7 },
          );
        }
      } else if (name === "bubble") blister(k, x, z, y, rad);
      else burntBubble(k, x, z, y, rad);
    }
  }
}

/** The dark rectangles: sauce with dark food on it, one kind a rectangle, sized to it. */
const dark: SlotTable = {
  1: {
    back: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 1],
      [sausage, 1.2],
      [peppers, 1],
      [redOnion, 0.6],
      [charred, 0.4],
    ],
    middle: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 1],
      [sausage, 1.2],
      [peppers, 1],
      [redOnion, 0.6],
      [charred, 0.4],
    ],
    front: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 1],
      [sausage, 1.2],
      [peppers, 1],
      [redOnion, 0.6],
      [charred, 0.4],
    ],
  },
  2: {
    back: [
      [pepperoni, 4],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1.2],
      [sausage, 1],
    ],
    middle: [
      [pepperoni, 4],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1.2],
      [sausage, 1],
    ],
    front: [
      [pepperoni, 4],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1.2],
      [sausage, 1],
    ],
  },
  3: {
    back: [
      [pepperoni, 3],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1],
    ],
    middle: [
      [pepperoni, 3],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1],
    ],
    front: [
      [pepperoni, 3],
      [basil, 1],
      [olives, 1.5],
      [peppers, 1],
    ],
  },
  4: {
    back: [
      [pepperoni, 5],
      [basil, 1],
      [olives, 1.5],
      [sausage, 1],
    ],
    middle: [
      [pepperoni, 5],
      [basil, 1],
      [olives, 1.5],
      [sausage, 1],
    ],
    front: [
      [pepperoni, 5],
      [basil, 1],
      [olives, 1.5],
      [sausage, 1],
    ],
  },
};

/** The light rectangles: the cheese, mostly calm, with pale food on it now and then. */
const light: SlotTable = {
  1: {
    back: [
      [cheese, 7],
      [mushrooms, 1.2],
      [onions, 0.8],
      [yellowPepper, 0.6],
      [mozzarella, 0.8],
      [oil, 0.6],
    ],
    middle: [
      [cheese, 7],
      [mushrooms, 1.2],
      [onions, 0.8],
      [yellowPepper, 0.6],
      [mozzarella, 0.8],
      [oil, 0.6],
    ],
    front: [
      [cheese, 7],
      [mushrooms, 1.2],
      [onions, 0.8],
      [yellowPepper, 0.6],
      [mozzarella, 0.8],
      [oil, 0.6],
    ],
  },
  2: {
    back: [
      [cheese, 5],
      [mushrooms, 1.2],
      [mozzarella, 1],
      [onions, 0.6],
      [yellowPepper, 0.6],
      [oil, 0.6],
    ],
    middle: [
      [cheese, 5],
      [mushrooms, 1.2],
      [mozzarella, 1],
      [onions, 0.6],
      [yellowPepper, 0.6],
      [oil, 0.6],
    ],
    front: [
      [cheese, 5],
      [mushrooms, 1.2],
      [mozzarella, 1],
      [onions, 0.6],
      [yellowPepper, 0.6],
      [oil, 0.6],
    ],
  },
  3: {
    back: [
      [cheese, 4],
      [mushrooms, 1],
      [mozzarella, 1],
      [onions, 0.5],
    ],
    middle: [
      [cheese, 4],
      [mushrooms, 1],
      [mozzarella, 1],
      [onions, 0.5],
    ],
    front: [
      [cheese, 4],
      [mushrooms, 1],
      [mozzarella, 1],
      [onions, 0.5],
    ],
  },
  4: {
    back: [
      [cheese, 3],
      [mozzarella, 1.5],
      [mushrooms, 1],
    ],
    middle: [
      [cheese, 3],
      [mozzarella, 1.5],
      [mushrooms, 1],
    ],
    front: [
      [cheese, 3],
      [mozzarella, 1.5],
      [mushrooms, 1],
    ],
  },
};

// ---------------------------------------------------------------- the crust, the steam, the kitchen

/** Where the crust runs, for the steam. */
interface Crust {
  /** Its top's height at an angle round the pizza */
  heightAt: (a: number) => number;
  inside: number;
  outside: number;
}

/**
 * The crust: a puffed ring round the pizza, past the code's corners and
 * over the island's own edge down to the board. Pale gold at its lip,
 * golden over its top, browned to its foot, charred in soft spots and
 * blistered here and there.
 */
function crustRing(k: Kit): Crust {
  const { p, R } = k;
  const inside = crustInside(k);
  // Past every corner of the island's cells
  let far = inside + 1;
  for (let r = -k.Q - 12; r < k.N + k.Q + 12; r++) {
    for (let c = -k.Q - 12; c < k.N + k.Q + 12; c++) {
      if (!k.inIsland(r, c)) continue;
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      far = Math.max(
        far,
        Math.hypot(x0, z0),
        Math.hypot(x0 + 1, z0),
        Math.hypot(x0, z0 + 1),
        Math.hypot(x0 + 1, z0 + 1),
      );
    }
  }
  const outside = Math.max(far + 0.3, inside + 2.4);
  const width = outside - inside;
  const foot = -k.foot;
  const segments = 160;
  // The cheese's height under the crust, highest across its width, smoothed round
  const raw = Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    let top = 0;
    for (let d = inside - 0.6; d <= outside; d += 0.5) {
      top = Math.max(top, k.groundAt(Math.cos(a) * d, Math.sin(a) * d));
    }
    return top;
  });
  const around = (list: number[], i: number) =>
    list[((i % segments) + segments) % segments] as number;
  const highest = raw.map((_, i) => {
    let v = 0;
    for (let d = -6; d <= 6; d++) v = Math.max(v, around(raw, i + d));
    return v;
  });
  const base = highest.map((_, i) => {
    let v = 0;
    for (let d = -4; d <= 4; d++) v += around(highest, i + d);
    return v / 9;
  });
  // Its puff, its wobble and its charred spots, round the ring
  const phase = [R(0, 6.3), R(0, 6.3), R(0, 6.3)];
  const puff = (a: number) =>
    1.15 +
    0.16 * Math.sin(a * 3 + (phase[0] as number)) +
    0.1 * Math.sin(a * 7 + (phase[1] as number)) +
    0.06 * Math.sin(a * 13 + (phase[2] as number));
  const charred = Array.from({ length: segments }, () => k.rand() < 0.14);
  const lip = p("crustLip");
  const gold = p("crustGold");
  const brown = p("crustBrown");
  const footPaint = p("crustFoot");
  const char = p("char");
  const lipGold = k.pmix(lip, gold, 0.5);
  const goldBrown = k.pmix(gold, brown, 0.5);
  const charBrown = k.pmix(char, brown, 0.5);
  const brownFoot = k.pmix(brown, footPaint, 0.5);
  // The profile, from the inside out: [how far across, how high, the paint]
  // (-1: down into the pizza, -2: down to the board)
  const profiles = charred.map(
    (spot) =>
      [
        [0, -1, lip],
        [0, 0.12, lip],
        [0.12, 0.55, lipGold],
        [0.3, 0.92, gold],
        [0.5, 1, spot ? char : gold],
        [0.7, 0.9, spot ? charBrown : goldBrown],
        [0.86, 0.62, brown],
        [0.97, 0.25, brownFoot],
        [1, -2, footPaint],
      ] as const,
  );
  const point = (i: number, j: number): [number, number, number] => {
    const at = ((i % segments) + segments) % segments;
    const a = (i / segments) * Math.PI * 2;
    const [f, h] = (profiles[at] as (typeof profiles)[number])[j] as readonly [
      number,
      number,
      number,
    ];
    const d = inside + f * width;
    const y =
      h === -1 ? -0.02 : h === -2 ? foot : around(base, i) + h * puff(a);
    return [Math.cos(a) * d, y, Math.sin(a) * d];
  };
  const paintOf = (i: number, j: number) =>
    (
      (profiles[i % segments] as (typeof profiles)[number])[
        j
      ] as readonly number[]
    )[2] as number;
  const rows = (profiles[0] as (typeof profiles)[number]).length;
  for (let i = 0; i < segments; i++) {
    const a = ((i + 0.5) / segments) * Math.PI * 2;
    for (let j = 0; j + 1 < rows; j++) {
      const a0 = point(i, j);
      const b0 = point(i, j + 1);
      const a1 = point(i + 1, j);
      const b1 = point(i + 1, j + 1);
      // Outward: the profile's segment turned a quarter, up and away from its inside
      const dr = Math.hypot(b0[0], b0[2]) - Math.hypot(a0[0], a0[2]);
      const dy = b0[1] - a0[1];
      const toward: readonly [number, number, number] = [
        Math.cos(a) * -dy,
        dr,
        Math.sin(a) * -dy,
      ];
      quadToward(k.solid, [a0, b0, b1, a1], toward, [
        paintOf(i, j),
        paintOf(i, j + 1),
        paintOf(i + 1, j + 1),
        paintOf(i + 1, j),
      ]);
    }
  }
  const heightAt = (a: number) => {
    const i = Math.round((a / (Math.PI * 2)) * segments);
    return around(base, i) + puff(a);
  };
  // Blisters on its top, a few charred
  for (let n = 0; n < 34; n++) {
    const a = R(0, Math.PI * 2);
    const d = inside + R(0.32, 0.62) * width;
    const r = R(0.22, 0.42);
    const y = heightAt(a) * 0.98 - r * 0.2;
    const top = k.rand() < 0.35 ? char : gold;
    k.solid.prism(
      Math.cos(a) * d,
      Math.sin(a) * d,
      y,
      y + r * 0.45,
      r,
      8,
      top,
      brown,
    );
    k.solid.prism(
      Math.cos(a) * d,
      Math.sin(a) * d,
      y + r * 0.45,
      y + r * 0.7,
      r * 0.6,
      8,
      top,
      gold,
    );
  }
  return { heightAt, inside, outside };
}

/** A see-through white that fades out towards its edges, so a puff has no outline. */
function softPuffs() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xff_ff_ff,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying float vFacing;\n${shader.vertexShader}`.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      vec3 facingNormal = normal;
      #ifdef USE_INSTANCING
        facingNormal = mat3( instanceMatrix ) * facingNormal;
      #endif
      vFacing = abs( normalize( normalMatrix * facingNormal ).z );`,
      );
    shader.fragmentShader =
      `varying float vFacing;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n  diffuseColor.a *= vFacing * vFacing;",
      );
  };
  return material;
}

/**
 * Steam rising off the hot crust in soft puffs, drifting out and away: only
 * where the crust is well clear of the code, so no puff ever crosses it.
 */
function steam(k: Kit, crust: Crust) {
  const columns = [-170, -150, -110, -85, -20, 100].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const d = (crust.inside + crust.outside) / 2;
    return { a, d, y: crust.heightAt(a) };
  });
  const each = 8;
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const material = softPuffs();
  const count = columns.length * each;
  const puffs = new THREE.InstancedMesh(geometry, material, count);
  puffs.userData.offCode = true;
  puffs.frustumCulled = false;
  // Steam isn't solid: the shading's depth pass (an override material) leaves it out
  puffs.onBeforeRender = (_renderer, scene) => {
    if (scene.overrideMaterial) puffs.count = 0;
  };
  puffs.onAfterRender = () => {
    puffs.count = count;
  };
  const LOOK = {
    day: [0xff_ff_ff, 0.16],
    golden: [0xff_f4_e8, 0.18],
    night: [0x9a_a2_b8, 0.1],
  } as const;
  k.onLight((id) => {
    material.color.setHex(LOOK[id][0]);
    material.opacity = LOOK[id][1];
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const half = k.HALF;
  k.mover({
    object: puffs,
    update: (time) => {
      for (const [i, col] of columns.entries()) {
        for (let j = 0; j < each; j++) {
          const t = (((time * 0.16 + j / each + i * 0.37) % 1) + 1) % 1;
          const out = col.d + t * 1.2;
          const sway = Math.sin(time * 0.8 + i * 2 + t * 5) * 0.35 * t;
          const x = Math.cos(col.a) * out - Math.sin(col.a) * sway;
          const z = Math.sin(col.a) * out + Math.cos(col.a) * sway;
          const s = (0.3 + 0.9 * t) * Math.sin(Math.PI * t) ** 0.5 + 0.01;
          // Never over the code and its quiet zone
          const clear = Math.max(Math.abs(x), Math.abs(z)) - s;
          const r = clear > half + 0.3 ? s : 0.01;
          at.set(x, col.y + 0.2 + t * 5.5, z);
          scale.set(r, r * 1.3, r);
          puffs.setMatrixAt(i * each + j, m.compose(at, q, scale));
        }
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  });
}

/** The kitchen (pizza-kitchen.ts), the cheese, the pizza round the code, the crust and its steam. */
function kitchen(k: Kit) {
  // The island's round edge (island-kit.ts), the noise at its widest
  const radius = k.HALF * Math.SQRT2 + theme.rim * 0.55 + 0.9;
  pizzaKitchen(k, radius);
  sheetOf(k).draw();
  pizzaRound(k);
  steam(k, crustRing(k));
}

/** A topping round the code (`pizzaRound`): this scene's own by `name`, or drawn by `draw`. */
interface RoundFood {
  draw?: (k: Kit, x: number, z: number, y: number, size: number) => void;
  name: string;
  /** Its size (a slice's radius), picked between the two */
  size: readonly [number, number];
  weight: number;
}

/** Round the code: drawn with the cheese (`pizzaRound`), nothing a cell. */
const sauceRound = () => undefined;

export const pizza: SceneDefinition = islandScene(
  "pizza",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: eyeFood,
      timing: oliveLine,
      align: rosette,
      quiet: quietCheese,
      apron: sauceRound,
      lightGround: () => undefined,
      props: kitchen,
    }),
  2.2,
  "counter",
);

export type { RoundFood };
// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  basil,
  charred,
  cheese,
  crustInside,
  crustRing,
  eyeFood,
  kitchen,
  mozzarella,
  mushrooms,
  oil,
  oliveLine,
  olives,
  onions,
  pepperoni,
  peppers,
  pizzaRound,
  quietCheese,
  redOnion,
  rosette,
  sauceRound,
  sausage,
  sheetOf,
  steam,
  theme,
  yellowPepper,
};
