import * as THREE from "three";
import type { Geo, Kit } from "./island-kit";
import {
  type Counter,
  counterSetting,
  quadToward,
  triToward,
  turnToView,
} from "./island-settings";
import { lathe, orb } from "./pizza-kitchen";

/**
 * The party round the cake (cake.ts), all outside the code and its quiet
 * zone: the cake's edge (a border of piped buttercream shells, strawberries,
 * sprinkles and three tall candles on its corners), its sides (sponge,
 * cream and jam in wavering layers, crumbs in the sponge, ganache drips
 * from the top, a beaded border at its foot), the gold cake board it
 * stands on, and the table and the room (the counter setting,
 * island-settings.ts, without its wooden board and its flour, its wall a
 * striped wallpaper): a cloth with confetti on it, plates and forks, a cut slice on its plate, gift
 * boxes with ribbons, party hats, a jug of lemonade and glasses, balloons
 * rising on their strings, and bunting and fairy lights on the wall behind.
 * Sizes are in `u`, a real-size unit: a short link's cake is 43 u across,
 * a real party cake's 43 cm.
 *
 * Palette keys (cake.ts): `frost`, `frostSide`, `sponge` (a list),
 * `spongeCrumb`, `filling`, `jam`, `jamSide`, `strawberry` (a list),
 * `strawberryLow`, `strawberrySeed`, `strawberryLeaf`, `sprinkle` (a list),
 * `candle` and `candleStripe` (lists), `wick`, `flame` (a list), `choc` and
 * `chocHigh` (the ganache), `cakeBoard` (a list: the foil and its sheen),
 * `cakeBoardSide`, `cakeBoardRibbon`, and the party's things' own.
 */

type V3 = readonly [number, number, number];

const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;

/** A box turned by `a` round its middle (x, z), from y0 to y1, `w` across and `d` deep. */
function turnedBox(
  geo: Geo,
  x: number,
  z: number,
  y0: number,
  y1: number,
  w: number,
  d: number,
  a: number,
  top: number,
  side: number,
) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const at = (u: number, v: number, y: number): V3 => [
    x + u * c - v * s,
    y,
    z + u * s + v * c,
  ];
  const hw = w / 2;
  const hd = d / 2;
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ] as const;
  quadToward(
    geo,
    [at(-hw, -hd, y1), at(hw, -hd, y1), at(hw, hd, y1), at(-hw, hd, y1)],
    UP,
    [top, top, top, top],
  );
  for (let i = 0; i < 4; i++) {
    const [u0, v0] = corners[i] as readonly [number, number];
    const [u1, v1] = corners[(i + 1) % 4] as readonly [number, number];
    const mu = (u0 + u1) / 2;
    const mv = (v0 + v1) / 2;
    quadToward(
      geo,
      [at(u0, v0, y0), at(u1, v1, y0), at(u1, v1, y1), at(u0, v0, y1)],
      [mu * c - mv * s, 0, mu * s + mv * c],
      [side, side, side, side],
    );
  }
}

// ------------------------------------------------------------------ the cake's edge

/** A piped shell: a bead and its tail, three soft balls getting smaller along `a`. */
function shell(
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  size: number,
  top: number,
  side: number,
) {
  const dx = Math.cos(a);
  const dz = Math.sin(a);
  for (const [t, r] of [
    [0, 0.5],
    [0.42, 0.38],
    [0.76, 0.24],
  ] as const) {
    orb(
      k.solid,
      x + dx * t * size,
      y + r * size * 0.55,
      z + dz * t * size,
      r * size,
      { top, side, low: side },
      { rings: 4, segments: 8, squash: 0.85 },
    );
  }
}

/** A strawberry standing on its shoulders, tip up, its seeds and a few leaves of its hull showing. */
function strawberry(k: Kit, x: number, z: number, y: number, size: number) {
  const red = k.p("strawberry");
  const low = k.p("strawberryLow");
  const profile = [
    [0.3, 0],
    [0.5, 0.12],
    [0.56, 0.36],
    [0.5, 0.66],
    [0.34, 0.92],
    [0.14, 1.1],
    [0, 1.16],
  ].map(([r, h]) => [(r as number) * size, (h as number) * size] as const);
  lathe(k.solid, x, z, y, profile, [low, red, red, red, red, red, red], {
    segments: 10,
  });
  // The hull's leaves, peeping out at its foot
  const leafPaint = k.p("strawberryLeaf");
  const a0 = k.rand() * TAU;
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * TAU;
    const r0 = 0.3 * size;
    const r1 = 0.62 * size;
    triToward(
      k.solid,
      [x + Math.cos(a - 0.3) * r0, y + 0.06 * size, z + Math.sin(a - 0.3) * r0],
      [x + Math.cos(a + 0.3) * r0, y + 0.06 * size, z + Math.sin(a + 0.3) * r0],
      [x + Math.cos(a) * r1, y + 0.02 * size, z + Math.sin(a) * r1],
      UP,
      [leafPaint, leafPaint, leafPaint],
    );
  }
  // Seeds
  const seed = k.p("strawberrySeed");
  for (let j = 0; j < 4; j++) {
    const h = (0.25 + j * 0.2) * size;
    const r = [0.56, 0.53, 0.44, 0.3][j] as number;
    for (let i = 0; i < 6; i++) {
      const a = ((i + (j % 2) * 0.5) / 6) * TAU;
      const sx = x + Math.cos(a) * r * size * 1.01;
      const sz = z + Math.sin(a) * r * size * 1.01;
      const w = 0.045 * size;
      k.solid.box(sx - w, y + h - w, sz - w, sx + w, y + h + w * 1.6, sz + w, {
        top: seed,
        side: seed,
      });
    }
  }
}

/** A tall party candle, striped round and round, its flame flickering with motion. */
function candle(
  k: Kit,
  x: number,
  z: number,
  y: number,
  u: number,
  index: number,
  material: THREE.MeshBasicMaterial,
) {
  const r = 0.55 * u;
  const height = 9 * u;
  const base = k.p("candle", { pick: index % 4 });
  const stripe = k.p("candleStripe", { pick: index % 4 });
  const segments = 10;
  const tiers = 18;
  for (let j = 0; j < tiers; j++) {
    const y0 = y + (j / tiers) * height;
    const y1 = y + ((j + 1) / tiers) * height;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * TAU;
      const a1 = ((i + 1) / segments) * TAU;
      const am = (a0 + a1) / 2;
      // The stripe winds round: two segments of every five
      const paint = (i + j) % 5 < 2 ? stripe : base;
      quadToward(
        k.solid,
        [
          [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r],
          [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r],
          [x + Math.cos(a1) * r, y1, z + Math.sin(a1) * r],
          [x + Math.cos(a0) * r, y1, z + Math.sin(a0) * r],
        ],
        [Math.cos(am), 0, Math.sin(am)],
        [paint, paint, paint, paint],
      );
    }
  }
  k.solid.prism(x, z, y + height, y + height + 0.01, r, segments, base, base);
  const wick = k.p("wick");
  k.solid.cbox(x, z, 0.1 * u, 0.1 * u, y + height, y + height + 0.7 * u, {
    top: wick,
    side: wick,
  });
  // The flame: a glowing drop on its own mesh, so it can flicker
  const holder = new THREE.Group();
  holder.position.set(x, y + height + 0.45 * u, z);
  const flame = k.geoOf({ holder, untracked: true, material });
  const lit = [1.5, 1.9, 2.8] as const;
  const profile = [
    [0, 0],
    [0.16, 0.12],
    [0.22, 0.42],
    [0.18, 0.78],
    [0.08, 1.12],
    [0, 1.36],
  ].map(([pr, h]) => [(pr as number) * u, (h as number) * u] as const);
  lathe(
    flame,
    0,
    0,
    0,
    profile,
    [
      k.p("flame", { pick: 0, lit }),
      k.p("flame", { pick: 1, lit }),
      k.p("flame", { pick: 2, lit }),
      k.p("flame", { pick: 2, lit }),
      k.p("flame", { pick: 1, lit }),
      k.p("flame", { pick: 1, lit }),
    ],
    { segments: 8 },
  );
  const phase = index * 1.7;
  k.mover({
    object: holder,
    update: (time) => {
      const f = k.motion
        ? 1 +
          0.08 * Math.sin(time * 11.3 + phase) +
          0.05 * Math.sin(time * 17.9 + phase * 2)
        : 1;
      holder.scale.set(1, f, 1);
      holder.rotation.z = k.motion ? 0.06 * Math.sin(time * 3.1 + phase) : 0;
    },
  });
}

/**
 * The cake's edge round its top: a border of piped buttercream shells along
 * the very edge, strawberries standing inside it, sprinkles between them,
 * and four tall candles on its corners. All of it is past the quiet zone.
 */
export function cakeRim(
  k: Kit,
  edge: number,
  frostAt: (x: number, z: number) => number,
) {
  const u = edge / 21.5;
  const top = k.p("frost", { pick: 0 });
  const side = k.p("frostSide");
  const step = 1.15;
  // Shells along each side, pointing round the cake the same way
  for (let sideIndex = 0; sideIndex < 4; sideIndex++) {
    const a = (sideIndex / 4) * TAU;
    const along = [Math.cos(a), Math.sin(a)] as const;
    const out = [Math.sin(a), -Math.cos(a)] as const;
    const line = edge - 0.62;
    const n = Math.floor((2 * edge - 1.2) / step);
    for (let i = 0; i < n; i++) {
      const t = -edge + 0.6 + (i + 0.5) * ((2 * edge - 1.2) / n);
      const x = along[0] * t + out[0] * line;
      const z = along[1] * t + out[1] * line;
      shell(k, x, z, frostAt(x, z) - 0.05, a, 1.05, top, side);
    }
    // Strawberries inside the shells, sprinkles between them
    const inner = edge - 1.95;
    const berries = Math.max(4, Math.round((2 * inner) / 3.4));
    for (let i = 0; i < berries; i++) {
      const t = -inner + 1.6 + (i * (2 * inner - 3.2)) / (berries - 1);
      if (Math.abs(t) > inner - 1.4) continue;
      const x = along[0] * t + out[0] * inner;
      const z = along[1] * t + out[1] * inner;
      strawberry(k, x, z, frostAt(x, z) - 0.04, k.R(1.35, 1.6));
    }
    for (let i = 0; i < Math.round(edge * 5); i++) {
      const t = k.R(-edge + 1, edge - 1);
      // Kept clear of the quiet zone, the sprinkle's length and all
      const d = k.R(edge - 2.4, edge - 1.2);
      const x = along[0] * t + out[0] * d;
      const z = along[1] * t + out[1] * d;
      const sprinkle = k.p("sprinkle");
      const sa = k.rand() * Math.PI;
      const len = k.R(0.22, 0.34);
      const y = frostAt(x, z);
      quadToward(
        k.solid,
        [
          [x - Math.cos(sa) * len, y + 0.02, z - Math.sin(sa) * len],
          [
            x - Math.cos(sa) * len + Math.sin(sa) * 0.07,
            y + 0.02,
            z - Math.sin(sa) * len - Math.cos(sa) * 0.07,
          ],
          [
            x + Math.cos(sa) * len + Math.sin(sa) * 0.07,
            y + 0.02,
            z + Math.sin(sa) * len - Math.cos(sa) * 0.07,
          ],
          [x + Math.cos(sa) * len, y + 0.02, z + Math.sin(sa) * len],
        ],
        UP,
        [sprinkle, sprinkle, sprinkle, sprinkle],
      );
    }
  }
  // Four tall candles on the corners, a rosette of cream at each foot
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const at = edge - 1.6;
  // Not on the corner nearest the angled camera, where a candle would stand
  // in front of the code
  for (const [i, [sx, sz]] of (
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
    ] as const
  ).entries()) {
    const x = sx * at;
    const z = sz * at;
    const y = frostAt(x, z);
    orb(
      k.solid,
      x,
      y + 0.2,
      z,
      0.95,
      { top, side, low: side },
      {
        rings: 4,
        segments: 10,
        squash: 0.55,
      },
    );
    candle(k, x, z, y + 0.3, u, i, material);
  }
}

// ------------------------------------------------------------------ the cake's sides

/** A soft waver along a side, -1 to 1: two slow waves, their phases its own. */
function waver(seed: number, t: number) {
  return (
    0.6 * Math.sin(t * 0.55 + seed * 2.3) +
    0.4 * Math.sin(t * 1.37 + seed * 5.1)
  );
}

/**
 * The cake's four sides down to its board: sponge, cream and jam in layers,
 * their lines wavering a little as a real cake's do, the cream and the jam
 * a little proud and the sponge flecked with crumbs; along the top a rim of
 * chocolate ganache with drips running down over the layers, and a border
 * of piped beads at the foot. All of it is past the quiet zone.
 */
export function cakeSides(k: Kit, edge: number, height: number) {
  const u = edge / 21.5;
  const frost = k.p("frostSide");
  const frostTop = k.p("frost", { pick: 0 });
  const spongeIds = [0, 1, 2].map((i) => k.p("sponge", { pick: i }));
  const crumb = k.p("spongeCrumb");
  const filling = k.p("filling");
  const jam = k.p("jam");
  const jamSide = k.p("jamSide");
  const ganache = k.p("choc", { pick: 0 });
  const ganacheHigh = k.p("chocHigh");
  // The layers down from the top: [kind, the line under it (a share of the
  // height), how far that line wavers, how proud the layer stands]
  const bands = [
    ["ganache", 0.1, 0.02, 0.1],
    ["frost", 0.15, 0.03, 0.06],
    ["sponge", 0.37, 0.12, 0.02],
    ["filling", 0.43, 0.1, 0.14],
    ["jam", 0.47, 0.08, 0.1],
    ["sponge", 0.71, 0.12, 0.02],
    ["filling", 0.77, 0.1, 0.14],
    ["jam", 0.81, 0.08, 0.1],
    ["sponge", 1, 0, 0.02],
  ] as const;
  const strip = 0.7;
  const total = height + 0.05;
  for (let sideIndex = 0; sideIndex < 4; sideIndex++) {
    const a = (sideIndex / 4) * TAU;
    const along = [Math.cos(a), Math.sin(a)] as const;
    const out = [Math.sin(a), -Math.cos(a)] as const;
    const normal: V3 = [out[0], 0, out[1]];
    const at = (t: number, y: number, d: number): V3 => [
      along[0] * t + out[0] * d,
      y,
      along[1] * t + out[1] * d,
    ];
    // A line's height at t along this side (line b, under band b)
    const lineAt = (b: number, t: number) => {
      if (b < 0) return 0.05;
      const [, share, wave] = bands[b] as (typeof bands)[number];
      if (share >= 1) return -height;
      return 0.05 - share * total + wave * waver(sideIndex * 17 + b, t);
    };
    const n = Math.ceil((2 * edge) / strip);
    const width = (2 * edge) / n;
    for (let i = 0; i < n; i++) {
      const t0 = -edge + i * width;
      const t1 = t0 + width;
      for (const [b, [kind, , , proud]] of bands.entries()) {
        const top0 = lineAt(b - 1, t0);
        const top1 = lineAt(b - 1, t1);
        const low0 = lineAt(b, t0);
        const low1 = lineAt(b, t1);
        const d = edge + proud;
        const paint =
          kind === "ganache"
            ? ganache
            : kind === "frost"
              ? frost
              : kind === "filling"
                ? filling
                : kind === "jam"
                  ? jam
                  : (spongeIds[(b >> 2) % 3] as number);
        quadToward(
          k.solid,
          [at(t0, low0, d), at(t1, low1, d), at(t1, top1, d), at(t0, top0, d)],
          normal,
          [paint, paint, paint, paint],
        );
        // A proud layer's lips, above and below it
        if (proud > 0.05) {
          const lip = kind === "jam" ? jamSide : paint;
          quadToward(
            k.solid,
            [
              at(t0, top0, edge),
              at(t1, top1, edge),
              at(t1, top1, d),
              at(t0, top0, d),
            ],
            UP,
            [lip, lip, lip, lip],
          );
          quadToward(
            k.solid,
            [
              at(t0, low0, edge),
              at(t1, low1, edge),
              at(t1, low1, d),
              at(t0, low0, d),
            ],
            [0, -1, 0],
            [lip, lip, lip, lip],
          );
        }
      }
    }
    // Crumbs in the sponge: little flecks, paler and darker
    for (const b of [2, 5, 8]) {
      for (let c = 0; c < Math.round(edge * height * 1.6); c++) {
        const t = k.R(-edge + 0.2, edge - 0.2);
        const hi = lineAt(b - 1, t) - 0.12;
        const lo = lineAt(b, t) + 0.12;
        if (hi <= lo) continue;
        const y = k.R(lo, hi);
        const s = k.R(0.06, 0.13);
        const paint =
          k.rand() < 0.6
            ? crumb
            : k.pmix(spongeIds[0] as number, ganache, 0.45);
        const d = edge + 0.04;
        quadToward(
          k.solid,
          [
            at(t - s, y - s, d),
            at(t + s, y - s * 0.6, d),
            at(t + s * 0.7, y + s, d),
            at(t - s * 0.8, y + s * 0.7, d),
          ],
          normal,
          [paint, paint, paint, paint],
        );
      }
    }
    // Ganache drips over the top edge: a few to a side, wherever they fell,
    // each its own width and length, wide where it leaves the rim, a bead
    // of ganache at its end
    const drips = 4 + Math.floor(k.rand() * 3);
    for (let j = 0; j < drips; j++) {
      const t = k.R(-edge + 1.2, edge - 1.2);
      const w = k.R(0.4, 0.65);
      const y0 = lineAt(0, t) + 0.02;
      const length = k.R(0.7, 2.6) * (height / 7);
      const yEnd = y0 - length;
      const d = edge + 0.12;
      // Its outline, top left round to top right: a wide shoulder off the
      // rim, a narrower run, the round bead at the end
      const outline: [number, number][] = [
        [-w * 1.7, y0],
        [-w * 1.05, y0 - Math.min(0.35, length * 0.3)],
        [-w * 0.92, yEnd + w * 0.4],
      ];
      for (let f = 0; f <= 6; f++) {
        const a = Math.PI + (f / 6) * Math.PI;
        outline.push([Math.cos(a) * w * 1.12, yEnd + Math.sin(a) * w * 1.2]);
      }
      outline.push(
        [w * 0.92, yEnd + w * 0.4],
        [w * 1.05, y0 - Math.min(0.35, length * 0.3)],
        [w * 1.7, y0],
      );
      const middle = at(t, (y0 + yEnd) / 2, d);
      for (let f = 0; f < outline.length; f++) {
        const [x0, ya] = outline[f] as [number, number];
        const [x1, yb] = outline[(f + 1) % outline.length] as [number, number];
        triToward(
          k.solid,
          middle,
          at(t + x0, ya, d),
          at(t + x1, yb, d),
          normal,
          [ganache, ganache, ganache],
        );
      }
      // A glint of light down its middle
      quadToward(
        k.solid,
        [
          at(t - w * 0.3, yEnd + w * 0.1, d + 0.02),
          at(t - w * 0.05, yEnd + w * 0.1, d + 0.02),
          at(t - w * 0.05, y0 - 0.15, d + 0.02),
          at(t - w * 0.3, y0 - 0.15, d + 0.02),
        ],
        normal,
        [ganacheHigh, ganacheHigh, ganacheHigh, ganacheHigh],
      );
    }
    // A border of beads at the foot
    const beads = Math.round((2 * edge) / (0.95 * u));
    for (let i = 0; i < beads; i++) {
      const t = -edge + (i + 0.5) * ((2 * edge) / beads);
      orb(
        k.solid,
        along[0] * t + out[0] * (edge + 0.15),
        -height + 0.36 * u,
        along[1] * t + out[1] * (edge + 0.15),
        0.48 * u,
        { top: frostTop, side: frost, low: frost },
        { rings: 4, segments: 8, squash: 0.85 },
      );
    }
  }
}

// ------------------------------------------------------------------ the board

/** How far the cake board reaches past the cake, and how thick it is, in u. */
export const BOARD = { reach: 3.2, thick: 1.4 } as const;

/**
 * The cake board: a square drum under the cake, a little wider than it,
 * covered in gold foil, a satin ribbon round its edge.
 */
export function cakeBoard(
  k: Kit,
  room: Pick<Counter, "board" | "counter" | "u">,
  edge: number,
) {
  const { u, counter, board } = room;
  const h = edge + BOARD.reach * u;
  const top = k.p("cakeBoard", { pick: 0 });
  const side = k.p("cakeBoardSide");
  k.solid.box(-h, counter, -h, h, board, h, { top, side });
  const ribbon = k.p("cakeBoardRibbon");
  const r = h + 0.06 * u;
  k.solid.box(-r, counter + 0.35 * u, -r, r, board - 0.35 * u, r, {
    top: ribbon,
    side: ribbon,
  });
  // The foil's sheen: a few long soft strokes over the board's rim
  const sheen = k.p("cakeBoard", { pick: 1 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const along = [Math.cos(a), Math.sin(a)] as const;
    const out = [Math.sin(a), -Math.cos(a)] as const;
    for (let j = 0; j < 3; j++) {
      const t = k.R(-h + 2 * u, h - 6 * u);
      const len = k.R(2, 5) * u;
      const d0 = edge + k.R(0.6, 1.4) * u;
      const d1 = d0 + k.R(0.3, 0.6) * u;
      quadToward(
        k.solid,
        [
          [
            along[0] * t + out[0] * d0,
            board + 0.01,
            along[1] * t + out[1] * d0,
          ],
          [
            along[0] * (t + len) + out[0] * d0,
            board + 0.01,
            along[1] * (t + len) + out[1] * d0,
          ],
          [
            along[0] * (t + len) + out[0] * d1,
            board + 0.01,
            along[1] * (t + len) + out[1] * d1,
          ],
          [
            along[0] * t + out[0] * d1,
            board + 0.01,
            along[1] * t + out[1] * d1,
          ],
        ],
        UP,
        [sheen, sheen, sheen, sheen],
      );
    }
  }
}

// ------------------------------------------------------------------ on the table

/** A dessert plate, `r` round. */
function plate(k: Kit, geo: Geo, x: number, z: number, y: number, r: number) {
  const top = k.p("plateTop");
  const side = k.p("plateSide");
  lathe(
    geo,
    x,
    z,
    y,
    [
      [r * 0.55, 0],
      [r * 0.62, 0.04 * r],
      [r * 0.92, 0.07 * r],
      [r, 0.11 * r],
      [r * 0.96, 0.12 * r],
      [r * 0.68, 0.07 * r],
    ],
    [side, side, top, top, top, top],
    { cap: top, segments: 28 },
  );
  return y + 0.07 * r;
}

/** A fork lying flat along `a`, its tines towards `a`. */
function fork(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  a: number,
  u: number,
) {
  const steel = k.p("steel");
  const c = Math.cos(a);
  const s = Math.sin(a);
  // [from, to, across, thick] along the fork, in u
  const parts: [number, number, number, number, number][] = [
    [-8, -1, 0, 1.1, 0.25],
    [-1, 2.4, 0, 0.6, 0.22],
    [2.4, 4.2, 0, 2, 0.2],
  ];
  for (let i = 0; i < 4; i++)
    parts.push([4.2, 7.4, -0.75 + i * 0.5, 0.26, 0.18]);
  for (const [t0, t1, w, across, thick] of parts) {
    const tm = ((t0 + t1) / 2) * u;
    const cx = x + c * tm - s * w * u;
    const cz = z + s * tm + c * w * u;
    turnedBox(
      geo,
      cx,
      cz,
      y,
      y + thick * u,
      (t1 - t0) * u,
      across * u,
      a,
      steel,
      steel,
    );
  }
}

/**
 * A cut slice of the cake on its plate, its two cut faces showing the
 * sponge, the cream and the jam, a shell, a strawberry and a blueberry on
 * its buttercream top.
 */
function slice(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
  height: number,
) {
  const w = 6.5 * u;
  const d = 7 * u;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const z0 = z - d / 2;
  const z1 = z + d / 2;
  const sponge = k.p("sponge", { pick: 0 });
  const bands = [
    [0, 0.08, k.p("frostSide")],
    [0.08, 0.34, sponge],
    [0.34, 0.39, k.p("filling")],
    [0.39, 0.44, k.p("jam")],
    [0.44, 0.69, sponge],
    [0.69, 0.74, k.p("filling")],
    [0.74, 0.79, k.p("jam")],
    [0.79, 1, sponge],
  ] as const;
  for (const [f0, f1, paint] of bands) {
    const ya = y + height * (1 - f1);
    const yb = y + height * (1 - f0);
    geo.box(x0, ya, z0, x1, yb, z1, { top: paint, side: paint });
  }
  const top = k.p("frost", { pick: 0 });
  geo.box(x0, y + height, z0, x1, y + height + 0.25 * u, z1, {
    top,
    side: k.p("frostSide"),
  });
  const yt = y + height + 0.25 * u;
  // A shell along its back (the cake's edge), a strawberry, a blueberry and a curl
  for (let i = 0; i < 5; i++) {
    orb(
      geo,
      x0 + (i + 0.5) * (w / 5),
      yt + 0.3 * u,
      z0 + 0.7 * u,
      0.62 * u,
      {
        top,
        side: k.p("frostSide"),
      },
      { rings: 4, segments: 8, squash: 0.8 },
    );
  }
  const red = k.p("strawberry", { pick: 0 });
  orb(
    geo,
    x + 1.2 * u,
    yt + 0.8 * u,
    z + 1.2 * u,
    1.1 * u,
    {
      top: red,
      side: red,
      low: k.p("strawberryLow"),
    },
    { rings: 6, segments: 10, squash: 1.1 },
  );
  orb(
    geo,
    x - 1.6 * u,
    yt + 0.45 * u,
    z + 1.6 * u,
    0.55 * u,
    {
      top: k.p("blueberry", { pick: 0 }),
      side: k.p("blueberrySide"),
      low: k.p("blueberryBloom"),
    },
    { rings: 5, segments: 10, squash: 0.85 },
  );
}

/** A gift box wrapped in paper, a ribbon tied round it both ways and a bow on top. */
function gift(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  d: number,
  a: number,
  index: number,
  u: number,
) {
  const paper = k.p("giftPaper", { pick: index });
  const paperSide = k.p("giftPaper", { pick: index, k: 0.86 });
  const ribbon = k.p("giftRibbon", { pick: index });
  turnedBox(geo, x, z, y, y + h, w, d, a, paper, paperSide);
  // The lid's lip
  turnedBox(
    geo,
    x,
    z,
    y + h - 1.4 * u,
    y + h + 0.1 * u,
    w + 0.5 * u,
    d + 0.5 * u,
    a,
    paper,
    paperSide,
  );
  const rw = Math.min(w, d) * 0.14;
  turnedBox(
    geo,
    x,
    z,
    y - 0.01,
    y + h + 0.16 * u,
    w + 0.6 * u,
    rw,
    a,
    ribbon,
    ribbon,
  );
  turnedBox(
    geo,
    x,
    z,
    y - 0.01,
    y + h + 0.16 * u,
    rw,
    d + 0.6 * u,
    a,
    ribbon,
    ribbon,
  );
  // Dots on every other box's paper
  if (index % 2 === 1) {
    const dot = k.p("giftDot", { pick: index });
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Each face: its outward normal, the way along it, its half width and its length
    const faces = [
      [-s, c, c, s, d / 2, w],
      [s, -c, c, s, d / 2, w],
      [c, s, -s, c, w / 2, d],
      [-c, -s, -s, c, w / 2, d],
    ] as const;
    const r = 0.55 * u;
    for (const [nx, nz, tx, tz, out, span] of faces) {
      for (let i = 0; i < 7; i++) {
        const t = k.R(-span / 2 + r * 2, span / 2 - r * 2);
        const yy = k.R(y + r * 2, y + h - 2.4 * u);
        const px = x + nx * (out + 0.03 * u) + tx * t;
        const pz = z + nz * (out + 0.03 * u) + tz * t;
        const ring: V3[] = [];
        for (let j = 0; j < 6; j++) {
          const aa = (j / 6) * TAU;
          ring.push([
            px + tx * Math.cos(aa) * r,
            yy + Math.sin(aa) * r,
            pz + tz * Math.cos(aa) * r,
          ]);
        }
        for (let j = 1; j < 5; j++) {
          triToward(
            geo,
            ring[0] as V3,
            ring[j] as V3,
            ring[j + 1] as V3,
            [nx, 0, nz],
            [dot, dot, dot],
          );
        }
      }
    }
  }
  // The bow: two loops and two tails
  const by = y + h + 0.16 * u;
  const loop = Math.min(w, d) * 0.2;
  for (const sgn of [-1, 1]) {
    const lx = x + Math.cos(a + 0.6) * loop * 0.8 * sgn;
    const lz = z + Math.sin(a + 0.6) * loop * 0.8 * sgn;
    orb(
      geo,
      lx,
      by + loop * 0.45,
      lz,
      loop,
      { top: ribbon, side: ribbon },
      {
        rings: 5,
        segments: 10,
        squash: 0.55,
      },
    );
  }
  orb(
    geo,
    x,
    by + loop * 0.35,
    z,
    loop * 0.42,
    { top: ribbon, side: ribbon },
    { rings: 4, segments: 8 },
  );
}

/** A party hat: a striped cone, a band round its foot and a pompom on its tip. */
function hat(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
  index: number,
) {
  const r = 4.2 * u;
  const height = 12.5 * u;
  const base = k.p("hat", { pick: index });
  const stripe = k.p("hatStripe", { pick: index });
  const segments = 16;
  const tiers = 6;
  for (let j = 0; j < tiers; j++) {
    const f0 = j / tiers;
    const f1 = (j + 1) / tiers;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * TAU;
      const a1 = ((i + 1) / segments) * TAU;
      const am = (a0 + a1) / 2;
      const paint = (i + j) % 4 < 2 ? stripe : base;
      quadToward(
        geo,
        [
          [
            x + Math.cos(a0) * r * (1 - f0),
            y + f0 * height,
            z + Math.sin(a0) * r * (1 - f0),
          ],
          [
            x + Math.cos(a1) * r * (1 - f0),
            y + f0 * height,
            z + Math.sin(a1) * r * (1 - f0),
          ],
          [
            x + Math.cos(a1) * r * (1 - f1),
            y + f1 * height,
            z + Math.sin(a1) * r * (1 - f1),
          ],
          [
            x + Math.cos(a0) * r * (1 - f1),
            y + f1 * height,
            z + Math.sin(a0) * r * (1 - f1),
          ],
        ],
        [Math.cos(am), r / height, Math.sin(am)],
        [paint, paint, paint, paint],
      );
    }
  }
  const pom = k.p("hatPom", { pick: index });
  orb(
    geo,
    x,
    y + height + 0.9 * u,
    z,
    1.3 * u,
    { top: pom, side: pom },
    { rings: 5, segments: 10 },
  );
  geo.prism(x, z, y, y + 0.7 * u, r * 1.02, segments, stripe, stripe);
}

/** A jug of lemonade, its handle to the right, and glasses of it beside it. */
function lemonade(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const glass = k.p("glass");
  const drink = k.p("lemonade");
  const drinkLow = k.p("lemonadeLow");
  // The jug: glass round lemonade, a lip and a spout
  lathe(
    geo,
    x,
    z,
    y,
    [
      [4.2 * u, 0],
      [4.6 * u, 1 * u],
      [4.8 * u, 7 * u],
      [4.2 * u, 12 * u],
      [3.8 * u, 15 * u],
      [4.2 * u, 17 * u],
    ],
    [drinkLow, drink, drink, glass, glass, glass],
    { segments: 18, cap: k.p("lemonadeTop") },
  );
  // The handle, a loop on the right
  const hx = x + 3.9 * u;
  const handle = { top: glass, side: glass };
  geo.box(
    hx,
    y + 13.4 * u,
    z - 0.6 * u,
    hx + 3.2 * u,
    y + 14.6 * u,
    z + 0.6 * u,
    handle,
  );
  geo.box(
    hx + 2 * u,
    y + 4 * u,
    z - 0.6 * u,
    hx + 3.2 * u,
    y + 14.6 * u,
    z + 0.6 * u,
    handle,
  );
  geo.box(
    hx + 0.6 * u,
    y + 3.4 * u,
    z - 0.6 * u,
    hx + 3.2 * u,
    y + 4.6 * u,
    z + 0.6 * u,
    handle,
  );
  // Glasses of it, a striped straw in each
  for (const [i, [gx, gz]] of (
    [
      [x - 8 * u, z + 5 * u],
      [x + 2 * u, z + 9 * u],
    ] as const
  ).entries()) {
    lathe(
      geo,
      gx,
      gz,
      y,
      [
        [2.2 * u, 0],
        [2.4 * u, 0.6 * u],
        [2.6 * u, 6 * u],
        [2.7 * u, 9 * u],
      ],
      [glass, drink, glass, glass],
      { segments: 14, cap: k.p("lemonadeTop") },
    );
    const straw = k.p("straw", { pick: i });
    const strawStripe = k.p("strawStripe");
    for (let j = 0; j < 8; j++) {
      const y0 = y + (3 + j * 1.2) * u;
      geo.box(
        gx + 0.6 * u,
        y0,
        gz - 0.25 * u,
        gx + 1.1 * u,
        y0 + 1.2 * u,
        gz + 0.25 * u,
        {
          top: j % 2 ? strawStripe : straw,
          side: j % 2 ? strawStripe : straw,
        },
      );
    }
  }
}

/** Confetti scattered over the cloth: little squares and dots of colour, none under the cake board. */
function confetti(k: Kit, geo: Geo, y: number, u: number, keepOut: number) {
  for (let n = 0; n < 1400; n++) {
    const x = k.R(-110, 110) * u;
    const z = k.R(-92, 70) * u;
    if (Math.hypot(x, z) < keepOut) continue;
    const paint = k.p("confetti");
    const a = k.rand() * Math.PI;
    const s = k.R(0.35, 0.6) * u;
    const c = Math.cos(a) * s;
    const sn = Math.sin(a) * s;
    quadToward(
      geo,
      [
        [x - c + sn * 0.6, y + 0.03 * u, z - sn - c * 0.6],
        [x + c + sn * 0.6, y + 0.03 * u, z + sn - c * 0.6],
        [x + c - sn * 0.6, y + 0.03 * u, z + sn + c * 0.6],
        [x - c - sn * 0.6, y + 0.03 * u, z - sn + c * 0.6],
      ],
      UP,
      [paint, paint, paint, paint],
    );
  }
}

// ------------------------------------------------------------------ the wall and the air

/**
 * Bunting and fairy lights across the wall in swags: plain triangles of
 * cloth on a string (no marks on them), and a string of small warm bulbs.
 */
function wallDressing(k: Kit, room: Counter) {
  const { frame, u, counter, wall } = room;
  const geo = frame.solid;
  const glowGeo = frame.glow;
  const z = -wall + 1.2 * u;
  const pins = [-150, -90, -30, 30, 90, 150].map((x) => x * u);
  const string = k.p("buntingString");
  for (const [row, y0, sag] of [
    [0, counter + 46 * u, 8 * u],
    [1, counter + 37 * u, 6 * u],
  ] as const) {
    for (let p = 0; p + 1 < pins.length; p++) {
      const xa = (pins[p] as number) + row * 30 * u;
      const xb = (pins[p + 1] as number) + row * 30 * u;
      const yOf = (t: number) => y0 - sag * 4 * t * (1 - t);
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const x0 = xa + (xb - xa) * t0;
        const x1 = xa + (xb - xa) * t1;
        geo.quad(
          [
            [x0, yOf(t0) - 0.12 * u, z],
            [x1, yOf(t1) - 0.12 * u, z],
            [x1, yOf(t1) + 0.12 * u, z],
            [x0, yOf(t0) + 0.12 * u, z],
          ],
          [0, 0, 1],
          [string, string, string, string],
        );
      }
      if (row === 0) {
        // Pennants
        const flags = 7;
        for (let i = 0; i < flags; i++) {
          const t = (i + 0.5) / flags;
          const cx = xa + (xb - xa) * t;
          const cy = yOf(t);
          const paint = k.p("bunting", { pick: (i + p) % 5 });
          const half = 2.6 * u;
          triToward(
            geo,
            [cx - half, cy, z + 0.2 * u],
            [cx + half, cy, z + 0.2 * u],
            [cx, cy - 6 * u, z + 0.6 * u],
            [0, 0, 1],
            [paint, paint, paint],
          );
        }
      } else {
        // Fairy lights
        const bulbs = 14;
        for (let i = 0; i < bulbs; i++) {
          const t = (i + 0.5) / bulbs;
          const bx = xa + (xb - xa) * t;
          const by = yOf(t) - 0.6 * u;
          const bulb = k.p("fairy", { lit: [1.2, 1.8, 3.2] });
          glowGeo.box(
            bx - 0.4 * u,
            by - 0.8 * u,
            z,
            bx + 0.4 * u,
            by + 0.2 * u,
            z + 0.8 * u,
            {
              top: bulb,
              side: bulb,
            },
          );
        }
      }
    }
  }
}

/** A thin strand from `a` to `b`, `w` wide, turned to the angled camera (the frame's +z, a little up). */
function strand(geo: Geo, a: V3, b: V3, w: number, paint: number) {
  const view: V3 = [0, 0.34, 0.94];
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const side = [
    d[1] * view[2] - d[2] * view[1],
    d[2] * view[0] - d[0] * view[2],
    d[0] * view[1] - d[1] * view[0],
  ];
  const n =
    Math.hypot(side[0] as number, side[1] as number, side[2] as number) || 1;
  const [sx, sy, sz] = side.map((v) => ((v as number) / n) * w) as [
    number,
    number,
    number,
  ];
  quadToward(
    geo,
    [
      [a[0] - sx, a[1] - sy, a[2] - sz],
      [a[0] + sx, a[1] + sy, a[2] + sz],
      [b[0] + sx, b[1] + sy, b[2] + sz],
      [b[0] - sx, b[1] - sy, b[2] - sz],
    ],
    view,
    [paint, paint, paint, paint],
  );
}

/**
 * Balloons on their strings, tied to the gift boxes at the back, rising
 * behind them: each its own thing that bobs a little with motion, far
 * behind the cake and the code.
 */
function balloons(k: Kit, room: Counter, anchor: V3) {
  const { u } = room;
  // [across, up, back] from the knot, in u, and the colour
  const spots = [
    [-6, 17, -14, 1],
    [6, 23, -20, 2],
    [-18, 25, -22, 3],
    [16, 15, -26, 4],
    [-26, 13, -10, 0],
  ] as const;
  for (const [i, [dx, dy, dz, pick]] of spots.entries()) {
    const holder = turnToView(new THREE.Group());
    holder.userData.offCode = true;
    const inner = new THREE.Group();
    holder.add(inner);
    const geo = k.geoOf({ holder: inner, untracked: true });
    const bx = anchor[0] + dx * u;
    const by = anchor[1] + dy * u;
    const bz = anchor[2] + dz * u;
    const r = k.R(6, 7) * u;
    const paint = k.p("balloon", { pick });
    const shine = k.p("balloon", { pick, k: 1.25 });
    orb(
      geo,
      bx,
      by,
      bz,
      r,
      { top: shine, side: paint, low: paint },
      {
        rings: 9,
        segments: 16,
        squash: 1.18,
      },
    );
    const knot = by - r * 1.18;
    geo.cone(bx, bz, knot - 0.9 * u, 0.7 * u, 1 * u, 8, paint);
    // The string down to the knot of ribbon on the gifts, a little slack
    const string = k.p("balloonString");
    const steps = 8;
    let last: V3 = [bx, knot - 0.9 * u, bz];
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      const next: V3 = [
        bx +
          (anchor[0] - bx) * t +
          Math.sin(t * Math.PI) * (i % 2 ? 1 : -1) * 1.5 * u,
        knot - 0.9 * u + (anchor[1] - knot + 0.9 * u) * t,
        bz + (anchor[2] - bz) * t,
      ];
      strand(geo, last, next, 0.09 * u, string);
      last = next;
    }
    // Up by the wall, a balloon's shadow would be a big dark blot on it
    k.onLight(() =>
      inner.traverse((part) => {
        part.castShadow = false;
      }),
    );
    const phase = i * 1.3;
    k.mover({
      object: holder,
      update: (time) => {
        inner.position.y = k.motion
          ? Math.sin(time * 0.9 + phase) * 0.8 * u
          : 0;
        inner.position.x = k.motion
          ? Math.sin(time * 0.6 + phase * 2) * 0.5 * u
          : 0;
      },
    });
  }
}

/**
 * The table and the room round the cake: the counter setting without its
 * board and its flour (a cloth on the table, the wall, its window and
 * shelves), the cake board, and the party's things in little groups, all of it
 * outside the code and its quiet zone, in the frame turned to the angled
 * view (x across the view, z towards the camera).
 */
export function cakeParty(
  k: Kit,
  edge: number,
  height: number,
  /**
   * Generate stands other food here (components/scene/generated): no cake
   * board (`stand: false`), the food's foot `lift` over the table, the
   * confetti kept `reach` from the middle. Left out, the cake's stand.
   */
  food: { lift?: number; reach?: number; stand?: boolean } = {},
) {
  const u = edge / 21.5;
  const room = counterSetting(k, {
    radius: 23 * u,
    board: false,
    flour: false,
    lift: food.lift ?? BOARD.thick * u,
    wall: "stripes",
  });
  const { frame, counter } = room;
  const geo = frame.solid;
  if (food.stand !== false) cakeBoard(k, room, edge);
  const keepOut = food.reach ?? (edge + BOARD.reach * u) * Math.SQRT2 + 1 * u;
  confetti(k, geo, counter, u, keepOut);
  // Back left: gifts, the balloons tied to them
  gift(k, geo, -46 * u, -44 * u, counter, 17 * u, 13 * u, 15 * u, 0.25, 0, u);
  gift(
    k,
    geo,
    -45 * u,
    -44 * u,
    counter + 13.2 * u,
    10 * u,
    8 * u,
    9 * u,
    -0.2,
    1,
    u,
  );
  gift(k, geo, -31 * u, -55 * u, counter, 11 * u, 10 * u, 11 * u, 0.5, 2, u);
  gift(k, geo, -58 * u, -30 * u, counter, 9 * u, 7 * u, 9 * u, -0.4, 3, u);
  // Back right: party hats, a jug of lemonade and its glasses
  hat(k, geo, 36 * u, -48 * u, counter, u, 0);
  hat(k, geo, 47 * u, -38 * u, counter, u, 1);
  lemonade(k, geo, 52 * u, -58 * u, counter, u);
  // In front, to either side: plates and forks, the cut slice on one
  const left = plate(k, geo, -44 * u, 6 * u, counter, 9.5 * u);
  fork(k, geo, -44 * u, 6 * u, left, 0.4, u);
  const right = plate(k, geo, 45 * u, 4 * u, counter, 9.5 * u);
  slice(k, geo, 44 * u, 3 * u, right, u, height);
  fork(k, geo, 51 * u, 14 * u, counter, -0.9, u);
  wallDressing(k, room);
  balloons(k, room, [-45 * u, counter + 21 * u, -44 * u]);
  return room;
}

// Generate stands other food in its own rooms with this scene's things
// (components/scene/generated). Exported only: nothing here changes how
// this scene is drawn.
export { candle, fork, lemonade, plate, strawberry };
