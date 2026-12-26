import { type Kit, LIT, windowsOn } from "./island-kit";
import { quadToward, triToward } from "./island-settings";

/**
 * The hill village's houses (scenes/village.ts and the hamlets round it in
 * village-valley.ts): plastered walls under a pitched roof of tiles, slate
 * or thatch. A roof's slopes are all that shows from above, so a dark roof
 * keeps a dark module dark and a thatch keeps a pale one pale; the walls,
 * shutters, doors and window boxes stand under the eaves.
 */

type V3 = readonly [number, number, number];

const UP: V3 = [0, 1, 0];

/** A roof's paints: its slopes, and the eaves' and tile courses' edges (seen only from the side). */
export interface RoofPaint {
  edge: number;
  top: number;
}

/**
 * A pitched roof over (x0, z0)–(x1, z1) from its eaves at `y`: two slopes
 * and two gables (`wall` paints them), or four slopes when `hip`. Its
 * ridge runs along the longer side; `rise` is the ridge's height over the
 * eaves. Tile courses (thin risers down the slopes) and a fascia at the
 * eaves show from the side only. Returns the ridge's height.
 */
export function roof(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  rise: number,
  paint: RoofPaint,
  wall: number,
  { courses = 2, hip = false } = {},
) {
  const geo = k.solid;
  const alongX = x1 - x0 >= z1 - z0;
  // In the roof's own frame: u along the ridge, v across it
  const u0 = alongX ? x0 : z0;
  const u1 = alongX ? x1 : z1;
  const v0 = alongX ? z0 : x0;
  const v1 = alongX ? z1 : x1;
  const vm = (v0 + v1) / 2;
  const at = (u: number, v: number, h: number): V3 =>
    alongX ? [u, h, v] : [v, h, u];
  const top = y + rise;
  const inset = hip ? Math.min((u1 - u0) / 2 - 0.02, (vm - v0) * 0.9) : 0;
  const r0 = u0 + inset;
  const r1 = u1 - inset;
  const t = paint.top;
  const ids4 = [t, t, t, t] as const;
  // The two long slopes
  quadToward(
    geo,
    [at(u0, v0, y), at(u1, v0, y), at(r1, vm, top), at(r0, vm, top)],
    UP,
    ids4,
  );
  quadToward(
    geo,
    [at(u0, v1, y), at(u1, v1, y), at(r1, vm, top), at(r0, vm, top)],
    UP,
    ids4,
  );
  if (hip) {
    triToward(geo, at(u0, v0, y), at(u0, v1, y), at(r0, vm, top), UP, [
      t,
      t,
      t,
    ]);
    triToward(geo, at(u1, v0, y), at(u1, v1, y), at(r1, vm, top), UP, [
      t,
      t,
      t,
    ]);
  } else {
    const out0 = alongX ? ([-1, 0, 0] as V3) : ([0, 0, -1] as V3);
    const out1 = alongX ? ([1, 0, 0] as V3) : ([0, 0, 1] as V3);
    triToward(geo, at(u0, v0, y), at(u0, v1, y), at(u0, vm, top), out0, [
      wall,
      wall,
      wall,
    ]);
    triToward(geo, at(u1, v0, y), at(u1, v1, y), at(u1, vm, top), out1, [
      wall,
      wall,
      wall,
    ]);
  }
  // The fascia along both eaves, and tile courses down each slope
  const e = paint.edge;
  const ids = [e, e, e, e] as const;
  const outV0 = alongX ? ([0, 0, -1] as V3) : ([-1, 0, 0] as V3);
  const outV1 = alongX ? ([0, 0, 1] as V3) : ([1, 0, 0] as V3);
  const lip = 0.045;
  quadToward(
    geo,
    [at(u0, v0, y - lip), at(u1, v0, y - lip), at(u1, v0, y), at(u0, v0, y)],
    outV0,
    ids,
  );
  quadToward(
    geo,
    [at(u0, v1, y - lip), at(u1, v1, y - lip), at(u1, v1, y), at(u0, v1, y)],
    outV1,
    ids,
  );
  for (let i = 1; i <= courses; i++) {
    const f = i / (courses + 1);
    const h = y + rise * f;
    const s0 = u0 + (r0 - u0) * f;
    const s1 = u1 - (u1 - r1) * f;
    const va = v0 + (vm - v0) * f;
    const vb = v1 - (v1 - vm) * f;
    quadToward(
      geo,
      [
        at(s0, va, h - 0.03),
        at(s1, va, h - 0.03),
        at(s1, va, h),
        at(s0, va, h),
      ],
      outV0,
      ids,
    );
    quadToward(
      geo,
      [
        at(s0, vb, h - 0.03),
        at(s1, vb, h - 0.03),
        at(s1, vb, h),
        at(s0, vb, h),
      ],
      outV1,
      ids,
    );
  }
  return top;
}

/** How a cottage looks. */
export interface CottageLook {
  /** Shutters and a flower box under each upper window */
  boxes?: boolean;
  chimney?: boolean;
  /** No windows, no door (a far hamlet's) */
  cheap?: boolean;
  hip?: boolean;
  roof: RoofPaint;
  /** How steep: the ridge over the eaves, per unit across */
  steep?: number;
  storeys: number;
  wall: number;
}

/** A storey's height. */
export const STOREY = 0.44;

/**
 * A cottage on (x0, z0)–(x1, z1) at ground `g`: its walls `ins` in from
 * the edges, its roof out to `eave` from them. Returns its ridge's height.
 */
export function cottage(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  g: number,
  look: CottageLook,
  { eave = 0.05, ins = 0.15 } = {},
) {
  const H = 0.2 + STOREY * look.storeys;
  const wx0 = x0 + ins;
  const wx1 = x1 - ins;
  const wz0 = z0 + ins;
  const wz1 = z1 - ins;
  const low = k.pmix(look.wall, k.p("wallLow"), 0.6);
  k.solid.box(wx0, g, wz0, wx1, g + H, wz1, {
    top: look.wall,
    side: look.wall,
    low,
  });
  // A stone plinth round the foot
  k.solid.box(wx0 - 0.02, g, wz0 - 0.02, wx1 + 0.02, g + 0.1, wz1 + 0.02, {
    top: k.p("plinth"),
    side: k.p("plinth"),
  });
  const span = Math.min(x1 - x0, z1 - z0) - 2 * eave;
  const ridge = roof(
    k,
    x0 + eave,
    z0 + eave,
    x1 - eave,
    z1 - eave,
    g + H,
    span * (look.steep ?? 0.42),
    look.roof,
    look.wall,
    { hip: look.hip, courses: span > 0.8 ? 3 : 2 },
  );
  if (look.cheap) return ridge;
  // Windows, a row a storey, lit at night
  for (let i = 0; i < look.storeys; i++) {
    windowsOn(
      k,
      wx0,
      wz0,
      wx1,
      wz1,
      g + 0.24 + i * STOREY,
      0.2,
      true,
      k.p("sill"),
      LIT.window,
    );
  }
  // A door on the side towards the camera
  const door = k.p("door", { pick: Math.floor(k.rand() * 3) });
  const front = k.rand() > 0.5;
  if (front)
    k.solid.cbox((wx0 + wx1) / 2, wz1 + 0.015, 0.17, 0.03, g, g + 0.36, {
      top: door,
    });
  else
    k.solid.cbox(wx1 + 0.015, (wz0 + wz1) / 2, 0.03, 0.17, g, g + 0.36, {
      top: door,
    });
  // Window boxes of geraniums under the upper windows (under the eaves)
  if (look.boxes && look.storeys > 1) {
    const box = { top: k.p("geranium"), side: k.p("planter") };
    const y = g + 0.2 + STOREY * (look.storeys - 1);
    k.solid.box(wx0 + 0.12, y, wz1, wx1 - 0.12, y + 0.05, wz1 + 0.04, box);
    k.solid.box(wx1, y, wz0 + 0.12, wx1 + 0.04, y + 0.05, wz1 - 0.12, box);
  }
  if (look.chimney) {
    const alongX = x1 - x0 >= z1 - z0;
    const cxp = alongX ? wx0 + 0.16 : (wx0 + wx1) / 2 + 0.12;
    const czp = alongX ? (wz0 + wz1) / 2 + 0.1 : wz0 + 0.16;
    k.solid.cbox(cxp, czp, 0.13, 0.13, g + H, ridge + 0.1, {
      top: k.p("chimneyTop"),
      side: k.p("chimney"),
    });
  }
  return ridge;
}
