import * as THREE from "three";
import { ISLAND_VIEW } from "../island-sky";
import { lying } from "./cake";
import type { Geo, Kit } from "./island-kit";
import {
  quadToward,
  triToward,
  turnToView,
  viewFrame,
} from "./island-settings";
import { lathe, orb } from "./pizza-kitchen";

/**
 * Chai's square tray (chai.ts): its side and rolled rim, and the roadside
 * stall round it, all at real size: a wooden counter; at the back a dented
 * aluminium patila of milky chai boiling on a black stove, a strainer
 * resting on it, jars of rusks and biscuits with no labels, a carrier of
 * glasses of chai; to the sides stacked kulhads, kulhads and glasses of
 * chai, a sugar bowl, a plate of rusks, sugar cubes, ginger, green
 * cardamom and cinnamon; a bulb over the counter for the evening; over it
 * the stall's striped awning, and past the counter a street in the
 * morning: its pavements and road, a row of shopfronts in the sun with
 * nothing written on them, sacks of grain, parked scooters, trees and lamp
 * posts, soft in the haze. Nothing here is over the code or its quiet
 * zone; the steam rises off it and never drifts back over it.
 */

type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/**
 * The tray round the code, in the island's units: a square enamel tray
 * with rounded corners, its flat floor just past the code's quiet zone.
 */
export interface Tray {
  /** The floor's rounded corners: their radius */
  corner: number;
  /** Half the floor's width: where its side starts to rise */
  floor: number;
  /** Half the width over the rolled rim */
  outside: number;
  /** The rim's top over the floor */
  top: number;
}

/** Where steam rises: a point in the island's own frame, how big its puffs, how fast. */
export interface SteamSource {
  rate: number;
  size: number;
  x: number;
  y: number;
  z: number;
}

/** The tray's edge: just past every cell of the island (the code, its quiet zone and a narrow margin). */
export function trayEdge(k: Kit): Tray {
  let floor = k.HALF;
  for (let r = -k.Q - 8; r < k.N + k.Q + 8; r++) {
    for (let c = -k.Q - 8; c < k.N + k.Q + 8; c++) {
      if (!k.inIsland(r, c)) continue;
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      floor = Math.max(floor, Math.abs(x0), Math.abs(x0 + 1));
      floor = Math.max(floor, Math.abs(z0), Math.abs(z0 + 1));
    }
  }
  return { corner: 1, floor, outside: floor + 2.1, top: 1.15 };
}

/**
 * A point `o` out from the tray floor's edge (its rounded square grown by
 * `o`), at `i` of `4 * (arc + 1)` points round it, and the way out there.
 */
export function roundSquare(
  tray: Tray,
  o: number,
  i: number,
  arc: number,
): [number, number, number, number] {
  const q = Math.floor(i / (arc + 1)) % 4;
  const j = i % (arc + 1);
  const a = ((q + j / arc) * Math.PI) / 2;
  const c = tray.floor - tray.corner;
  const cx = q === 0 || q === 3 ? c : -c;
  const cz = q < 2 ? c : -c;
  const r = Math.max(0, tray.corner + o);
  return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)];
}

/** How far a point (the island's frame) stands outside the tray's outer edge (below 0 over it). */
export function offTray(tray: Tray, x: number, z: number) {
  const c = tray.floor - tray.corner;
  const qx = Math.abs(x) - c;
  const qz = Math.abs(z) - c;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) +
    Math.min(Math.max(qx, qz), 0) -
    (tray.outside - c)
  );
}

// ---------------------------------------------------------------- shapes

/** A tapered round tube from `a` to `b`, `r0` round at `a` and `r1` at `b`, its ends capped with `end`. */
function tube(
  geo: Geo,
  a: V3,
  b: V3,
  r0: number,
  r1: number,
  side: number,
  end?: number,
  segments = 8,
) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const len = Math.hypot(d[0], d[1], d[2]) || 1;
  const n = [d[0] / len, d[1] / len, d[2] / len] as const;
  const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u0 = [
    n[1] * (ref[2] as number) - n[2] * (ref[1] as number),
    n[2] * (ref[0] as number) - n[0] * (ref[2] as number),
    n[0] * (ref[1] as number) - n[1] * (ref[0] as number),
  ];
  const ul = Math.hypot(u0[0] as number, u0[1] as number, u0[2] as number);
  const u = u0.map((v) => v / ul) as [number, number, number];
  const v = [
    n[1] * u[2] - n[2] * u[1],
    n[2] * u[0] - n[0] * u[2],
    n[0] * u[1] - n[1] * u[0],
  ] as const;
  const dir = (t: number): V3 => [
    Math.cos(t) * u[0] + Math.sin(t) * v[0],
    Math.cos(t) * u[1] + Math.sin(t) * v[1],
    Math.cos(t) * u[2] + Math.sin(t) * v[2],
  ];
  const at = (p: V3, r: number, t: number): V3 => {
    const o = dir(t);
    return [p[0] + o[0] * r, p[1] + o[1] * r, p[2] + o[2] * r];
  };
  for (let i = 0; i < segments; i++) {
    const t0 = (i / segments) * TAU;
    const t1 = ((i + 1) / segments) * TAU;
    quadToward(
      geo,
      [at(a, r0, t0), at(b, r1, t0), at(b, r1, t1), at(a, r0, t1)],
      dir((t0 + t1) / 2),
      [side, side, side, side],
    );
    if (end !== undefined) {
      triToward(geo, at(b, r1, t0), at(b, r1, t1), b, n, [end, end, end]);
      triToward(
        geo,
        at(a, r0, t0),
        at(a, r0, t1),
        a,
        [-n[0], -n[1], -n[2]],
        [end, end, end],
      );
    }
  }
}

/** A flat quad facing up at `y`, its corners (x0, z0) to (x1, z1). */
function flat(
  geo: Geo,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  paint: number,
) {
  quadToward(
    geo,
    [
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
    ],
    UP,
    [paint, paint, paint, paint],
  );
}

/** An upright quad facing +z (towards the camera, in a view frame) at `z`. */
function face(
  geo: Geo,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  paint: number,
  low = paint,
) {
  quadToward(
    geo,
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    [0, 0, 1],
    [low, low, paint, paint],
  );
}

// ---------------------------------------------------------------- the tray

/**
 * The tray's side and rim: from its foot on the counter out and up its
 * enamelled outside, over a rolled rim in the tray's dark colour, and down
 * its pale inside to the floor, all round its rounded square. A few chips
 * in the enamel near the rim.
 */
export function traySide(k: Kit, tray: Tray) {
  const { floor, outside, top } = tray;
  const wall = k.p("trayWall", { pick: 0 });
  const wallHigh = k.p("trayWall", { pick: 1 });
  const out = k.p("trayOut");
  const lip = k.p("trayLip", { pick: 0 });
  const lipHigh = k.p("trayLip", { pick: 1 });
  const lipLow = k.p("trayLipLow");
  const foot = -k.foot;
  const w = outside - floor;
  // Out from the floor's edge, and up: the same profile all the way round
  const profile = [
    [w - 0.4, foot],
    [w + 0.04, top - 0.46],
    [w + 0.04, top - 0.46],
    [w + 0.15, top - 0.26],
    [w + 0.08, top - 0.06],
    [w - 0.12, top - 0.02],
    [w - 0.3, top - 0.16],
    [w - 0.3, top - 0.16],
    [0.6, 0.12],
    [0, 0.004],
  ] as const;
  const paints = [
    out,
    out,
    lipLow,
    lip,
    lipHigh,
    lip,
    lip,
    wallHigh,
    wall,
    wall,
  ];
  const arc = 10;
  const count = 4 * (arc + 1);
  for (let j = 0; j + 1 < profile.length; j++) {
    const [o0, y0] = profile[j] as readonly [number, number];
    const [o1, y1] = profile[j + 1] as readonly [number, number];
    const c0 = paints[j] as number;
    const c1 = paints[j + 1] as number;
    for (let i = 0; i < count; i++) {
      const n = (i + 1) % count;
      const [ax, az, nx, nz] = roundSquare(tray, o0, i, arc);
      const [bx, bz, mx, mz] = roundSquare(tray, o0, n, arc);
      const [cx, cz] = roundSquare(tray, o1, n, arc);
      const [dx, dz] = roundSquare(tray, o1, i, arc);
      const ox = (nx + mx) / 2;
      const oz = (nz + mz) / 2;
      quadToward(
        k.solid,
        [
          [ax, y0, az],
          [bx, y0, bz],
          [cx, y1, cz],
          [dx, y1, dz],
        ],
        [ox * (y1 - y0), o0 - o1, oz * (y1 - y0)],
        [c0, c0, c1, c1],
      );
    }
  }
  // Chips in the enamel, dark patches on the inside just under the rim
  const chip = k.p("trayChip");
  for (let c = 0; c < 7; c++) {
    const i = Math.floor(k.rand() * count);
    const d0 = w - 0.36;
    const d1 = d0 - k.R(0.25, 0.45);
    const slope = (d: number) =>
      0.12 + ((d - 0.6) / (w - 0.9)) * (top - 0.16 - 0.12) + 0.012;
    const [x0, z0, ux, uz] = roundSquare(tray, d0, i, arc);
    const [x1, z1] = roundSquare(tray, d1, i, arc);
    const half = k.R(0.12, 0.26);
    const px = -uz * half;
    const pz = ux * half;
    quadToward(
      k.solid,
      [
        [x0 - px, slope(d0) + 0.012, z0 - pz],
        [x0 + px, slope(d0) + 0.012, z0 + pz],
        [x1 + px * 0.6, slope(d1) + 0.012, z1 + pz * 0.6],
        [x1 - px * 0.6, slope(d1) + 0.012, z1 - pz * 0.6],
      ],
      [-ux * 0.4, 1, -uz * 0.4],
      [chip, chip, chip, chip],
    );
  }
}

/** A glass of milky chai, `r` round its rim, its foam a shade paler. */
function chaiGlass(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
) {
  const h = r * 2.6;
  const g = k.p("chaiGlass");
  const low = k.p("chaiGlassLow");
  const top = k.p("chai");
  lathe(
    geo,
    x,
    z,
    y,
    [
      [r * 0.74, 0],
      [r * 0.78, h * 0.06],
      [r * 0.82, h * 0.42],
      [r * 0.95, h * 0.9],
      [r, h],
      [r * 0.93, h],
      [r * 0.93, h - r * 0.22],
    ],
    [low, low, g, g, k.p("glassSheen"), k.p("glass"), top],
    { cap: top, segments: 12 },
  );
  // A skin of foam towards one side
  geo.prism(
    x + r * 0.2,
    z - r * 0.1,
    y + h - r * 0.22,
    y + h - r * 0.2,
    r * 0.45,
    9,
    k.p("chaiSkin"),
    k.p("chaiSkin"),
  );
  return y + h;
}

/** A kulhad: an unglazed clay cup, wider at its rim, `r` round it; full of chai or empty. */
function kulhad(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
  full: boolean,
) {
  const h = r * 2.3;
  const clay = k.p("kulhad");
  const side = k.p("kulhadSide");
  const rim = k.p("kulhadRim");
  const inner = full ? k.p("chai") : k.p("kulhadIn");
  lathe(
    geo,
    x,
    z,
    y,
    [
      [r * 0.62, 0],
      [r * 0.66, h * 0.08],
      [r * 0.8, h * 0.5],
      [r * 0.96, h * 0.94],
      [r, h],
      [r * 0.88, h],
      [r * 0.86, h - (full ? r * 0.25 : h * 0.8)],
    ],
    [side, side, clay, clay, rim, rim, inner],
    { cap: inner, segments: 12 },
  );
  return y + h;
}

/** A steel plate, `r` round, its rim turned up a little. */
function plate(geo: Geo, k: Kit, x: number, z: number, y: number, r: number) {
  const steel = k.p("steel", { pick: 0 });
  const high = k.p("steel", { pick: 1 });
  lathe(
    geo,
    x,
    z,
    y,
    [
      [r * 0.7, 0],
      [r, r * 0.08],
      [r * 1.02, r * 0.1],
      [r * 0.92, r * 0.06],
      [0.001, r * 0.04],
    ],
    [k.p("steelSide"), high, high, steel, steel],
    { segments: 24 },
  );
  return y + r * 0.04;
}

/** A rusk standing for its own sake (round the code): golden sides, its pale cut face up. */
function looseRusk(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const w = length * 0.36;
  const h = length * 0.17;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const c = (u: number, v: number, yy: number): V3 => [
    x + ca * u - sa * v,
    yy,
    z + sa * u + ca * v,
  ];
  const side = k.p("ruskSide");
  const top = k.p("rusk");
  const hl = length / 2;
  const hw = w / 2;
  const box = [
    [c(-hl, -hw, y), c(hl, -hw, y), c(hl, -hw, y + h), c(-hl, -hw, y + h)],
    [c(hl, -hw, y), c(hl, hw, y), c(hl, hw, y + h), c(hl, -hw, y + h)],
    [c(hl, hw, y), c(-hl, hw, y), c(-hl, hw, y + h), c(hl, hw, y + h)],
    [c(-hl, hw, y), c(-hl, -hw, y), c(-hl, -hw, y + h), c(-hl, hw, y + h)],
  ] as const;
  for (const q of box) {
    const mx = (q[0][0] + q[1][0]) / 2 - x;
    const mz = (q[0][2] + q[1][2]) / 2 - z;
    quadToward(geo, q, [mx, 0, mz], [side, side, side, side]);
  }
  quadToward(
    geo,
    [
      c(-hl, -hw, y + h),
      c(hl, -hw, y + h),
      c(hl, hw, y + h),
      c(-hl, hw, y + h),
    ],
    UP,
    [top, top, top, top],
  );
}

/** A green cardamom pod: a small ribbed capsule lying along `a`. */
function cardamomPod(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const r = length * 0.3;
  const top = k.p("cardamom");
  const side = k.p("cardamomSide");
  lying(geo, x, z, y, a, length - 2 * r, r, top, side, 6);
  for (const e of [-1, 1]) {
    orb(
      geo,
      x + Math.cos(a) * e * (length / 2 - r),
      y + r,
      z + Math.sin(a) * e * (length / 2 - r),
      r,
      { top, side },
      { rings: 3, segments: 6 },
    );
  }
}

/** A cinnamon stick: rolled pale bark lying along `a`. */
function cinnamonStick(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
  r: number,
) {
  lying(geo, x, z, y, a, length, r, k.p("cinnamon"), k.p("cinnamonSide"), 8);
}

/** A knobbly piece of ginger root lying along `a`, one end cut. */
function ginger(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const r = length * 0.14;
  const top = k.p("ginger");
  const side = k.p("gingerSide");
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const pts: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const t = (i / 3 - 0.5) * length;
    const bend = (i % 2 === 0 ? 1 : -1) * r * 0.5;
    pts.push([x + ca * t - sa * bend, y + r, z + sa * t + ca * bend]);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    tube(
      geo,
      pts[i] as V3,
      pts[i + 1] as V3,
      r * (1 - i * 0.08),
      r * (0.92 - i * 0.08),
      top,
      side,
      8,
    );
    orb(
      geo,
      (pts[i] as V3)[0],
      y + r,
      (pts[i] as V3)[2],
      r * 1.08,
      { top, side },
      { rings: 4, segments: 8 },
    );
  }
  // Knobs off its sides
  for (let i = 0; i < 3; i++) {
    const p = pts[1 + (i % 2)] as V3;
    const off = (i === 1 ? -1 : 1) * r * 1.3;
    const kx = p[0] - sa * off + ca * r * (i - 1) * 0.6;
    const kz = p[2] + ca * off + sa * r * (i - 1) * 0.6;
    orb(
      geo,
      kx,
      y + r * 0.8,
      kz,
      r * 0.7,
      { top, side },
      { rings: 3, segments: 7 },
    );
  }
  // The cut end, pale yellow
  const end = pts[pts.length - 1] as V3;
  tube(
    geo,
    end,
    [end[0] + ca * r * 0.3, end[1], end[2] + sa * r * 0.3],
    r * 0.86,
    r * 0.86,
    side,
    k.p("gingerCut"),
    8,
  );
}

/** A steel spoon lying on the tray along `a`, its bowl at one end. */
function spoon(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const steel = k.p("steel", { pick: 1 });
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  lying(
    geo,
    x - ca * length * 0.14,
    z - sa * length * 0.14,
    y,
    a,
    length * 0.7,
    length * 0.028,
    steel,
    k.p("steelSide"),
    6,
  );
  orb(
    geo,
    x + ca * length * 0.34,
    y + length * 0.03,
    z + sa * length * 0.34,
    length * 0.15,
    { top: steel, side: k.p("steel", { pick: 0 }), low: k.p("steelSide") },
    { rings: 4, segments: 10, squash: 0.28 },
  );
}

/** A small steel bowl (a katori) heaped with sugar cubes. */
function sugarCubes(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y0: number,
  r: number,
) {
  const steel = k.p("steel", { pick: 0 });
  const h = r * 0.5;
  lathe(
    geo,
    x,
    z,
    y0,
    [
      [r * 0.62, 0],
      [r * 0.92, h * 0.4],
      [r, h],
      [r * 0.94, h],
      [r * 0.9, h * 0.7],
    ],
    [k.p("steelSide"), steel, k.p("steel", { pick: 1 }), steel, steel],
    { cap: k.p("sugar", { pick: 0 }), segments: 18 },
  );
  const cube = r * 0.3;
  for (let i = 0; i < 9; i++) {
    const a = k.rand() * TAU;
    const d = i < 6 ? r * 0.52 : r * 0.18;
    const cx = x + Math.cos(a) * d;
    const cz = z + Math.sin(a) * d;
    const y = y0 + h * 0.7 + (i < 6 ? 0 : cube * 0.8);
    const ca = Math.cos(a * 1.7);
    const sa = Math.sin(a * 1.7);
    const c = (u: number, v: number, yy: number): V3 => [
      cx + ca * u - sa * v,
      yy,
      cz + sa * u + ca * v,
    ];
    const t = cube / 2;
    const top = k.p("sugar");
    const side = k.p("sugarSide");
    for (const [p0, p1] of [
      [c(-t, -t, 0), c(t, -t, 0)],
      [c(t, -t, 0), c(t, t, 0)],
      [c(t, t, 0), c(-t, t, 0)],
      [c(-t, t, 0), c(-t, -t, 0)],
    ] as const) {
      quadToward(
        geo,
        [
          [p0[0], y, p0[2]],
          [p1[0], y, p1[2]],
          [p1[0], y + cube, p1[2]],
          [p0[0], y + cube, p0[2]],
        ],
        [(p0[0] + p1[0]) / 2 - cx, 0, (p0[2] + p1[2]) / 2 - cz],
        [side, side, side, side],
      );
    }
    quadToward(
      geo,
      [
        c(-t, -t, y + cube),
        c(t, -t, y + cube),
        c(t, t, y + cube),
        c(-t, t, y + cube),
      ],
      UP,
      [top, top, top, top],
    );
  }
}

// ---------------------------------------------------------------- the stall

/** The counter: wooden planks across the view from its back edge to past the camera, their grain. */
function counterTop(k: Kit, geo: Geo, top: number, back: number, cm: number) {
  const { p, R } = k;
  const plank = 19 * cm;
  const half = 1100 * cm;
  const front = 700 * cm;
  let i = 0;
  for (let z = back; z < front; z += plank, i++) {
    const paint = p("worktop", { pick: i % 3, jit: 0.02 });
    const z1 = Math.min(front, z + plank - 0.3 * cm);
    geo.box(-half, top - 4 * cm, z, half, top, z1, {
      top: paint,
      side: p("worktopSide"),
    });
    if (z > 160 * cm) continue;
    // Grain: long, slightly wavering lines along the plank
    for (let g = 0; g < 5; g++) {
      const gz = z + R(1.5, plank / cm - 1.5) * cm;
      const grain = p("worktopGrain", { jit: 0.02 });
      let x = -260 * cm + R(0, 30) * cm;
      while (x < 260 * cm) {
        const len = R(14, 40) * cm;
        const w = R(0.12, 0.3) * cm;
        const dz = R(-0.6, 0.6) * cm;
        quadToward(
          geo,
          [
            [x, top + 0.02 * cm, gz + dz - w],
            [x, top + 0.02 * cm, gz + dz + w],
            [x + len, top + 0.02 * cm, gz + dz * 0.4 + w],
            [x + len, top + 0.02 * cm, gz + dz * 0.4 - w],
          ],
          UP,
          [grain, grain, grain, grain],
        );
        x += len + R(3, 14) * cm;
      }
    }
  }
  // The counter's back edge: a steel strip along it
  geo.box(-half, top - 6 * cm, back - 1.2 * cm, half, top + 0.6 * cm, back, {
    top: p("steel", { pick: 0 }),
    side: p("steelSide"),
  });
}

/**
 * The stall's awning over the counter, seen from under it: its striped
 * canvas sloping down to its hem at the counter's back edge, a scalloped
 * valance along the hem, on two steel poles at the back corners.
 */
function awning(
  k: Kit,
  geo: Geo,
  top: number,
  back: number,
  cm: number,
  span: number,
) {
  const { p } = k;
  const hem = top + 86 * cm;
  const high = top + 118 * cm;
  const over = back - 16 * cm;
  const near = back + 56 * cm;
  const stripe = 26 * cm;
  // The canvas: stripes running from the hem up towards the camera
  let i = 0;
  for (let x = -span; x < span; x += stripe, i++) {
    const paint = p("awning", { pick: i % 2 });
    quadToward(
      geo,
      [
        [x, hem, over],
        [x + stripe, hem, over],
        [x + stripe, high, near],
        [x, high, near],
      ],
      [0, -1, 0.3],
      [paint, paint, paint, paint],
    );
    // The valance: a strip hanging from the hem, scalloped at its foot
    const drop = 13 * cm;
    const scallop = 6 * cm;
    face(geo, x, hem - drop, x + stripe, hem, over + 0.2 * cm, paint);
    const n = 6;
    for (let j = 0; j < n; j++) {
      const sx = x + (stripe * (j + 0.5)) / n;
      const w = stripe / n / 2;
      const pts: V3[] = [];
      for (let s = 0; s <= 6; s++) {
        const t = Math.PI + (s / 6) * Math.PI;
        pts.push([
          sx + Math.cos(t) * w,
          hem - drop + Math.sin(t) * scallop,
          over,
        ]);
      }
      for (let s = 0; s + 1 < pts.length; s++) {
        triToward(
          geo,
          [sx, hem - drop + 0.01, over],
          pts[s] as V3,
          pts[s + 1] as V3,
          [0, 0, 1],
          [paint, paint, paint],
        );
      }
    }
  }
  // The hem's binding
  geo.box(
    -span,
    hem - 1.2 * cm,
    over - 0.6 * cm,
    span,
    hem + 0.6 * cm,
    over + 0.6 * cm,
    {
      top: p("awningHem"),
      side: p("awningHem"),
    },
  );
  // The poles at the back corners, and a crossbar under the hem
  const pole = p("pole");
  const poleSide = p("poleSide");
  for (const x of [-span * 0.62, span * 0.62]) {
    tube(
      geo,
      [x, top - 90 * cm, back - 6 * cm],
      [x, hem, back - 6 * cm],
      2.4 * cm,
      2.4 * cm,
      pole,
      poleSide,
      8,
    );
  }
  tube(
    geo,
    [-span, hem - 1.5 * cm, back - 8 * cm],
    [span, hem - 1.5 * cm, back - 8 * cm],
    1.6 * cm,
    1.6 * cm,
    pole,
    poleSide,
    6,
  );
}

/** The street's shopfronts in the sun: day, golden and night. */
const SUNLIT = [0.9, 0.84, 0.16] as const;

/** Their dark open fronts. */
const SHADE = [1, 1, 0.7] as const;

/** The goods inside, under the shops' own lamps at night. */
const LAMPLIT = [0.9, 0.9, 0.75] as const;

/**
 * The street past the counter in the morning: the pavement and its kerb,
 * the road with a dashed line, the far pavement, a row of low shopfronts
 * with their shutters half up and nothing written on them, trees and lamp
 * posts. Far off, the haze softens all of it.
 */
function street(
  k: Kit,
  solid: Geo,
  glow: Geo,
  top: number,
  back: number,
  cm: number,
) {
  const { p, R } = k;
  const pave = top - 85 * cm;
  const road = top - 100 * cm;
  const half = 2400 * cm;
  // A narrow lane: the far side's shops close enough to see through the haze
  const nearKerb = back - 50 * cm;
  const farKerb = back - 160 * cm;
  const shops = back - 210 * cm;
  // The near pavement in slabs
  const slab = 60 * cm;
  for (let z = back; z > nearKerb; z -= slab) {
    for (let x = -half; x < half; x += slab) {
      flat(
        solid,
        x + 0.4 * cm,
        z - slab + 0.4 * cm,
        x + slab - 0.4 * cm,
        z - 0.4 * cm,
        pave,
        p("pavement", { pick: k.hash(x, z) < 0.5 ? 0 : 1, jit: 0.02 }),
      );
    }
  }
  flat(solid, -half, nearKerb, half, back, pave - 0.3 * cm, p("shutterLine"));
  // The kerbs: painted blocks, dark and yellow by turns
  for (const kz of [nearKerb, farKerb]) {
    let i = 0;
    for (let x = -half; x < half; x += 70 * cm, i++) {
      const paint = p("kerb", { pick: i % 2 });
      const zf = kz === nearKerb ? kz : kz + 15 * cm;
      solid.box(x, road, zf - 15 * cm, x + 70 * cm, pave, zf, {
        top: paint,
        side: paint,
      });
    }
  }
  // The road, a dashed line down its middle
  for (let x = -half; x < half; x += 200 * cm) {
    flat(
      solid,
      x,
      farKerb + 15 * cm,
      x + 200 * cm,
      nearKerb - 15 * cm,
      road,
      p("road", { pick: k.hash(x, 3) < 0.5 ? 0 : 1 }),
    );
  }
  const mid = (nearKerb + farKerb) / 2;
  for (let x = -half; x < half; x += 600 * cm) {
    flat(
      solid,
      x,
      mid - 6 * cm,
      x + 300 * cm,
      mid + 6 * cm,
      road + 0.3 * cm,
      p("roadLine"),
    );
  }
  // The far pavement
  flat(solid, -half, shops, half, farKerb, pave, p("pavement", { pick: 1 }));
  // The shopfronts: each its own width, height and colour, a shutter half up
  let x = -half;
  let n = 0;
  while (x < half) {
    const w = R(380, 560) * cm;
    const h = R(620, 820) * cm;
    // In the low morning sun (flat and bright through the haze, dim at night)
    const wall = p("shop", { pick: n % 4, jit: 0.03, lit: SUNLIT });
    const depth = R(0, 60) * cm;
    const front = shops - depth;
    glow.box(x, pave, front - 600 * cm, x + w, pave + h, front, {
      top: wall,
      side: wall,
    });
    // The ground floor: an open front, dark inside, its shutter part way
    // down, sacks of grain out on the pavement (nothing written anywhere)
    const ox0 = x + w * 0.24;
    const ox1 = x + w * 0.76;
    const oy1 = pave + 290 * cm;
    face(
      glow,
      ox0,
      pave,
      ox1,
      oy1,
      front + 0.5 * cm,
      p("shopDark", { lit: SHADE }),
    );
    // Inside, big shapes only (sacks heaped, tins), soft in the haze
    for (
      let i = 0, ix = ox0 + R(20, 60) * cm;
      i < 3 && ix < ox1 - 80 * cm;
      i++
    ) {
      const iw = R(70, 120) * cm;
      const ih = R(90, 170) * cm;
      face(
        glow,
        ix,
        pave,
        ix + iw,
        pave + ih,
        front + 0.7 * cm,
        p("shopGoods", {
          pick: Math.floor(k.hash(ix, n) * 3),
          jit: 0.04,
          lit: LAMPLIT,
        }),
      );
      ix += iw + R(30, 90) * cm;
    }
    // A plain signboard over it, nothing written on it
    face(
      solid,
      ox0 - 10 * cm,
      oy1 + 30 * cm,
      ox1 + 10 * cm,
      oy1 + 100 * cm,
      front + 2 * cm,
      p("board", { pick: n % 4 }),
    );
    let gx = ox0 + R(30, 60) * cm;
    while (gx < ox1 - 70 * cm) {
      const sr = R(24, 34) * cm;
      orb(
        solid,
        gx + sr,
        pave + sr * 0.8,
        front + 50 * cm + R(-8, 8) * cm,
        sr,
        { top: p("sack", { pick: 0 }), side: p("sack", { pick: 1 }) },
        { rings: 4, segments: 8 },
      );
      gx += 2 * sr + R(14, 50) * cm;
    }
    // A low counter at its front, a pot of plants by the door now and then
    solid.box(
      ox0 + 10 * cm,
      pave,
      front,
      ox1 - 10 * cm,
      pave + 45 * cm,
      front + 40 * cm,
      {
        top: p("shopFrame"),
        side: p("shop", { pick: (n + 1) % 4 }),
      },
    );
    if (k.hash(n, 9) < 0.6) {
      const px = ox1 + 22 * cm;
      solid.prism(
        px,
        front + 30 * cm,
        pave,
        pave + 40 * cm,
        18 * cm,
        8,
        p("kulhad", { pick: 0 }),
        p("kulhadSide"),
      );
      for (let i = 0; i < 4; i++) {
        orb(
          solid,
          px + R(-12, 12) * cm,
          pave + R(55, 80) * cm,
          front + 30 * cm + R(-10, 10) * cm,
          R(18, 26) * cm,
          { top: p("tree", { pick: 0 }), side: p("tree", { pick: 1 }) },
          { rings: 4, segments: 7 },
        );
      }
    }
    solid.box(
      ox0 - 6 * cm,
      oy1,
      front,
      ox1 + 6 * cm,
      oy1 + 22 * cm,
      front + 8 * cm,
      {
        top: p("shutter"),
        side: p("shutterLine"),
      },
    );
    // A small sloping awning over it
    const tin = p("shop", { pick: (n + 2) % 4 });
    quadToward(
      solid,
      [
        [ox0 - 20 * cm, oy1 + 40 * cm, front],
        [ox1 + 20 * cm, oy1 + 40 * cm, front],
        [ox1 + 20 * cm, oy1 + 10 * cm, front + 90 * cm],
        [ox0 - 20 * cm, oy1 + 10 * cm, front + 90 * cm],
      ],
      [0, 1, 0.4],
      [tin, tin, tin, tin],
    );
    // The floor above: windows in their frames, a railing
    const wy0 = pave + 400 * cm;
    const wy1 = Math.min(pave + h - 80 * cm, wy0 + 170 * cm);
    for (const t of [0.22, 0.62]) {
      const wx0 = x + w * t;
      const wx1 = wx0 + w * 0.2;
      face(
        solid,
        wx0 - 6 * cm,
        wy0 - 6 * cm,
        wx1 + 6 * cm,
        wy1 + 6 * cm,
        front + 0.5 * cm,
        p("shopFrame"),
      );
      face(solid, wx0, wy0, wx1, wy1, front + 1 * cm, p("shopDark"));
    }
    solid.box(
      x + 20 * cm,
      wy0 - 14 * cm,
      front,
      x + w - 20 * cm,
      wy0 - 8 * cm,
      front + 40 * cm,
      {
        top: p("shopFrame"),
        side: p("shopFrame"),
      },
    );
    x += w + R(0, 20) * cm;
    n++;
  }
  // Trees along the far pavement, lamp posts between them
  for (const tx of [-820, -260, 420, 980]) {
    const bx = (tx + R(-60, 60)) * cm;
    const bz = shops + 30 * cm;
    tube(
      solid,
      [bx, pave, bz],
      [bx, pave + 340 * cm, bz],
      16 * cm,
      11 * cm,
      p("trunk"),
      p("trunk"),
      7,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + R(-0.3, 0.3);
      const d = R(60, 130) * cm;
      orb(
        solid,
        bx + Math.cos(a) * d,
        pave + R(380, 520) * cm,
        bz + Math.sin(a) * d * 0.6,
        R(110, 170) * cm,
        {
          top: p("tree", { pick: 0 }),
          side: p("tree", { pick: 1 }),
          low: p("tree", { pick: 2 }),
        },
        { rings: 5, segments: 9 },
      );
    }
  }
  for (const lx of [-540, 700]) {
    const bx = lx * cm;
    const bz = farKerb - 12 * cm;
    tube(
      solid,
      [bx, pave, bz],
      [bx, pave + 620 * cm, bz],
      7 * cm,
      5 * cm,
      p("pole"),
      p("pole"),
      6,
    );
    tube(
      solid,
      [bx, pave + 610 * cm, bz],
      [bx, pave + 630 * cm, bz + 120 * cm],
      4 * cm,
      4 * cm,
      p("pole"),
      p("pole"),
      6,
    );
    const lamp = p("lamp", { lit: [0.9, 1.1, 2.2] });
    glow.box(
      bx - 14 * cm,
      pave + 612 * cm,
      bz + 110 * cm,
      bx + 14 * cm,
      pave + 622 * cm,
      bz + 140 * cm,
      {
        top: lamp,
        side: lamp,
        bottom: lamp,
        skipBottom: false,
      },
    );
  }
  // A scooter parked on the near pavement, and a tree there to the left
  scooter(k, solid, 120 * cm, pave, shops + 42 * cm, cm, 0);
  scooter(k, solid, -470 * cm, road, nearKerb - 60 * cm, cm, 1);
  const tx = -250 * cm;
  const tz = shops + 30 * cm;
  tube(
    solid,
    [tx, pave, tz],
    [tx, pave + 190 * cm, tz],
    12 * cm,
    8 * cm,
    p("trunk"),
    p("trunk"),
    7,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + R(-0.3, 0.3);
    const d = R(50, 120) * cm;
    orb(
      solid,
      tx + Math.cos(a) * d * 0.8,
      pave + R(220, 320) * cm,
      tz + Math.sin(a) * d * 0.5,
      R(70, 110) * cm,
      {
        top: p("tree", { pick: 0 }),
        side: p("tree", { pick: 1 }),
        low: p("tree", { pick: 2 }),
      },
      { rings: 5, segments: 9 },
    );
  }
}

/**
 * A scooter parked side-on: two small wheels, its floorboard, the round
 * body over the back wheel, the seat, the front shield and handlebar, a
 * mirror. One plain colour, nothing written on it.
 */
function scooter(
  k: Kit,
  solid: Geo,
  x: number,
  y: number,
  z: number,
  cm: number,
  tone: number,
) {
  const { p } = k;
  const body = p("scooter", { pick: tone });
  const bodySide = p("scooterSide", { pick: tone });
  const tyre = p("soot");
  const hub = p("steel", { pick: 0 });
  for (const wx of [-62, 58]) {
    tube(
      solid,
      [x + wx * cm, y + 22 * cm, z - 6 * cm],
      [x + wx * cm, y + 22 * cm, z + 6 * cm],
      22 * cm,
      22 * cm,
      tyre,
      hub,
      14,
    );
  }
  // The floorboard and the body over the back wheel
  solid.box(
    x - 30 * cm,
    y + 30 * cm,
    z - 18 * cm,
    x + 34 * cm,
    y + 38 * cm,
    z + 18 * cm,
    {
      top: bodySide,
      side: bodySide,
    },
  );
  for (const [bx, by, br] of [
    [-58, 58, 30],
    [-34, 54, 28],
    [-76, 52, 22],
  ] as const) {
    orb(
      solid,
      x + bx * cm,
      y + by * cm,
      z,
      br * cm,
      { top: body, side: body, low: bodySide },
      { rings: 5, segments: 10 },
    );
  }
  // The seat
  solid.box(
    x - 86 * cm,
    y + 78 * cm,
    z - 15 * cm,
    x - 20 * cm,
    y + 88 * cm,
    z + 15 * cm,
    {
      top: p("shopDark"),
      side: p("shopDark"),
    },
  );
  // The front shield, its mudguard and the handlebar
  tube(
    solid,
    [x + 40 * cm, y + 34 * cm, z],
    [x + 52 * cm, y + 104 * cm, z],
    20 * cm,
    14 * cm,
    body,
    bodySide,
    10,
  );
  orb(
    solid,
    x + 58 * cm,
    y + 40 * cm,
    z,
    20 * cm,
    { top: body, side: bodySide },
    { rings: 4, segments: 9 },
  );
  tube(
    solid,
    [x + 50 * cm, y + 112 * cm, z - 34 * cm],
    [x + 50 * cm, y + 112 * cm, z + 34 * cm],
    2.4 * cm,
    2.4 * cm,
    p("shopDark"),
    p("shopDark"),
    6,
  );
  orb(
    solid,
    x + 60 * cm,
    y + 104 * cm,
    z,
    7 * cm,
    { top: p("lamp"), side: p("steel", { pick: 1 }) },
    { rings: 4, segments: 8 },
  );
  tube(
    solid,
    [x + 48 * cm, y + 112 * cm, z - 22 * cm],
    [x + 44 * cm, y + 134 * cm, z - 26 * cm],
    1 * cm,
    1 * cm,
    p("steelSide"),
    p("steelSide"),
    5,
  );
  orb(
    solid,
    x + 44 * cm,
    y + 136 * cm,
    z - 26 * cm,
    4 * cm,
    { top: p("steel", { pick: 1 }), side: p("steelSide") },
    { rings: 3, segments: 7 },
  );
}

/**
 * A black gas stove with one burner and its blue flame, and on it a
 * dented aluminium patila of milky chai on the boil, its foam rising, a
 * steel strainer resting across its rim. Its steam rises; at night the
 * flame lights the stove round it.
 */
function patilaOnStove(
  k: Kit,
  solid: Geo,
  glow: Geo,
  holder: THREE.Object3D,
  x: number,
  z: number,
  y: number,
  cm: number,
) {
  const { p } = k;
  // The stove: a low steel box, a burner, four pan supports, a knob
  solid.box(x - 20 * cm, y, z - 16 * cm, x + 20 * cm, y + 8 * cm, z + 16 * cm, {
    top: p("stove"),
    side: p("stoveSide"),
  });
  solid.box(
    x - 6 * cm,
    y + 2 * cm,
    z + 16 * cm,
    x - 2 * cm,
    y + 6 * cm,
    z + 18 * cm,
    {
      top: p("steelDark"),
      side: p("steelDark"),
    },
  );
  solid.prism(
    x,
    z,
    y + 8 * cm,
    y + 10 * cm,
    6 * cm,
    12,
    p("steelDark"),
    p("steelDark"),
  );
  const flame = p("flame", { pick: 0, lit: [1.4, 1.6, 2.4] });
  const flameTip = p("flame", { pick: 1, lit: [1.4, 1.6, 2.4] });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r0 = 5.6 * cm;
    const bx = x + Math.cos(a) * r0;
    const bz = z + Math.sin(a) * r0;
    triToward(
      glow,
      [bx - Math.sin(a) * 0.9 * cm, y + 10 * cm, bz + Math.cos(a) * 0.9 * cm],
      [bx + Math.sin(a) * 0.9 * cm, y + 10 * cm, bz - Math.cos(a) * 0.9 * cm],
      [bx + Math.cos(a) * 1.2 * cm, y + 12.4 * cm, bz + Math.sin(a) * 1.2 * cm],
      [Math.cos(a), 0.3, Math.sin(a)],
      [flame, flame, flameTip],
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    tube(
      solid,
      [x + ca * 7 * cm, y + 8 * cm, z + sa * 7 * cm],
      [x + ca * 13 * cm, y + 12 * cm, z + sa * 13 * cm],
      0.8 * cm,
      0.8 * cm,
      p("stoveSide"),
      p("stoveSide"),
      5,
    );
  }
  // The patila: straight sides flaring a little, a rolled rim, sooty at
  // its foot, dented here and there
  const py = y + 12 * cm;
  const R0 = 12.5 * cm;
  const H = 12 * cm;
  const alu = p("steel", { pick: 0 });
  const aluHigh = p("steel", { pick: 1 });
  const aluSide = p("steelSide");
  const soot = p("soot");
  const dents = [0, 1, 2, 3].map(() => ({
    a: k.rand() * TAU,
    h: k.R(0.25, 0.75),
    depth: k.R(0.04, 0.08),
    wide: k.R(0.25, 0.45),
  }));
  const dentAt = (a: number, t: number) => {
    let d = 0;
    for (const dent of dents) {
      const da = Math.atan2(Math.sin(a - dent.a), Math.cos(a - dent.a));
      d +=
        dent.depth *
        Math.exp(-((da / dent.wide) ** 2) - ((t - dent.h) / 0.18) ** 2);
    }
    return 1 - d;
  };
  const profile = [
    [R0 * 0.86, 0],
    [R0 * 0.97, 0.06 * H],
    [R0, 0.16 * H],
    [R0 * 1.03, 0.92 * H],
    [R0 * 1.08, H],
    [R0 * 1.04, H + 0.6 * cm],
    [R0 * 0.99, H - 0.2 * cm],
  ] as const;
  const paints = [soot, soot, aluSide, alu, aluHigh, aluHigh, aluSide];
  const SEG = 28;
  const at = (j: number, i: number): V3 => {
    const [r, h] = profile[j] as readonly [number, number];
    const a = (i / SEG) * TAU;
    const f = j > 0 && j < 4 ? dentAt(a, h / H) : 1;
    return [x + Math.cos(a) * r * f, py + h, z + Math.sin(a) * r * f];
  };
  for (let j = 0; j + 1 < profile.length; j++) {
    const [r0, h0] = profile[j] as readonly [number, number];
    const [r1, h1] = profile[j + 1] as readonly [number, number];
    const c0 = paints[j] as number;
    const c1 = paints[j + 1] as number;
    for (let i = 0; i < SEG; i++) {
      const am = ((i + 0.5) / SEG) * TAU;
      quadToward(
        solid,
        [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)],
        [Math.cos(am) * (h1 - h0), r0 - r1, Math.sin(am) * (h1 - h0)],
        [c0, c0, c1, c1],
      );
    }
  }
  // The milky chai inside, near the brim, its foam risen in the middle
  // and bubbles breaking on it
  const surface = py + H - 1.6 * cm;
  const chai = p("chai", { pick: 0 });
  const skin = p("chaiSkin");
  lathe(
    solid,
    x,
    z,
    surface,
    [
      [R0 * 1.0, 0],
      [R0 * 0.8, 0.5 * cm],
      [R0 * 0.5, 1.4 * cm],
      [R0 * 0.22, 1.9 * cm],
      [0.001, 2 * cm],
    ],
    [chai, chai, skin, skin, skin],
    { segments: 24 },
  );
  for (let i = 0; i < 16; i++) {
    const a = k.rand() * TAU;
    const d = Math.sqrt(k.rand()) * R0 * 0.85;
    const hAt = 2 * cm * (1 - (d / R0) ** 2);
    orb(
      solid,
      x + Math.cos(a) * d,
      surface + hAt,
      z + Math.sin(a) * d,
      k.R(0.5, 1.2) * cm,
      { top: skin, side: chai },
      { rings: 3, segments: 6 },
    );
  }
  // The strainer: a steel ring and its mesh bowl dipped in at one side,
  // its long handle across the rim and out
  const ta = -0.6;
  const tx = x + Math.cos(ta) * R0 * 0.42;
  const tz = z + Math.sin(ta) * R0 * 0.42;
  const ring = py + H + 0.4 * cm;
  lathe(
    solid,
    tx,
    tz,
    ring,
    [
      [5 * cm, 0],
      [5.3 * cm, 0.3 * cm],
      [4.9 * cm, 0.6 * cm],
      [4.6 * cm, 0.1 * cm],
      [3.8 * cm, -2.6 * cm],
      [2 * cm, -4.4 * cm],
      [0.001, -4.8 * cm],
    ],
    [
      aluHigh,
      aluHigh,
      alu,
      p("steelDark"),
      p("steelDark"),
      p("steelDark"),
      p("steelDark"),
    ],
    { segments: 18 },
  );
  const hx = Math.cos(ta);
  const hz = Math.sin(ta);
  tube(
    solid,
    [tx + hx * 5 * cm, ring + 0.3 * cm, tz + hz * 5 * cm],
    [x + hx * (R0 + 13 * cm), ring + 2.6 * cm, z + hz * (R0 + 13 * cm)],
    0.6 * cm,
    0.5 * cm,
    aluHigh,
    aluSide,
    6,
  );
  // At night the flame lights the stove and the patila's foot
  const light = new THREE.PointLight(0x8a_b4_ff, 0, 40 * cm, 2);
  light.position.set(x, y + 14 * cm, z);
  holder.add(light);
  const LEVEL = { day: 0, golden: 0.2, night: 1 } as const;
  k.onLight((id) => {
    light.intensity = 30 * cm * cm * LEVEL[id];
  });
  return [
    { x, y: surface + 2 * cm, z, size: 1.3, rate: 0.3 },
    {
      x: x + 4 * cm,
      y: surface + 1.5 * cm,
      z: z + 3 * cm,
      size: 1,
      rate: 0.22,
    },
  ];
}

/**
 * A bare warm bulb hanging on its flex under the awning, over the back of
 * the counter: the stall's light at night (its reach stops short of the
 * code), and a soft glow by day.
 */
function bulb(
  k: Kit,
  glow: Geo,
  solid: Geo,
  holder: THREE.Object3D,
  x: number,
  z: number,
  y: number,
  cm: number,
  code: number,
) {
  const { p } = k;
  tube(
    solid,
    [x, y + 14 * cm, z],
    [x, y + 3 * cm, z],
    0.35 * cm,
    0.35 * cm,
    p("soot"),
    p("soot"),
    5,
  );
  solid.prism(
    x,
    z,
    y + 2.4 * cm,
    y + 4 * cm,
    1.4 * cm,
    8,
    p("soot"),
    p("soot"),
  );
  const lamp = p("lamp", { lit: [1, 1.2, 2.4] });
  orb(
    glow,
    x,
    y,
    z,
    2.6 * cm,
    { top: lamp, side: lamp, low: lamp },
    { rings: 5, segments: 10 },
  );
  // Its light reaches the counter round the tray and stops short of the code
  const reach = Math.max(10 * cm, Math.hypot(y, Math.abs(z) - code) - 4 * cm);
  const light = new THREE.PointLight(0xff_c0_7a, 0, reach, 2);
  light.position.set(x, y - 3 * cm, z);
  holder.add(light);
  const LEVEL = { day: 0, golden: 0.3, night: 1.6 } as const;
  k.onLight((id) => {
    light.intensity = 160 * cm * cm * LEVEL[id];
  });
}

/** A wire carrier of six glasses of milky chai round its handle. */
function glassCarrier(
  k: Kit,
  solid: Geo,
  x: number,
  z: number,
  y: number,
  cm: number,
) {
  const { p } = k;
  const wire = p("steelSide");
  const ring = (rr: number, yy: number) => {
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * TAU;
      const a1 = ((i + 1) / 16) * TAU;
      tube(
        solid,
        [x + Math.cos(a0) * rr, yy, z + Math.sin(a0) * rr],
        [x + Math.cos(a1) * rr, yy, z + Math.sin(a1) * rr],
        0.35 * cm,
        0.35 * cm,
        wire,
        undefined,
        4,
      );
    }
  };
  ring(10.5 * cm, y + 0.4 * cm);
  ring(10.5 * cm, y + 5 * cm);
  const tops: SteamSource[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const gx = x + Math.cos(a) * 7 * cm;
    const gz = z + Math.sin(a) * 7 * cm;
    const top = chaiGlass(solid, k, gx, gz, y + 0.6 * cm, 2.9 * cm);
    if (i % 2 === 0) tops.push({ x: gx, y: top, z: gz, size: 0.8, rate: 0.2 });
  }
  tube(
    solid,
    [x, y, z],
    [x, y + 20 * cm, z],
    0.6 * cm,
    0.6 * cm,
    wire,
    wire,
    6,
  );
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU;
    const a1 = ((i + 1) / 8) * TAU;
    tube(
      solid,
      [x + Math.cos(a0) * 3 * cm, y + 23 * cm + Math.sin(a0) * 3 * cm, z],
      [x + Math.cos(a1) * 3 * cm, y + 23 * cm + Math.sin(a1) * 3 * cm, z],
      0.6 * cm,
      0.6 * cm,
      wire,
      undefined,
      5,
    );
  }
  return tops;
}

/** A plain glass jar with a coloured lid and no label, full of rusks or pale biscuits. */
function jar(
  k: Kit,
  solid: Geo,
  x: number,
  z: number,
  y: number,
  cm: number,
  lid: number,
  fill: "rusk" | "biscuit",
) {
  const { p, R } = k;
  const r = 7.5 * cm;
  const glass = p("glass");
  const sheen = p("glassSheen");
  const inside = fill === "rusk" ? p("ruskSide") : p("biscuit", { pick: 1 });
  const tint = k.pmix(glass, inside, 0.55);
  solid.prism(x, z, y, y + 1 * cm, r * 0.96, 16, glass, glass);
  solid.prism(x, z, y + 1 * cm, y + 17 * cm, r, 16, tint, tint);
  solid.prism(x, z, y + 17 * cm, y + 20 * cm, r, 16, glass, glass);
  // What's inside, pressed against the glass
  for (let i = 0; i < 26; i++) {
    const a = R(0, TAU);
    const yy = y + R(1.5, 15.5) * cm;
    const px = x + Math.cos(a) * (r + 0.05 * cm);
    const pz = z + Math.sin(a) * (r + 0.05 * cm);
    const c =
      fill === "rusk"
        ? p(i % 3 === 0 ? "ruskEdge" : "ruskSide")
        : p(i % 3 === 0 ? "biscuitSide" : "biscuit");
    const w = fill === "rusk" ? 3.2 * cm : 2.4 * cm;
    const hh = fill === "rusk" ? 1.2 * cm : 1.6 * cm;
    quadToward(
      solid,
      [
        [px - Math.sin(a) * w, yy, pz + Math.cos(a) * w],
        [px + Math.sin(a) * w, yy, pz - Math.cos(a) * w],
        [px + Math.sin(a) * w, yy + hh, pz - Math.cos(a) * w],
        [px - Math.sin(a) * w, yy + hh, pz + Math.cos(a) * w],
      ],
      [Math.cos(a), 0, Math.sin(a)],
      [c, c, c, c],
    );
  }
  // The glass's sheen: a thin pale stripe
  solid.box(
    x - 5.6 * cm,
    y + 2 * cm,
    z + 4.6 * cm,
    x - 4.8 * cm,
    y + 17 * cm,
    z + 5.4 * cm,
    {
      top: sheen,
      side: sheen,
    },
  );
  solid.prism(x, z, y + 20 * cm, y + 21 * cm, r * 0.8, 16, glass, glass);
  const lidSide = p("lidSide", { pick: lid });
  solid.prism(
    x,
    z,
    y + 21 * cm,
    y + 24 * cm,
    r * 0.86,
    16,
    p("lid", { pick: lid }),
    lidSide,
  );
  solid.prism(
    x,
    z,
    y + 24 * cm,
    y + 25.4 * cm,
    r * 0.5,
    12,
    p("lid", { pick: lid }),
    lidSide,
  );
}

/** A stack of kulhads nested one in another, `n` high. */
function kulhadStack(
  k: Kit,
  solid: Geo,
  x: number,
  z: number,
  y: number,
  cm: number,
  n: number,
) {
  let at = y;
  for (let i = 0; i < n; i++) {
    kulhad(
      solid,
      k,
      x + k.R(-0.2, 0.2) * cm,
      z + k.R(-0.2, 0.2) * cm,
      at,
      3.6 * cm,
      false,
    );
    at += 2.3 * cm;
  }
}

/** A steel bowl of sugar heaped over its rim, a spoon in it. */
function sugarBowl(
  k: Kit,
  solid: Geo,
  x: number,
  z: number,
  y: number,
  cm: number,
) {
  const { p } = k;
  const r = 7.5 * cm;
  lathe(
    solid,
    x,
    z,
    y,
    [
      [r * 0.55, 0],
      [r * 0.82, r * 0.18],
      [r, r * 0.5],
      [r * 1.02, r * 0.62],
    ],
    [
      p("steelSide"),
      p("steel", { pick: 0 }),
      p("steel", { pick: 1 }),
      p("steel", { pick: 1 }),
    ],
    { segments: 20 },
  );
  lathe(
    solid,
    x,
    z,
    y + r * 0.55,
    [
      [r * 0.98, 0],
      [r * 0.8, r * 0.2],
      [r * 0.45, r * 0.36],
      [0.001, r * 0.42],
    ],
    [
      p("sugar", { pick: 0 }),
      p("sugar", { pick: 0 }),
      p("sugar", { pick: 1 }),
      p("sugar", { pick: 1 }),
    ],
    { segments: 20 },
  );
  tube(
    solid,
    [x + r * 0.2, y + r * 0.85, z],
    [x + r * 1.5, y + r * 1.25, z + r * 0.3],
    0.5 * cm,
    0.5 * cm,
    p("steel", { pick: 1 }),
    p("steelSide"),
    6,
  );
}

/**
 * The stall round the tray, in a frame turned to the view: the counter,
 * the awning and the street, the kettle on its stove, jars, glasses,
 * kulhads, the sugar bowl, ginger and spices. Returns where steam rises
 * (in the island's frame).
 */
export function chaiStall(
  k: Kit,
  tray: Tray,
  /**
   * Generate stands other food here (components/scene/generated): `tray`
   * its footprint, no tray side (`side: false`), the food's foot `lift` over
   * the counter. Left out, the tray, as the scene draws it.
   */
  food: { lift?: number; side?: boolean } = {},
): SteamSource[] {
  if (food.side !== false) traySide(k, tray);
  const steams: SteamSource[] = [];
  const frame = viewFrame(k);
  const { solid, glow } = frame;
  // The awning and the street cast no shadows (the awning's would fall on
  // the code when it faces you)
  const far = turnToView(new THREE.Group());
  far.userData.offCode = true;
  k.add(far);
  const farSolid = k.geoOf({ holder: far, untracked: true });
  const farGlow = k.geoOf({
    holder: far,
    untracked: true,
    material: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  k.onLight(() => {
    far.traverse((o) => {
      o.castShadow = false;
    });
  });
  // Real size, from the code: a module of the short link's code is about 3 cm
  const cm = (k.HALF * Math.SQRT2 + 3.8) / 83;
  const top = -k.foot - (food.lift ?? 0);
  // The view's frame against the island's: where the tray's edge is, seen
  // from the camera (its corner points back at you)
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const round = tray.corner + tray.outside - tray.floor;
  const reach =
    (tray.outside - round) * (Math.abs(cos) + Math.abs(sin)) + round;
  const placed: { r: number; x: number; z: number }[] = [];
  const free = (x: number, z: number, r: number) =>
    offTray(tray, x * cos + z * sin, -x * sin + z * cos) > r + 1.2 * cm &&
    placed.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + r + 1.5 * cm);
  /** The nearest free spot from (x, z) on along (dx, dz), taken. */
  const spot = (x: number, z: number, dx: number, dz: number, r: number) => {
    for (let t = 0; t < 4 * reach; t += 0.5 * cm) {
      const px = x + dx * t;
      const pz = z + dz * t;
      if (free(px, pz, r)) {
        placed.push({ r, x: px, z: pz });
        return [px, pz] as const;
      }
    }
    return [x, z] as const;
  };
  const back = -(reach + 62 * cm);
  counterTop(k, solid, top, back, cm);
  awning(k, farSolid, top, back, cm, 1.9 * reach);
  street(k, farSolid, farGlow, top, back, cm);
  const local: SteamSource[] = [];
  // Behind the tray, a little to the left: the patila on its stove
  const [sx, sz] = spot(-0.36 * reach, -0.2 * reach, 0, -1, 26 * cm);
  local.push(...patilaOnStove(k, solid, glow, frame.holder, sx, sz, top, cm));
  // Behind it to the right: jars of rusks and biscuits, a carrier of glasses
  const [j1x, j1z] = spot(0.06 * reach, -0.3 * reach, 0, -1, 9 * cm);
  jar(k, solid, j1x, j1z, top, cm, 0, "rusk");
  const [j2x, j2z] = spot(0.26 * reach, -0.3 * reach, 0, -1, 9 * cm);
  jar(k, solid, j2x, j2z - 6 * cm, top, cm, 1, "biscuit");
  const [j3x, j3z] = spot(0.16 * reach, j1z - 4 * cm, 0, -1, 9 * cm);
  jar(k, solid, j3x, j3z, top, cm, 2, "rusk");
  const [gx, gz] = spot(0.5 * reach, -0.3 * reach, 0.3, -1, 13 * cm);
  local.push(...glassCarrier(k, solid, gx, gz, top, cm));
  // To the left: kulhads stacked, a few full of chai, glasses of chai
  const [k1x, k1z] = spot(-0.2 * reach, -0.1 * reach, -1, -0.2, 6 * cm);
  kulhadStack(k, solid, k1x, k1z, top, cm, 8);
  const [k2x, k2z] = spot(k1x - 10 * cm, k1z + 8 * cm, -1, 0, 6 * cm);
  kulhadStack(k, solid, k2x, k2z, top, cm, 5);
  for (const [fx, fz] of [
    [-0.3 * reach, 0.08 * reach],
    [-0.3 * reach, 0.24 * reach],
    [-0.3 * reach, 0.4 * reach],
  ] as const) {
    const [x, z] = spot(fx, fz, -1, 0, 4.2 * cm);
    const ktop = kulhad(solid, k, x, z, top, 3.6 * cm, true);
    local.push({ x, y: ktop, z, size: 0.6, rate: 0.16 });
  }
  for (const [fx, fz] of [
    [0.3 * reach, -0.08 * reach],
    [0.3 * reach, 0.06 * reach],
  ] as const) {
    const [x, z] = spot(fx, fz, 1, 0, 3.6 * cm);
    const gtop = chaiGlass(solid, k, x, z, top, 3 * cm);
    local.push({ x, y: gtop, z, size: 0.6, rate: 0.18 });
  }
  // To the right: the sugar bowl, a plate of rusks, a katori of sugar cubes
  const [bx, bz] = spot(0.3 * reach, 0.2 * reach, 1, 0, 9 * cm);
  sugarBowl(k, solid, bx, bz, top, cm);
  const [px, pz] = spot(0.3 * reach, 0.42 * reach, 1, 0, 12 * cm);
  const py = plate(solid, k, px, pz, top, 11 * cm);
  for (let i = 0; i < 3; i++) {
    looseRusk(
      solid,
      k,
      px - 4 * cm + i * 4 * cm,
      pz - 1.5 * cm,
      py + i * 0.2 * cm,
      1.62,
      7.4 * cm,
    );
  }
  const [cx, cz] = spot(0.3 * reach, -0.2 * reach, 1, 0, 6 * cm);
  sugarCubes(solid, k, cx, cz, top, 5.6 * cm);
  // In front, to the sides: ginger, cardamom, cinnamon, a spoon
  const [rx, rz] = spot(-0.3 * reach, 0.56 * reach, -1, 0, 7 * cm);
  ginger(solid, k, rx, rz, top, 0.4, 13 * cm);
  ginger(solid, k, rx + 4 * cm, rz + 7 * cm, top, -0.3, 9 * cm);
  const [ax, az] = spot(0.3 * reach, 0.64 * reach, 1, 0, 7 * cm);
  for (let i = 0; i < 10; i++) {
    cardamomPod(
      solid,
      k,
      ax + k.R(-5, 5) * cm,
      az + k.R(-4, 4) * cm,
      top,
      k.rand() * TAU,
      k.R(1.4, 1.8) * cm,
    );
  }
  const [nx, nz] = spot(0.36 * reach, 0.5 * reach, 1, 0, 8 * cm);
  for (let i = 0; i < 3; i++) {
    cinnamonStick(
      solid,
      k,
      nx + i * 1.4 * cm,
      nz + i * 0.6 * cm,
      top + (i === 2 ? 1.2 * cm : 0),
      0.9 + i * 0.12,
      8 * cm,
      0.65 * cm,
    );
  }
  const [wx, wz] = spot(-0.36 * reach, 0.74 * reach, -1, 0, 7 * cm);
  spoon(solid, k, wx, wz, top, 2.4, 12 * cm);
  // The bulb over the counter: the stall's light in the evening
  bulb(
    k,
    glow,
    solid,
    frame.holder,
    -0.04 * reach,
    back + 40 * cm,
    top + 100 * cm,
    cm,
    k.HALF * (Math.abs(cos) + Math.abs(sin)),
  );
  // The frame's points into the island's own frame
  for (const s of local) {
    steams.push({
      ...s,
      x: s.x * cos + s.z * sin,
      z: -s.x * sin + s.z * cos,
    });
  }
  return steams;
}

/** Steam isn't solid: soft puffs that fade where they're seen edge-on. */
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
 * Steam rising off the kettle and the hot chai in soft puffs, drifting away
 * from the tray's middle as it rises: a puff that would cross the code or
 * its quiet zone is never drawn there.
 */
export function chaiSteam(k: Kit, sources: readonly SteamSource[]) {
  const each = 7;
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const material = softPuffs();
  const count = sources.length * each;
  const puffs = new THREE.InstancedMesh(geometry, material, count);
  puffs.userData.offCode = true;
  puffs.frustumCulled = false;
  puffs.onBeforeRender = (_renderer, scene) => {
    if (scene.overrideMaterial) puffs.count = 0;
  };
  puffs.onAfterRender = () => {
    puffs.count = count;
  };
  const LOOK = {
    day: [0xff_ff_ff, 0.18],
    golden: [0xff_f4_e8, 0.2],
    night: [0x9a_a2_b8, 0.12],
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
      for (const [i, s] of sources.entries()) {
        const out = Math.hypot(s.x, s.z) || 1;
        const ox = s.x / out;
        const oz = s.z / out;
        for (let j = 0; j < each; j++) {
          const t = (((time * s.rate + j / each + i * 0.37) % 1) + 1) % 1;
          const sway = Math.sin(time * 0.8 + i * 2 + t * 5) * 0.3 * t;
          const drift = t * 1.2 * s.size;
          const x = s.x + ox * drift - oz * sway;
          const z = s.z + oz * drift + ox * sway;
          const r =
            (0.25 + 0.8 * t) * s.size * Math.sin(Math.PI * t) ** 0.5 + 0.01;
          // Never over the code and its quiet zone
          const clear = Math.max(Math.abs(x), Math.abs(z)) - r > half + 0.3;
          at.set(clear ? x : s.x, s.y + 0.2 + t * 5 * s.size, clear ? z : s.z);
          const rr = clear ? r : 0.01;
          scale.set(rr, rr * 1.3, rr);
          puffs.setMatrixAt(i * each + j, m.compose(at, q, scale));
        }
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  });
}
