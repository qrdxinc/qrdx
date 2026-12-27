import * as THREE from "three";
import type { Geo, IslandTheme, Kit } from "./island-kit";
import { quadToward } from "./island-settings";
import { landSetting, landTree, puff } from "./land-settings";
import { cottage } from "./village-houses";

/**
 * The valley round the hill village (scenes/village.ts), all of it outside
 * the code and its quiet zone:
 *
 * - the village's own edge (the apron): a low wall along its lane, then
 *   kitchen gardens, fruit trees and woodsheds on its terraces;
 * - the land (land-settings.ts) in valley greens, with terraced vineyards
 *   on the slopes either side and hamlets of a few houses on the hills;
 * - a river down the valley on the left, from the mountains past the
 *   village, a stone bridge over it on the lane out;
 * - dark conifer forest up the hills, and behind it three ranges of
 *   mountains, hazier the further back: forest on their lower slopes,
 *   bare rock above, snow on the tallest peaks, a gorge where the river
 *   comes out;
 * - morning mist lying in the valley, thinner at golden hour and at night.
 */

type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const DEG = Math.PI / 180;

/** The valley's colours (a palette can change any of them). */
export const VALLEY_PALETTE = {
  // The land's fields in a green valley: few yellows
  rapeseed: [0x9c_be_58, 0xa2_c2_5c],
  lavenderRow: [0x6e_a4_48, 0x74_aa_4c],
  wheat: [0xd2_c2_74, 0xd8_c8_7a],
  river: [0x5a_9c_c6, 0x60_a2_ca],
  riverEdge: 0x8c_c0_dc,
  bankStone: [0xa8_a2_94, 0xb4_ae_a0, 0x9a_94_86],
  bridge: [0xc0_b6_a4, 0xb8_ae_9c],
  bridgeSide: [0xa4_9a_88, 0x9a_90_7e],
  rockFace: [0x6e_78_86, 0x76_80_8e, 0x68_72_80],
  rockHigh: [0x90_9a_a8, 0x98_a2_b0],
  rockDark: [0x46_4e_58, 0x4e_56_60],
  mountainLow: [0x2e_58_36, 0x34_5e_3a],
  mountainHaze: 0xa8_ba_cc,
  snow: [0xf6_f8_fc, 0xee_f2_f8],
  pine: [0x2a_5a_34, 0x30_62_38, 0x26_52_30],
  pineSide: [0x22_4a_2c, 0x28_52_30, 0x1e_44_28],
  terraceWall: [0xb0_a2_88, 0xa8_9a_80],
  vine: [0x4e_86_34, 0x56_8e_38, 0x48_7e_30],
  barnWall: [0x8a_5a_3a, 0x7a_4e_34],
  gardenWall: [0xc8_be_aa, 0xc0_b6_a0],
  gardenWallTop: [0xd8_d0_be, 0xd2_ca_b6],
  vegRow: [0x4a_86_34, 0x58_92_3a],
  woodpile: 0x9a_6a_42,
  sunflower: 0xf2_c8_2a,
  gardenFlower: [0xe8_5a_6a, 0xf6_d0_4a, 0xc8_a8_f0, 0xff_ff_ff],
} as const;

/** How far a rim cell lies past the quiet zone (0 next to it). */
function ringOf(k: Kit, r: number, c: number) {
  const { N, Q } = k;
  return Math.max(-Q - 1 - r, r - (N + Q), -Q - 1 - c, c - (N + Q));
}

/** A box turned to `turn` (radians about y), `hu` × `hv` half sizes round (x, z). */
function obox(
  geo: Geo,
  x: number,
  z: number,
  hu: number,
  hv: number,
  y0: number,
  y1: number,
  turn: number,
  top: number,
  side: number,
) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (u: number, v: number, y: number): V3 => [
    x + u * c - v * s,
    y,
    z + u * s + v * c,
  ];
  const t = [top, top, top, top] as const;
  const sd = [side, side, side, side] as const;
  quadToward(
    geo,
    [at(-hu, -hv, y1), at(hu, -hv, y1), at(hu, hv, y1), at(-hu, hv, y1)],
    UP,
    t,
  );
  const sides: [number, number, number, number][] = [
    [-hu, -hv, hu, -hv],
    [hu, -hv, hu, hv],
    [hu, hv, -hu, hv],
    [-hu, hv, -hu, -hv],
  ];
  for (const [a, b, d, e] of sides) {
    const mid = at((a + d) / 2, (b + e) / 2, 0);
    const out: V3 = [mid[0] - x, 0, mid[2] - z];
    quadToward(
      geo,
      [at(a, b, y0), at(d, e, y0), at(d, e, y1), at(a, b, y1)],
      out,
      sd,
    );
  }
}

/** A small conifer: two tiers of needles on a trunk (`cheap` for the far ones). */
function conifer(
  k: Kit,
  geo: Geo,
  x: number,
  y: number,
  z: number,
  size: number,
  cheap: boolean,
) {
  const top = k.p("pine");
  const side = k.p("pineSide");
  if (cheap) {
    geo.cone(x, z, y, 0.5 * size, 2.2 * size, 5, side);
    return;
  }
  geo.prism(x, z, y, y + 0.3 * size, 0.1 * size, 4, k.p("trunk"), k.p("trunk"));
  geo.cone(x, z, y + 0.3 * size, 0.6 * size, 1.2 * size, 6, side);
  geo.cone(x, z, y + 0.95 * size, 0.42 * size, 1.1 * size, 6, top);
}

/** A triangle wound to face up (a flat one, with no up, is left out). */
function upTri(
  geo: Geo,
  a: V3,
  b: V3,
  c: V3,
  ids: readonly [number, number, number],
) {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (Math.abs(ny) < 1e-4) return;
  if (ny > 0) geo.tri(a, b, c, ids);
  else geo.tri(a, c, b, [ids[0], ids[2], ids[1]]);
}

type ViewXZ = (lat: number, ahead: number) => readonly [number, number];

/**
 * The mountains' three ranges, front to back: where each one's foot lies
 * behind the village's edge and how deep it runs (in spans of the top),
 * its peaks' height over the ground, the gaps between them and how far
 * back their tops lie, how low it may drop between them (`floor`, of its
 * height) and how much haze is between it and the valley. The land stops
 * climbing at the first one's foot (the land's `plateau`), so all three stand on
 * level ground below the camera and the sky shows over them in every
 * frame; the back one runs deep and never drops low between its peaks,
 * so no field behind it shows over its ridge.
 */
const RANGES = [
  {
    depth: 0.3,
    floor: 0.3,
    front: 0.39,
    gap: [0.12, 0.24],
    haze: 0,
    height: 0.1,
    notch: true,
    top: [0.35, 0.55],
  },
  {
    depth: 0.5,
    floor: 0.3,
    front: 0.52,
    gap: [0.35, 0.6],
    haze: 2 / 16,
    height: 0.3,
    notch: true,
    top: [0.3, 0.5],
  },
  {
    depth: 1.3,
    floor: 0.55,
    front: 0.74,
    gap: [0.5, 0.85],
    haze: 4 / 16,
    height: 0.33,
    notch: false,
    top: [0.15, 0.25],
  },
] as const;

/** How far a point lies outside the code's square (with its quiet zone), from above. */
const offSquare = (k: Kit, x: number, z: number) =>
  Math.hypot(
    Math.max(0, Math.abs(x) - k.HALF),
    Math.max(0, Math.abs(z) - k.HALF),
  );

/**
 * Where a range's foot lies at `lat` (as how far ahead): its line with a
 * slow wander, moved back until it is well clear of the square from above.
 */
function mountainFoot(
  k: Kit,
  edge: number,
  xz: ViewXZ,
  lat: number,
  range = 0,
) {
  const { HALF, S } = k;
  const spec = RANGES[range] ?? RANGES[0];
  let a =
    -edge -
    spec.front * S -
    0.05 * S * Math.sin(lat / (0.6 * S) + range * 1.7) -
    Math.abs(lat) * 0.06;
  const clear = edge - HALF + 0.12 * S;
  while (offSquare(k, ...xz(lat, a)) < clear) a -= 0.02 * S;
  return a;
}

/**
 * The mountains behind the valley: three ranges one behind the other, each
 * hazier than the one in front. Each is a ridge of peaks of their own
 * heights and widths (never a row of the same cone). They are painted by
 * height above their own foot: forest up to the tree line, bare rock above
 * it and on the steep faces, snow on the gentler faces of the highest
 * ground.
 * The two in front open in a gorge where the river comes out.
 */
function mountains(
  k: Kit,
  far: Geo,
  view: {
    at: (x: number, z: number) => number;
    edge: number;
    riverLat: (ahead: number) => number;
    xz: ViewXZ;
  },
) {
  const { K, S } = k;
  const { at, edge, riverLat, xz } = view;
  const haze = k.p("mountainHaze");
  // Heights over the mountains' own foot
  const treeLine = 0.09 * S;
  const snowLine = 0.17 * S;
  const ROWS = [0, 0.12, 0.24, 0.34, 0.44, 0.56, 0.7, 0.85, 1];
  type Corner = { h: number; p: V3 };
  RANGES.forEach((spec, range) => {
    const L = (3 + 0.4 * range) * S;
    // Its peaks along it: uneven gaps and heights, now and then a big one
    const peaks: { at: number; h: number; u: number; w: number }[] = [];
    for (let lat = -L - 0.3 * S; lat < L + 0.3 * S; ) {
      const gap = k.R(spec.gap[0], spec.gap[1]) * S;
      const big = k.rand() < 0.22 ? k.R(1.25, 1.45) : 1;
      peaks.push({
        at: lat,
        h: spec.height * S * k.R(0.45, 1.1) * big,
        u: k.R(spec.top[0], spec.top[1]),
        w: gap * k.R(0.85, 1.25),
      });
      lat += gap;
    }
    const floor = spec.height * S * spec.floor;
    /** Its height over the ground at `lat`, `u` of the way back through it. */
    const height = (lat: number, u: number, ahead: number) => {
      let h = 0;
      for (const p of peaks) {
        const across = Math.abs(lat - p.at) / p.w;
        if (across >= 1) continue;
        const back = u < p.u ? u / p.u : (1 - u) / (1 - p.u);
        h = Math.max(h, p.h * (1 - across) ** 0.85 * back ** 0.8);
      }
      h = Math.max(h, floor * Math.min(1, u * 5, (1 - u) * 5));
      if (spec.notch) {
        const off = Math.abs(lat - riverLat(ahead)) / (0.32 * S);
        if (off < 1) h *= off * off * (3 - 2 * off);
      }
      return h;
    };
    // Its columns: an even spacing, and one through every peak's top
    const lats = [
      ...Array.from(
        { length: Math.ceil((2 * L) / (0.04 * S)) + 1 },
        (_, i) => -L + i * 0.04 * S,
      ),
      ...peaks.map((p) => p.at).filter((lat) => Math.abs(lat) < L),
    ].sort((a, b) => a - b);
    const columns = lats.filter(
      (lat, i) => i === 0 || lat - (lats[i - 1] as number) > 0.01 * S,
    );
    const grid = columns.map((lat, ci) => {
      const foot = mountainFoot(k, edge, xz, lat, range);
      return ROWS.map((u, ri): Corner => {
        const inner = ri > 0 && ri < ROWS.length - 1;
        const ahead =
          foot -
          u * spec.depth * S +
          (inner ? (k.hash(ci * 7 + range, ri * 13) - 0.5) * 0.03 * S : 0);
        const [x, z] = xz(lat, ahead);
        const h =
          height(lat, u, ahead) *
          (inner ? 1 + (k.hash(ci * 11 + 3, ri * 5 + range) - 0.5) * 0.12 : 1);
        return { h, p: [x, at(x, z) - 0.4 + h, z] };
      });
    });
    /** A face's paint: by its height over the valley and how steep it is. */
    const paintOf = (a: Corner, b: Corner, c: Corner, seed: number) => {
      const j = k.hash(seed, range * 31 + 7);
      const mid = (a.h + b.h + c.h) / 3;
      const low = Math.min(a.h, b.h, c.h);
      const u = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
      const w = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]];
      const n = [
        (u[1] as number) * (w[2] as number) -
          (u[2] as number) * (w[1] as number),
        (u[2] as number) * (w[0] as number) -
          (u[0] as number) * (w[2] as number),
        (u[0] as number) * (w[1] as number) -
          (u[1] as number) * (w[0] as number),
      ];
      const up = Math.abs(n[1] as number) / (Math.hypot(...n) || 1);
      // Forest up to the tree line: bare rock only where a whole face is above it
      if (mid < treeLine * (0.92 + 0.12 * j) || low < treeLine * 0.88)
        return k.pmix(k.p("mountainLow", { pick: seed % 2 }), haze, spec.haze);
      // Snow lies on the gentler faces of the highest ground (higher at the
      // back, so the far range is rock with snow on its tops, not all white)
      // and stays bright through the haze
      const snowAt = snowLine * (range === 2 ? 1.1 : 0.96) + 0.03 * S * j;
      if (mid > snowAt && up > 0.6 - 0.2 * j)
        return k.pmix(k.p("snow", { pick: seed % 2 }), haze, spec.haze / 2);
      // Dark crags in front and on the steep faces, paler rock high up behind
      const rock =
        range < 2 || up < 0.62 - 0.1 * j
          ? k.p("rockDark", { pick: seed % 2 })
          : mid > snowLine
            ? k.p("rockHigh", { pick: seed % 2 })
            : k.p("rockFace", { pick: seed % 3 });
      return k.pmix(rock, haze, spec.haze);
    };
    for (let ci = 0; ci + 1 < grid.length; ci++) {
      const c0 = grid[ci] as Corner[];
      const c1 = grid[ci + 1] as Corner[];
      for (let ri = 0; ri + 1 < ROWS.length; ri++) {
        const v00 = c0[ri] as Corner;
        const v01 = c0[ri + 1] as Corner;
        const v10 = c1[ri] as Corner;
        const v11 = c1[ri + 1] as Corner;
        const tris =
          k.hash(ci, ri + range * 17) < 0.5
            ? [
                [v00, v10, v11],
                [v00, v11, v01],
              ]
            : [
                [v00, v10, v01],
                [v10, v11, v01],
              ];
        tris.forEach(([a, b, c], t) => {
          if (!(a && b && c)) return;
          const paint = paintOf(a, b, c, ci * 3 + ri * 7 + t + range * 101);
          upTri(far, a.p, b.p, c.p, [paint, paint, paint]);
        });
      }
    }
    // Forest on their lower slopes
    const side = k.pmix(k.p("pineSide"), haze, spec.haze);
    const top = k.pmix(k.p("pine"), haze, spec.haze);
    const count = Math.round(([320, 260, 160][range] as number) * K * K);
    for (let i = 0; i < count; i++) {
      const lat = k.R(-L, L);
      const u = k.R(0.03, 0.8);
      const ahead = mountainFoot(k, edge, xz, lat, range) - u * spec.depth * S;
      const [x, z] = xz(lat, ahead);
      const h = height(lat, u, ahead);
      const y = at(x, z) - 0.4 + h;
      if (h > treeLine * k.R(0.85, 1)) continue;
      const size = k.R(1, 1.5) * K * (1 + 0.4 * range);
      far.cone(
        x,
        z,
        y - 0.06 * h - 0.1 * size,
        0.5 * size,
        2.2 * size,
        5,
        i % 3 === 0 ? top : side,
      );
    }
  });
}

/**
 * The village's edge past its lane (the apron): a low wall along the lane,
 * kitchen gardens, fruit trees, woodpiles and sheds on the terraces.
 */
function apron(k: Kit, r: number, c: number, g: number, rim: number) {
  const ring = ringOf(k, r, c);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const { N, Q } = k;
  const pick = k.hash(r * 7 + 3, c * 13 + 1);
  if (ring === 0) {
    // The wall along the lane, a gap for a path every nine modules
    const along = r < -Q || r >= N + Q ? c : r;
    if (((along % 9) + 9) % 9 === 4) return;
    const wall = { top: k.p("gardenWallTop"), side: k.p("gardenWall") };
    const north = r < -Q;
    const south = r >= N + Q;
    const west = c < -Q;
    if (north || south)
      k.solid.box(
        x0,
        g,
        z0 + (north ? 0.62 : 0.08),
        x0 + 1,
        g + 0.3,
        z0 + (north ? 0.92 : 0.38),
        wall,
      );
    if (west || (!north && !south))
      k.solid.box(
        x0 + (west ? 0.62 : 0.08),
        g,
        z0,
        x0 + (west ? 0.92 : 0.38),
        g + 0.3,
        z0 + 1,
        wall,
      );
    if (pick > 0.7) {
      const f = k.p("gardenFlower");
      const leaf = { top: f, side: k.p("vegRow"), low: k.p("vegRow") };
      puff(k.leaf, x0 + 0.5, g, z0 + 0.5, 0.2, 0.2, leaf, 0, pick * 9);
    }
    return;
  }
  if (ring >= rim) return;
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  if (pick < 0.38) {
    // Rows of greens
    const row = { top: k.p("vegRow"), side: k.p("vegRow") };
    for (let i = 0; i < 3; i++) {
      k.leaf.box(
        x0 + 0.1,
        g,
        z0 + 0.14 + i * 0.3,
        x0 + 0.9,
        g + 0.12,
        z0 + 0.3 + i * 0.3,
        { ...row, sway: [g, 0.4] },
      );
    }
  } else if (pick < 0.62) {
    landTree(k, k.leaf, x, z, g, k.R(0.5, 0.7), false);
  } else if (pick < 0.7) {
    // A woodpile against a lean-to
    const wood = { top: k.p("woodpile"), side: k.p("woodpile") };
    k.solid.box(x0 + 0.15, g, z0 + 0.3, x0 + 0.85, g + 0.3, z0 + 0.7, wood);
  } else if (pick < 0.78) {
    cottage(k, x0, z0, x0 + 1, z0 + 1, g, {
      chimney: false,
      cheap: true,
      roof: {
        top: k.p("roofTop", { pick: 1 }),
        edge: k.p("roofEdge", { pick: 1 }),
      },
      storeys: 1,
      wall: k.p("barnWall"),
    });
  } else if (pick < 0.86) {
    // Sunflowers
    for (const [u, v] of [
      [0.3, 0.3],
      [0.7, 0.45],
      [0.4, 0.72],
    ] as const) {
      k.solid.cbox(x0 + u, z0 + v, 0.03, 0.03, g, g + 0.55, {
        top: k.p("vegRow"),
      });
      k.solid.prism(
        x0 + u,
        z0 + v,
        g + 0.55,
        g + 0.6,
        0.1,
        7,
        k.p("sunflower"),
        k.p("woodpile"),
      );
    }
  }
}

/** The valley round the village: see the file's comment. */
function props(k: Kit, theme: IslandTheme) {
  const { HALF, K, S } = k;
  const edge = HALF + theme.rim;
  const yaw = 38 * DEG;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  /** A point from (across the view, towards the camera) to (x, z). */
  const xz = (lat: number, ahead: number) =>
    [lat * cos + ahead * sin, -lat * sin + ahead * cos] as const;
  const riverW = 1.5 * K;
  // The river's line down the valley on the left, as (lateral, ahead)
  // points: it bends round the village's left corner (the square seen at
  // 38°: that corner is `edge` × (cos + sin) out, at `edge` × (cos − sin)
  // ahead), a gap clear of it all the way, then runs straight on
  const corner = edge * (cos + sin);
  const cornerAhead = edge * (cos - sin);
  const round = 6 * K;
  const riverLat = (ahead: number) => {
    const t = ahead - cornerAhead;
    const slope =
      t < 0
        ? (cos + sin - (cos - sin)) / (cos + sin + (cos - sin))
        : (cos + sin + (cos - sin)) / (cos + sin - (cos - sin));
    const side = corner - (Math.sqrt(t * t + round * round) - round) * slope;
    const floor = 0.75 * edge;
    const out =
      (side + floor + Math.sqrt((side - floor) ** 2 + round * round)) / 2;
    return (
      -(out + 3.5 * K + riverW) -
      1.6 * K * (0.5 + 0.5 * Math.sin(ahead / (6 * K))) -
      Math.max(0, -ahead - edge) * 0.25
    );
  };
  const nearRiver = (x: number, z: number) => {
    const ahead = x * sin + z * cos;
    const lat = x * cos - z * sin;
    return Math.abs(lat - riverLat(ahead)) < riverW + 1.2;
  };
  // No tree, hedge or farm of the land's under the mountains
  const underMountains = (x: number, z: number) =>
    x * sin + z * cos < mountainFoot(k, edge, xz, x * cos - z * sin) + 0.03 * S;
  const land = landSetting(
    k,
    {
      hill: theme.hill,
      hills: 1.7,
      plateau: 0.65,
      rim: theme.rim,
      windows: [0.5, 1.2, 2.4],
    },
    (x, z) => nearRiver(x, z) || underMountains(x, z),
  );
  const { at } = land;
  // A mesh of its own for the far things: they cast no shadow on the village
  const holder = new THREE.Group();
  k.add(holder);
  const far = k.geoOf({ holder });
  k.onLight(() => {
    holder.traverse((o) => {
      o.castShadow = false;
    });
  });

  // ---------------------------------------------------------------- the village's retaining wall
  // Round the island's edge, from its terraces to the land's height (the
  // land and the terraces don't quite meet where the hill climbs)
  {
    const wall = { top: k.p("gardenWallTop"), side: k.p("gardenWall") };
    for (let t = -edge; t < edge; t += 1) {
      for (const [x, z, ix, iz, ox, oz, alongX] of [
        [t + 0.5, -edge, t + 0.5, -edge + 0.5, t + 0.5, -edge - 0.3, true],
        [t + 0.5, edge, t + 0.5, edge - 0.5, t + 0.5, edge + 0.3, true],
        [-edge, t + 0.5, -edge + 0.5, t + 0.5, -edge - 0.3, t + 0.5, false],
        [edge, t + 0.5, edge - 0.5, t + 0.5, edge + 0.3, t + 0.5, false],
      ] as const) {
        const inner = k.groundAt(ix, iz);
        const outer = at(ox, oz);
        const top = Math.max(inner, outer) + 0.12;
        const bottom = Math.min(inner, outer) - 0.4;
        if (alongX)
          k.solid.box(x - 0.5, bottom, z - 0.12, x + 0.5, top, z + 0.12, wall);
        else
          k.solid.box(x - 0.12, bottom, z - 0.5, x + 0.12, top, z + 0.5, wall);
      }
    }
  }

  // ---------------------------------------------------------------- the river
  const water = k.p("river");
  const rim = k.p("riverEdge");
  const from = -S * 1.6;
  const to = S * 0.9;
  const step = 0.9 * K;
  let prev: [V3, V3] | null = null;
  for (let a = from; a <= to; a += step) {
    const lat = riverLat(a);
    const half = riverW * (0.85 + 0.3 * k.hash(Math.round(a), 5));
    const [lx, lz] = xz(lat - half, a);
    const [rx, rz] = xz(lat + half, a);
    const l: V3 = [lx, at(lx, lz) + 0.06, lz];
    const r: V3 = [rx, at(rx, rz) + 0.06, rz];
    const y = Math.min(l[1], r[1]);
    const left: V3 = [l[0], y, l[2]];
    const right: V3 = [r[0], y, r[2]];
    if (prev) {
      quadToward(far, [prev[0], prev[1], right, left], UP, [
        water,
        water,
        water,
        water,
      ]);
      // Pale ripples now and then
      if (k.hash(Math.round(a * 3), 11) > 0.6) {
        const m0: V3 = [
          prev[0][0] * 0.6 + prev[1][0] * 0.4,
          y + 0.01,
          prev[0][2] * 0.6 + prev[1][2] * 0.4,
        ];
        const m1: V3 = [
          left[0] * 0.6 + right[0] * 0.4,
          y + 0.01,
          left[2] * 0.6 + right[2] * 0.4,
        ];
        const w: V3 = [
          (right[0] - left[0]) * 0.06,
          0,
          (right[2] - left[2]) * 0.06,
        ];
        quadToward(
          far,
          [
            m0,
            [m0[0] + w[0], m0[1], m0[2] + w[2]],
            [m1[0] + w[0], m1[1], m1[2] + w[2]],
            m1,
          ],
          UP,
          [rim, rim, rim, rim],
        );
      }
      // Stones along both banks
      for (const side of [left, right]) {
        if (k.rand() < 0.7) {
          const sx = side[0] + k.R(-0.3, 0.3);
          const sz = side[2] + k.R(-0.3, 0.3);
          const s = k.R(0.25, 0.5) * K;
          far.cbox(
            sx,
            sz,
            s,
            s * 0.8,
            at(sx, sz) - 0.05,
            at(sx, sz) + s * 0.35,
            {
              top: k.p("bankStone"),
              side: k.p("bankStone"),
            },
          );
        }
      }
    }
    prev = [left, right];
  }

  // ---------------------------------------------------------------- the bridge
  {
    const a = -edge * 0.55;
    const lat = riverLat(a);
    const [bx, bz] = xz(lat, a);
    const yb = at(bx, bz) + 0.06;
    const span = riverW * 2 + 1.6;
    // Square across the water, which runs here at the river's own slant
    const [fx0, fz0] = xz(riverLat(a - 1), a - 1);
    const [fx1, fz1] = xz(riverLat(a + 1), a + 1);
    const turn = Math.atan2(fz1 - fz0, fx1 - fx0) + Math.PI / 2;
    const deck = { top: k.p("bridge"), side: k.p("bridgeSide") };
    const rise = 0.9 * K;
    // The arch: deck pieces rising to the middle over stepped spandrels
    const n = 7;
    for (let i = 0; i < n; i++) {
      const u = -span / 2 + ((i + 0.5) * span) / n;
      const f = 1 - (2 * Math.abs(u)) / span;
      const top = yb + rise * (0.55 + 0.45 * Math.sqrt(Math.max(0, f)));
      const under = yb + rise * 0.7 * Math.sqrt(Math.max(0, f)) - 0.05;
      const [px, pz] = [bx + u * Math.cos(turn), bz + u * Math.sin(turn)];
      const ground = Math.min(at(px, pz), yb);
      obox(
        far,
        px,
        pz,
        span / n / 2 + 0.01,
        0.45 * K,
        i === 0 || i === n - 1 ? ground - 0.1 : under,
        top,
        turn,
        deck.top,
        deck.side,
      );
      // Parapets
      for (const v of [-0.42 * K, 0.42 * K]) {
        const qx = px - v * Math.sin(turn);
        const qz = pz + v * Math.cos(turn);
        obox(
          far,
          qx,
          qz,
          span / n / 2 + 0.01,
          0.05 * K,
          top,
          top + 0.22 * K,
          turn,
          deck.top,
          deck.side,
        );
      }
    }
  }

  // ---------------------------------------------------------------- terraced vineyards
  for (const [lat0, a0] of [
    [edge + 3 * K, -edge * 0.4],
    [edge + 2.5 * K, edge * 0.35],
    [-(edge + 9 * K), -edge * 0.2],
    [edge + 10 * K, -edge * 0.9],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      const a = a0 - i * 1.1 * K;
      for (let j = 0; j < 4; j++) {
        const lat = lat0 + (lat0 > 0 ? 1 : -1) * j * 1.6 * K;
        const [x, z] = xz(lat, a);
        if (nearRiver(x, z)) continue;
        const y = at(x, z);
        obox(
          far,
          x,
          z,
          0.8 * K,
          0.14 * K,
          y - 0.2,
          y + 0.28 * K,
          -yaw,
          k.p("terraceWall"),
          k.p("terraceWall"),
        );
        for (let v = -2; v <= 2; v++) {
          const vx =
            x + v * 0.32 * K * Math.cos(-yaw) - 0.25 * K * Math.sin(-yaw);
          const vz =
            z + v * 0.32 * K * Math.sin(-yaw) + 0.25 * K * Math.cos(-yaw);
          const leaf = {
            top: k.p("vine"),
            side: k.p("vine"),
            low: k.p("pineSide"),
          };
          puff(
            far,
            vx,
            at(vx, vz) + 0.05,
            vz,
            0.16 * K,
            0.3 * K,
            leaf,
            0,
            v + i,
          );
        }
      }
    }
  }

  // ---------------------------------------------------------------- hamlets on the hills
  for (const [lat, a, n] of [
    [edge + 7 * K, -edge * 1.3, 4],
    [-(edge + 6 * K), -edge * 1.3, 3],
    [edge * 0.2, -edge * 1.3, 5],
    [-(edge + 14 * K), -edge * 0.6, 3],
    [edge + 15 * K, -edge * 0.2, 4],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const [x, z] = xz(lat + k.R(-2.5, 2.5) * K, a + k.R(-2, 2) * K);
      if (nearRiver(x, z)) continue;
      const w = k.R(0.9, 1.3) * K;
      const d = k.R(0.8, 1.1) * K;
      const y = at(x, z);
      cottage(k, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y - 0.1, {
        chimney: true,
        roof: {
          top: k.p("roofTop", { pick: i % 4 }),
          edge: k.p("roofEdge", { pick: i % 4 }),
        },
        steep: 0.45,
        storeys: 1 + (i % 2),
        wall: k.p("walls", { pick: (i * 2) % 5 }),
      });
    }
  }

  // ---------------------------------------------------------------- forest up the hills
  const count = Math.round(420 * K * K);
  for (let i = 0; i < count; i++) {
    const lat = k.R(-1.5, 1.5) * S;
    const a = -edge - k.R(0.25, 1.5) * S;
    const [x, z] = xz(lat, a);
    if (nearRiver(x, z) || a < mountainFoot(k, edge, xz, lat) + 0.02 * S)
      continue;
    // Belts of forest, thicker higher up
    const belt = Math.sin(lat / (5 * K)) + Math.sin(a / (4 * K) + 1.3);
    if (belt < -0.2 + (a + edge) / S) continue;
    const size = k.R(0.9, 1.5) * K;
    conifer(k, far, x, at(x, z) - 0.05, z, size, -a > edge + S * 0.7);
  }

  // ---------------------------------------------------------------- the mountains behind
  mountains(k, far, { at, edge, riverLat, xz });

  // ---------------------------------------------------------------- morning mist in the valley
  // Soft-edged sheets: a radial fade drawn into a small texture (no canvas)
  const size = 64;
  const texels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size - 0.5;
      const v = (j + 0.5) / size - 0.5;
      const d = Math.min(1, Math.hypot(u, v) * 2);
      const o = (j * size + i) * 4;
      texels[o] = 255;
      texels[o + 1] = 255;
      texels[o + 2] = 255;
      texels[o + 3] = Math.round(255 * (1 - d * d) ** 2);
    }
  }
  const fade = new THREE.DataTexture(texels, size, size);
  fade.needsUpdate = true;
  const mist = new THREE.MeshBasicMaterial({
    color: 0xf4_f6_fa,
    depthWrite: false,
    fog: true,
    map: fade,
    opacity: 0.5,
    transparent: true,
  });
  const sheet = new THREE.PlaneGeometry(2, 2);
  const layers: THREE.Mesh[] = [];
  // Along the river, low in the valley, each sheet well clear of the village
  for (let i = 0; i < 22; i++) {
    const a = k.R(-1.2, 0.5) * S;
    const lat = riverLat(a) + k.R(-1.2, 1.2) * K;
    const [x, z] = xz(lat, a);
    const long = k.R(3, 5.5) * K;
    if (Math.max(Math.abs(x), Math.abs(z)) < edge + long + 2) continue;
    const m = new THREE.Mesh(sheet, mist);
    m.rotation.x = -Math.PI / 2;
    // Lying along the river
    m.rotation.z = yaw + Math.PI / 2 + k.R(-0.3, 0.3);
    m.scale.set(long, k.R(1.5, 2.6) * K, 1);
    m.position.set(x, at(x, z) + k.R(0.25, 0.9) * K, z);
    m.renderOrder = 2;
    layers.push(m);
    k.add(m);
  }
  k.onLight((light) => {
    mist.opacity = light === "day" ? 0.6 : light === "golden" ? 0.42 : 0.3;
    for (const m of layers) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
}

export const valley = { apron, props };
