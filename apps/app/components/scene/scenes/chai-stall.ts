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
 * Round chai's tray (chai.ts): the tray's own edge, the chai, rusks and
 * spices on it outside the code, and the roadside stall round it, all at
 * real size: a wooden counter; at the back a kettle steaming on its stove,
 * jars of rusks and biscuits with no labels, a carrier of glasses of chai;
 * to the sides stacked kulhads, a sugar bowl, ginger, green cardamom and
 * cinnamon; over it the stall's striped awning, and past the counter a
 * street in the morning: its pavements, the road, low shopfronts with
 * their shutters half up, trees and lamp posts, soft in the haze. Nothing
 * here is over the code or its quiet zone; the steam rises off it and
 * never drifts back over it.
 */

type V3 = readonly [number, number, number];
const UP: V3 = [0, 1, 0];
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** The tray's edge round the code, in the island's units. */
export interface Tray {
  /** Where the floor ends and the tray's side starts to rise */
  floor: number;
  /** The rolled rim's radius */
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

/** The tray's edge: past every cell of the island, its floor flat to where its side rises. */
export function trayEdge(k: Kit): Tray {
  // Every point this close is on a cell (the island's round edge, island-kit.ts)
  const floor = k.HALF * Math.SQRT2 + 1.4;
  let far = floor + 1;
  for (let r = -k.Q - 14; r < k.N + k.Q + 14; r++) {
    for (let c = -k.Q - 14; c < k.N + k.Q + 14; c++) {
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
  return { floor, outside: Math.max(far + 0.35, floor + 2.2), top: 1.15 };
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
 * its pale inside to the floor, a perfect circle over the island's ragged
 * cells. A few chips in the enamel near the rim.
 */
function traySide(k: Kit, tray: Tray) {
  const { floor, outside, top } = tray;
  const wall = k.p("trayWall", { pick: 0 });
  const wallHigh = k.p("trayWall", { pick: 1 });
  const out = k.p("trayOut");
  const lip = k.p("trayLip", { pick: 0 });
  const lipHigh = k.p("trayLip", { pick: 1 });
  const lipLow = k.p("trayLipLow");
  const foot = -k.foot;
  lathe(
    k.solid,
    0,
    0,
    0,
    [
      [outside - 0.4, foot],
      [outside + 0.04, top - 0.46],
      [outside + 0.04, top - 0.46],
      [outside + 0.15, top - 0.26],
      [outside + 0.08, top - 0.06],
      [outside - 0.12, top - 0.02],
      [outside - 0.3, top - 0.16],
      [outside - 0.3, top - 0.16],
      [floor + 0.6, 0.12],
      [floor, 0.004],
    ],
    [out, out, lipLow, lip, lipHigh, lip, lip, wallHigh, wall, wall],
    { segments: 180 },
  );
  // Chips in the enamel, dark patches on the inside just under the rim
  for (let i = 0; i < 7; i++) {
    const a = k.rand() * TAU;
    const w = k.R(0.12, 0.26);
    const slope = (d: number) =>
      0.12 +
      ((d - floor - 0.6) / (outside - 0.9 - floor)) * (top - 0.16 - 0.12) +
      0.012;
    const d0 = outside - 0.36;
    const d1 = d0 - k.R(0.25, 0.45);
    const y0 = slope(d0) - 0.02;
    const y1 = slope(d1) - 0.02;
    const chip = k.p("trayChip");
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pa = -sa * w;
    const pz = ca * w;
    quadToward(
      k.solid,
      [
        [ca * d0 - pa, y0 + 0.02, sa * d0 - pz],
        [ca * d0 + pa, y0 + 0.02, sa * d0 + pz],
        [ca * d1 + pa * 0.6, y1 + 0.02, sa * d1 + pz * 0.6],
        [ca * d1 - pa * 0.6, y1 + 0.02, sa * d1 - pz * 0.6],
      ],
      [-ca * 0.4, 1, -sa * 0.4],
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

/** A pale round biscuit lying flat (round the code). */
function looseBiscuit(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  r: number,
) {
  lathe(
    geo,
    x,
    z,
    y,
    [
      [r * 0.92, 0],
      [r, r * 0.08],
      [r, r * 0.2],
      [r * 0.8, r * 0.36],
      [0.001, r * 0.44],
    ],
    [
      k.p("biscuitSide"),
      k.p("biscuitSide"),
      k.p("biscuit"),
      k.p("biscuit"),
      k.p("biscuit"),
    ],
    { segments: 16 },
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

/** A clove lying loose on the tray (round the code): its stem and its round bud. */
function looseClove(
  geo: Geo,
  k: Kit,
  x: number,
  z: number,
  y: number,
  a: number,
  length: number,
) {
  const top = k.p("clove");
  const side = k.p("cloveSide");
  lying(geo, x, z, y, a, length * 0.72, length * 0.075, top, side, 5);
  orb(
    geo,
    x + Math.cos(a) * length * 0.42,
    y + length * 0.12,
    z + Math.sin(a) * length * 0.42,
    length * 0.13,
    { top: k.p("cloveBud"), side: top },
    { rings: 4, segments: 7 },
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
function sugarCubes(geo: Geo, k: Kit, x: number, z: number, r: number) {
  const steel = k.p("steel", { pick: 0 });
  const h = r * 0.5;
  lathe(
    geo,
    x,
    z,
    0,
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
    const y = h * 0.7 + (i < 6 ? 0 : cube * 0.8);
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

/** A spot on the tray's floor: its middle and how far round it is taken. */
interface Spot {
  r: number;
  x: number;
  z: number;
}

/**
 * Finds free spots on the tray's flat floor round the code: off the code's
 * quiet zone, inside the tray's side, clear of what's already there, in a
 * sector round a direction (the island's frame).
 */
function spots(k: Kit, tray: Tray) {
  const placed: Spot[] = [];
  const H = k.HALF;
  const free = (x: number, z: number, r: number) =>
    Math.max(Math.abs(x), Math.abs(z)) - r > H + 0.2 &&
    Math.hypot(x, z) + r < tray.floor - 0.25 &&
    placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r + 0.15);
  return (r: number, toward: number, spread: number): Spot | null => {
    for (let i = 0; i < 90; i++) {
      const a = toward + k.R(-spread, spread);
      const d = k.R(H + r, tray.floor - r);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (free(x, z, r)) {
        const spot = { r, x, z };
        placed.push(spot);
        return spot;
      }
    }
    return null;
  };
}

/**
 * On the tray, round the code and off its quiet zone, as a real chai
 * spread: at the back (where they hide nothing) glasses of milky chai and
 * kulhads, their steam rising, a plate of rusks, a bowl of sugar cubes; to
 * the front only low things: a plate of biscuits, a saucer of cardamom,
 * spoons, ginger, cinnamon, cloves and pods lying about.
 */
function onTray(k: Kit, tray: Tray): SteamSource[] {
  const geo = k.solid;
  const steams: SteamSource[] = [];
  const take = spots(k, tray);
  // Directions in the island's frame: its -z side is the back right of
  // the view, -x the back left, +x the front right, +z the front left
  const BACK_RIGHT = -Math.PI / 2;
  const BACK_LEFT = Math.PI;
  const BACK = (-3 * Math.PI) / 4;
  const FRONT_RIGHT = 0;
  const FRONT_LEFT = Math.PI / 2;
  // More on a bigger tray (a longer link)
  const more = Math.max(1, (tray.floor - k.HALF) / 9);
  const plateAt = take(2.9, BACK_LEFT, 0.35);
  if (plateAt) {
    const { x: px, z: pz } = plateAt;
    const py = plate(geo, k, px, pz, 0, 2.9);
    for (let i = 0; i < 3; i++) {
      looseRusk(
        geo,
        k,
        px - 0.9 + i * 0.95,
        pz - 0.4,
        py + i * 0.06,
        1.62 + k.R(-0.08, 0.08),
        2.3,
      );
    }
    looseBiscuit(geo, k, px - 0.6, pz + 1.7, py, 0.85);
    looseBiscuit(geo, k, px + 0.9, pz + 1.55, py + 0.18, 0.85);
  }
  const bowl = take(1.8, BACK_RIGHT, 0.4);
  if (bowl) sugarCubes(geo, k, bowl.x, bowl.z, 1.7);
  // Glasses of chai and kulhads, at the back
  const sides = [BACK_RIGHT, BACK_LEFT, BACK];
  for (let i = 0; i < Math.round(9 * more); i++) {
    const at = take(1.02, sides[i % 3] as number, 0.62);
    if (!at) continue;
    const top =
      i % 3 === 2
        ? kulhad(geo, k, at.x, at.z, 0, 1.0, true)
        : chaiGlass(geo, k, at.x, at.z, 0, 1);
    if (i % 2 === 0)
      steams.push({ x: at.x, y: top, z: at.z, size: 0.7, rate: 0.2 });
  }
  // Low things at the front
  const biscuits = take(2.5, FRONT_RIGHT, 0.4);
  if (biscuits) {
    const py = plate(geo, k, biscuits.x, biscuits.z, 0, 2.5);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.4;
      looseBiscuit(
        geo,
        k,
        biscuits.x + Math.cos(a) * 1.25,
        biscuits.z + Math.sin(a) * 1.25,
        py,
        0.78,
      );
    }
    looseBiscuit(geo, k, biscuits.x, biscuits.z, py + 0.3, 0.78);
  }
  const saucer = take(1.45, FRONT_LEFT, 0.4);
  if (saucer) {
    const py = plate(geo, k, saucer.x, saucer.z, 0, 1.45);
    for (let i = 0; i < 9; i++) {
      const a = k.rand() * TAU;
      const d = k.R(0, 0.75);
      cardamomPod(
        geo,
        k,
        saucer.x + Math.cos(a) * d,
        saucer.z + Math.sin(a) * d,
        py + (i > 5 ? 0.18 : 0),
        k.rand() * TAU,
        k.R(0.55, 0.68),
      );
    }
  }
  for (const toward of [FRONT_RIGHT, FRONT_LEFT, BACK_LEFT]) {
    const at = take(1.7, toward, 0.55);
    if (at) spoon(geo, k, at.x, at.z, 0, k.rand() * TAU, 3.2);
  }
  const root = take(1.5, FRONT_LEFT, 0.5);
  if (root) ginger(geo, k, root.x, root.z, 0, k.rand() * TAU, 2.4);
  const stick = take(2, FRONT_RIGHT, 0.55);
  if (stick) {
    const a = k.rand() * TAU;
    cinnamonStick(geo, k, stick.x, stick.z, 0, a, 3.1, 0.2);
    cinnamonStick(
      geo,
      k,
      stick.x + Math.sin(a) * 0.42,
      stick.z - Math.cos(a) * 0.42,
      0,
      a + 0.08,
      2.6,
      0.18,
    );
  }
  // Rings of tea where glasses stood, and a few drips, on the bare enamel
  for (let i = 0, n = 0; i < 400 && n < Math.round(9 * more); i++) {
    const a = k.rand() * TAU;
    const rr = k.R(0.7, 1.05);
    const d = k.R(k.HALF, tray.floor);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) - rr < k.HALF + 0.3) continue;
    if (Math.hypot(x, z) + rr > tray.floor - 0.3) continue;
    n++;
    const stain = k.p("stain", { jit: 0.03 });
    const from = k.rand() * TAU;
    const arc = k.R(4.2, TAU);
    const steps = 22;
    for (let j = 0; j < steps; j++) {
      const t0 = from + (j / steps) * arc;
      const t1 = from + ((j + 1) / steps) * arc;
      const w = rr * k.R(0.08, 0.13);
      quadToward(
        geo,
        [
          [x + Math.cos(t0) * rr, 0.006, z + Math.sin(t0) * rr],
          [x + Math.cos(t1) * rr, 0.006, z + Math.sin(t1) * rr],
          [x + Math.cos(t1) * (rr - w), 0.006, z + Math.sin(t1) * (rr - w)],
          [x + Math.cos(t0) * (rr - w), 0.006, z + Math.sin(t0) * (rr - w)],
        ],
        UP,
        [stain, stain, stain, stain],
      );
    }
  }
  // Pods and cloves lying about
  for (let i = 0; i < Math.round(14 * more); i++) {
    const toward = [FRONT_RIGHT, FRONT_LEFT, BACK_RIGHT, BACK_LEFT][
      i % 4
    ] as number;
    const at = take(0.36, toward, 0.7);
    if (!at) continue;
    if (i % 2 === 0)
      cardamomPod(geo, k, at.x, at.z, 0, k.rand() * TAU, k.R(0.6, 0.72));
    else looseClove(geo, k, at.x, at.z, 0, k.rand() * TAU, 0.6);
  }
  return steams;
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
  const nearKerb = back - 70 * cm;
  const farKerb = back - 225 * cm;
  const shops = back - 265 * cm;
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
    const wall = p("shop", { pick: n % 4, jit: 0.03 });
    const depth = R(0, 60) * cm;
    const front = shops - depth;
    solid.box(x, pave, front - 600 * cm, x + w, pave + h, front, {
      top: wall,
      side: wall,
    });
    // The ground floor: an open front, shelves of goods inside (plain
    // packets and tins, nothing written), its shutter rolled most of the way up
    const ox0 = x + 50 * cm;
    const ox1 = x + w - 50 * cm;
    const oy1 = pave + 290 * cm;
    face(solid, ox0, pave, ox1, oy1, front + 0.5 * cm, p("shopDark"));
    for (let y = pave + 60 * cm; y < oy1 - 50 * cm; y += 48 * cm) {
      face(
        solid,
        ox0 + 8 * cm,
        y - 3 * cm,
        ox1 - 8 * cm,
        y,
        front + 0.8 * cm,
        p("shopFrame"),
      );
      let gx = ox0 + R(10, 16) * cm;
      while (gx < ox1 - 22 * cm) {
        const gw = R(10, 22) * cm;
        const gh = R(16, 38) * cm;
        const goods = p(k.hash(gx, y) < 0.5 ? "shop" : "lid", {
          pick: Math.floor(k.hash(y, gx) * 3),
          jit: 0.05,
        });
        face(solid, gx, y, gx + gw, y + gh, front + 0.9 * cm, goods);
        gx += gw + R(2, 8) * cm;
      }
    }
    const sy = oy1 - (oy1 - pave) * R(0.08, 0.22);
    face(solid, ox0, sy, ox1, oy1, front + 1 * cm, p("shutter"));
    for (let y = sy + 8 * cm; y < oy1; y += 12 * cm) {
      face(
        solid,
        ox0,
        y,
        ox1,
        y + 1.6 * cm,
        front + 1.5 * cm,
        p("shutterLine"),
      );
    }
    // A low counter at its front, a pot of plants by the door now and then
    solid.box(
      ox0 + 10 * cm,
      pave,
      front,
      ox1 - 10 * cm,
      pave + 80 * cm,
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
}

/** A gas stove with one burner, its blue flame, and on it a big steel kettle, its spout out to the right. */
function kettleOnStove(
  k: Kit,
  solid: Geo,
  glow: Geo,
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
  // The kettle: a wide steel body, sooty at its foot, a domed lid and its knob
  const ky = y + 12 * cm;
  const steel = p("steel", { pick: 0 });
  const high = p("steel", { pick: 1 });
  const side = p("steelSide");
  lathe(
    solid,
    x,
    z,
    ky,
    [
      [11 * cm, 0],
      [12.6 * cm, 2.4 * cm],
      [13 * cm, 6 * cm],
      [12.4 * cm, 10 * cm],
      [10 * cm, 14.5 * cm],
      [7 * cm, 17.5 * cm],
      [6.6 * cm, 18.6 * cm],
      [6.8 * cm, 19 * cm],
      [4.5 * cm, 21.4 * cm],
      [1.2 * cm, 22.4 * cm],
    ],
    [p("soot"), p("soot"), side, steel, high, steel, side, steel, high, high],
    { segments: 18 },
  );
  orb(
    solid,
    x,
    ky + 23.2 * cm,
    z,
    1.6 * cm,
    { top: p("stove"), side: p("stove") },
    { rings: 4, segments: 8 },
  );
  // The spout: from low on its right side, out and up
  const spout: V3[] = [
    [x + 11.5 * cm, ky + 5 * cm, z + 1 * cm],
    [x + 16 * cm, ky + 9 * cm, z + 1.5 * cm],
    [x + 19.5 * cm, ky + 14.5 * cm, z + 2 * cm],
    [x + 21.5 * cm, ky + 18 * cm, z + 2 * cm],
  ];
  for (let i = 0; i + 1 < spout.length; i++) {
    tube(
      solid,
      spout[i] as V3,
      spout[i + 1] as V3,
      (2.6 - i * 0.6) * cm,
      (2 - i * 0.55) * cm,
      i === 0 ? side : steel,
      steel,
      9,
    );
  }
  // The handle: an arc over the top, from front to back
  const arc: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8) * Math.PI;
    arc.push([
      x - 1 * cm,
      ky + 17 * cm + Math.sin(t) * 11 * cm,
      z + Math.cos(t) * 9 * cm,
    ]);
  }
  for (let i = 0; i + 1 < arc.length; i++) {
    tube(
      solid,
      arc[i] as V3,
      arc[i + 1] as V3,
      0.8 * cm,
      0.8 * cm,
      p("stove"),
      p("stove"),
      6,
    );
  }
  const tip = spout[spout.length - 1] as V3;
  return [
    { x: tip[0], y: tip[1] + 0.5 * cm, z: tip[2], size: 1.2, rate: 0.26 },
    { x: x + 5 * cm, y: ky + 21 * cm, z: z - 2 * cm, size: 1.1, rate: 0.18 },
  ];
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
export function chaiStall(k: Kit, tray: Tray): SteamSource[] {
  traySide(k, tray);
  const steams = onTray(k, tray);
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
  const TR = tray.outside;
  // Real size: a glass on a square of the short link's code is a cutting-chai glass
  const cm = TR / 83;
  const top = -k.foot;
  const back = -(TR + 62 * cm);
  counterTop(k, solid, top, back, cm);
  awning(k, farSolid, top, back, cm, 1.9 * TR);
  street(k, farSolid, farGlow, top, back, cm);
  const local: SteamSource[] = [];
  local.push(
    ...kettleOnStove(
      k,
      solid,
      glow,
      -0.46 * TR,
      -(TR + 30 * cm),
      top,
      cm * 1.3,
    ),
  );
  jar(k, solid, -0.02 * TR, -(TR + 28 * cm), top, cm, 0, "rusk");
  jar(k, solid, 0.2 * TR, -(TR + 34 * cm), top, cm, 1, "biscuit");
  jar(k, solid, 0.12 * TR, -(TR + 14 * cm), top, cm, 2, "rusk");
  local.push(...glassCarrier(k, solid, 0.62 * TR, -(TR + 12 * cm), top, cm));
  // To the left: kulhads stacked, a few full of chai
  kulhadStack(k, solid, -1.16 * TR, -0.36 * TR, top, cm, 8);
  kulhadStack(k, solid, -1.3 * TR, -0.12 * TR, top, cm, 5);
  for (const [fx, fz] of [
    [-1.08 * TR, 0.02 * TR],
    [-1.18 * TR, 0.16 * TR],
    [-0.98 * TR, 0.2 * TR],
  ] as const) {
    const ktop = kulhad(solid, k, fx, fz, top, 3.6 * cm, true);
    local.push({ x: fx, y: ktop, z: fz, size: 0.6, rate: 0.16 });
  }
  // To the right: the sugar bowl, ginger and spices on the counter
  sugarBowl(k, solid, 1.14 * TR, 0.08 * TR, top, cm);
  ginger(solid, k, -1.02 * TR, 0.52 * TR, top, 0.4, 13 * cm);
  ginger(solid, k, -0.88 * TR, 0.64 * TR, top, -0.3, 9 * cm);
  for (let i = 0; i < 10; i++) {
    cardamomPod(
      solid,
      k,
      1.06 * TR + k.R(-6, 6) * cm,
      0.36 * TR + k.R(-5, 5) * cm,
      top,
      k.rand() * TAU,
      k.R(1.4, 1.8) * cm,
    );
  }
  for (let i = 0; i < 3; i++) {
    cinnamonStick(
      solid,
      k,
      1.18 * TR + i * 1.4 * cm,
      0.5 * TR + i * 0.6 * cm,
      top + (i === 2 ? 1.2 * cm : 0),
      0.9 + i * 0.12,
      8 * cm,
      0.65 * cm,
    );
  }
  // The frame's points into the island's own frame
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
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
