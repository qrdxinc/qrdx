import * as THREE from "three";
import { ISLAND_VIEW } from "../island-sky";
import type { Geo, Kit } from "./island-kit";

/**
 * Where an island stands when it isn't in the sky (`setting` in the
 * island's theme and its definition): the ground round it, built with the
 * island's own paints so a colour, a light or a backdrop changes it in
 * place. Everything here stands outside the code and its quiet zone, so it
 * is free: any height, any colour, anything that moves. The stage draws
 * the setting's sky, haze and light (island-sky.ts, `ISLAND_SETTINGS`).
 *
 * - `counterSetting`: the island is a dish on a round wooden board on a
 *   real-size counter, a tiled wall behind with a window and shelves. The
 *   scene adds its own real-size things (a pizza's oven, its tomatoes) in
 *   the frame it returns.
 * - `townSetting`: the island is a square on the ground of an old town
 *   that goes on in every direction: bending lanes, houses of different
 *   widths and heights on the hill round it, trees in courtyards. The
 *   scene gives the houses their look and, for a festival, their dressing
 *   (`TownLook.festival`: garlands, lanterns, lamps, rangoli, strings of
 *   lights, lanterns rising at night).
 */

const DEG = Math.PI / 180;

/** A frame turned to face the angled camera: x across the view (right), z towards the camera, y up. */
export interface ViewFrame {
  /** Lit glass, flames: unlit, glowing by its paints */
  glow: Geo;
  holder: THREE.Group;
  solid: Geo;
}

/** Turns an object to the angled view (its x across the view, its z towards the camera). */
export function turnToView<T extends THREE.Object3D>(object: T): T {
  object.rotation.y = ISLAND_VIEW.yaw[0] * DEG;
  return object;
}

/** A frame turned to the angled view, with its own merged meshes. */
export function viewFrame(k: Kit): ViewFrame {
  const holder = turnToView(new THREE.Group());
  holder.userData.offCode = true;
  k.add(holder);
  const solid = k.geoOf({ holder, untracked: true });
  const glow = k.geoOf({
    holder,
    untracked: true,
    material: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  return { holder, solid, glow };
}

// ------------------------------------------------------------------ real-size shapes

type V3 = readonly [number, number, number];

/** A face's normal from its first three corners (unit length). */
function normalOf(a: V3, b: V3, c: V3): [number, number, number] {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const wx = c[0] - a[0];
  const wy = c[1] - a[1];
  const wz = c[2] - a[2];
  const nx = uy * wz - uz * wy;
  const ny = uz * wx - ux * wz;
  const nz = ux * wy - uy * wx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * A quad facing `toward` (its outside), its corners in either order: the
 * winding and the flat normal follow, so the face is never culled.
 */
export function quadToward(
  geo: Geo,
  corners: readonly [V3, V3, V3, V3],
  toward: V3,
  ids: readonly [number, number, number, number],
) {
  const n = normalOf(corners[0], corners[1], corners[2]);
  if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) {
    geo.quad(corners, n, ids);
    return;
  }
  geo.quad(
    [corners[3], corners[2], corners[1], corners[0]],
    [-n[0], -n[1], -n[2]],
    [ids[3], ids[2], ids[1], ids[0]],
  );
}

/** A triangle facing `toward`, its corners in either order. */
export function triToward(
  geo: Geo,
  a: V3,
  b: V3,
  c: V3,
  toward: V3,
  ids: readonly [number, number, number],
) {
  const n = normalOf(a, b, c);
  if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) {
    geo.tri(a, b, c, ids);
  } else {
    geo.tri(c, b, a, [ids[2], ids[1], ids[0]]);
  }
}

/** A ball of `tiers` stacked prisms (`segments` round), its middle at y. */
export function ball(
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  paint: { low?: number; side: number; top: number },
  { segments = 14, squash = 1, tiers = 8 } = {},
) {
  for (let i = 0; i < tiers; i++) {
    const a = -1 + (2 * i) / tiers;
    const b = -1 + (2 * (i + 1)) / tiers;
    const m = (a + b) / 2;
    const rr = r * Math.sqrt(Math.max(0.04, 1 - m * m));
    geo.prism(
      x,
      z,
      y + a * r * squash,
      y + b * r * squash,
      rr,
      segments,
      paint.top,
      i < tiers / 2 ? (paint.low ?? paint.side) : paint.side,
    );
  }
}

/** A round prism lying along x, from x0 to x1, its axis at (y, z). */
export function rod(
  geo: Geo,
  x0: number,
  x1: number,
  y: number,
  z: number,
  r: number,
  side: number,
  end: number,
  segments = 10,
) {
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = [y + Math.sin(a0) * r, z + Math.cos(a0) * r] as const;
    const p1 = [y + Math.sin(a1) * r, z + Math.cos(a1) * r] as const;
    const mid = (a0 + a1) / 2;
    geo.quad(
      [
        [x0, p0[0], p0[1]],
        [x1, p0[0], p0[1]],
        [x1, p1[0], p1[1]],
        [x0, p1[0], p1[1]],
      ],
      [0, Math.sin(mid), Math.cos(mid)],
      [side, side, side, side],
    );
    geo.tri(
      [x1, p1[0], p1[1]],
      [x1, p0[0], p0[1]],
      [x1, y, z],
      [end, end, end],
    );
    geo.tri(
      [x0, p0[0], p0[1]],
      [x0, p1[0], p1[1]],
      [x0, y, z],
      [end, end, end],
    );
  }
}

/** A stack of prisms: [radius, height] from the foot up, centred on (x, z). */
export function turned(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  profile: readonly (readonly [number, number])[],
  top: number,
  side: number,
  segments = 14,
) {
  let at = y;
  for (const [r, h] of profile) {
    geo.prism(x, z, at, at + h, r, segments, top, side);
    at += h;
  }
  return at;
}

// ------------------------------------------------------------------ the counter

/**
 * A painted wall instead of tiles (counterSetting's `wall`): plaster, its
 * colour drifting softly across big panels (each corner its own shade, so
 * the shades blend), or wallpaper in soft stripes. Neither has courses or
 * joints, so neither reads as brick. It runs on behind the window (its
 * frame and panes stand in front). Uses no random numbers (the rest of the
 * setting draws the same whichever wall it has).
 */
function paintedWall(
  k: Kit,
  solid: Geo,
  kind: "plaster" | "stripes",
  half: number,
  counter: number,
  top: number,
  wall: number,
) {
  const u = wall / 95;
  const quad = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    ids: readonly [number, number, number, number],
  ) => {
    solid.quad(
      [
        [x0, y0, -wall],
        [x1, y0, -wall],
        [x1, y1, -wall],
        [x0, y1, -wall],
      ],
      [0, 0, 1],
      ids,
    );
  };
  if (kind === "plaster") {
    const step = 16 * u;
    const shade = (i: number, j: number) =>
      k.p("tile", { pick: k.hash(i * 5 + 1, j * 11 + 7) < 0.5 ? 0 : 1 });
    for (let j = 0, y = counter; y < top; j++, y += step) {
      for (let i = 0, x = -half; x < half; i++, x += step) {
        quad(x, x + step, y, y + step, [
          shade(i, j),
          shade(i + 1, j),
          shade(i + 1, j + 1),
          shade(i, j + 1),
        ]);
      }
    }
    return;
  }
  // Stripes: a wide one and a narrow one, all the way up
  const wide = 7 * u;
  const narrow = 3.5 * u;
  for (let x = -half; x < half; x += wide + narrow) {
    for (const [x0, x1, pick] of [
      [x, x + wide, 0],
      [x + wide, x + wide + narrow, 1],
    ] as const) {
      const paint = k.p("tile", { pick });
      quad(x0, x1, counter, top, [paint, paint, paint, paint]);
    }
  }
}

export interface Counter {
  /** The board's top (the island's foot) and the counter's top, in y */
  board: number;
  counter: number;
  /** The frame turned to the view, for the scene's own things */
  frame: ViewFrame;
  /** The board's radius */
  rb: number;
  /** Real-size units: 1 for a short link's island, growing with it */
  u: number;
  /** How far behind the island the wall stands, in the frame's z */
  wall: number;
}

/** The round wooden board under a dish, its edge rounded over, its handle to the right (`handle: false`, none). */
export function woodBoard(
  k: Kit,
  { solid }: ViewFrame,
  board: number,
  counter: number,
  rb: number,
  u: number,
  handle = true,
) {
  const { p } = k;
  k.solid.prism(
    0,
    0,
    counter,
    board - 0.4 * u,
    rb,
    64,
    p("woodBoard"),
    p("woodBoardSide"),
  );
  // Its edge rounded over, a little paler
  k.solid.prism(
    0,
    0,
    board - 0.4 * u,
    board,
    rb - 0.35 * u,
    64,
    p("woodBoard"),
    k.pmix(p("woodBoardSide"), p("woodBoard"), 0.5),
  );
  if (!handle) return;
  solid.box(
    rb - 2 * u,
    counter,
    -3.2 * u,
    rb + 14 * u,
    board - 0.3 * u,
    3.2 * u,
    {
      top: p("woodBoard"),
      side: p("woodBoardSide"),
    },
  );
  solid.prism(
    rb + 10 * u,
    0,
    board - 0.3 * u,
    board - 0.25 * u,
    1.4 * u,
    12,
    p("worktop", { pick: 0 }),
    p("worktop", { pick: 0 }),
  );
}

/**
 * A round wooden board under the island, on a counter of long planks with
 * their grain and a dusting of flour, a wall of tiles behind with a window
 * and two shelves. Palette keys: `woodBoard`, `woodBoardSide`,
 * `woodBoardGrain`, `worktop` (a list), `worktopSide`, `worktopGrain`,
 * `flour` (a list), `tile` (a list), `grout`, `shelf`, `shelfSide`,
 * `shelfJar`, `shelfJarIn` (a list), `plate`, `windowFrame`, `windowPane`
 * (defaults in `ISLAND_PALETTE`). Backdrops pick the wall, the worktop and
 * the board (the theme's `backdrops`), so the dish stands out from both.
 */
export function counterSetting(
  k: Kit,
  {
    board: withBoard = true,
    flour: withFlour = true,
    lift,
    radius,
    shelves: withShelves = true,
    wall: wallKind = "tiles",
  }: {
    /**
     * The round wooden board and its handle under the dish; `false` when the
     * scene stands the dish on its own (a cake's stand)
     */
    board?: boolean;
    /** The dusting of flour round the board */
    flour?: boolean;
    /** How far the dish's foot stands over the counter (the board's 2 u when left out) */
    lift?: number;
    radius: number;
    /** The two shelves of jars high on the wall (Generate's rooms leave them off) */
    shelves?: boolean;
    /**
     * The wall behind: `"tiles"` in a running bond (a kitchen), `"plaster"`
     * painted, its colour drifting a little (a stall's back wall), or
     * `"stripes"`, a soft striped wallpaper (a room set for a party). Its
     * colours are `tile` (plaster takes the first two, stripes alternate
     * them) and `grout`.
     */
    wall?: "plaster" | "stripes" | "tiles";
  },
): Counter {
  const { p, rand, R } = k;
  const u = radius / 23;
  const frame = viewFrame(k);
  const { solid, glow } = frame;
  // The island's foot sits on the board, the board on the counter
  const board = -k.foot;
  const counter = board - (lift ?? 2 * u);
  // The board: a round of wood a little wider than the island, its handle to the right
  const rb = radius + 1.8 * u;
  if (withBoard) woodBoard(k, frame, board, counter, rb, u);
  // The counter: long planks across the view, from the wall to past the camera, their grain
  const wall = 95 * u;
  const front = 150 * u;
  const half = 280 * u;
  const plank = 17 * u;
  let i = 0;
  for (let z = -wall; z < front; z += plank, i++) {
    const top = p("worktop", { pick: i % 3, jit: 0.02 });
    const z1 = Math.min(front, z + plank - 0.25 * u);
    solid.box(-half, counter - 8 * u, z, half, counter, z1, {
      top,
      side: p("worktopSide"),
    });
    // Grain: long, slightly wavering lines along the plank
    if (z > -wall + plank && z < 40 * u) {
      for (let g = 0; g < 5; g++) {
        const gz = z + R(1.5, plank / u - 1.5) * u;
        const grain = p("worktopGrain", { jit: 0.02 });
        let x = -120 * u + R(0, 20) * u;
        while (x < 120 * u) {
          const len = R(10, 26) * u;
          const w = R(0.12, 0.3) * u;
          const dz = R(-0.5, 0.5) * u;
          solid.quad(
            [
              [x, counter + 0.02 * u, gz + dz - w],
              [x, counter + 0.02 * u, gz + dz + w],
              [x + len, counter + 0.02 * u, gz + dz * 0.4 + w],
              [x + len, counter + 0.02 * u, gz + dz * 0.4 - w],
            ],
            [0, 1, 0],
            [grain, grain, grain, grain],
          );
          x += len + R(2, 10) * u;
        }
      }
    }
  }
  // Flour dusted on the counter: drifts of fine specks round the board
  const drifts = Array.from({ length: 9 }, () => {
    const a = rand() * Math.PI * 2;
    const d = rb + R(1, 22) * u;
    return [Math.cos(a) * d, Math.sin(a) * d, R(5, 12) * u] as const;
  });
  for (let n = 0; withFlour && n < 1300; n++) {
    const [cx, cz, spread] = drifts[n % drifts.length] as readonly [
      number,
      number,
      number,
    ];
    const a = rand() * Math.PI * 2;
    const d = rand() ** 1.6 * spread;
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (Math.hypot(x, z) < rb + 0.3 * u) continue;
    const s = R(0.12, 0.45) * u;
    k.solid.box(
      x - s / 2,
      counter,
      z - s / 2,
      x + s / 2,
      counter + 0.03 * u,
      z + s / 2,
      {
        top: p("flour", { jit: 0.03 }),
      },
    );
  }
  // The wall: tiles in a running bond, grout behind
  const top = counter + 190 * u;
  solid.quad(
    [
      [-half, counter, -wall - 0.3 * u],
      [half, counter, -wall - 0.3 * u],
      [half, top, -wall - 0.3 * u],
      [-half, top, -wall - 0.3 * u],
    ],
    [0, 0, 1],
    [p("grout"), p("grout"), p("grout"), p("grout")],
  );
  // A window in the wall to the right: its light is the room's soft daylight
  const wx0 = 26 * u;
  const wx1 = 58 * u;
  const wy0 = counter + 12 * u;
  const wy1 = counter + 40 * u;
  const inWindow = (x0: number, x1: number, y0: number, y1: number) =>
    x1 > wx0 - 1.5 * u &&
    x0 < wx1 + 1.5 * u &&
    y1 > wy0 - 1.5 * u &&
    y0 < wy1 + 1.5 * u;
  const tw = 12 * u;
  const th = 5.2 * u;
  const gap = 0.55 * u;
  if (wallKind !== "tiles") {
    paintedWall(k, solid, wallKind, half, counter, top, wall);
  }
  for (
    let row = 0, y = counter;
    wallKind === "tiles" && y < top;
    row++, y += th
  ) {
    const shift = row % 2 ? tw / 2 : 0;
    for (let x = -half - shift; x < half; x += tw) {
      if (inWindow(x, x + tw, y, y + th)) continue;
      const tile = p("tile", {
        pick: Math.floor(k.hash(row * 7 + 3, Math.round(x / tw) * 13) * 4),
      });
      solid.quad(
        [
          [x + gap / 2, y + gap / 2, -wall],
          [x + tw - gap / 2, y + gap / 2, -wall],
          [x + tw - gap / 2, y + th - gap / 2, -wall],
          [x + gap / 2, y + th - gap / 2, -wall],
        ],
        [0, 0, 1],
        [tile, tile, tile, tile],
      );
    }
  }
  // The window: a deep frame, a sill, four panes of light
  const frameWood = { top: p("windowFrame"), side: p("windowFrame") };
  const f = 1.4 * u;
  solid.box(wx0 - f, wy0 - f, -wall, wx0, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(wx1, wy0 - f, -wall, wx1 + f, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(wx0, wy1, -wall, wx1, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(
    wx0 - 3 * u,
    wy0 - 2 * u,
    -wall,
    wx1 + 3 * u,
    wy0,
    -wall + 5 * u,
    frameWood,
  );
  const mx = (wx0 + wx1) / 2;
  const my = (wy0 + wy1) / 2;
  solid.box(
    mx - 0.5 * u,
    wy0,
    -wall + 0.6 * u,
    mx + 0.5 * u,
    wy1,
    -wall + 1.4 * u,
    frameWood,
  );
  solid.box(
    wx0,
    my - 0.5 * u,
    -wall + 0.6 * u,
    wx1,
    my + 0.5 * u,
    -wall + 1.4 * u,
    frameWood,
  );
  const pane = p("windowPane", { lit: [1.25, 1.1, 0.3] });
  const paneHigh = p("windowPane", { lit: [1.45, 1.3, 0.38] });
  glow.quad(
    [
      [wx0, wy0, -wall + 0.2 * u],
      [wx1, wy0, -wall + 0.2 * u],
      [wx1, wy1, -wall + 0.2 * u],
      [wx0, wy1, -wall + 0.2 * u],
    ],
    [0, 0, 1],
    [pane, pane, paneHigh, paneHigh],
  );
  // Two shelves on the wall, high up, jars and plates on them
  const jars = [
    p("shelfJarIn", { pick: 0 }),
    p("shelfJarIn", { pick: 1 }),
    p("shelfJarIn", { pick: 2 }),
    p("shelfJarIn", { pick: 3 }),
  ];
  for (const [x0, x1, y] of withShelves
    ? ([
        [-150 * u, -60 * u, counter + 36 * u],
        [70 * u, 160 * u, counter + 40 * u],
        [-120 * u, -20 * u, counter + 64 * u],
        [20 * u, 120 * u, counter + 66 * u],
      ] as const)
    : []) {
    solid.box(x0, y - 1.6 * u, -wall, x1, y, -wall + 11 * u, {
      top: p("shelf"),
      side: p("shelfSide"),
    });
    for (let x = x0 + 6 * u; x < x1 - 6 * u; ) {
      const kind = rand();
      if (kind < 0.55) {
        const r = R(3, 4.2) * u;
        const h = R(8, 13) * u;
        const z = -wall + 5.5 * u;
        solid.prism(
          x + r,
          z,
          y,
          y + h * 0.75,
          r,
          12,
          k.pick(jars),
          p("shelfJar"),
        );
        solid.prism(
          x + r,
          z,
          y + h * 0.75,
          y + h,
          r,
          12,
          p("shelfJar"),
          p("shelfJar"),
        );
        solid.prism(
          x + r,
          z,
          y + h,
          y + h + 1.2 * u,
          r * 0.8,
          12,
          p("shelfSide"),
          p("shelfSide"),
        );
        x += 2 * r + R(1.2, 3) * u;
      } else if (kind < 0.8) {
        const r = R(5, 7) * u;
        const n = 3 + Math.floor(rand() * 5);
        solid.prism(
          x + r,
          -wall + 6 * u,
          y,
          y + n * 0.9 * u,
          r,
          16,
          p("plate"),
          p("plate"),
        );
        x += 2 * r + R(1.5, 3) * u;
      } else {
        const r = R(1.6, 2.2) * u;
        turned(
          solid,
          x + r,
          -wall + 5 * u,
          y,
          [
            [r, 12 * u],
            [r * 0.6, 1.4 * u],
            [r * 0.35, 4 * u],
          ],
          p("shelfJar"),
          k.pick(jars),
        );
        x += 2 * r + R(2, 4) * u;
      }
    }
  }
  return { board, counter, frame, rb, u, wall };
}

// ------------------------------------------------------------------ the town

/** A round palace dome in tiers on (x, z) from y, a small finial on top; returns its top. */
export function roundDome(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
  top: number,
  side: number,
  tiers = 6,
) {
  for (let t = 0; t < tiers; t++) {
    const a = t / tiers;
    const b = (t + 1) / tiers;
    const rr = Math.max(0.04, r * Math.sqrt(1 - a * a * 0.94));
    geo.prism(x, z, y + a * h, y + b * h, rr, 12, top, side);
  }
  geo.prism(x, z, y + h, y + h * 1.18, Math.max(0.03, r * 0.07), 6, top, side);
  return y + h * 1.18;
}

/** Where the town's houses look and glow. */
export interface TownLook {
  /** The island's rim, round its code and quiet zone (the theme's `rim`) */
  rim: number;
  /** How bright the lit windows are by day, at golden hour and at night */
  windows: readonly [number, number, number];
  /** The strings of lights, the lanterns and the lamps */
  lights: readonly [number, number, number];
  /**
   * Dressed for a festival: torans of marigolds and leaves over the doors,
   * garlands along the houses facing the square, paper lanterns hanging
   * from the balconies, clay lamps on the parapets and by the steps,
   * rangoli in the street before the doors, strings of lights across the
   * street, paper lanterns rising at night. Without it the town is plain,
   * its windows still lit.
   */
  festival?: boolean;
  /**
   * How far the town reaches, in spans of the code and its quiet zone
   * (2.4 when left out). Generate draws a lighter town for its squares
   * (components/scene/generated): fewer houses far off in the haze.
   */
  reach?: number;
}

/** A face of a house the angled view sees: its +x or +z side. */
type Face = "x" | "z";

/** A point on a face: `along` it (z on an x face, x on a z face), at height y. */
const onFace = (face: Face, at: number, along: number, y: number): V3 =>
  face === "z" ? [along, y, at] : [at, y, along];
const FACE_NORMAL: Record<Face, V3> = { x: [1, 0, 0], z: [0, 0, 1] };
/** A storey's height in the town */
const FLOOR = 1.05;

/** A rectangle flat on a face. */
function rectOn(
  geo: Geo,
  face: Face,
  at: number,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  paint: number,
) {
  quadToward(
    geo,
    [
      onFace(face, at, a0, y0),
      onFace(face, at, a1, y0),
      onFace(face, at, a1, y1),
      onFace(face, at, a0, y1),
    ],
    FACE_NORMAL[face],
    [paint, paint, paint, paint],
  );
}

/** An arched opening flat on a face: `w` wide, `h` tall to its crown. */
function archOn(
  geo: Geo,
  face: Face,
  at: number,
  along: number,
  y: number,
  w: number,
  h: number,
  paint: number,
) {
  const r = w / 2;
  const spring = y + h - r;
  const points: [number, number][] = [
    [along - r, y],
    [along + r, y],
    [along + r, spring],
  ];
  for (let i = 1; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    points.push([along + Math.cos(a) * r, spring + Math.sin(a) * r]);
  }
  points.push([along - r, spring]);
  const first = points[0] as [number, number];
  for (let i = 1; i + 1 < points.length; i++) {
    const b = points[i] as [number, number];
    const c = points[i + 1] as [number, number];
    triToward(
      geo,
      onFace(face, at, first[0], first[1]),
      onFace(face, at, b[0], b[1]),
      onFace(face, at, c[0], c[1]),
      FACE_NORMAL[face],
      [paint, paint, paint],
    );
  }
}

/**
 * Beads hung in a sagging line from `a` to `b` (a garland, a string of
 * lights). Against a wall facing `face`, each bead is only its front and
 * its top.
 */
function swag(
  geo: Geo,
  a: V3,
  b: V3,
  sag: number,
  step: number,
  size: number,
  paintAt: (i: number) => number,
  face?: Face,
) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(2, Math.round(len / step));
  const h = size / 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
    const z = a[2] + (b[2] - a[2]) * t;
    const paint = paintAt(i);
    if (!face) {
      geo.cbox(x, z, size, size, y - size, y, { top: paint, side: paint });
      continue;
    }
    const ids = [paint, paint, paint, paint] as const;
    const [ox, oz] = face === "x" ? [h, 0] : [0, h];
    const [ax, az] = face === "x" ? [0, h] : [h, 0];
    quadToward(
      geo,
      [
        [x + ox - ax, y - size, z + oz - az],
        [x + ox + ax, y - size, z + oz + az],
        [x + ox + ax, y, z + oz + az],
        [x + ox - ax, y, z + oz - az],
      ],
      FACE_NORMAL[face],
      ids,
    );
    quadToward(
      geo,
      [
        [x - ox - ax, y, z - oz - az],
        [x - ox + ax, y, z - oz + az],
        [x + ox + ax, y, z + oz + az],
        [x + ox - ax, y, z + oz - az],
      ],
      [0, 1, 0],
      ids,
    );
  }
}

/** A paper lantern hanging by its cord from y: a pointed star body, tassels below. */
function kandil(k: Kit, x: number, z: number, y: number, size: number) {
  const paint = k.p("kandil", { lit: [1.1, 1.5, 2.6] });
  const tip = k.p("marigold", { pick: 1, lit: [1, 1.4, 2.2] });
  k.solid.cbox(x, z, 0.03, 0.03, y - 0.25 * size, y, {
    top: k.p("windowDark"),
  });
  const top = y - 0.25 * size;
  const mid = top - 0.28 * size;
  const low = mid - 0.28 * size;
  const r = 0.2 * size;
  const ring = (a: number): V3 => [
    x + Math.cos(a) * r,
    mid,
    z + Math.sin(a) * r,
  ];
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 1) / 6) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const out: V3 = [Math.cos(am), 0.6, Math.sin(am)];
    triToward(k.glow, [x, top, z], ring(a0), ring(a1), out, [
      tip,
      paint,
      paint,
    ]);
    triToward(
      k.glow,
      ring(a0),
      ring(a1),
      [x, low, z],
      [out[0], -0.6, out[2]],
      [paint, paint, tip],
    );
  }
  for (const [dx, dz] of [
    [-0.06, 0],
    [0.06, 0],
    [0, 0.06],
  ] as const) {
    k.glow.cbox(
      x + dx * size,
      z + dz * size,
      0.025,
      0.025,
      low - 0.3 * size,
      low,
      { top: tip, side: tip },
    );
  }
}

/** A clay lamp on a ledge, its flame lit (dim by day). */
function diyaAt(k: Kit, x: number, z: number, y: number, look: TownLook) {
  k.solid.cbox(x, z, 0.12, 0.1, y, y + 0.05, {
    top: k.p("clay"),
    side: k.p("claySide"),
  });
  const flame = k.p("flame", { lit: [0.9, 1.6, look.lights[2] * 1.6] });
  const h = 0.12;
  const f = [flame, flame, flame, flame] as const;
  k.glow.quad(
    [
      [x - 0.03, y + 0.05, z],
      [x + 0.03, y + 0.05, z],
      [x, y + 0.05 + h, z],
      [x, y + 0.05 + h, z],
    ],
    [0, 0, 1],
    f,
  );
  k.glow.quad(
    [
      [x, y + 0.05, z - 0.03],
      [x, y + 0.05, z + 0.03],
      [x, y + 0.05 + h, z],
      [x, y + 0.05 + h, z],
    ],
    [1, 0, 0],
    f,
  );
}

/** A coloured rangoli on the street: rings of petals round a dot, flush with the ground. */
function streetRangoli(k: Kit, x: number, z: number, y: number, r: number) {
  const pick = Math.floor(k.rand() * 6);
  const colour = (i: number) => k.p("streetRangoli", { pick: (pick + i) % 6 });
  // Flat discs of powder, only their tops (they lie on the street)
  const disc = (
    cx: number,
    cz: number,
    rr: number,
    paint: number,
    yy: number,
    segments = 6,
  ) => {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      k.solid.tri(
        [cx + Math.cos(a1) * rr, yy, cz + Math.sin(a1) * rr],
        [cx + Math.cos(a0) * rr, yy, cz + Math.sin(a0) * rr],
        [cx, yy, cz],
        [paint, paint, paint],
      );
    }
  };
  disc(x, z, r, colour(5), y + 0.01, 12);
  disc(x, z, r * 0.3, colour(0), y + 0.025, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disc(
      x + Math.cos(a) * r * 0.55,
      z + Math.sin(a) * r * 0.55,
      r * 0.2,
      colour(i % 2 ? 1 : 2),
      y + 0.02,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    disc(
      x + Math.cos(a) * r * 0.88,
      z + Math.sin(a) * r * 0.88,
      r * 0.08,
      colour(3),
      y + 0.02,
      4,
    );
  }
}

/**
 * A neem tree on (x, z) from ground g: a crooked trunk and a broad crown
 * of deep green clumps (fewer and plainer when `far`). Palette keys:
 * `trunk`, `neemTop`, `neemSide`, `neemLow`.
 */
export function neem(
  k: Kit,
  x: number,
  z: number,
  g: number,
  size: number,
  far = false,
) {
  const trunk = { top: k.p("trunk"), side: k.p("trunk") };
  k.solid.cbox(x, z, 0.28 * size, 0.28 * size, g, g + 1.5 * size, trunk);
  k.solid.cbox(
    x + 0.2 * size,
    z - 0.1 * size,
    0.18 * size,
    0.18 * size,
    g + 1.2 * size,
    g + 2 * size,
    trunk,
  );
  const crown = {
    top: k.p("neemTop"),
    side: k.p("neemSide"),
    low: k.p("neemLow"),
  };
  const clumps = far ? 5 : 8;
  const shape = far
    ? { segments: 6, squash: 0.62, tiers: 3 }
    : { segments: 7, squash: 0.62, tiers: 4 };
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2 + k.R(-0.3, 0.3);
    const d = i === 0 ? 0 : k.R(0.7, 1.4) * size;
    ball(
      k.leaf,
      x + Math.cos(a) * d,
      g + k.R(2.3, 2.9) * size - d * 0.25,
      z + Math.sin(a) * d,
      k.R(0.75, 1.05) * size,
      crown,
      shape,
    );
  }
}

interface TownHouse {
  /** How much it carries: 2 near the square, 1 further, 0 far in the haze */
  detail: 0 | 1 | 2;
  /** The face its door is on */
  door: Face;
  floors: number;
  g: number;
  /** Between the square and the camera: kept low */
  low: boolean;
  /** In the ring round the square, facing it */
  ringZero: boolean;
  seed: number;
  wall: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** One house of the town, and what it carries for a festival. */
function townHouse(k: Kit, h: TownHouse, look: TownLook) {
  const { p, solid, glow } = k;
  const { x0, x1, z0, z1, g, floors, wall, detail, seed } = h;
  const festival = look.festival === true;
  const rnd = (n: number) => k.hash(Math.round(seed * 97) + n * 13, n * 7 + 3);
  const H = floors * FLOOR + 0.2;
  const terrace = p("terrace", { jit: 0.03 });
  const plinth = p("plinth");
  const coping = p("coping");
  // The plinth down into the hill, then the house
  solid.box(x0 - 0.06, g - 1.2, z0 - 0.06, x1 + 0.06, g + 0.2, z1 + 0.06, {
    top: plinth,
    side: plinth,
  });
  // Stepped: the top storey set back from the faces the view sees
  const stepped = detail > 0 && floors >= 2 && rnd(1) > 0.45;
  const lowH = stepped ? H - FLOOR : H;
  const bx = stepped ? x0 + (x1 - x0) * (0.4 + rnd(2) * 0.15) : x1;
  const bz = stepped ? z0 + (z1 - z0) * (0.4 + rnd(3) * 0.15) : z1;
  solid.box(x0, g + 0.2, z0, x1, g + lowH, z1, { top: terrace, side: wall });
  if (stepped) {
    solid.box(x0, g + lowH, z0, bx, g + H, bz, { top: terrace, side: wall });
  }
  const parapet = (
    ax0: number,
    az0: number,
    ax1: number,
    az1: number,
    y: number,
  ) => {
    const t = 0.1;
    const y1 = y + 0.26;
    const o = { top: coping, side: wall };
    solid.box(ax0, y, az0, ax1, y1, az0 + t, o);
    solid.box(ax0, y, az1 - t, ax1, y1, az1, o);
    solid.box(ax0, y, az0 + t, ax0 + t, y1, az1 - t, o);
    solid.box(ax1 - t, y, az0 + t, ax1, y1, az1 - t, o);
    return y1;
  };
  const topY = parapet(x0, z0, x1, z1, g + lowH);
  const upperY = stepped ? parapet(x0, z0, bx, bz, g + H) : topY;
  if (detail === 0) {
    // Far off: a window or two on the faces the view sees
    for (const face of ["x", "z"] as const) {
      const at = (face === "x" ? x1 : z1) + 0.01;
      const a0 = face === "x" ? z0 : x0;
      const a1 = face === "x" ? z1 : x1;
      const lit = rnd(face === "x" ? 4 : 5) < 0.5;
      rectOn(
        lit ? glow : solid,
        face,
        at,
        a0 + (a1 - a0) * 0.3,
        a0 + (a1 - a0) * 0.42,
        g + lowH - 0.75,
        g + lowH - 0.35,
        lit ? p("window", { lit: look.windows }) : p("windowDark"),
      );
    }
    return;
  }
  // A cornice at each floor
  const cornice = { top: coping, side: coping };
  const storeys = stepped ? floors - 1 : floors;
  for (let f = 1; f < storeys; f++) {
    const y = g + 0.2 + f * FLOOR - 0.04;
    solid.box(x0 - 0.05, y, z0 - 0.05, x1 + 0.05, y + 0.07, z1 + 0.05, cornice);
  }
  // Arched windows, some lit; the door and its steps on the street side
  const winLit = p("window", { lit: look.windows });
  const winDark = p("windowDark");
  for (const face of ["x", "z"] as const) {
    const at = (face === "x" ? x1 : z1) + 0.012;
    const a0 = face === "x" ? z0 : x0;
    const a1 = face === "x" ? z1 : x1;
    const span = a1 - a0;
    const count = Math.max(1, Math.floor(span / 0.85));
    const isDoor = face === h.door;
    const doorAt = a0 + span * (0.3 + rnd(6) * 0.4);
    for (let f = 0; f < storeys; f++) {
      const y = g + 0.2 + f * FLOOR + 0.32;
      for (let i = 0; i < count; i++) {
        const along = a0 + ((i + 0.5) * span) / count;
        if (f === 0 && isDoor && Math.abs(along - doorAt) < 0.5) continue;
        const on =
          k.hash(Math.round(along * 17 + f * 3), Math.round(seed * 31)) < 0.55;
        if (detail === 2) {
          rectOn(
            solid,
            face,
            at - 0.006,
            along - 0.15,
            along + 0.15,
            y - 0.06,
            y + 0.46,
            coping,
          );
        }
        archOn(
          on ? glow : solid,
          face,
          at,
          along,
          y,
          0.2,
          0.4,
          on ? winLit : winDark,
        );
      }
    }
    if (isDoor) {
      const dy = g + 0.2;
      rectOn(
        solid,
        face,
        at - 0.006,
        doorAt - 0.3,
        doorAt + 0.3,
        dy,
        dy + 0.78,
        coping,
      );
      archOn(solid, face, at, doorAt, dy, 0.42, 0.7, p("door"));
      // Two steps down to the street
      const out = face === "x" ? x1 : z1;
      for (const [d, y] of [
        [0.16, 0.13],
        [0.3, 0.06],
      ] as const) {
        const o = { top: plinth, side: plinth };
        if (face === "x") {
          solid.box(
            out,
            g - 0.2,
            doorAt - 0.34,
            out + d,
            g + y,
            doorAt + 0.34,
            o,
          );
        } else {
          solid.box(
            doorAt - 0.34,
            g - 0.2,
            out,
            doorAt + 0.34,
            g + y,
            out + d,
            o,
          );
        }
      }
      if (festival && (detail === 2 || h.ringZero)) {
        // A toran over the door: marigolds and mango leaves
        const ty = dy + 0.84;
        swag(
          solid,
          onFace(face, at + 0.04, doorAt - 0.34, ty),
          onFace(face, at + 0.04, doorAt + 0.34, ty),
          0.08,
          0.07,
          0.06,
          (i) => p("marigold", { pick: i % 2 }),
          face,
        );
        const leaf = p("mangoLeaf");
        for (let i = 0; i < 5; i++) {
          const al = doorAt - 0.24 + i * 0.12;
          triToward(
            solid,
            onFace(face, at + 0.05, al - 0.04, ty - 0.08),
            onFace(face, at + 0.05, al + 0.04, ty - 0.08),
            onFace(face, at + 0.05, al, ty - 0.22),
            FACE_NORMAL[face],
            [leaf, leaf, leaf],
          );
        }
        // A rangoli in the street before the door, a lamp each side of the steps
        const rx = face === "x" ? out + 0.95 : doorAt;
        const rz = face === "x" ? doorAt : out + 0.95;
        if (h.ringZero || rnd(7) > 0.5)
          streetRangoli(k, rx, rz, g + 0.01, 0.42);
        for (const s of [-0.42, 0.42]) {
          const lx = face === "x" ? out + 0.12 : doorAt + s;
          const lz = face === "x" ? doorAt + s : out + 0.12;
          diyaAt(k, lx, lz, g + 0.13, look);
        }
      }
    }
    // A balcony under a canopy on the first floor
    if (detail === 2 && storeys >= 2 && rnd(face === "x" ? 8 : 9) > 0.35) {
      const ba = a0 + span * (0.25 + rnd(10) * 0.5);
      const by = g + 0.2 + FLOOR + 0.12;
      const o = { top: coping, side: wall };
      const roof = { top: coping, side: coping };
      if (face === "x") {
        solid.box(x1, by, ba - 0.36, x1 + 0.3, by + 0.08, ba + 0.36, o);
        solid.box(x1, by + 0.08, ba - 0.36, x1 + 0.3, by + 0.3, ba - 0.3, o);
        solid.box(x1, by + 0.08, ba + 0.3, x1 + 0.3, by + 0.3, ba + 0.36, o);
        solid.box(
          x1 + 0.24,
          by + 0.08,
          ba - 0.3,
          x1 + 0.3,
          by + 0.22,
          ba + 0.3,
          o,
        );
        solid.box(
          x1,
          by + 0.66,
          ba - 0.46,
          x1 + 0.4,
          by + 0.72,
          ba + 0.46,
          roof,
        );
      } else {
        solid.box(ba - 0.36, by, z1, ba + 0.36, by + 0.08, z1 + 0.3, o);
        solid.box(ba - 0.36, by + 0.08, z1, ba - 0.3, by + 0.3, z1 + 0.3, o);
        solid.box(ba + 0.3, by + 0.08, z1, ba + 0.36, by + 0.3, z1 + 0.3, o);
        solid.box(
          ba - 0.3,
          by + 0.08,
          z1 + 0.24,
          ba + 0.3,
          by + 0.22,
          z1 + 0.3,
          o,
        );
        solid.box(
          ba - 0.46,
          by + 0.66,
          z1,
          ba + 0.46,
          by + 0.72,
          z1 + 0.4,
          roof,
        );
      }
      // A paper lantern hanging from the canopy
      if (festival && rnd(11) > 0.3) {
        const kx = face === "x" ? x1 + 0.34 : ba + 0.32;
        const kz = face === "x" ? ba + 0.32 : z1 + 0.34;
        kandil(k, kx, kz, by + 0.66, 0.9);
      }
    }
    // Facing the square: a marigold garland along the first floor
    if (festival && h.ringZero && storeys >= 2) {
      const y = g + 0.2 + FLOOR - 0.06;
      for (let a = a0 + 0.1; a + 0.9 < a1; a += 1) {
        swag(
          solid,
          onFace(face, at + 0.06, a, y),
          onFace(face, at + 0.06, a + 0.9, y),
          0.14,
          0.1,
          0.075,
          (i) => p("marigold", { pick: i % 2 }),
          face,
        );
      }
    }
  }
  // A low house facing the square: a garland along its parapet
  if (festival && h.ringZero && storeys < 2) {
    const marigold = (i: number) => p("marigold", { pick: i % 2 });
    for (let a = x0 + 0.1; a + 0.9 < x1; a += 1) {
      swag(
        solid,
        [a, topY - 0.08, z1 + 0.06],
        [a + 0.9, topY - 0.08, z1 + 0.06],
        0.14,
        0.1,
        0.075,
        marigold,
        "z",
      );
    }
    for (let a = z0 + 0.1; a + 0.9 < z1; a += 1) {
      swag(
        solid,
        [x1 + 0.06, topY - 0.08, a],
        [x1 + 0.06, topY - 0.08, a + 0.9],
        0.14,
        0.1,
        0.075,
        marigold,
        "x",
      );
    }
  }
  // Lamps along the parapet facing the view
  if (festival && (h.ringZero || (detail === 2 && rnd(12) > 0.6))) {
    for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.7) {
      diyaAt(k, x, z1 - 0.05, topY, look);
    }
    for (let z = z0 + 0.3; z < z1 - 0.1; z += 0.7) {
      diyaAt(k, x1 - 0.05, z, topY, look);
    }
  }
  // On the roof: a stair head, a water tank, now and then a domed pavilion
  const roofY = stepped ? g + H : g + lowH;
  const rx0 = x0 + 0.15;
  const rz0 = z0 + 0.15;
  const rx1 = stepped ? bx - 0.15 : x1 - 0.15;
  const rz1 = stepped ? bz - 0.15 : z1 - 0.15;
  if (rx1 - rx0 <= 1 || rz1 - rz0 <= 1) return;
  if (rnd(13) < 0.35) {
    solid.box(rx0, roofY, rz0, rx0 + 0.75, roofY + 0.85, rz0 + 0.9, {
      top: coping,
      side: wall,
    });
    rectOn(
      solid,
      "z",
      rz0 + 0.91,
      rx0 + 0.2,
      rx0 + 0.55,
      roofY,
      roofY + 0.62,
      p("door"),
    );
  }
  if (rnd(14) < 0.5) {
    const tx = rx1 - 0.4;
    const tz = rz0 + 0.45;
    // Round the square only pale tanks: faced, nothing dark at the frame's edge
    const pick = h.ringZero
      ? 1 + Math.floor(rnd(15) * 2)
      : Math.floor(rnd(15) * 3);
    const tank = p("tank", { pick });
    const tankSide = p("tank", { pick, k: 0.86 });
    solid.box(tx - 0.3, roofY, tz - 0.3, tx + 0.3, roofY + 0.12, tz + 0.3, {
      top: coping,
      side: wall,
    });
    solid.prism(tx, tz, roofY + 0.12, roofY + 0.6, 0.3, 10, tank, tankSide);
    solid.prism(tx, tz, roofY + 0.6, roofY + 0.66, 0.12, 8, tank, tank);
  }
  if (detail === 2 && !h.low && rnd(16) > 0.88) {
    const mx = (rx0 + rx1) / 2;
    const mz = (rz0 + rz1) / 2;
    const r = 0.5;
    const post = { top: wall, side: coping };
    for (const [px, pz] of [
      [mx - r, mz - r],
      [mx + r, mz - r],
      [mx - r, mz + r],
      [mx + r, mz + r],
    ] as const) {
      solid.cbox(px, pz, 0.1, 0.1, upperY - 0.26, upperY + 0.55, post);
    }
    solid.box(
      mx - r - 0.14,
      upperY + 0.55,
      mz - r - 0.14,
      mx + r + 0.14,
      upperY + 0.65,
      mz + r + 0.14,
      { top: coping, side: coping },
    );
    roundDome(
      solid,
      mx,
      mz,
      upperY + 0.65,
      0.6,
      0.55,
      p("townDome"),
      p("townDomeSide"),
    );
  }
}

/** Smooth wobble in [-1, 1] along a row of houses. */
function bend(seed: number, s: number) {
  return (
    0.6 * Math.sin(s * 0.13 + seed * 1.7) +
    0.4 * Math.sin(s * 0.29 + seed * 3.1)
  );
}

/**
 * An old town round the island's square, on the hill's ground: a street
 * round the square, then rings of houses with bending lanes between them,
 * the rings more crooked the further out. The houses differ in width and
 * height: limewashed, on plinths, with arched windows (some lit), a door
 * with steps, cornices, balconies under little canopies, flat roof
 * terraces behind parapets, some stepped back, stair heads and water
 * tanks, now and then a round-domed pavilion; neem trees in a few
 * courtyards. Low in front of the square, taller behind it, the town goes
 * on up the hill into the haze. With `look.festival` it is dressed for a
 * festival (see `TownLook`). Nothing of it reaches over the code: it all
 * stands past the square's rim.
 *
 * Palette keys (defaults in `ISLAND_PALETTE`): `street` and `lane` (lists),
 * `streetSide`, `townWalls` (a list), `terrace`, `coping`, `plinth`,
 * `window`, `windowDark`, `door`, `tank` (a list: dark, then pale),
 * `townDome`, `townDomeSide`, `trunk`, `neemTop`, `neemSide`, `neemLow`;
 * for the festival `marigold`, `mangoLeaf`, `kandil`, `bulbs` (lists),
 * `streetRangoli` (six), `clay`, `claySide`, `flame`.
 */
export function townSetting(k: Kit, look: TownLook) {
  const { p, solid, S } = k;
  const festival = look.festival === true;
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const toCamera = [Math.sin(yaw), Math.cos(yaw)] as const;
  const edge = k.HALF + look.rim;
  const street = 2.6;
  const first = edge + street;
  const reach = S * (look.reach ?? 2.4);
  // All round as far as a facing view's frame reaches (wide frames too); past it, only what the angle sees
  const allRound = k.HALF * 3 + 2;
  const ground = (x: number, z: number) => Math.min(6, k.groundAt(x, z));
  const ahead = (x: number, z: number) => x * toCamera[0] + z * toCamera[1];
  const streetPaint = (x: number, z: number, key: string) =>
    p(key, {
      pick: Math.floor(k.hash(Math.round(x * 3), Math.round(z * 5)) * 3),
      jit: 0.025,
    });
  // The ground in blocks of two lined up with the square's edge: the street
  // round the square in small cells, the lanes beyond in whole blocks. A
  // cell's side is drawn only where the ground beside it is lower or gone.
  const from = -edge - 2 * Math.ceil((reach - edge) / 2);
  const blockOf = (v: number) => from + 2 * Math.floor((v - from) / 2);
  /** How a block is drawn: not at all, in four cells (near), or whole */
  const inSquare = (x: number, z: number) =>
    Math.max(Math.abs(x), Math.abs(z)) < edge;
  const blockKind = (bx: number, bz: number) => {
    const cx = bx + 1;
    const cz = bz + 1;
    const out = Math.max(Math.abs(cx), Math.abs(cz));
    // Wholly the square's
    if (bx >= -edge && bx + 2 <= edge && bz >= -edge && bz + 2 <= edge) {
      return "none";
    }
    if (ahead(cx, cz) > 16 && out > allRound) return "none";
    if (Math.hypot(cx, cz) > reach) return "none";
    return out < first + 6 ? "near" : "whole";
  };
  /** The top of the ground drawn at a point, or null where none is */
  const topAt = (x: number, z: number) => {
    const bx = blockOf(x);
    const bz = blockOf(z);
    const kind = blockKind(bx, bz);
    if (kind === "none") return null;
    if (kind === "whole") return ground(bx + 1, bz + 1);
    const cx = Math.floor(x - from) + from + 0.5;
    const cz = Math.floor(z - from) + from + 0.5;
    return inSquare(cx, cz) ? null : ground(cx, cz);
  };
  const streetSide = p("streetSide");
  const cellAt = (x: number, z: number, cell: number) => {
    const g = ground(x + cell / 2, z + cell / 2);
    const out = Math.max(Math.abs(x + cell / 2), Math.abs(z + cell / 2));
    const top = streetPaint(x, z, out < first ? "street" : "lane");
    quadToward(
      solid,
      [
        [x, g, z],
        [x + cell, g, z],
        [x + cell, g, z + cell],
        [x, g, z + cell],
      ],
      [0, 1, 0],
      [top, top, top, top],
    );
    const sides: [V3, V3, V3][] = [
      [
        [x + cell, 0, z],
        [x + cell, 0, z + cell],
        [1, 0, 0],
      ],
      [
        [x, 0, z],
        [x, 0, z + cell],
        [-1, 0, 0],
      ],
      [
        [x, 0, z + cell],
        [x + cell, 0, z + cell],
        [0, 0, 1],
      ],
      [
        [x, 0, z],
        [x + cell, 0, z],
        [0, 0, -1],
      ],
    ];
    for (const [a, b, n] of sides) {
      // Beside each half of the side (a whole block has two small cells beside it)
      let lower = false;
      for (let i = 0; i < cell; i++) {
        const t = (i + 0.5) / cell;
        const px = a[0] + (b[0] - a[0]) * t + n[0] * 0.5;
        const pz = a[2] + (b[2] - a[2]) * t + n[2] * 0.5;
        const beside = topAt(px, pz);
        if (beside === null || beside < g - 1e-6) lower = true;
      }
      if (!lower) continue;
      quadToward(
        solid,
        [
          [a[0], g - 2, a[2]],
          [b[0], g - 2, b[2]],
          [b[0], g, b[2]],
          [a[0], g, a[2]],
        ],
        n,
        [streetSide, streetSide, streetSide, streetSide],
      );
    }
  };
  for (let bx = from; bx < -from; bx += 2) {
    for (let bz = from; bz < -from; bz += 2) {
      const kind = blockKind(bx, bz);
      if (kind === "whole") cellAt(bx, bz, 2);
      if (kind !== "near") continue;
      for (const [dx, dz] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        if (!inSquare(bx + dx + 0.5, bz + dz + 0.5))
          cellAt(bx + dx, bz + dz, 1);
      }
    }
  }
  // The rings of houses, their lanes bending more the further out
  const houses: TownHouse[] = [];
  const trees: [number, number, number][] = [];
  let a = first;
  for (let ring = 0; a < reach; ring++) {
    const depth = ring === 0 ? 3.4 : 3.2 + k.hash(ring, 5) * 1.2;
    const amp = Math.min(1.6, ring * 0.42);
    const detail: 0 | 1 | 2 = ring <= 1 ? 2 : ring <= 3 ? 1 : 0;
    for (const side of ["n", "s", "e", "w"] as const) {
      const alongX = side === "n" || side === "s";
      const sign = side === "s" || side === "e" ? 1 : -1;
      const lo = alongX ? -(a + depth + amp) : -(a - amp - 0.4);
      const hi = -lo;
      const code = side.charCodeAt(0);
      let s = lo;
      let inRow = 0;
      let gapAfter = 3 + Math.floor(k.hash(ring * 11 + 1, code) * 4);
      while (s < hi) {
        const seed = ring * 1000 + code * 37 + s * 3.1;
        const width = 2 + k.hash(Math.round(seed), 3) * 2.6;
        const s1 = Math.min(hi, s + width);
        if (s1 - s < 1.4) break;
        const mid = (s + s1) / 2;
        const inner = a + amp * bend(ring * 4 + code, mid);
        const d = depth * (0.82 + k.hash(Math.round(seed), 9) * 0.3);
        const p0 = sign > 0 ? inner : -(inner + d);
        const p1 = sign > 0 ? inner + d : -inner;
        const [x0, x1, z0, z1] = alongX ? [s, s1, p0, p1] : [p0, p1, s, s1];
        const cx = (x0 + x1) / 2;
        const cz = (z0 + z1) / 2;
        s = s1;
        inRow++;
        // A lane across the row now and then
        if (inRow >= gapAfter) {
          s += 1.1 + k.hash(Math.round(seed), 4) * 0.5;
          inRow = 0;
          gapAfter = 3 + Math.floor(k.hash(Math.round(seed), 6) * 4);
        }
        const forward = ahead(cx, cz);
        const lateral = Math.abs(cx * toCamera[1] - cz * toCamera[0]);
        // Past what any view's frame reaches: only what the angle sees behind the square
        const out = Math.max(Math.abs(cx), Math.abs(cz));
        if (out > allRound && (forward > 10 || lateral > reach * 0.8)) {
          continue;
        }
        if (Math.hypot(cx, cz) > reach) continue;
        // A courtyard with a neem tree now and then
        if (ring >= 1 && k.hash(Math.round(seed), 21) > 0.9) {
          trees.push([cx, cz, ring]);
          continue;
        }
        const low = forward > edge * 0.35;
        const r = k.hash(Math.round(seed), 7);
        const floors = low
          ? 1 + (ring >= 1 && r > 0.6 ? 1 : 0)
          : ring === 0
            ? 2 + (r > 0.5 ? 1 : 0)
            : 2 + Math.floor(r * 3);
        // The door on the face towards the square, else on the face the view sees
        const door: Face =
          !alongX && sign < 0
            ? "x"
            : alongX && sign < 0
              ? "z"
              : alongX
                ? "z"
                : "x";
        houses.push({
          x0,
          x1,
          z0,
          z1,
          g: ground(cx, cz),
          floors,
          wall: p("townWalls", {
            pick: Math.floor(k.hash(Math.round(seed), 8) * 997) % 6,
            jit: 0.03,
          }),
          detail,
          door,
          low,
          ringZero: ring === 0,
          seed: seed * 0.37,
        });
      }
    }
    a += depth + 1.4 + k.hash(ring, 12) * 0.5;
  }
  for (const h of houses) townHouse(k, h, look);
  for (const [x, z, ring] of trees) {
    const size = 0.9 + k.hash(Math.round(x), Math.round(z)) * 0.3;
    neem(k, x, z, ground(x, z), size, ring >= 3);
  }
  if (!festival) return;
  // Strings of lights across the street round the square, from the houses to posts at the square's edge
  const bulb = (i: number) => p("bulbs", { pick: i % 4, lit: look.lights });
  const post = { top: p("windowDark"), side: p("windowDark") };
  for (const h of houses) {
    if (!h.ringZero || h.low) continue;
    const H = (h.floors - 0.4) * FLOOR;
    const cx = (h.x0 + h.x1) / 2;
    const cz = (h.z0 + h.z1) / 2;
    const towardsX = Math.abs(cx) > Math.abs(cz);
    const sx = Math.sign(cx);
    const sz = Math.sign(cz);
    const from: V3 = towardsX
      ? [sx > 0 ? h.x0 : h.x1, h.g + H, cz]
      : [cx, h.g + H, sz > 0 ? h.z0 : h.z1];
    const px = towardsX ? sx * (edge + 0.35) : cx;
    const pz = towardsX ? cz : sz * (edge + 0.35);
    const pg = ground(px, pz);
    solid.cbox(px, pz, 0.08, 0.08, pg, pg + 1.9, post);
    swag(k.glow, from, [px, pg + 1.9, pz], 0.35, 0.2, 0.06, bulb);
    // A paper lantern hanging from the string's middle, seen by day too
    kandil(
      k,
      (from[0] + px) / 2,
      (from[2] + pz) / 2,
      (from[1] + pg + 1.9) / 2 - 0.35 - 0.04,
      1.1,
    );
  }
  // Paper lanterns rising at night
  townLanterns(k, edge);
}

/** Paper lanterns rising from the town's roofs at night, behind and round the square, never over the code. */
function townLanterns(k: Kit, edge: number) {
  const { R, rand, S } = k;
  const count = 60;
  const swarm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.42, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xff_ff_ff, fog: false }),
    count,
  );
  swarm.visible = false;
  swarm.frustumCulled = false;
  const colour = new THREE.Color();
  const yaw = 38 * DEG;
  const back = yaw + Math.PI;
  const list = Array.from({ length: count }, (_, i) => {
    colour.setHex(0xff_b1_5a).multiplyScalar(R(1.6, 2.4));
    swarm.setColorAt(i, colour);
    return {
      a: back + R(-1.3, 1.3),
      // Past the square's corners all round, so never over the code
      rad: Math.max(
        (k.HALF + 1.2) * Math.SQRT2 * 1.02,
        R(edge + 3, edge + S * 1.6),
      ),
      y0: R(2.5, 5),
      sp: R(0.2, 0.45),
      ph: rand() * 10,
    };
  });
  let night = false;
  k.onLight((light) => {
    night = light === "night";
    swarm.visible = night;
  });
  const m = new THREE.Matrix4();
  k.mover({
    object: swarm,
    update: (time) => {
      for (const [i, l] of list.entries()) {
        const y = l.y0 + ((time * l.sp + l.ph * 3) % (S * 0.8));
        const a = l.a + time * 0.01;
        swarm.setMatrixAt(
          i,
          m.makeTranslation(Math.sin(a) * l.rad, y, Math.cos(a) * l.rad),
        );
      }
      swarm.instanceMatrix.needsUpdate = true;
      swarm.visible = night;
    },
  });
}
