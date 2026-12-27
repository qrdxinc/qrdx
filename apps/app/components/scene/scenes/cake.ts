import { cakeParty, cakeRim, cakeSides } from "./cake-party";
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
import { leaf, orb } from "./pizza-kitchen";
import type { SceneDefinition } from "./types";

export { cupcake } from "./cupcake";

/**
 * A celebration cake on its stand on a party table (cake-party.ts). Its top
 * is the code, and all of it is real food at a cake's own size, nothing
 * built and nothing in miniature. The light modules are vanilla buttercream,
 * one soft sheet over all of them, with pale things on it now and then:
 * white sugar pearls, meringue kisses, piped cream rosettes, white chocolate
 * curls, mini marshmallows, a vanilla macaron. The dark modules are
 * chocolate ganache with dark food on it: blueberries, blackberries, dark
 * cherries, chocolate curls and squares, truffles and chocolate chips. The
 * finder eyes are food too: a square of chocolate squares round a bare ring
 * of cream, and on the core a heap of blackberries and blueberries under a
 * dark cherry. The timing rows are lines of blueberries and the small
 * alignment squares rings of blueberries round a cherry. Round the code the
 * cake runs on to its edge, a border of piped buttercream shells with
 * strawberries, four tall candles on its corners; its sides show the
 * sponge, the cream and the jam. The colour is the cake's (chocolate, berry
 * or pistachio); the backdrop picks the room, the cloth and the stand.
 */

export const CAKE_IDS = ["chocolate", "berry", "pistachio"] as const;

/** How tall the cake stands on its stand (the island's foot). */
const HEIGHT = 7;

/** The angled view's aim and how much closer it comes than the counter's (stage.ts). */
const VIEW_AIM = -0.22;
const VIEW_CLOSER = 0.92;

const theme: IslandTheme = {
  base: "chocolate",
  crystals: false,
  depth: 0.8,
  // The eyes are berries heaped a little higher than the food round them
  eyeRise: 0.6,
  flow: null,
  foot: HEIGHT,
  // A cake's top is flat
  hill: { bumps: 0, height: 0, noise: 0 },
  setting: "counter",
  // The backdrop picks the room: its striped wallpaper (the counter's
  // `tile` colours) and the tablecloth
  backdrops: {
    // Cream wallpaper striped pale pink, a pale blue cloth
    paper: {
      tile: [0xf6_ee_e2, 0xf2_dc_d8],
      grout: 0xf2_e9_dc,
      worktop: [0x9c_c0_dc, 0x96_ba_d6, 0xa2_c6_e0],
      worktopSide: 0x8c_b0_ce,
      worktopGrain: 0xb4_d2_e8,
    },
    // Grey-blue wallpaper striped paler, a buttercup cloth
    mist: {
      tile: [0xc8_d2_d8, 0xdc_e4_e8],
      grout: 0xc2_cc_d2,
      worktop: [0xf2_d4_7a, 0xee_ce_72, 0xf4_d8_84],
      worktopSide: 0xe0_c2_68,
      worktopGrain: 0xf8_e2_a0,
    },
    // Warm peach wallpaper striped cream, a teal cloth
    blush: {
      tile: [0xf2_cc_b0, 0xf8_e0_c8],
      grout: 0xec_c6_aa,
      worktop: [0x4a_8c_94, 0x46_86_8e, 0x50_92_9a],
      worktopSide: 0x40_7c_84,
      worktopGrain: 0x5e_a0_a8,
    },
    // Sage wallpaper striped paler, a terracotta cloth
    sage: {
      tile: [0xa8_c0_a0, 0xc2_d4_ba],
      grout: 0xa2_ba_9a,
      worktop: [0xc8_6a_48, 0xc2_64_42, 0xce_70_4e],
      worktopSide: 0xb4_5c_3c,
      worktopGrain: 0xd8_84_62,
    },
    // Terracotta wallpaper striped paler, a dark walnut table
    dusk: {
      tile: [0xb0_5e_46, 0xc2_78_5c],
      grout: 0xa8_58_40,
      worktop: [0x4a_30_20, 0x44_2c_1c, 0x52_36_24],
      worktopSide: 0x2a_1a_10,
      worktopGrain: 0x5a_3c_28,
    },
    // Plum wallpaper striped a little paler, a navy cloth
    night: {
      tile: [0x4a_2e_44, 0x5a_3a_52],
      grout: 0x44_2a_3e,
      worktop: [0x2a_36_5a, 0x26_32_54, 0x2e_3a_60],
      worktopSide: 0x22_2e_4e,
      worktopGrain: 0x3a_48_72,
    },
  },
  palettes: {
    chocolate: {
      // The code's ground: ganache on the dark modules, buttercream on the light
      lawn: [0x2e_16_0e, 0x32_18_10, 0x2a_14_0c],
      lawnSide: 0x4a_26_16,
      path: [0xfb_f3_e2, 0xfa_f1_de, 0xfc_f5_e6],
      pathSide: 0xec_dc_c0,
      quiet: [0xfb_f4_e4, 0xfc_f6_ea],
      // The eyes' pale rings: a warm cream (as the pizza's: near-white reads
      // greyer at night than cream does)
      moat: 0xff_fa_dc,
      moatSide: 0xe8_d8_b8,
      court: 0xff_fc_de,
      // The buttercream over the light modules, the quiet zone and the rim
      frost: [0xfb_f3_e2, 0xfa_f0_dc, 0xfc_f6_ea, 0xf9_ee_d6],
      frostSide: 0xf2_e4_c8,
      rim: [0xfb_f3_e2, 0xfa_f0_dc],
      rimSide: 0xf2_e4_c8,
      // Under the skin of the side (never seen)
      soil: 0x6a_3a_22,
      earth: 0x5a_30_1c,
      // The side: sponge, cream and jam under a thin scrape of buttercream
      sponge: [0x6a_3c_24, 0x70_40_26, 0x64_38_22],
      spongeCrumb: 0x8a_54_32,
      filling: 0xfb_f3_e4,
      jam: 0xa8_1c_2a,
      jamSide: 0x7a_10_1c,
      // Dark food: dark tops, and dark sides too (from straight above a
      // berry's side shows round its crown)
      choc: [0x3a_1e_12, 0x36_1c_10, 0x40_22_14],
      chocSide: 0x62_36_20,
      chocHigh: 0x4a_28_18,
      cocoa: 0x46_2a_1c,
      blueberry: [0x26_2c_48, 0x2a_30_4e, 0x22_28_42],
      blueberrySide: 0x34_3c_62,
      blueberryBloom: 0x7a_84_a8,
      blackberry: [0x24_0c_1a, 0x2a_10_20, 0x20_0a_18],
      blackberrySide: 0x46_16_30,
      cherry: [0x52_08_14, 0x58_0a_18],
      cherrySide: 0x9a_14_28,
      cherryShine: 0xd8_6a_7a,
      stem: 0x2e_4a_1a,
      stemSide: 0x34_48_1e,
      mint: [0x1e_4a_1e, 0x22_50_22],
      mintTip: 0x24_52_24,
      sprinkleDark: [0x2a_14_0c, 0x30_18_0e],
      // Pale food on the buttercream (pale tops)
      pearl: [0xfa_f6_ee, 0xf6_f2_ea],
      pearlSide: 0xd8_d2_c8,
      meringue: [0xff_fb_f2, 0xfd_f8_ee],
      meringueSide: 0xee_e2_cc,
      cream: [0xff_fb_f0, 0xfe_f8_ea],
      creamSide: 0xee_e2_ca,
      whiteChoc: [0xfb_f4_e2, 0xf8_f0_dc],
      whiteChocSide: 0xe0_d0_b0,
      mallow: [0xfd_f8_f0, 0xf9_dc_e4],
      mallowSide: 0xe8_d6_d0,
      macaron: [0xf8_ee_d8, 0xfa_f2_e0],
      macaronSide: 0xe6_d2_ac,
      macaronFill: 0xfb_f4_e6,
      // Round the code, where nothing is read: the cake's real colours
      strawberry: [0xd8_1e_2a, 0xcc_1a_26, 0xe0_26_30],
      strawberryLow: 0xa8_12_1e,
      strawberrySeed: 0xf4_d8_6a,
      strawberryLeaf: 0x3a_8a_2a,
      sprinkle: [0xf4_a0_b8, 0x9a_d0_f0, 0xf6_e0_7a, 0xb8_e6_a8, 0xd8_b8_f4],
      candle: [0xf6_a8_c0, 0xfb_f6_ee, 0x9a_d0_f0, 0xf6_e0_7a],
      candleStripe: [0xe8_5a_86, 0x5a_9a_d8, 0xf0_b8_3a, 0x7a_c0_6a],
      wick: 0x2a_22_1c,
      flame: [0xff_8a_2a, 0xff_c8_4a, 0xff_f2_b8],
      // The cake board: gold foil, its sheen, a satin ribbon round its edge
      cakeBoard: [0xe2_c0_6a, 0xf6_e2_9a],
      cakeBoardSide: 0xc8_a0_48,
      cakeBoardRibbon: 0xf4_c8_d4,
      // The party on the table and the wall (cake-party.ts)
      plateTop: 0xfa_f8_f4,
      plateSide: 0xe0_dc_d4,
      steel: 0xc8_cc_d0,
      giftPaper: [0x5a_9a_d8, 0xf4_a0_b8, 0xf6_e0_7a, 0x7a_c0_9a],
      giftRibbon: [0xf6_e0_7a, 0xfb_f6_ee, 0xe8_5a_86, 0xfb_f6_ee],
      giftDot: [0xfb_f6_ee, 0xfb_f6_ee, 0xe8_5a_86, 0xfb_f6_ee],
      hat: [0x9a_d0_f0, 0xf4_a0_b8],
      hatStripe: [0xfb_f6_ee, 0xf6_e0_7a],
      hatPom: [0xf6_e0_7a, 0x9a_d0_f0],
      glass: 0xdc_ea_ee,
      lemonade: 0xf6_e8_8a,
      lemonadeLow: 0xe8_d4_6a,
      lemonadeTop: 0xfa_ee_a8,
      straw: [0xe8_5a_86, 0x5a_9a_d8],
      strawStripe: 0xfb_f6_ee,
      confetti: [
        0xf4_a0_b8, 0x9a_d0_f0, 0xf6_e0_7a, 0xb8_e6_a8, 0xd8_b8_f4, 0xfb_f6_ee,
      ],
      buntingString: 0xf2_ec_e0,
      bunting: [0xf4_a0_b8, 0x9a_d0_f0, 0xf6_e0_7a, 0xb8_e6_a8, 0xd8_b8_f4],
      fairy: 0xff_e2_a0,
      balloon: [0xe8_5a_86, 0x5a_9a_d8, 0xf0_b8_3a, 0x7a_c0_6a, 0xb0_86_e0],
      balloonString: 0xf2_ec_e0,
    },
    // Blackcurrant ganache and blackberries, pale pink buttercream, more jam
    berry: {
      lawn: [0x34_10_20, 0x38_12_24, 0x30_0e_1c],
      lawnSide: 0x5e_1e_3a,
      // A blush cream (a real pink greys under the night light), pinker on the rim
      path: [0xfe_f2_ea, 0xfd_f0_e8, 0xfe_f4_ec],
      pathSide: 0xf0_c8_d4,
      quiet: [0xfe_f2_ea, 0xfe_f4_ec],
      frost: [0xfe_f2_ea, 0xfd_ef_e7, 0xfe_f4_ec, 0xfd_ee_e6],
      frostSide: 0xf2_cc_d8,
      rim: [0xfe_ee_f2, 0xfd_ea_ee],
      rimSide: 0xf2_cc_d8,
      choc: [0x3a_12_24, 0x36_10_20, 0x40_16_28],
      chocSide: 0x6a_22_40,
      chocHigh: 0x4a_1a_30,
      sponge: [0xec_c4_86, 0xf0_ca_8e, 0xe6_be_80],
      spongeCrumb: 0xd8_a8_62,
      jam: 0x8a_10_3a,
      jamSide: 0x6a_0c_2a,
      soil: 0xec_c4_86,
      earth: 0xd8_a8_62,
    },
    // Dark chocolate on pistachio buttercream, a green sponge
    pistachio: {
      lawn: [0x26_16_0e, 0x2a_18_10, 0x22_14_0c],
      path: [0xee_f4_d6, 0xec_f2_d2, 0xf0_f6_da],
      pathSide: 0xd2_e0_ac,
      quiet: [0xee_f4_d8, 0xf0_f6_dc],
      frost: [0xee_f4_d6, 0xea_f2_d0, 0xf2_f6_de, 0xe8_f0_cc],
      frostSide: 0xd6_e4_b2,
      rim: [0xee_f4_d6, 0xea_f2_d0],
      rimSide: 0xd6_e4_b2,
      sponge: [0xb8_c8_7a, 0xc0_ce_82, 0xb0_c2_72],
      spongeCrumb: 0x9a_ae_5c,
      filling: 0xfb_f6_e4,
      jam: 0x7a_8e_2a,
      jamSide: 0x5a_6e_1c,
      soil: 0xb8_c8_7a,
      earth: 0x9a_ae_5c,
    },
  },
  rim: 3,
  shape: "square",
  vines: false,
};

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;
/** How far a part keeps inside its rectangle: a little past the kit's margin. */
const IN = MARGIN + 0.02;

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

// ---------------------------------------------------------------- shapes

/** A round piece lying flat along `a`: a cylinder from one end to the other (a curl, a stick). */
export function lying(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
  r: number,
  side: number,
  end: number,
  segments = 8,
) {
  const dx = Math.cos(a);
  const dz = Math.sin(a);
  const px = -dz;
  const pz = dx;
  const ring = (t: number, i: number): V3 => {
    const th = (i / segments) * TAU;
    const off = Math.cos(th) * r;
    return [
      x + dx * t + px * off,
      y + r + Math.sin(th) * r,
      z + dz * t + pz * off,
    ];
  };
  const h = length / 2;
  for (let i = 0; i < segments; i++) {
    const th = ((i + 0.5) / segments) * TAU;
    quadToward(
      geo,
      [ring(-h, i), ring(h, i), ring(h, i + 1), ring(-h, i + 1)],
      [px * Math.cos(th), Math.sin(th), pz * Math.cos(th)],
      [side, side, side, side],
    );
    triToward(
      geo,
      ring(h, i),
      ring(h, i + 1),
      [x + dx * h, y + r, z + dz * h],
      [dx, 0, dz],
      [end, end, end],
    );
    triToward(
      geo,
      ring(-h, i),
      ring(-h, i + 1),
      [x - dx * h, y + r, z - dz * h],
      [-dx, 0, -dz],
      [end, end, end],
    );
  }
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
 * Piped cream: a star nozzle's swirl, tiers of a star outline each smaller
 * and turned a little, to a soft point. `r` across its foot.
 */
export function piped(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  r: number,
  height: number,
  top: number,
  side: number,
  points = 7,
) {
  const tiers = [
    [1, 0.22],
    [0.92, 0.2],
    [0.74, 0.2],
    [0.52, 0.18],
    [0.3, 0.12],
    [0.12, 0.08],
  ] as const;
  let at = y;
  let turn = 0;
  for (const [s, h] of tiers) {
    slab(
      geo,
      starOutline(x, z, r * s, 0.72, points, turn),
      at,
      at + h * height,
      top,
      side,
      0,
    );
    at += h * height;
    turn += 0.35;
  }
}

// ---------------------------------------------------------------- the dark food

/** A blueberry: a little squashed, its dusty bloom round its sides, its crown on top. */
function blueberry(k: Kit, x: number, z: number, y: number, r = 0.4) {
  const top = k.p("blueberry");
  orb(
    k.solid,
    x,
    y + r * 0.82,
    z,
    r,
    { top, side: k.p("blueberrySide"), low: k.p("blueberryBloom") },
    { rings: 5, segments: 10, squash: 0.82 },
  );
  // The crown: a small dark star sunk in its top
  slab(
    k.solid,
    starOutline(x, z, r * 0.3, 0.5, 5, k.rand()),
    y + r * 1.55,
    y + r * 1.66,
    k.p("blackberry"),
    top,
  );
}

/** A blackberry: drupelets heaped round an oval, deep purple-black. */
function blackberry(k: Kit, x: number, z: number, y: number, r = 0.42) {
  const top = k.p("blackberry");
  const side = k.p("blackberrySide");
  const d = r * 0.36;
  const rings = [
    [0.86, 7, 0.32],
    [0.92, 8, 0.72],
    [0.7, 7, 1.12],
    [0.34, 4, 1.42],
  ] as const;
  const a0 = k.rand() * TAU;
  for (const [ring, count, lift] of rings) {
    for (let i = 0; i < count; i++) {
      const a = a0 + ((i + (lift > 1 ? 0.5 : 0)) / count) * TAU;
      orb(
        k.solid,
        x + Math.cos(a) * (r - d) * ring,
        y + lift * r * 0.9,
        z + Math.sin(a) * (r - d) * ring,
        d,
        { top, side, low: side },
        { rings: 3, segments: 6 },
      );
    }
  }
  orb(k.solid, x, y + r * 1.6, z, d, { top, side }, { rings: 3, segments: 6 });
}

/** A dark cherry with its stem, `r` round; the stem leans and stays over its own square. */
function cherry(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("cherry");
  orb(
    k.solid,
    x,
    y + r * 0.9,
    z,
    r,
    { top, side: k.p("cherrySide"), low: k.p("cherrySide") },
    { rings: 7, segments: 12, squash: 0.92 },
  );
  // The stem from the dimple, bending over (its top dark: seen from above)
  const a = k.rand() * TAU;
  const lean = r * 0.5;
  const steps = 4;
  let last: V3 = [x, y + r * 1.72, z];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const next: V3 = [
      x + Math.cos(a) * lean * t * t,
      y + r * 1.72 + r * 0.85 * t,
      z + Math.sin(a) * lean * t * t,
    ];
    stemPiece(k.solid, last, next, r * 0.07, k.p("stem"), k.p("stemSide"));
    last = next;
  }
}

/** A short square piece of stem from `a` to `b`. */
function stemPiece(
  geo: Geo,
  a: V3,
  b: V3,
  w: number,
  top: number,
  side: number,
) {
  geo.box(
    Math.min(a[0], b[0]) - w,
    a[1],
    Math.min(a[2], b[2]) - w,
    Math.max(a[0], b[0]) + w,
    b[1],
    Math.max(a[2], b[2]) + w,
    { top, side },
  );
}

/** A chocolate truffle dusted with cocoa. */
function truffle(k: Kit, x: number, z: number, y: number, r: number) {
  orb(
    k.solid,
    x,
    y + r * 0.85,
    z,
    r,
    { top: k.p("cocoa"), side: k.p("choc"), low: k.p("chocSide") },
    { rings: 6, segments: 12, squash: 0.88 },
  );
}

/** A square of chocolate, its top bevelled, `w` across. */
function chocSquare(
  k: Kit,
  x: number,
  z: number,
  y: number,
  w: number,
  h = 0.22,
) {
  const side = k.p("chocSide");
  k.solid.cbox(x, z, w, w, y, y + h * 0.7, { top: k.p("choc"), side });
  k.solid.cbox(x, z, w * 0.8, w * 0.8, y + h * 0.7, y + h, {
    top: k.p("chocHigh"),
    side: k.p("choc"),
  });
}

/** A curl of chocolate lying along `a`. */
function chocCurl(
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
  r: number,
) {
  lying(k.solid, x, z, y, a, length, r, k.p("choc"), k.p("chocSide"), 7);
}

/** A chocolate chip: a squat cone. */
function chip(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("choc");
  k.solid.prism(x, z, y, y + r * 0.35, r, 8, top, k.p("chocSide"));
  k.solid.cone(x, z, y + r * 0.35, r * 0.85, r * 0.9, 8, top);
}

/** Chocolate sprinkles over the ganache. */
function darkSprinkles(k: Kit, s: Slot) {
  const n = Math.round(s.area * 3);
  for (let i = 0; i < n; i++) {
    const a = k.rand() * Math.PI;
    const len = k.R(0.12, 0.2);
    const half = len / 2 + 0.03;
    lying(
      k.solid,
      k.R(s.x0 + IN + half, s.x1 - IN - half),
      k.R(s.z0 + IN + half, s.z1 - IN - half),
      s.g,
      a,
      len,
      0.025,
      k.p("sprinkleDark"),
      k.p("sprinkleDark"),
      4,
    );
  }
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

/** Blueberries: one a module, now and then two small ones. */
function blueberries(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      blueberry(
        k,
        x + k.R(-0.04, 0.04),
        z + k.R(-0.04, 0.04),
        s.g,
        k.R(0.38, 0.42),
      );
    }
  }
}

/** Blackberries: one a module, or one big one on a square. */
function blackberries(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  const { length, point, width } = along(s);
  if (width >= 2) {
    const n = Math.max(1, Math.round(length / width));
    for (let i = 0; i < n; i++) {
      const [x, z] = point(
        width / 2 + i * ((length - width) / Math.max(1, n - 1)),
      );
      blackberry(k, x, z, s.g, width / 2 - IN - 0.04);
    }
    return;
  }
  for (let i = 0; i < Math.round(length); i++) {
    const [x, z] = point(i + 0.5);
    blackberry(k, x, z, s.g, 0.44);
  }
}

/** Dark cherries: one on a square, small ones along a strip. */
function cherries(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  const { length, point, width } = along(s);
  if (width >= 2) {
    const [x, z] = centre(s);
    cherry(k, x, z, s.g, Math.min(0.62, width / 2 - IN - 0.12));
    return;
  }
  for (let i = 0; i < Math.round(length); i++) {
    const [x, z] = point(i + 0.5);
    if (i % 2 === 0) cherry(k, x, z, s.g, 0.4);
    else blueberry(k, x, z, s.g, 0.4);
  }
}

/** Chocolate curls lying along the rectangle, a shard or two beside them. */
function curls(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  const { angle, length, point, width } = along(s);
  const rows = Math.max(1, Math.round(width));
  for (let j = 0; j < rows; j++) {
    const off = j + 0.5 - width / 2;
    const n = length > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const len = (length - 2 * IN - 0.1) / n - 0.06;
      const [px, pz] = point(IN + 0.05 + (i + 0.5) * (len + 0.06));
      const r = k.R(0.14, 0.2);
      const tilt = k.R(-0.08, 0.08);
      chocCurl(
        k,
        px + (angle ? off : 0),
        pz + (angle ? 0 : off),
        s.g,
        angle + tilt,
        Math.min(len, length - 2 * IN - 0.2),
        r,
      );
    }
  }
}

/** Squares of chocolate: one a module, or a bigger one in four pieces on a square. */
function squares(k: Kit, s: Slot) {
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  if (w === d && w >= 2) {
    const [x, z] = centre(s);
    const piece = (w - 2 * IN) / 2 - 0.04;
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      chocSquare(
        k,
        x + (dx * (piece + 0.04)) / 2,
        z + (dz * (piece + 0.04)) / 2,
        s.g,
        piece,
        0.26,
      );
    }
    return;
  }
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      chocSquare(
        k,
        s.x0 + c + 0.5,
        s.z0 + r + 0.5,
        s.g,
        1 - 2 * IN - 0.04,
        0.24,
      );
    }
  }
}

/** Truffles: one on a square, small ones along a strip. */
function truffles(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  const { length, point, width } = along(s);
  if (width >= 2) {
    const [x, z] = centre(s);
    truffle(k, x, z, s.g, width / 2 - IN - 0.08);
    return;
  }
  for (let i = 0; i < Math.round(length); i++) {
    const [x, z] = point(i + 0.5);
    truffle(k, x, z, s.g, 0.4);
  }
}

/** Chocolate chips scattered on the ganache. */
function chips(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const n = 2 + Math.floor(k.rand() * 2);
      for (let i = 0; i < n; i++) {
        const rr = k.R(0.14, 0.18);
        chip(
          k,
          k.R(s.x0 + c + IN + rr, s.x0 + c + 1 - IN - rr),
          k.R(s.z0 + r + IN + rr, s.z0 + r + 1 - IN - rr),
          s.g,
          rr,
        );
      }
    }
  }
}

/** A few fruits together on a big rectangle: a cherry, blackberries, blueberries. */
function fruit(k: Kit, s: Slot) {
  darkSprinkles(k, s);
  const cells: [number, number][] = [];
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) cells.push([s.x0 + c + 0.5, s.z0 + r + 0.5]);
  }
  for (const [i, [x, z]] of cells.entries()) {
    const pick = (i + Math.floor(k.rand() * 3)) % 3;
    if (pick === 0) blackberry(k, x, z, s.g, 0.44);
    else if (pick === 1) blueberry(k, x, z, s.g, 0.4);
    else cherry(k, x, z, s.g, 0.4);
  }
}

// ---------------------------------------------------------------- the buttercream

/** The buttercream's heights over the ground: at its edge, and in its middle. */
const FROST = { edge: 0.03, low: 0.12, high: 0.24, pull: 0.3 } as const;

interface Frosting {
  /** The buttercream's top at a point (the ground where there's none) */
  at: (x: number, z: number) => number;
  draw: () => void;
}

const frostings = new WeakMap<Kit, Frosting>();

/**
 * The vanilla buttercream: one soft sheet over every light module of the
 * code, its quiet zone and the cake's top round it out to the edge, sloping
 * down to the ganache at its edge, its corners rounded where it meets the
 * ganache on two sides, so light modules join into one smooth top. Never
 * on a dark module or an eye's pale moat or courtyard (kept bare).
 */
function frostingOf(k: Kit): Frosting {
  const known = frostings.get(k);
  if (known) return known;
  const { N, Q } = k;
  const byEye = (r: number, c: number) =>
    k.eyes.some(
      (e) => r >= e.r - 1 && r <= e.r + 7 && c >= e.c - 1 && c <= e.c + 7,
    );
  const frosted = (r: number, c: number) => {
    if (!k.inIsland(r, c)) return false;
    const inCode = r >= -Q && c >= -Q && r < N + Q && c < N + Q;
    if (!inCode) return true;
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
      for (const c of cols) if (!frosted(r, c)) return FROST.edge;
    }
    const x = k.X0(0) + i / 2;
    const z = k.Z0(0) + j / 2;
    return (
      FROST.low +
      (FROST.high - FROST.low) * smooth(k, x * 0.7 + 31, z * 0.7 + 57)
    );
  };
  const at = (x: number, z: number) => {
    const c = Math.floor(x - k.X0(0));
    const r = Math.floor(z - k.Z0(0));
    const g = k.G(r, c);
    if (!frosted(r, c)) return g;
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
      id = k.p("frost", {
        pick: Math.min(
          3,
          Math.floor(smooth(k, i * 0.35 + 3, j * 0.35 + 9) * 4),
        ),
      });
      paints.set(key, id);
    }
    return id;
  };
  const draw = () => {
    const reach = k.Q + 8;
    for (let r = -reach; r < N + reach; r++) {
      for (let c = -reach; c < N + reach; c++) {
        if (!frosted(r, c)) continue;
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
        // A corner with ganache (or the cake's edge) on both its sides is rounded off
        for (const [a, b] of [
          [0, 0],
          [2, 0],
          [0, 2],
          [2, 2],
        ] as const) {
          const side = !frosted(r, c + (a === 0 ? -1 : 1));
          const end = !frosted(r + (b === 0 ? -1 : 1), c);
          if (side && end) {
            const p = (pts[a] as V3[])[b] as V3;
            (pts[a] as V3[])[b] = [
              p[0] + (a === 0 ? FROST.pull : -FROST.pull),
              g + FROST.edge,
              p[2] + (b === 0 ? FROST.pull : -FROST.pull),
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
      }
    }
  };
  const frosting = { at, draw };
  frostings.set(k, frosting);
  return frosting;
}

/** Where a light rectangle's food sits: on the buttercream. */
const onFrost = (k: Kit) => {
  const sheet = frostingOf(k);
  return (x: number, z: number) => sheet.at(x, z) - 0.015;
};

// ---------------------------------------------------------------- the pale food

/** A sugar pearl. */
function pearl(k: Kit, x: number, z: number, y: number, r: number) {
  orb(
    k.solid,
    x,
    y + r * 0.8,
    z,
    r,
    { top: k.p("pearl"), side: k.p("pearl"), low: k.p("pearlSide") },
    { rings: 3, segments: 6 },
  );
}

/** A meringue kiss: a piped swirl to a point. */
function meringue(k: Kit, x: number, z: number, y: number, r: number) {
  piped(k.solid, x, z, y, r, r * 1.6, k.p("meringue"), k.p("meringueSide"), 6);
}

/** A rosette of whipped cream. */
function rosette(k: Kit, x: number, z: number, y: number, r: number) {
  piped(k.solid, x, z, y, r, r * 1.15, k.p("cream"), k.p("creamSide"), 8);
}

/** A mini marshmallow, white or pale pink. */
function marshmallow(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("mallow");
  k.solid.prism(x, z, y, y + r * 1.2, r, 10, top, k.p("mallowSide"));
}

/** A vanilla macaron lying flat: two domed shells and their filling. */
function macaron(k: Kit, x: number, z: number, y: number, r: number) {
  const shell = k.p("macaron");
  const side = k.p("macaronSide");
  k.solid.prism(x, z, y, y + r * 0.22, r * 0.94, 16, shell, side);
  k.solid.prism(
    x,
    z,
    y + r * 0.22,
    y + r * 0.34,
    r * 0.9,
    16,
    shell,
    k.p("macaronFill"),
  );
  k.solid.prism(x, z, y + r * 0.34, y + r * 0.5, r, 16, shell, side);
  k.solid.prism(x, z, y + r * 0.5, y + r * 0.62, r * 0.84, 16, shell, shell);
}

/** The buttercream, calm: a few sugar pearls now and then. */
function buttercream(k: Kit, s: Slot) {
  const y = onFrost(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      if (k.rand() > 0.3) continue;
      const rr = k.R(0.08, 0.12);
      const x = k.R(s.x0 + c + IN + rr, s.x0 + c + 1 - IN - rr);
      const z = k.R(s.z0 + r + IN + rr, s.z0 + r + 1 - IN - rr);
      pearl(k, x, z, y(x, z), rr);
    }
  }
}

function pearls(k: Kit, s: Slot) {
  const y = onFrost(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      for (let i = 0; i < 3; i++) {
        const rr = k.R(0.08, 0.13);
        const x = k.R(s.x0 + c + IN + rr, s.x0 + c + 1 - IN - rr);
        const z = k.R(s.z0 + r + IN + rr, s.z0 + r + 1 - IN - rr);
        pearl(k, x, z, y(x, z), rr);
      }
    }
  }
}

function meringues(k: Kit, s: Slot) {
  const y = onFrost(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      if (s.area > 1 && k.rand() < 0.4) continue;
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      meringue(k, x, z, y(x, z), 0.38);
    }
  }
}

function rosettes(k: Kit, s: Slot) {
  const y = onFrost(k);
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  if (w === d && w >= 2) {
    const [x, z] = centre(s);
    rosette(k, x, z, y(x, z), w / 2 - IN - 0.06);
    return;
  }
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      const x = s.x0 + c + 0.5;
      const z = s.z0 + r + 0.5;
      rosette(k, x, z, y(x, z), 0.4);
    }
  }
}

function whiteCurls(k: Kit, s: Slot) {
  const y = onFrost(k);
  const { angle, length, point } = along(s);
  const len = length - 2 * IN - 0.16;
  for (const off of [-0.18, 0.16]) {
    const [px, pz] = point(length / 2);
    const x = px + (angle ? off : 0);
    const z = pz + (angle ? 0 : off);
    lying(
      k.solid,
      x,
      z,
      y(x, z),
      angle + k.R(-0.06, 0.06),
      len * k.R(0.75, 0.95),
      k.R(0.1, 0.13),
      k.p("whiteChoc"),
      k.p("whiteChocSide"),
      7,
    );
  }
}

function marshmallows(k: Kit, s: Slot) {
  const y = onFrost(k);
  for (let r = 0; r < s.h; r++) {
    for (let c = 0; c < s.w; c++) {
      for (const [dx, dz] of [
        [0.3, 0.32],
        [0.68, 0.62],
      ] as const) {
        const x = s.x0 + c + dx;
        const z = s.z0 + r + dz;
        marshmallow(k, x, z, y(x, z), 0.2);
      }
    }
  }
}

function macarons(k: Kit, s: Slot) {
  const y = onFrost(k);
  const { length, point, width } = along(s);
  if (width < 2) {
    buttercream(k, s);
    return;
  }
  const n = Math.max(1, Math.round(length / width));
  for (let i = 0; i < n; i++) {
    const [x, z] = point(
      width / 2 + i * ((length - width) / Math.max(1, n - 1)),
    );
    macaron(k, x, z, y(x, z), width / 2 - IN - 0.06);
  }
}

// ---------------------------------------------------------------- the eyes, timing and alignment

/**
 * A finder eye in food: a square of chocolate squares on its dark ring, its
 * cream courtyard bare, and on its core blackberries and blueberries heaped
 * under a dark cherry and a mint leaf, a little higher than the rest.
 */
const eyeFood = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0 } = eye;
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 7; j++) {
      if (i > 0 && i < 6 && j > 0 && j < 6) continue;
      chocSquare(k, x0 + i + 0.5, z0 + j + 0.5, g, 1 - 2 * IN, 0.34);
    }
  }
  const x = x0 + 3.5;
  const z = z0 + 3.5;
  // The heap: blackberries round the core's edge, blueberries in between, more on top
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const bx = x0 + 2 + i + 0.5;
      const bz = z0 + 2 + j + 0.5;
      if ((i + j) % 2 === 0) blackberry(k, bx, bz, g, 0.45);
      else blueberry(k, bx, bz, g, 0.42);
    }
  }
  const a0 = k.rand() * TAU;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i / 4) * TAU;
    const bx = x + Math.cos(a) * 0.62;
    const bz = z + Math.sin(a) * 0.62;
    if (i % 2 === 0) blackberry(k, bx, bz, g + 0.62, 0.42);
    else blueberry(k, bx, bz, g + 0.6, 0.4);
  }
  cherry(k, x, z, g + 1.1, 0.56);
  leaf(
    k.solid,
    [x + 0.1, g + 2.05, z],
    a0 + 1,
    0.7,
    0.4,
    0.2,
    k.p("mint"),
    k.p("mintTip"),
  );
  leaf(
    k.solid,
    [x - 0.05, g + 2.07, z + 0.05],
    a0 + 2.3,
    0.62,
    0.36,
    0.24,
    k.p("mint"),
    k.p("mintTip"),
  );
};

/** The timing rows: a line of blueberries on the dark modules (the light ones are buttercream). */
const berryLine = (k: Kit, r: number, c: number, g: number, dark: boolean) => {
  if (dark) blueberry(k, k.X0(c) + 0.5, k.Z0(r) + 0.5, g, 0.38);
};

/** An alignment square: a ring of blueberries round it, a cherry in its middle. */
const berryRing = (k: Kit, ar: number, ac: number, g: number) => {
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      if (Math.max(Math.abs(r - ar), Math.abs(c - ac)) !== 2) continue;
      blueberry(k, k.X0(c) + 0.5, k.Z0(r) + 0.5, g, 0.4);
    }
  }
  cherry(k, k.X0(ac) + 0.5, k.Z0(ar) + 0.5, g, 0.42);
};

/** The quiet zone: buttercream, a sugar pearl now and then. */
const quietFrost = (k: Kit, r: number, c: number, _g: number) => {
  const h = k.hash(r * 31 + 7, c * 17 + 3);
  if (h < 0.86) return;
  const y = onFrost(k);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const rr = k.R(0.08, 0.12);
  const x = k.R(x0 + IN + rr, x0 + 1 - IN - rr);
  const z = k.R(z0 + IN + rr, z0 + 1 - IN - rr);
  pearl(k, x, z, y(x, z), rr);
};

/** The dark rectangles: ganache with dark food on it, one kind a rectangle, sized to it. */
const darkRow = (
  list: readonly (readonly [(k: Kit, s: Slot) => void, number])[],
) => ({ back: list, middle: list, front: list });

const dark: SlotTable = {
  1: darkRow([
    [blueberries, 4],
    [blackberries, 2],
    [chips, 1.4],
    [squares, 1],
    [truffles, 0.8],
    [cherries, 0.8],
  ]),
  2: darkRow([
    [curls, 3],
    [blueberries, 2],
    [blackberries, 1.4],
    [cherries, 1],
    [squares, 1],
    [chips, 0.6],
  ]),
  3: darkRow([
    [curls, 2.5],
    [fruit, 2],
    [blueberries, 1],
    [squares, 1],
  ]),
  4: darkRow([
    [cherries, 2],
    [blackberries, 2],
    [truffles, 1.5],
    [squares, 1.2],
    [fruit, 1.5],
  ]),
};

/** The light rectangles: the buttercream, mostly calm, with pale things on it now and then. */
const light: SlotTable = {
  1: darkRow([
    [buttercream, 7],
    [pearls, 1.2],
    [meringues, 0.8],
    [rosettes, 0.8],
    [marshmallows, 0.5],
  ]),
  2: darkRow([
    [buttercream, 5],
    [whiteCurls, 1.2],
    [rosettes, 0.8],
    [pearls, 0.8],
    [meringues, 0.6],
  ]),
  3: darkRow([
    [buttercream, 4],
    [whiteCurls, 1],
    [meringues, 0.8],
    [pearls, 0.6],
  ]),
  4: darkRow([
    [buttercream, 3],
    [macarons, 1.4],
    [rosettes, 1],
    [meringues, 0.6],
  ]),
};

/** The cake round the code (cake-party.ts): its buttercream, its edge, its sides, its stand, the party. */
function party(k: Kit) {
  frostingOf(k).draw();
  const edge = k.HALF + theme.rim;
  cakeRim(k, edge, frostingOf(k).at);
  cakeSides(k, edge, HEIGHT);
  cakeParty(k, edge, HEIGHT);
}

/** Round the code: drawn with the buttercream and the edge (`party`), nothing a cell. */
const plainRim = () => undefined;

const scene = islandScene(
  "cake",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: eyeFood,
      timing: berryLine,
      align: berryRing,
      quiet: quietFrost,
      apron: plainRim,
      lightGround: () => undefined,
      props: party,
    }),
  2.2,
  "counter",
);

/** The cake stands tall on its stand: the angled view backs off and aims lower to keep it all. */
export const cake: SceneDefinition = {
  ...scene,
  island: {
    setting: "counter",
    turnSeconds: 2.2,
    view: { aim: VIEW_AIM, closer: VIEW_CLOSER },
  },
};

// Generate builds its scenes from this scene's own pieces
// (components/scene/generated/world-parts.ts). Exported only: nothing
// here changes how this scene is drawn.
export {
  berryLine,
  berryRing,
  blackberries,
  blueberries,
  buttercream,
  cherries,
  chips,
  curls,
  eyeFood,
  fruit,
  macarons,
  marshmallows,
  meringues,
  party,
  pearls,
  plainRim,
  frostingOf,
  HEIGHT,
  quietFrost,
  rosettes,
  squares,
  theme,
  truffles,
  whiteCurls,
};
