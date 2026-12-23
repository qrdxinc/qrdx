import { ISLAND_VIEW } from "../island-sky";
import type { Geo, Kit } from "./island-kit";
import { ball } from "./island-settings";

/**
 * Open land round a square on the ground (the `land` setting): the island
 * is a piece of the countryside, and the land runs on from its edge in
 * every direction. Near the square a mown meadow; further out a patchwork
 * of fields (meadow, pasture, hay, wheat, rapeseed, ploughed earth and
 * lavender in rows) parted by hedgerows with trees along them, small woods
 * and a farmhouse or two; behind, the hills rise into the haze. All of it
 * stands outside the code and its quiet zone, so it is free, and it is
 * drawn with the island's own paints, so a colour, a light or a backdrop
 * changes it in place.
 *
 * Palette keys (defaults in `LAND_PALETTE`, which a scene's palettes
 * override): `mown`, `meadowGrass`, `pasture`, `hay`, `wheat`, `rapeseed`,
 * `plough`, `lavenderRow`, `woodFloor` (lists), `landSide`, `hedgerow`,
 * `hedgerowSide`, `treeTop`, `treeSide`, `treeLow`, `farWood`, `farmWall`,
 * `farmRoof`, `farmRoofSide`, `meadowFlower` (a list).
 */

const DEG = Math.PI / 180;

/** The land's colours: a scene's palette can change any of them. */
export const LAND_PALETTE = {
  mown: [0x6f_a8_48, 0x74_ad_4c, 0x6a_a2_44],
  meadowGrass: [0x7f_b2_4e, 0x86_b8_52, 0x78_aa_48],
  pasture: [0x5e_98_42, 0x64_9e_46, 0x58_90_3e],
  hay: [0xc8_bc_6a, 0xcc_c2_72, 0xc2_b6_64],
  wheat: [0xe0_c0_68, 0xe6_c8_70, 0xd8_b8_60],
  rapeseed: [0xe8_d8_3a, 0xee_de_44, 0xe2_d0_34],
  plough: [0x8a_62_42, 0x92_6a_48, 0x84_5c_3e],
  lavenderRow: [0x8a_6a_c0, 0x7e_60_b4],
  woodFloor: [0x4e_7a_34, 0x52_80_38],
  landSide: 0x6a_52_3a,
  hedgerow: [0x2e_5a_2a, 0x34_62_2e, 0x2a_54_26],
  hedgerowSide: 0x3e_70_34,
  treeTop: [0x3a_6e_30, 0x42_78_34, 0x36_66_2c],
  treeSide: 0x4a_80_38,
  treeLow: 0x36_60_2a,
  farWood: [0x3a_62_34, 0x34_5c_30],
  farmWall: [0xf4_ee_e0, 0xee_e4_d0, 0xf0_e8_dc],
  farmRoof: [0x6a_3e_30, 0x5a_4a_44, 0x74_44_32],
  farmRoofSide: [0x8a_52_3e, 0x70_5e_56, 0x94_5a_42],
  meadowFlower: [0xff_ff_ff, 0xf6_d0_4a, 0xe8_5a_6a, 0xc8_a8_f0, 0xff_e0_ea],
} as const;

/** How the land round a square lies. */
export interface LandLook {
  /** The island's hill (the theme's `hill`), so the land runs on from its edge */
  hill: { height: number };
  /** How high the hills behind rise (1 = rolling country) */
  hills?: number;
  /** The island's rim round its code and quiet zone (the theme's `rim`) */
  rim: number;
  /** Lit windows of the farmhouses by day, at golden hour and at night */
  windows: readonly [number, number, number];
}

/** The land, for the scene's own things on it. */
export interface Land {
  /** Its height at a point outside the island */
  at: (x: number, z: number) => number;
  /** Towards the angled camera (positive) or away (negative), along the ground */
  ahead: (x: number, z: number) => number;
  /** The island's edge: its half width with its rim */
  edge: number;
  /** Across the view, from the code's middle */
  lateral: (x: number, z: number) => number;
}

/** Smooth value noise in [0, 1). */
function noise(k: Kit, x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = k.hash(xi + 911, yi + 37);
  const b = k.hash(xi + 912, yi + 37);
  const c = k.hash(xi + 911, yi + 38);
  const d = k.hash(xi + 912, yi + 38);
  const u = s(xf);
  const v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The land's shape round the island: it meets the island's hill at its edge and rolls away into hills behind. */
export function landShape(k: Kit, look: LandLook): Land {
  const { HALF, K, S } = k;
  const edge = HALF + look.rim;
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const ahead = (x: number, z: number) => x * sin + z * cos;
  const lateral = (x: number, z: number) => x * cos - z * sin;
  const hills = look.hills ?? 1;
  // The island's own hill without its terraces: rising to the back corner
  const island = (x: number, z: number) => {
    const u = (x + z) / (2 * HALF);
    return look.hill.height * K * Math.max(0, (0.45 - u) / 1.45) ** 1.25;
  };
  const at = (x: number, z: number) => {
    const out = Math.max(Math.abs(x), Math.abs(z)) - edge;
    const near = island(x, z);
    // Rolling ground, more of it further out
    const roll =
      (noise(k, x / (11 * K), z / (11 * K)) - 0.5) * 2.2 * K +
      (noise(k, x / (5 * K) + 40, z / (5 * K)) - 0.5) * 0.8 * K;
    // Behind the square the land climbs into hills
    const behind = Math.max(0, -ahead(x, z) - edge * 0.6);
    const ridge =
      hills *
      (behind / S) ** 1.35 *
      S *
      0.16 *
      (0.75 + 0.5 * noise(k, lateral(x, z) / (14 * K) + 7, 3));
    const far = near + roll * smooth(2, 14, out) + ridge;
    // In front of the square the land stays low, under the view
    const front = smooth(edge * 0.4, edge * 1.1, ahead(x, z));
    return Math.max(-0.3, far - front * Math.max(0, far - near * 0.6) - 0.15);
  };
  return { at, ahead, edge, lateral };
}

/** A round-crowned tree: a trunk and three or four clumps (`cheap` for the far ones). */
export function landTree(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  g: number,
  size: number,
  cheap = false,
) {
  const trunk = { top: k.p("trunk"), side: k.p("trunk") };
  geo.cbox(x, z, 0.24 * size, 0.24 * size, g - 0.2, g + 1.2 * size, trunk);
  const crown = {
    top: k.p("treeTop"),
    side: k.p("treeSide"),
    low: k.p("treeLow"),
  };
  if (cheap) {
    geo.prism(
      x,
      z,
      g + 0.8 * size,
      g + 2.1 * size,
      0.95 * size,
      6,
      crown.top,
      crown.side,
      crown.low,
    );
    geo.prism(
      x,
      z,
      g + 2.1 * size,
      g + 2.6 * size,
      0.6 * size,
      6,
      crown.top,
      crown.side,
    );
    return;
  }
  const clumps = 4;
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2 + k.R(-0.4, 0.4);
    const d = i === 0 ? 0 : k.R(0.45, 0.8) * size;
    ball(
      geo,
      x + Math.cos(a) * d,
      g + k.R(1.7, 2.2) * size - d * 0.3,
      z + Math.sin(a) * d,
      k.R(0.7, 0.95) * size,
      crown,
      { segments: 7, squash: 0.7, tiers: 4 },
    );
  }
}

/** A tall narrow poplar. */
function poplar(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  g: number,
  size: number,
) {
  geo.cbox(x, z, 0.16 * size, 0.16 * size, g - 0.2, g + 0.6 * size, {
    top: k.p("trunk"),
  });
  const top = k.p("treeTop");
  const side = k.p("hedgerowSide");
  let y = g + 0.5 * size;
  for (const r of [0.42, 0.5, 0.46, 0.38, 0.26, 0.14]) {
    geo.prism(x, z, y, y + 0.62 * size, r * size, 6, top, side);
    y += 0.62 * size;
  }
}

/** A farmhouse: pale walls, a pitched dark roof, a chimney, lit windows. */
function farmhouse(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  g: number,
  size: number,
  windows: readonly [number, number, number],
) {
  const w = 2.4 * size;
  const d = 1.4 * size;
  const h = 1.1 * size;
  const pick = Math.floor(k.rand() * 3);
  const wall = {
    top: k.p("farmWall", { pick }),
    side: k.p("farmWall", { pick }),
  };
  geo.box(x - w / 2, g - 0.3, z - d / 2, x + w / 2, g + h, z + d / 2, wall);
  const roof = k.p("farmRoof", { pick });
  const roofSide = k.p("farmRoofSide", { pick });
  // A pitched roof in steps along x
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const inset = (i / steps) * (d / 2 + 0.06);
    geo.box(
      x - w / 2 - 0.08,
      g + h + i * 0.18 * size,
      z - d / 2 - 0.08 + inset,
      x + w / 2 + 0.08,
      g + h + (i + 1) * 0.18 * size,
      z + d / 2 + 0.08 - inset,
      { top: roof, side: roofSide },
    );
  }
  geo.cbox(
    x + w * 0.3,
    z,
    0.22 * size,
    0.22 * size,
    g + h,
    g + h + 0.95 * size,
    {
      top: roofSide,
      side: wall.side,
    },
  );
  const lit = k.p("window", { lit: windows });
  for (const f of [-0.3, 0.05, 0.32]) {
    geo.box(
      x + f * w - 0.09,
      g + h * 0.35,
      z + d / 2,
      x + f * w + 0.09,
      g + h * 0.7,
      z + d / 2 + 0.03,
      {
        top: lit,
      },
    );
  }
}

/**
 * The land round the island (the `land` setting): see the file's comment.
 * `keep` lets the scene keep ground near the square for its own things
 * (no field trees or hedgerows where it returns true).
 */
export function landSetting(
  k: Kit,
  look: LandLook,
  keep: (x: number, z: number) => boolean = () => false,
): Land {
  const { p, solid, S, K, HALF } = k;
  const land = landShape(k, look);
  const { at, ahead, lateral, edge } = land;
  const reach = S * 2.7;
  // All round as far as a facing view's frame reaches; past it, what the angle sees
  const allRound = HALF * 3 + 2;
  const seen = (x: number, z: number) => {
    const out = Math.max(Math.abs(x), Math.abs(z));
    if (out <= allRound) return true;
    if (ahead(x, z) > 12) return false;
    return Math.abs(lateral(x, z)) < reach * 0.95 && Math.hypot(x, z) < reach;
  };
  // The fields: a grid turned a little, each field its own crop
  const turn = 0.32;
  const fc = Math.cos(turn);
  const fs = Math.sin(turn);
  const fw = 8.5 * K;
  const fh = 6 * K;
  const fieldAt = (x: number, z: number) => {
    const u = (x * fc + z * fs) / fw;
    const v = (-x * fs + z * fc) / fh;
    return [Math.floor(u), Math.floor(v), u, v] as const;
  };
  const CROPS = [
    ["meadowGrass", 5],
    ["pasture", 4],
    ["hay", 2],
    ["wheat", 2.2],
    ["rapeseed", 1],
    ["plough", 1.2],
    ["lavenderRow", 0.7],
    ["wood", 1.3],
  ] as const;
  const cropOf = (i: number, j: number): string => {
    let x = k.hash(i * 7 + 3, j * 13 + 5) * 17.4;
    for (const [crop, w] of CROPS) {
      x -= w;
      if (x <= 0) return crop;
    }
    return "meadowGrass";
  };
  const groundKey = (x: number, z: number): [string, number] => {
    const out = Math.max(Math.abs(x), Math.abs(z)) - edge;
    if (out < 5 + 3 * noise(k, x * 0.2, z * 0.2)) return ["mown", 0];
    const [i, j, u, v] = fieldAt(x, z);
    const crop = cropOf(i, j);
    if (crop === "wood") return ["woodFloor", 0];
    // Lavender and wheat in rows
    if (crop === "lavenderRow" && (v * 6) % 1 < 0.45) return ["mown", 0];
    if (crop === "plough" && (u * 7) % 1 < 0.3) return ["landSide", 0];
    return [crop, 0];
  };

  // ---------------------------------------------------------------- the ground
  const from = -edge - Math.ceil(reach - edge);
  const to = -from;
  const heights = new Map<number, number>();
  const hkey = (i: number, j: number) => i * 4099 + j;
  const H = (x: number, z: number) => {
    const key = hkey(Math.round((x - from) * 2), Math.round((z - from) * 2));
    let h = heights.get(key);
    if (h === undefined) {
      h = at(x, z);
      heights.set(key, h);
    }
    return h;
  };
  for (let x = from; x < to; x += 1) {
    for (let z = from; z < to; z += 1) {
      const cx = x + 0.5;
      const cz = z + 0.5;
      if (Math.max(Math.abs(cx), Math.abs(cz)) < edge) continue;
      if (!seen(cx, cz)) continue;
      const [key] = groundKey(cx, cz);
      const top = p(key, {
        pick: Math.floor(k.hash(Math.round(cx * 3), Math.round(cz * 5)) * 3),
        jit: 0.035,
      });
      const a = [x, H(x, z), z] as const;
      const b = [x, H(x, z + 1), z + 1] as const;
      const c = [x + 1, H(x + 1, z), z] as const;
      const d = [x + 1, H(x + 1, z + 1), z + 1] as const;
      solid.tri(a, b, c, [top, top, top]);
      solid.tri(c, b, d, [top, top, top]);
    }
  }

  // ---------------------------------------------------------------- hedgerows, woods, trees, farms
  const near = edge + 4;
  // Hedgerows along the fields' edges, with a tree now and then
  const hedge = { top: p("hedgerow"), side: p("hedgerowSide") };
  const along = (u: number, v: number) =>
    [u * fw * fc - v * fh * fs, u * fw * fs + v * fh * fc] as const;
  const span = Math.ceil((reach * 2) / Math.min(fw, fh)) + 4;
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span; j++) {
      const crop = cropOf(i, j);
      // A field's two near edges: along u at v = j, along v at u = i
      for (const dir of [0, 1] as const) {
        const len = dir === 0 ? fw : fh;
        const steps = Math.ceil(len / 0.85);
        const gap = Math.floor(k.hash(i * 3 + dir, j * 5) * steps);
        for (let s = 0; s < steps; s++) {
          if (Math.abs(s - gap) < 2) continue;
          const t = (s + 0.5) / steps;
          const [x, z] = dir === 0 ? along(i + t, j) : along(i, j + t);
          const out = Math.max(Math.abs(x), Math.abs(z)) - edge;
          if (out < near - edge || keep(x, z) || !seen(x, z)) continue;
          const g = at(x, z);
          const w = 0.8 + k.hash(Math.round(x * 7), Math.round(z * 3)) * 0.3;
          solid.cbox(x, z, w, w, g - 0.2, g + 0.45 + 0.25 * k.rand(), hedge);
          if (k.hash(Math.round(x * 5), Math.round(z * 9)) > 0.93) {
            landTree(k, k.solid, x, z, g, 0.9 + k.rand() * 0.4, out > 26);
          }
        }
      }
      // Woods: trees close together
      if (crop === "wood") {
        for (let n = 0; n < 9; n++) {
          const [x, z] = along(
            i + 0.12 + k.rand() * 0.76,
            j + 0.12 + k.rand() * 0.76,
          );
          const out = Math.max(Math.abs(x), Math.abs(z)) - edge;
          if (out < near - edge || keep(x, z) || !seen(x, z)) continue;
          landTree(k, k.solid, x, z, at(x, z), 1 + k.rand() * 0.5, out > 22);
        }
      }
      // A lone oak in a pasture, a farmhouse now and then
      const roll = k.hash(i * 31 + 1, j * 17 + 9);
      const [cx, cz] = along(i + 0.5, j + 0.5);
      const out = Math.max(Math.abs(cx), Math.abs(cz)) - edge;
      if (out < near - edge + 2 || keep(cx, cz) || !seen(cx, cz)) continue;
      if (crop === "pasture" && roll > 0.5) {
        landTree(k, k.solid, cx, cz, at(cx, cz), 1.3, out > 24);
      } else if (crop === "meadowGrass" && roll > 0.82) {
        farmhouse(k, k.solid, cx, cz, at(cx, cz), 1, look.windows);
        poplar(k, k.solid, cx + 2.2, cz - 1.2, at(cx + 2.2, cz - 1.2), 1);
        landTree(k, k.solid, cx - 2, cz + 1, at(cx - 2, cz + 1), 1.1, true);
      } else if (crop === "meadowGrass" && roll > 0.7) {
        for (let n = 0; n < 4; n++) {
          const x = cx + (n - 1.5) * 1.6;
          poplar(k, k.solid, x, cz, at(x, cz), 0.9 + k.rand() * 0.3);
        }
      }
    }
  }
  // Wild flowers in the meadow near the square
  for (let n = 0; n < 900 * K * K; n++) {
    const x = k.R(-edge - 14, edge + 14);
    const z = k.R(-edge - 14, edge + 14);
    const out = Math.max(Math.abs(x), Math.abs(z)) - edge;
    if (out < 0.6 || keep(x, z) || !seen(x, z)) continue;
    const g = at(x, z);
    const f = p("meadowFlower");
    k.leaf.cbox(x, z, 0.12, 0.12, g - 0.05, g + 0.12 + k.rand() * 0.1, {
      top: f,
      side: f,
      sway: [g, 0.5],
    });
  }
  return land;
}
