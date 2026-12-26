import * as THREE from "three";
import type { Geo, Kit } from "./island-kit";
import { ball, quadToward } from "./island-settings";
import { puff } from "./land-settings";
import { cottage } from "./village-houses";

/**
 * Round the lighthouse's rock (scenes/lighthouse.ts), outside the code.
 * The rock is the end of a headland: the coast (`coastAt`) runs across the
 * view behind it, so the mainland goes on out of the frame behind and to
 * the left and the sea lies in front and to the right. From straight
 * above that reads as a coast, never as an island.
 *
 * - its rim: sea turf with thrift, gorse and heather, granite boulders
 *   (gorse and tufts where it meets the mainland), a few sheep and lobster
 *   pots, a low granite kerb along the path round the top, and boulders
 *   down its edge into the water;
 * - the mainland: cliffs along the coast with foam at their foot, a coast
 *   path along the top, a patchwork of grass, pasture, hay and ploughed
 *   fields with hedges and a few wind-bent trees, moor on the higher
 *   ground, and hamlets of white cottages;
 * - the sea: shallows pale over the rock's foot, deeper blue further out,
 *   wave crests on it, rollers coming in and breaking into foam on the
 *   boulders (movers, all outside the code's square);
 * - a timber jetty with a rowing boat on the front, a slipway on the
 *   right, sea stacks out in the bay on the right;
 * - sailboats out on the water, buoys bobbing, gulls wheeling behind the
 *   rock.
 *
 * Nothing that moves comes over the code or its quiet zone, and the gulls
 * keep behind or wide of the rock so the lighthouse and the eyes stay in
 * sight.
 */

type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const DEG = Math.PI / 180;
/** The sea's surface (the rock's ground starts at 0). */
export const SEA_Y = -0.38;

/** The sea's and the shore's colours (a palette can change any of them). */
export const SEA_PALETTE = {
  seaShallow: [0x5a_c0_c0, 0x60_c4_c4],
  seaMid: [0x2e_92_b0, 0x32_96_b2],
  seaDeep: [0x1e_66_96, 0x20_6a_98],
  seaFar: [0x2a_6a_96, 0x2c_6c_98],
  crest: [0xe2_f0_f4, 0xd8_ea_f0],
  shoreRock: [0x8e_8a_84, 0x98_94_8c, 0x84_80_7a],
  shoreRockTop: [0xa8_a4_9c, 0xb0_ac_a4, 0x9e_9a_92],
  shoreRockWet: [0x4e_4c_4a, 0x56_52_4e],
  weed: [0x5c_5a_2a, 0x66_60_2e],
  stackTop: [0x6a_9a_4a, 0x72_a0_4e],
  coastCliff: [0xa0_9a_90, 0x96_90_86, 0xaa_a4_9a],
  coastTop: [0x6e_9c_50, 0x78_a4_56, 0x66_94_4a],
  coastHill: [0x5a_86_5a, 0x62_8e_60],
  coastWall: [0xf4_f2_ec, 0xee_ec_e4],
  coastRoof: [0x3a_3e_46, 0x46_3a_36],
  boatHull: [0xf4_f2_ec, 0x1e_3a_5e, 0xb0_36_2a, 0x2a_6a_5a],
  boatDeck: [0xc8_a0_70, 0xc0_96_66],
  boatTrim: [0x2a_28_26, 0xf0_ec_e2],
  sailCloth: [0xfa_f6_ee, 0xf2_e8_d4, 0xe8_6a_4a],
  mast: 0x8a_6a_4a,
  buoy: [0xd0_3a_2e, 0x2e_8a_4a],
  buoyTop: 0x2a_28_26,
  slip: [0xc8_c4_bc, 0xc2_be_b6],
  slipSide: 0x9a_96_8e,
  jetty: [0x9a_7a_56, 0x8e_70_4e],
  jettySide: [0x6a_52_3a, 0x5e_48_34],
  kerb: [0xb4_b0_a8, 0xbc_b8_b0],
  kerbSide: [0x8a_86_7e, 0x80_7c_74],
  // The mainland: fields parted by hedges, a coast path along the cliffs
  fieldGrass: [0x6e_9c_4a, 0x76_a4_50, 0x68_94_44],
  fieldPasture: [0x5a_8a_40, 0x60_90_46, 0x56_84_3c],
  fieldHay: [0xc4_b8_6a, 0xcc_c0_72, 0xbc_b0_62],
  fieldPlough: [0x8a_6a_4a, 0x92_70_50, 0x82_64_44],
  moor: [0x7a_7a_52, 0x72_70_4e, 0x80_7e_58],
  hedgeTop: [0x3e_6a_2e, 0x46_72_32, 0x38_62_2a],
  hedgeSide: [0x2e_54_24, 0x34_5c_28],
  coastPath: [0xe4_dc_c8, 0xde_d6_c2],
} as const;

/** The rock's rim round its code and quiet zone (the theme's `rim`). */
export const ROCK_RIM = 4;
const YAW = 38 * DEG;
const SIN = Math.sin(YAW);
const COS = Math.cos(YAW);

/** The rock's reach: its round edge, past the square's corners. */
const reachOf = (k: Kit) => k.HALF * Math.SQRT2 + ROCK_RIM * 0.55;

/**
 * The mainland's coast: how far towards the angled camera the land comes,
 * at `lat` across the view. It runs behind the rock (the headland juts
 * from it), comes forward round the left and falls back into a bay on the
 * right, with a far headland past the bay.
 */
function coastAt(k: Kit, lat: number) {
  const { K, S } = k;
  const R = reachOf(k);
  const wobble =
    0.9 * K * Math.sin(lat / (5 * K)) + 0.5 * K * Math.sin(lat / (2.3 * K) + 1);
  const left = Math.max(0, -lat - 0.3 * R) * 0.6;
  const bay = Math.max(0, lat - 0.4 * R) * 0.5;
  const head = Math.max(0, lat - 2.1 * S) * 1.1;
  return -0.12 * R + wobble + left - bay + head;
}

/** Whether (x, z) is on the mainland, `margin` past its coast. */
function onLand(k: Kit, x: number, z: number, margin = 0) {
  return x * SIN + z * COS < coastAt(k, x * COS - z * SIN) + margin;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** A triangle facing up, left out when it has no area (a zero normal shades as NaN). */
function upTri(
  geo: Geo,
  a: V3,
  b: V3,
  c: V3,
  ids: readonly [number, number, number],
) {
  const ux = b[0] - a[0];
  const uz = b[2] - a[2];
  const wx = c[0] - a[0];
  const wz = c[2] - a[2];
  const ny = uz * wx - ux * wz;
  if (Math.abs(ny) < 1e-4) return;
  if (ny > 0) geo.tri(a, b, c, ids);
  else geo.tri(a, c, b, [ids[0], ids[2], ids[1]]);
}

/** How far a rim cell lies past the quiet zone (0 next to it). */
function ringOf(k: Kit, r: number, c: number) {
  const { N, Q } = k;
  return Math.max(-Q - 1 - r, r - (N + Q), -Q - 1 - c, c - (N + Q));
}

/** Whether a rim cell is on the rock's edge (a neighbour is sea). */
function onEdge(k: Kit, r: number, c: number) {
  return (
    !k.inIsland(r - 1, c) ||
    !k.inIsland(r + 1, c) ||
    !k.inIsland(r, c - 1) ||
    !k.inIsland(r, c + 1)
  );
}

/** A granite boulder: a rounded, faceted lump, its foot dark and wet when it stands in the sea. */
export function boulder(
  k: Kit,
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  wet = false,
) {
  const top = k.p("shoreRockTop", { jit: 0.04 });
  const side = k.p("shoreRock", { jit: 0.04 });
  ball(
    geo,
    x,
    y,
    z,
    r,
    { top, side, low: wet ? k.p("shoreRockWet") : side },
    {
      segments: 7 + Math.floor(k.rand() * 3),
      squash: k.R(0.55, 0.8),
      tiers: 4,
    },
  );
}

/** A granite block on the shore: an angular slab with a smaller one on it, its foot wet in the sea. */
export function granite(
  k: Kit,
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  wet = false,
) {
  const top = k.p("shoreRockTop", { jit: 0.05 });
  const side = k.p("shoreRock", { jit: 0.05 });
  const low = wet ? k.p("shoreRockWet") : side;
  const segs = 5 + Math.floor(k.rand() * 2);
  geo.prism(x, z, y, y + h * 0.62, r, segs, top, side, low);
  geo.prism(
    x + k.R(-0.14, 0.14) * r,
    z + k.R(-0.14, 0.14) * r,
    y + h * 0.62,
    y + h,
    r * k.R(0.58, 0.76),
    segs,
    top,
    side,
  );
}

/** A tuft of sea thrift (pink) or campion (white) on the turf. */
function tuft(k: Kit, x: number, g: number, z: number, white: boolean) {
  const f = k.p(white ? "campion" : "thrift");
  puff(k.leaf, x, g, z, k.R(0.1, 0.16), k.R(0.08, 0.13), {
    top: f,
    side: f,
    low: k.p("gorseSide"),
  });
}

/** A round sheep on the turf: wool, a pale face, dark legs under it. */
export function roundSheep(k: Kit, x: number, z: number, g: number) {
  const alongX = k.rand() > 0.5;
  const f = k.rand() > 0.5 ? 1 : -1;
  const wool = {
    top: k.p("wool", { jit: 0.02 }),
    side: k.p("woolSide"),
  };
  const legs = { top: k.p("sheepLeg") };
  for (const [u, v] of [
    [-0.1, -0.07],
    [0.1, -0.07],
    [-0.1, 0.07],
    [0.1, 0.07],
  ] as const) {
    const [lx, lz] = alongX ? [u, v] : [v, u];
    k.solid.cbox(x + lx, z + lz, 0.04, 0.04, g, g + 0.18, legs);
  }
  for (const u of [-0.07, 0.07]) {
    const [bx, bz] = alongX ? [x + u, z] : [x, z + u];
    ball(k.solid, bx, g + 0.29, bz, 0.17, wool, {
      segments: 9,
      squash: 0.85,
      tiers: 5,
    });
  }
  const [hx, hz] = alongX ? [x + f * 0.25, z] : [x, z + f * 0.25];
  const face = { top: k.p("sheepFace"), side: k.p("sheepFace") };
  ball(k.solid, hx, g + 0.32, hz, 0.075, face, {
    segments: 7,
    squash: 1.1,
    tiers: 3,
  });
}

/** A stack of lobster pots in pale wicker, a coil of rope beside it. */
export function potStack(k: Kit, x: number, z: number, g: number) {
  const pot = { top: k.p("wicker", { jit: 0.02 }), side: k.p("wickerSide") };
  const high = 1 + Math.floor(k.rand() * 2);
  for (let i = 0; i < high; i++) {
    const y = g + i * 0.16;
    k.solid.cbox(x, z, 0.3, 0.22, y, y + 0.1, pot);
    ball(k.solid, x, y + 0.1, z, 0.12, pot, {
      segments: 8,
      squash: 0.45,
      tiers: 2,
    });
  }
  const rope = k.p("rope");
  k.solid.prism(x + 0.24, z + 0.12, g, g + 0.05, 0.1, 9, rope, rope);
}

/** A rim cell of the rock: see the file's comment. */
function apron(k: Kit, r: number, c: number, g: number) {
  const ring = ringOf(k, r, c);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  const pick = k.hash(r * 7 + 3, c * 13 + 1);
  /** How far a thing at (px, pz) may reach and stay off the code's square. */
  const room = (px: number, pz: number) =>
    Math.max(Math.abs(px), Math.abs(pz)) - k.HALF - 0.06;
  if (onEdge(k, r, c) && onLand(k, x, z, 1.5)) {
    // Where the rock joins the mainland: turf, gorse and thrift, no shore
    if (room(x, z) > 0.5 && pick < 0.35)
      gorseBush(k, x + k.R(-0.1, 0.1), z + k.R(-0.1, 0.1), g, k.R(0.3, 0.4));
    else if (room(x, z) > 0.2) tuft(k, x, g, z, pick > 0.8);
    return;
  }
  if (onEdge(k, r, c)) {
    // Boulders down the edge, into the sea
    const n = 1 + Math.floor(pick * 3);
    for (let i = 0; i < n; i++) {
      const bx = x + k.R(-0.35, 0.35);
      const bz = z + k.R(-0.35, 0.35);
      const br = Math.min(k.R(0.4, 0.7), room(bx, bz));
      if (br > 0.15)
        granite(
          k,
          k.solid,
          bx,
          SEA_Y - 0.1,
          bz,
          br,
          g - SEA_Y + k.R(0.05, 0.4),
          true,
        );
    }
    if (pick > 0.8 && room(x, z) > 0.2) tuft(k, x, g, z, pick > 0.9);
    return;
  }
  if (ring === 0) {
    // A low granite kerb along the path round the top, a gap now and then
    const { N, Q } = k;
    const along = r < -Q || r >= N + Q ? c : r;
    if (((along % 11) + 11) % 11 !== 5) {
      const kerb = { top: k.p("kerb", { jit: 0.03 }), side: k.p("kerbSide") };
      const north = r < -Q;
      const south = r >= N + Q;
      const west = c < -Q;
      if (north || south)
        k.solid.box(
          x0 + 0.02,
          g,
          z0 + (north ? 0.66 : 0.1),
          x0 + 0.98,
          g + 0.2,
          z0 + (north ? 0.9 : 0.34),
          kerb,
        );
      if (west || (!north && !south))
        k.solid.box(
          x0 + (west ? 0.66 : 0.1),
          g,
          z0 + 0.02,
          x0 + (west ? 0.9 : 0.34),
          g + 0.2,
          z0 + 0.98,
          kerb,
        );
    }
    const tx = x + k.R(-0.2, 0.2);
    const tz = z + k.R(-0.2, 0.2);
    if (pick > 0.5 && room(tx, tz) > 0.17) tuft(k, tx, g, tz, pick > 0.8);
    return;
  }
  // Past the kerb everything keeps a little off the square, whatever its size
  if (room(x, z) < 0.5) return;
  if (pick < 0.22) {
    // Gorse: dark green, yellow flowers on its flanks
    gorseBush(k, x + k.R(-0.1, 0.1), z + k.R(-0.1, 0.1), g, k.R(0.3, 0.42));
  } else if (pick < 0.36) {
    // Heather
    for (let i = 0; i < 3; i++) {
      const leaf = {
        top: k.p("heatherTop"),
        side: k.p("heatherSide"),
        low: k.p("heatherSide"),
      };
      puff(
        k.leaf,
        x + k.R(-0.25, 0.25),
        g,
        z + k.R(-0.25, 0.25),
        k.R(0.18, 0.28),
        k.R(0.12, 0.22),
        leaf,
        0,
        i + pick,
      );
    }
  } else if (pick < 0.46) {
    boulder(
      k,
      k.solid,
      x + k.R(-0.1, 0.1),
      g + 0.05,
      z + k.R(-0.1, 0.1),
      k.R(0.28, 0.45),
    );
  } else if (pick < 0.54) {
    roundSheep(k, x, z, g);
  } else if (pick < 0.58) {
    potStack(k, x - 0.1, z, g);
  } else if (pick < 0.61 && ring >= 2) {
    cottage(k, x0, z0, x0 + 1, z0 + 1, g, {
      chimney: true,
      hip: false,
      roof: {
        top: k.p("roofTop", { pick: 0 }),
        edge: k.p("roofEdge", { pick: 0 }),
      },
      steep: 0.5,
      storeys: 1,
      wall: k.p("walls", { pick: Math.floor(pick * 50) % 5 }),
    });
  } else if (pick < 0.78) {
    tuft(k, x + k.R(-0.25, 0.25), g, z + k.R(-0.25, 0.25), false);
    tuft(k, x + k.R(-0.25, 0.25), g, z + k.R(-0.25, 0.25), pick > 0.7);
  }
}

/** A gorse bush: a dark green mound, yellow flowers on its sides only. */
export function gorseBush(k: Kit, x: number, z: number, g: number, r: number) {
  const leaf = {
    top: k.p("gorseTop"),
    side: k.p("gorseSide"),
    low: k.p("gorseSide"),
  };
  const h = r * k.R(1.1, 1.4);
  puff(k.leaf, x, g, z, r, h, leaf, 0, k.rand() * 3);
  const flower = k.p("gorseFlower", { jit: 0.03 });
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k.R(-0.2, 0.2);
    const out = r * 0.86;
    const fx = x + Math.cos(a) * out;
    const fz = z + Math.sin(a) * out;
    const y = g + h * k.R(0.12, 0.32);
    const t: V3 = [-Math.sin(a) * 0.04, 0, Math.cos(a) * 0.04];
    // Upright, so from above it has no plan
    k.leaf.quad(
      [
        [fx - t[0], y, fz - t[2]],
        [fx + t[0], y, fz + t[2]],
        [fx + t[0], y + 0.08, fz + t[2]],
        [fx - t[0], y + 0.08, fz - t[2]],
      ],
      [Math.cos(a), 0, Math.sin(a)],
      [flower, flower, flower, flower],
    );
  }
}

/** A sailing boat in its own group: hull, deck, mast and two sails, pointing along +x. */
function sailboat(k: Kit, geo: Geo, size: number, hullPick: number) {
  const L = 2.4 * size;
  const W = 0.8 * size;
  const H = 0.34 * size;
  const hull = k.p("boatHull", { pick: hullPick });
  const deck = k.p("boatDeck");
  const trim = k.p("boatTrim", { pick: hullPick === 0 ? 0 : 1 });
  // The hull: a pointed bow, a square stern, its sides sloping in to the keel
  const n = 6;
  // Never quite a point at the bow: a quad with two corners on one point has no normal
  const half = (u: number) =>
    Math.max(W * 0.03, W * 0.5 * Math.min(1, (1 - u) * 1.6) ** 0.8);
  const xs = Array.from({ length: n + 1 }, (_, i) => -L / 2 + (L * i) / n);
  for (let i = 0; i < n; i++) {
    const ua = i / n;
    const ub = (i + 1) / n;
    const xa = xs[i] as number;
    const xb = xs[i + 1] as number;
    const wa = half(ua);
    const wb = half(ub);
    for (const s of [-1, 1]) {
      // Side: from the gunwale down to the keel
      quadToward(
        geo,
        [
          [xa, H, s * wa],
          [xb, H, s * wb],
          [xb, -H * 0.4, s * wb * 0.3],
          [xa, -H * 0.4, s * wa * 0.3],
        ],
        [0, 0, s],
        [hull, hull, hull, hull],
      );
      quadToward(
        geo,
        [
          [xa, H, s * wa],
          [xb, H, s * wb],
          [xb, H + 0.04, s * wb],
          [xa, H + 0.04, s * wa],
        ],
        [0, 0, s],
        [trim, trim, trim, trim],
      );
    }
    quadToward(
      geo,
      [
        [xa, H, -wa],
        [xb, H, -wb],
        [xb, H, wb],
        [xa, H, wa],
      ],
      UP,
      [deck, deck, deck, deck],
    );
  }
  // The transom
  const w0 = half(0);
  quadToward(
    geo,
    [
      [-L / 2, H, -w0],
      [-L / 2, H, w0],
      [-L / 2, -H * 0.4, w0 * 0.3],
      [-L / 2, -H * 0.4, -w0 * 0.3],
    ],
    [-1, 0, 0],
    [hull, hull, hull, hull],
  );
  // A little cabin
  const cab = k.p("boatTrim", { pick: 1 });
  geo.box(-L * 0.18, H, -W * 0.22, L * 0.08, H + 0.22 * size, W * 0.22, {
    top: deck,
    side: cab,
  });
  // The mast and the sails, upright and two-sided
  const mx = L * 0.12;
  const top = H + 2.6 * size;
  geo.box(mx - 0.03, H, -0.03, mx + 0.03, top, 0.03, { top: k.p("mast") });
  const cloth = k.p("sailCloth", { pick: hullPick % 3 === 2 ? 2 : 0 });
  const jib = k.p("sailCloth", { pick: 1 });
  const sail = (a: V3, b: V3, c: V3, paint: number) => {
    geo.tri(a, b, c, [paint, paint, paint]);
    geo.tri(c, b, a, [paint, paint, paint]);
  };
  sail(
    [mx - 0.05, H + 0.35 * size, 0.02],
    [mx - L * 0.5, H + 0.4 * size, 0.06],
    [mx - 0.05, top - 0.1, 0.02],
    cloth,
  );
  sail(
    [mx + 0.05, H + 0.3 * size, 0],
    [L * 0.48, H + 0.1, 0],
    [mx + 0.05, top - 0.3 * size, 0],
    jib,
  );
}

/** The sea and the shore round the rock: see the file's comment. */
function props(k: Kit) {
  const { HALF, K, S } = k;
  const sin = SIN;
  const cos = COS;
  /** A point from (across the view, towards the camera) to (x, z). */
  const xz = (lat: number, a: number) =>
    [lat * cos + a * sin, -lat * sin + a * cos] as const;
  // The rock's reach (its round edge, past the square's corners)
  const R = reachOf(k);
  const seaGeo = k.geoOf({
    material: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.05,
    }),
  });
  const far = k.geoOf();

  // ---------------------------------------------------------------- the sea
  {
    const shallow = k.p("seaShallow");
    const mid = k.p("seaMid");
    const deep = k.p("seaDeep");
    const farSea = k.p("seaFar");
    const paintAt = (rho: number) => {
      if (rho < R + 1.5 * K) return shallow;
      if (rho < R + 5 * K) return mid;
      if (rho < R + 3 * S) return deep;
      return farSea;
    };
    const radii = [
      HALF * 0.9,
      R - 1,
      R + 1.5 * K,
      R + 5 * K,
      R + 0.6 * S,
      R + 1.4 * S,
      R + 3 * S,
      R + 5 * S,
      R + 8 * S,
    ];
    const segs = 72;
    for (let i = 0; i + 1 < radii.length; i++) {
      const r0 = radii[i] as number;
      const r1 = radii[i + 1] as number;
      const c0 = paintAt(r0 + 0.01);
      const c1 = i + 2 < radii.length ? paintAt(r1 + 0.01) : farSea;
      for (let j = 0; j < segs; j++) {
        const a0 = (j / segs) * Math.PI * 2;
        const a1 = ((j + 1) / segs) * Math.PI * 2;
        quadToward(
          seaGeo,
          [
            [Math.cos(a0) * r0, SEA_Y, Math.sin(a0) * r0],
            [Math.cos(a1) * r0, SEA_Y, Math.sin(a1) * r0],
            [Math.cos(a1) * r1, SEA_Y, Math.sin(a1) * r1],
            [Math.cos(a0) * r1, SEA_Y, Math.sin(a0) * r1],
          ],
          UP,
          [c0, c0, c1, c1],
        );
      }
    }
    // Wave crests: near the rock they wrap round it, further out they run
    // along the swell (from behind on the left); thin bent strokes, a few
    const swell = -0.6;
    const count = Math.round(150 * K);
    for (let i = 0; i < count; i++) {
      const rho = R + 1.2 + k.rand() ** 1.8 * 2.6 * S;
      const a = k.rand() * Math.PI * 2;
      const x = Math.cos(a) * rho;
      const z = Math.sin(a) * rho;
      if (onLand(k, x, z, 0.5)) continue;
      const near = Math.max(0, 1 - (rho - R) / (0.7 * S));
      const angle = near > 0.5 ? a + Math.PI / 2 : swell + Math.PI / 2;
      const along = [Math.cos(angle), Math.sin(angle)] as const;
      const across = [-along[1], along[0]] as const;
      const far = rho > R + S;
      const len = k.R(0.6, 1.6) * (far ? 1.8 : 1);
      const w = k.R(0.04, 0.07) * (far ? 2 : 1);
      const bend = len * 0.18;
      const paint = k.p("crest", { pick: Math.floor(k.rand() * 2) });
      // Two strokes bent back at the middle, like a breaking crest
      for (const s of [-1, 1]) {
        const ex = x + along[0] * len * s - across[0] * bend;
        const ez = z + along[1] * len * s - across[1] * bend;
        quadToward(
          seaGeo,
          [
            [x - across[0] * w, SEA_Y + 0.012, z - across[1] * w],
            [ex - across[0] * w * 0.3, SEA_Y + 0.012, ez - across[1] * w * 0.3],
            [ex + across[0] * w * 0.3, SEA_Y + 0.012, ez + across[1] * w * 0.3],
            [x + across[0] * w, SEA_Y + 0.012, z + across[1] * w],
          ],
          UP,
          [paint, paint, paint, paint],
        );
      }
    }
  }

  // ---------------------------------------------------------------- rocks in the water, sea stacks
  const rocks: [number, number, number][] = [];
  for (let i = 0; i < Math.round(26 * K); i++) {
    const a = k.rand() * Math.PI * 2;
    const rho = R + k.R(0.4, 3.2) * K;
    const x = Math.cos(a) * rho;
    const z = Math.sin(a) * rho;
    const r = k.R(0.3, 0.75) * K;
    if (onLand(k, x, z, r + 0.5)) continue;
    boulder(k, far, x, SEA_Y + r * 0.1, z, r, true);
    rocks.push([x, z, r]);
  }
  for (const [lat, a, h] of [
    [R * 0.9 + 5 * K, -R * 0.05, 5.5],
    [R * 0.95 + 9 * K, -R * 0.4, 3.6],
    [R + 14 * K, -R * 0.55, 4.2],
  ] as const) {
    const [x, z] = xz(lat, a);
    const side = k.p("shoreRock", { jit: 0.05 });
    const hh = h * K;
    let y = SEA_Y - 0.3;
    let r = 1.5 * K;
    for (let i = 0; i < 5; i++) {
      const top = i === 4 ? k.p("stackTop") : k.p("shoreRockTop");
      far.prism(
        x + k.R(-0.15, 0.15),
        z + k.R(-0.15, 0.15),
        y,
        y + hh / 5,
        r,
        8,
        top,
        side,
        i === 0 ? k.p("shoreRockWet") : side,
      );
      y += hh / 5;
      r *= k.R(0.82, 0.92);
    }
    rocks.push([x, z, 1.5 * K]);
  }

  // Granite all round the rock's foot, half in the water
  {
    const steps = Math.round(R * 2.4);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + k.R(-0.04, 0.04);
      let rho = R - 2;
      for (; rho < R + 4; rho += 0.25) {
        const c = Math.floor(Math.cos(a) * rho + HALF) - k.Q;
        const r = Math.floor(Math.sin(a) * rho + HALF) - k.Q;
        if (!k.inIsland(r, c)) break;
      }
      // Off the jetty's and the slipway's lines
      if (Math.abs(Math.cos(a)) < 0.06 && Math.sin(a) > 0) continue;
      if (Math.abs(Math.sin(a)) < 0.06 && Math.cos(a) > 0) continue;
      const out = rho + k.R(-0.1, 0.5);
      const x = Math.cos(a) * out;
      const z = Math.sin(a) * out;
      if (onLand(k, x, z, 1.5)) continue;
      const r = k.R(0.45, 0.85) * Math.min(1.3, K);
      granite(k, far, x, SEA_Y - 0.25, z, r, k.R(0.35, 0.75), true);
      if (k.rand() < 0.35) rocks.push([x, z, r * 0.8]);
    }
  }

  // ---------------------------------------------------------------- the jetty, the slipway
  {
    // The jetty on the front: timber deck on piles, a rowing boat beside it
    const jz = R - 0.6;
    const len = 6 * K;
    const deckTop = k.p("jetty", { jit: 0.03 });
    const deckSide = k.p("jettySide");
    for (let i = 0; i < Math.round(len / 0.5); i++) {
      const z = jz + i * 0.5;
      far.box(-0.7, 0.12, z, 0.7, 0.2, z + 0.46, {
        top: deckTop,
        side: deckSide,
      });
    }
    for (let i = 0; i <= Math.round(len / 1.5); i++) {
      const z = jz + 0.2 + i * 1.5;
      for (const x of [-0.62, 0.62])
        far.cbox(x, z, 0.14, 0.14, SEA_Y - 0.4, 0.5, {
          top: deckSide,
          side: deckSide,
        });
    }
    // A moored rowing boat
    const rx = 1.5;
    const rz = jz + len * 0.6;
    const hull = k.p("boatHull", { pick: 2 });
    const inside = k.p("boatDeck");
    for (const s of [-1, 1]) {
      quadToward(
        far,
        [
          [rx + s * 0.4, SEA_Y + 0.25, rz - 1],
          [rx + s * 0.4, SEA_Y + 0.25, rz + 0.8],
          [rx + s * 0.18, SEA_Y - 0.05, rz + 0.7],
          [rx + s * 0.18, SEA_Y - 0.05, rz - 0.9],
        ],
        [s, 0, 0],
        [hull, hull, hull, hull],
      );
    }
    quadToward(
      far,
      [
        [rx - 0.38, SEA_Y + 0.12, rz - 0.95],
        [rx + 0.38, SEA_Y + 0.12, rz - 0.95],
        [rx + 0.38, SEA_Y + 0.12, rz + 0.75],
        [rx - 0.38, SEA_Y + 0.12, rz + 0.75],
      ],
      UP,
      [inside, inside, inside, inside],
    );
    far.tri(
      [rx - 0.4, SEA_Y + 0.25, rz + 0.8],
      [rx + 0.4, SEA_Y + 0.25, rz + 0.8],
      [rx, SEA_Y + 0.3, rz + 1.3],
      [hull, hull, hull],
    );
    // The slipway on the right: a pale concrete ramp down into the water
    const sx = R - 1.2;
    const slip = { top: k.p("slip"), side: k.p("slipSide") };
    for (let i = 0; i < 8; i++) {
      const x = sx + i * 0.55;
      const y = 0.25 - i * 0.12;
      far.box(x, SEA_Y - 0.3, -1.1, x + 0.56, y, 1.1, slip);
    }
  }

  // ---------------------------------------------------------------- the mainland
  // The headland joins it behind the rock: fields parted by hedges, a coast
  // path along the cliff tops, a few cottages, the land rising into hills
  // at the back; low by the rock, cliffs further along. All of it outside
  // the rock's round edge, so never over the code or its quiet zone.
  {
    const land = k.geoOf();
    const st = S / 12;
    const latMin = -3.2 * S;
    const latMax = 3.2 * S;
    const aMin = -(R + 4.2 * S);
    const inner = R - 0.3;
    const turn = 0.35;
    const fc = Math.cos(turn);
    const fs = Math.sin(turn);
    const fw = 0.55 * S;
    const fh = 0.4 * S;
    const fieldOf = (x: number, z: number) =>
      [
        Math.floor((x * fc + z * fs) / fw),
        Math.floor((-x * fs + z * fc) / fh),
      ] as const;
    const heightAt = (x: number, z: number) => {
      const lat = x * cos - z * sin;
      const d = Math.max(0, coastAt(k, lat) - (x * sin + z * cos));
      const lift = smooth(R, R + 1.2 * S, Math.hypot(x, z));
      const cliff =
        (1.1 + 0.9 * Math.sin(lat / (0.7 * S) + 1.3) ** 2) * K * lift;
      const rise = 0.7 * K * smooth(0, 0.35 * S, d) * lift;
      const hills =
        0.09 *
        S *
        Math.max(0, (d - 0.6 * S) / S) ** 1.4 *
        (0.55 +
          0.5 * Math.sin(lat / (0.9 * S) + 0.7) ** 2 +
          0.4 * Math.sin(lat / (0.37 * S) + 2.1) ** 2);
      const roll =
        (Math.sin(x / (3.1 * K) + 0.4) *
          Math.sin(z / (2.7 * K) + 1.9) *
          0.35 *
          K +
          Math.sin((x + z) / (7.3 * K)) * 0.3 * K) *
        smooth(0, 0.25 * S, d);
      return 0.04 + cliff + rise + hills + roll;
    };
    /** A ground point at (lat, a), kept off the rock (pushed out to its edge). */
    const point = (lat: number, a: number): V3 => {
      let [x, z] = xz(lat, a);
      const rho = Math.hypot(x, z);
      if (rho < inner) {
        x *= inner / rho;
        z *= inner / rho;
      }
      return [x, heightAt(x, z), z];
    };
    const paintAt = (x: number, z: number, y: number) => {
      const lat = x * cos - z * sin;
      const d = coastAt(k, lat) - (x * sin + z * cos);
      if (d < 0.1 * S) return k.p("coastTop", { jit: 0.03 });
      if (y > 0.2 * S) return k.p("moor", { jit: 0.03 });
      if (y > 0.12 * S) return k.p("coastHill", { jit: 0.03 });
      const [i, j] = fieldOf(x, z);
      const h = k.hash(i * 7 + 3, j * 13 + 5);
      const key =
        h < 0.36
          ? "fieldGrass"
          : h < 0.66
            ? "fieldPasture"
            : h < 0.82
              ? "fieldHay"
              : h < 0.92
                ? "fieldPlough"
                : "moor";
      return k.p(key, { pick: Math.floor(h * 97) % 2, jit: 0.02 });
    };
    const cliffSide = k.p("coastCliff", { jit: 0.04 });
    const cliffLow = k.p("shoreRockWet");
    const foam = k.p("crest");
    for (let lat0 = latMin; lat0 < latMax; lat0 += st) {
      const lat1 = lat0 + st;
      const c0 = coastAt(k, lat0);
      const c1 = coastAt(k, lat1);
      for (let a0 = aMin; a0 < Math.max(c0, c1); a0 += st) {
        const t0 = Math.min(a0 + st, c0);
        const t1 = Math.min(a0 + st, c1);
        const p0 = point(lat0, a0);
        const p1 = point(lat1, a0);
        const p2 = point(lat1, Math.max(a0, t1));
        const p3 = point(lat0, Math.max(a0, t0));
        const all = [p0, p1, p2, p3];
        if (all.every(([x, , z]) => Math.hypot(x, z) < inner + 0.05)) continue;
        const mx = (p0[0] + p2[0]) / 2;
        const mz = (p0[2] + p2[2]) / 2;
        const paint = paintAt(mx, mz, (p0[1] + p2[1]) / 2);
        upTri(land, p0, p1, p2, [paint, paint, paint]);
        upTri(land, p0, p2, p3, [paint, paint, paint]);
      }
      // The cliff face down into the sea, with surf at its foot
      const e0 = point(lat0, c0);
      const e1 = point(lat1, c1);
      if (
        Math.hypot(e0[0], e0[2]) < R + 0.4 ||
        Math.hypot(e1[0], e1[2]) < R + 0.4
      )
        continue;
      const out: V3 = [sin, 0, cos];
      quadToward(
        land,
        [[e0[0], SEA_Y - 0.3, e0[2]], [e1[0], SEA_Y - 0.3, e1[2]], e1, e0],
        out,
        [cliffLow, cliffLow, cliffSide, cliffSide],
      );
      const w0 = (0.25 + 0.5 * k.hash(Math.round(lat0 * 5), 23)) * K;
      const w1 = (0.25 + 0.5 * k.hash(Math.round(lat1 * 5), 23)) * K;
      quadToward(
        seaGeo,
        [
          [e0[0], SEA_Y + 0.015, e0[2]],
          [e1[0], SEA_Y + 0.015, e1[2]],
          [e1[0] + sin * w1, SEA_Y + 0.015, e1[2] + cos * w1],
          [e0[0] + sin * w0, SEA_Y + 0.015, e0[2] + cos * w0],
        ],
        UP,
        [foam, foam, foam, foam],
      );
      // Rocks at the cliff's foot now and then
      if (k.hash(Math.round(lat0 * 3), 31) > 0.72) {
        const r = k.R(0.4, 0.8) * K;
        granite(
          k,
          far,
          e0[0] + sin * r * 0.6,
          SEA_Y - 0.25,
          e0[2] + cos * r * 0.6,
          r,
          k.R(0.4, 0.9) * K,
          true,
        );
      }
    }
    // The coast path along the cliff tops, a little in from the edge
    for (let lat0 = latMin; lat0 < latMax; lat0 += st / 2) {
      const lat1 = lat0 + st / 2;
      const q0 = point(lat0, coastAt(k, lat0) - 0.9 * K);
      const q1 = point(lat1, coastAt(k, lat1) - 0.9 * K);
      if (Math.hypot(q0[0], q0[2]) < R + 1 || Math.hypot(q1[0], q1[2]) < R + 1)
        continue;
      const w = 0.22 * K;
      const pale = k.p("coastPath", { jit: 0.02 });
      upTri(
        land,
        [q0[0] - sin * w, q0[1] + 0.03, q0[2] - cos * w],
        [q1[0] - sin * w, q1[1] + 0.03, q1[2] - cos * w],
        [q1[0] + sin * w, q1[1] + 0.03, q1[2] + cos * w],
        [pale, pale, pale],
      );
      upTri(
        land,
        [q0[0] - sin * w, q0[1] + 0.03, q0[2] - cos * w],
        [q1[0] + sin * w, q1[1] + 0.03, q1[2] + cos * w],
        [q0[0] + sin * w, q0[1] + 0.03, q0[2] + cos * w],
        [pale, pale, pale],
      );
    }
    // Hedges along the fields' edges, a wind-bent tree in them now and then
    const seen = (x: number, z: number) => {
      const lat = x * cos - z * sin;
      const a = x * sin + z * cos;
      return Math.abs(lat) < 3 * S && a > -(R + 3 * S);
    };
    const hedge = (x: number, z: number) => {
      if (!seen(x, z) || Math.hypot(x, z) < R + 1.5) return;
      const lat = x * cos - z * sin;
      if (coastAt(k, lat) - (x * sin + z * cos) < 0.12 * S) return;
      const y = heightAt(x, z);
      const leaf = {
        top: k.p("hedgeTop"),
        side: k.p("hedgeSide"),
        low: k.p("hedgeSide"),
      };
      if (k.rand() < 0.05) {
        puff(
          land,
          x,
          y,
          z,
          k.R(0.6, 0.9) * K,
          k.R(1.1, 1.6) * K,
          leaf,
          0,
          k.rand() * 3,
        );
      } else {
        puff(land, x, y, z, 0.42 * K, 0.45 * K, leaf, 0, k.rand() * 3);
      }
    };
    const span = 4.5 * S;
    const along = 0.85 * K;
    for (let i = -Math.ceil(span / fw); i <= Math.ceil(span / fw); i++) {
      for (let v = -span; v < span; v += along) {
        const u = i * fw;
        hedge(u * fc - v * fs, u * fs + v * fc);
      }
    }
    for (let j = -Math.ceil(span / fh); j <= Math.ceil(span / fh); j++) {
      for (let u = -span; u < span; u += along) {
        const v = j * fh;
        hedge(u * fc - v * fs, u * fs + v * fc);
      }
    }
    // A few hamlets of white cottages
    for (const [lat, back] of [
      [-1.5 * S, 0.45 * S],
      [-0.6 * S, 0.7 * S],
      [0.5 * S, 0.5 * S],
      [1.6 * S, 0.35 * S],
      [2.6 * S, 0.3 * S],
    ] as const) {
      const n = 2 + Math.floor(k.rand() * 3);
      for (let i = 0; i < n; i++) {
        const l = lat + k.R(-1.6, 1.6) * K;
        const [cx, cz] = xz(l, coastAt(k, l) - back + k.R(-1.4, 1.4) * K);
        if (Math.hypot(cx, cz) < R + 2) continue;
        const y = heightAt(cx, cz);
        const wide = k.rand() < 0.5;
        const hw = (wide ? 0.6 : 0.4) * K;
        const hd = (wide ? 0.4 : 0.6) * K;
        cottage(k, cx - hw, cz - hd, cx + hw, cz + hd, y - 0.05, {
          cheap: true,
          chimney: true,
          roof: { top: k.p("coastRoof"), edge: k.p("coastRoof") },
          steep: 0.5,
          storeys: 1,
          wall: k.p("coastWall"),
        });
      }
    }
    k.onLight(() => {
      if (land.mesh) land.mesh.castShadow = false;
    });
  }

  // ---------------------------------------------------------------- foam and rollers (moving)
  const foamMaterial = new THREE.MeshBasicMaterial({
    color: 0xf4_f8_fa,
    transparent: true,
    opacity: 0.9,
    fog: true,
    depthWrite: false,
  });
  const rollerMaterial = new THREE.MeshBasicMaterial({
    color: 0xec_f4_f8,
    transparent: true,
    opacity: 0.75,
    fog: true,
    depthWrite: false,
  });
  const seaGlow = new THREE.Color();
  k.onLight((light) => {
    seaGlow.setHex(
      light === "night"
        ? 0x7a_86_a0
        : light === "golden"
          ? 0xff_f0_e0
          : 0xf4_f8_fa,
    );
    foamMaterial.color.copy(seaGlow);
    rollerMaterial.color.copy(seaGlow);
  });
  // Foam where the rock meets the sea, and round the rocks in the water
  const spots: [number, number, number, number][] = [];
  const steps = Math.round(R * 4.2);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2 + k.R(-0.02, 0.02);
    // Out along the ray to the first cell off the rock
    let rho = R - 2;
    for (; rho < R + 4; rho += 0.25) {
      const c = Math.floor(Math.cos(a) * rho + HALF) - k.Q;
      const r = Math.floor(Math.sin(a) * rho + HALF) - k.Q;
      if (!k.inIsland(r, c)) break;
    }
    const fx = Math.cos(a) * (rho + 0.35);
    const fz = Math.sin(a) * (rho + 0.35);
    if (onLand(k, fx, fz, 1.5)) continue;
    spots.push([fx, fz, k.R(0.45, 0.85), k.rand() * 6]);
  }
  for (const [x, z, r] of rocks) {
    for (let j = 0; j < 3; j++) {
      const a = k.rand() * Math.PI * 2;
      spots.push([
        x + Math.cos(a) * r * 0.9,
        z + Math.sin(a) * r * 0.9,
        r * k.R(0.6, 1),
        k.rand() * 6,
      ]);
    }
  }
  const foam = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.5, 9).rotateX(-Math.PI / 2),
    foamMaterial,
    spots.length,
  );
  foam.frustumCulled = false;
  foam.receiveShadow = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const square = HALF + 0.3;
  const clearOf = (x: number, z: number, reach: number) =>
    Math.max(Math.abs(x), Math.abs(z)) - reach > square;
  const setFoam = (time: number) => {
    for (const [i, [x, z, r, ph]] of spots.entries()) {
      const swell = Math.max(0, Math.sin(time * 1.1 + ph));
      const s = r * (0.55 + 0.6 * swell ** 0.7);
      const keep = clearOf(x, z, s) ? s : 0.001;
      pos.set(x, SEA_Y + 0.03, z);
      scale.set(keep * 2, 1, keep * 1.4);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ph);
      foam.setMatrixAt(i, m.compose(pos, q, scale));
    }
    foam.instanceMatrix.needsUpdate = true;
  };
  setFoam(0);
  k.add(foam);
  k.mover({ object: foam, update: setFoam });
  // Rollers: long crests coming in from the swell's side, breaking on the rock
  const rollers = Array.from({ length: Math.round(30 * K) }, () => ({
    a: k.R(-0.6, 2),
    len: k.R(1.2, 2.6),
    ph: k.rand() * 8,
    sp: k.R(0.5, 0.8),
  }));
  const roll = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 0.14).rotateX(-Math.PI / 2),
    rollerMaterial,
    rollers.length,
  );
  roll.frustumCulled = false;
  const setRollers = (time: number) => {
    for (const [i, w] of rollers.entries()) {
      const t = (time * w.sp + w.ph) % 8;
      const rho = R + 1.8 + (8 - t) * 1.2 * K;
      const x = Math.cos(w.a) * rho;
      const z = Math.sin(w.a) * rho;
      const len =
        w.len * (0.4 + 0.6 * Math.min(1, t / 2)) * (t > 7 ? 8 - t : 1);
      const keep = clearOf(x, z, len) && !onLand(k, x, z, len) ? len : 0.001;
      pos.set(x, SEA_Y + 0.02, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -w.a + Math.PI / 2);
      scale.set(keep, 1, 1);
      roll.setMatrixAt(i, m.compose(pos, q, scale));
    }
    roll.instanceMatrix.needsUpdate = true;
  };
  setRollers(0);
  k.add(roll);
  k.mover({ object: roll, update: setRollers });

  // ---------------------------------------------------------------- sailboats and buoys (moving)
  for (const [i, [lat0, a0, size, swing]] of (
    [
      [R + 0.5 * S, -R * 0.3, 1.1, 0.06],
      [-(R * 0.5), R + 0.35 * S, 0.9, 0.05],
      [R + 1.2 * S, -0.7 * S, 1.3, 0.04],
    ] as const
  ).entries()) {
    const holder = new THREE.Group();
    const geo = k.geoOf({ holder, untracked: true });
    sailboat(k, geo, size * K, i);
    const [cx, cz] = xz(lat0, a0);
    const rho = Math.hypot(cx, cz);
    const base = Math.atan2(cz, cx);
    const ph = i * 1.7;
    const place = (time: number) => {
      const t = k.motion ? time : 0;
      const ang = base + swing * Math.sin(t * 0.05 + ph);
      const dir = Math.cos(t * 0.05 + ph) >= 0 ? 1 : -1;
      holder.position.set(
        Math.cos(ang) * rho,
        SEA_Y + 0.05 * Math.sin(t * 1.4 + ph),
        Math.sin(ang) * rho,
      );
      holder.rotation.set(
        0.04 * Math.sin(t * 1.1 + ph),
        -ang - (dir * Math.PI) / 2,
        0.06 * Math.sin(t * 0.9 + ph),
      );
    };
    place(0);
    k.add(holder);
    k.mover({ object: holder, update: place });
  }
  for (const [i, [lat, a]] of (
    [
      [-(R * 0.5), R * 0.75],
      [R * 0.6, R * 0.6],
      [R * 1.15, -R * 0.2],
    ] as const
  ).entries()) {
    const holder = new THREE.Group();
    const geo = k.geoOf({ holder, untracked: true });
    const paint = k.p("buoy", { pick: i % 2 });
    geo.prism(0, 0, -0.3, 0.35, 0.28, 8, paint, paint);
    geo.cone(0, 0, 0.35, 0.2, 0.4, 8, paint);
    geo.box(-0.03, 0.7, -0.03, 0.03, 0.95, 0.03, { top: k.p("buoyTop") });
    const [x, z] = xz(lat, a);
    const ph = i * 2.1;
    const bob = (time: number) => {
      const t = k.motion ? time : 0;
      holder.position.set(x, SEA_Y + 0.06 * Math.sin(t * 1.6 + ph), z);
      holder.rotation.set(
        0.12 * Math.sin(t * 1.3 + ph),
        0,
        0.1 * Math.cos(t * 1.1 + ph),
      );
    };
    bob(0);
    k.add(holder);
    k.mover({ object: holder, update: bob });
  }

  // ---------------------------------------------------------------- gulls (moving)
  // Behind the rock, or wide of it: never on a line from an eye to the camera
  const gulls = [
    ...Array.from({ length: 9 }, () => {
      const [x, z] = xz(k.R(-1, 1) * HALF, -(HALF * 1.5 + k.R(4, 12)));
      return {
        x,
        z,
        r: k.R(1.5, 3.5),
        y: k.R(4, 9),
        sp: k.R(0.25, 0.45),
        ph: k.rand() * 6,
      };
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const [x, z] = xz(
        (i % 2 ? 1 : -1) * (HALF * 1.5 + k.R(5, 8)),
        k.R(-0.4, 0.4) * HALF,
      );
      return {
        x,
        z,
        r: k.R(1.2, 2.5),
        y: k.R(2, 5),
        sp: k.R(0.3, 0.5),
        ph: k.rand() * 6,
      };
    }),
  ];
  const wings = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.62, 0.2),
    new THREE.MeshBasicMaterial({
      color: 0xf6_f6_f2,
      side: THREE.DoubleSide,
      fog: true,
    }),
    gulls.length * 2,
  );
  wings.frustumCulled = false;
  const tips = new THREE.Color(0x9a_a0_a8);
  for (let i = 0; i < gulls.length * 2; i++)
    wings.setColorAt(i, i % 4 === 3 ? tips : new THREE.Color(0xff_ff_ff));
  const one = new THREE.Vector3(1, 1, 1);
  const flat = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const beat = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const along = new THREE.Vector3();
  flat.setFromAxisAngle(xAxis, -Math.PI / 2);
  const fly = (time: number) => {
    const t = k.motion ? time : 1.5;
    for (const [i, gl] of gulls.entries()) {
      // Round a circle: the wings span outwards, beating about the way it flies
      const h = t * gl.sp + gl.ph;
      const x = gl.x + Math.cos(h) * gl.r;
      const z = gl.z + Math.sin(h) * gl.r;
      const y = gl.y + Math.sin(t * 0.7 + gl.ph) * 0.3;
      const flap = Math.sin(t * 5 + gl.ph) * 0.45;
      along.set(-Math.sin(h), 0, Math.cos(h));
      turn.setFromAxisAngle(yAxis, -h);
      for (const side of [0, 1]) {
        const s = side ? 1 : -1;
        beat.setFromAxisAngle(along, s * flap);
        q.copy(beat).multiply(turn).multiply(flat);
        pos.set(
          x + s * 0.3 * Math.cos(flap) * Math.cos(h),
          y + 0.3 * Math.sin(flap),
          z + s * 0.3 * Math.cos(flap) * Math.sin(h),
        );
        wings.setMatrixAt(i * 2 + side, m.compose(pos, q, one));
      }
    }
    wings.instanceMatrix.needsUpdate = true;
  };
  fly(0);
  k.add(wings);
  k.mover({ object: wings, update: fly });
  k.onLight(() => {
    for (const geo of [seaGeo, far]) {
      if (geo.mesh) geo.mesh.castShadow = false;
    }
  });
}

export const sea = { apron, props };
