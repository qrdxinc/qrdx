import * as B from "../scenes/bengaluru";
import * as F from "../scenes/flowers";
import { flowersGarden } from "../scenes/flowers-garden";
import {
  type EyeSlot,
  type IslandSpec,
  type Kit,
  lamp,
  MARGIN,
  type Slot,
} from "../scenes/island-kit";
import { ball } from "../scenes/island-settings";
import type { PlanId } from "./world-vocab";

// Plans of Generate's own (world-vocab.ts PLANS): a second layout for a
// ground, so two gardens or two parks needn't share one. A plan keeps the
// ground's code, parts, timing and alignment, and changes what lays out
// round them: the corner squares (its own eye, drawn when no landmark
// stands in the middle), the walk round the code (the quiet zone) and the
// ground's edge past it (the apron). Built from the live scenes' pieces and
// colours; the live scenes draw as they did. The island kit's checks hold
// them as they hold the live scenes (tests/scene/generated-world.test.ts).

type PlanHooks = Partial<Pick<IslandSpec, "quiet" | "apron">>;

/** What a plan draws instead of its ground's own. */
export interface PlanDraw {
  hooks: PlanHooks;
}

/** One module at (r, c) as a slot, for the walks' and the edges' things. */
function cellAt(k: Kit, r: number, c: number, g: number): Slot {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  return {
    r,
    c,
    h: 1,
    w: 1,
    dark: false,
    area: 1,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
}

/** A flat top over a module (just above the ground), inside it as the kit asks of everything on a rectangle. */
function cover(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  id: number,
  i = MARGIN + 0.005,
) {
  k.solid.quad(
    [
      [x0 + i, y, z0 + i],
      [x0 + i, y, z1 - i],
      [x1 - i, y, z1 - i],
      [x1 - i, y, z0 + i],
    ],
    [0, 1, 0],
    [id, id, id, id],
  );
}

/** How far ahead of the middle a point is, towards the angled camera (the park's own edge keeps its front low the same way). */
const AHEAD = [
  Math.sin(38 * (Math.PI / 180)),
  Math.cos(38 * (Math.PI / 180)),
] as const;
const inFront = (k: Kit, x: number, z: number) =>
  x * AHEAD[0] + z * AHEAD[1] > k.HALF * 0.3;

// ---------------------------------------------------------------- the garden's parterre

/**
 * A parterre's corner square: a low clipped yew hedge on the ring, a yew
 * cone on each corner, the gravel court bare, and in the middle a tall yew
 * clipped in tiers on a round drum (from above the drum and the lowest
 * tier fill the core). Open and low where the walled garden's rooms are
 * walls; its tiers stand over the beds as the rooms' spirals do.
 */
export const parterreEye = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const tall = index === 0 ? 1.1 : 1;
  const yew = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const i = MARGIN + 0.06;
  const h = 0.46;
  // The ring: four runs, their court side just short of the court
  k.solid.box(x0 + i, g, z0 + i, x0 + 7 - i, g + h, z0 + 1 - i, yew);
  k.solid.box(x0 + i, g, z0 + 6 + i, x0 + 7 - i, g + h, z0 + 7 - i, yew);
  k.solid.box(x0 + i, g, z0 + 1 - i, x0 + 1 - i, g + h, z0 + 6 + i, yew);
  k.solid.box(x0 + 6 + i, g, z0 + 1 - i, x0 + 7 - i, g + h, z0 + 6 + i, yew);
  // A clipped cone on each corner of the ring
  for (const [tx, tz] of [
    [x0 + 0.5, z0 + 0.5],
    [x0 + 6.5, z0 + 0.5],
    [x0 + 0.5, z0 + 6.5],
    [x0 + 6.5, z0 + 6.5],
  ] as const) {
    const tiers = 5;
    const top = 1.5 * tall;
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers;
      k.solid.prism(
        tx,
        tz,
        g + h + top * u,
        g + h + top * (u + 1 / tiers),
        0.4 * (1 - u) + 0.05,
        8,
        yew.top,
        yew.side,
        yew.low,
      );
    }
  }
  // The tiered yew: a drum, a short stem between tiers that narrow upwards, a ball on top
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  const stem = { top: k.p("earth"), side: k.p("earth") };
  k.solid.prism(cx, cz, g, g + 0.5, 1.42, 14, yew.top, yew.side, yew.low);
  k.solid.prism(cx, cz, g + 0.5, g + 0.58, 1.3, 14, yew.top, yew.side);
  const tiers: [number, number, number][] = [
    [0.95, 1.75, 1.3],
    [2.2, 2.9, 1.0],
    [3.3, 3.9, 0.74],
    [4.25, 4.7, 0.48],
  ];
  k.solid.cbox(cx, cz, 0.2, 0.2, g + 0.58, g + 4.8 * tall, stem);
  for (const [y0, y1, r] of tiers) {
    const a = g + y0 * tall;
    const b = g + y1 * tall;
    const m = (b - a) * 0.22;
    // Rounded: a narrower step under and over the full disc
    k.solid.prism(cx, cz, a, a + m, r * 0.86, 14, yew.top, yew.side, yew.low);
    k.solid.prism(cx, cz, a + m, b - m, r, 14, yew.top, yew.side, yew.low);
    k.solid.prism(cx, cz, b - m, b, r * 0.86, 14, yew.top, yew.side, yew.low);
  }
  ball(k.solid, cx, g + 5.05 * tall, cz, 0.3 * tall, yew, {
    segments: 8,
    tiers: 5,
  });
};

/**
 * The parterre's walk round the code: raked gravel the colour of the code's
 * own, a pebble here and there; along its outer edge, in a slow rhythm,
 * pale stone urns of white flowers, a stone ball on a plinth at each corner.
 */
export const gravelWalk = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const { N, Q } = k;
  cover(k, x0, z0, x0 + 1, z0 + 1, g + 0.004, k.p("path", { lit: F.NIGHT }));
  const stone = {
    top: k.p("paleStone", { lit: F.NIGHT }),
    side: k.p("paleStoneSide"),
  };
  if (k.hash(r * 3 + 1, c * 7 + 2) < 0.5) {
    k.solid.cbox(
      x0 + k.R(0.2, 0.8),
      z0 + k.R(0.2, 0.8),
      0.1,
      0.08,
      g,
      g + 0.015,
      stone,
    );
  }
  const ring = Math.max(-1 - r, r - N, -1 - c, c - N);
  if (ring !== Q - 1) return;
  const x = x0 + 0.5;
  const z = z0 + 0.5;
  const northSouth = r < 0 || r >= N;
  const eastWest = c < 0 || c >= N;
  if (northSouth && eastWest) {
    k.solid.cbox(x, z, 0.62, 0.62, g, g + 0.36, stone);
    ball(
      k.solid,
      x,
      g + 0.62,
      z,
      0.26,
      { top: stone.top, side: stone.top, low: stone.side },
      { segments: 9, tiers: 5 },
    );
    return;
  }
  const along = northSouth ? c : r;
  if ((((along + 1) % 3) + 3) % 3 !== 0) return;
  // An urn: a foot, a bowl and a lip, white flowers brimming over
  k.solid.prism(x, z, g, g + 0.1, 0.16, 10, stone.top, stone.side);
  k.solid.prism(x, z, g + 0.1, g + 0.18, 0.08, 10, stone.top, stone.side);
  k.solid.prism(x, z, g + 0.18, g + 0.38, 0.24, 10, stone.top, stone.side);
  k.solid.prism(x, z, g + 0.38, g + 0.42, 0.28, 10, stone.top, stone.side);
  ball(
    k.leaf,
    x,
    g + 0.44,
    z,
    0.26,
    {
      top: k.p("breathTop", { lit: F.NIGHT }),
      side: k.p("breathSide"),
      low: k.p("breathLow"),
    },
    { segments: 8, squash: 0.7, tiers: 3 },
  );
};

/** How far out a garden rim cell is: 0 next to the walk. */
const gardenRing = (k: Kit, r: number, c: number) =>
  Math.max(-k.Q - 1 - r, r - (k.N + k.Q), -k.Q - 1 - c, c - (k.N + k.Q));

/**
 * The parterre's edge past the walk: the walled garden's box edging with a
 * clipped yew cone at every other module (low in front, so the view reaches
 * the code), then gravel where the lawn was, a tall clipped yew hedge on it
 * behind and at the sides, then the border as it stands in the walled garden.
 */
export const parterreEdge = (k: Kit, r: number, c: number, g: number) => {
  const rim = F.theme.rim;
  const ring = gardenRing(k, r, c);
  const { N, Q } = k;
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const gatePath = r >= N + Q && Math.abs(x0 + 0.5) < 1;
  if (gatePath || ring >= 2) {
    flowersGarden.apron(k, r, c, g, rim);
    return;
  }
  if (ring === 1) {
    cover(
      k,
      x0,
      z0,
      x0 + 1,
      z0 + 1,
      g + 0.004,
      k.p("path", { lit: F.NIGHT }),
      0,
    );
    // Behind and at the sides a tall clipped yew hedge encloses the
    // parterre, a yew ball on it every third module; in front, gravel only
    if (inFront(k, x0 + 0.5, z0 + 0.5)) return;
    const yew = {
      top: k.p("yewTop"),
      side: k.p("yewSide"),
      low: k.p("yewLow"),
    };
    const northSouth = r < -Q || r >= N + Q;
    const eastWest = c < -Q || c >= N + Q;
    const d = 0.36;
    const [a0, b0, a1, b1] =
      northSouth && eastWest
        ? [0.14, 0.14, 0.86, 0.86]
        : northSouth
          ? [0, 0.5 - d, 1, 0.5 + d]
          : [0.5 - d, 0, 0.5 + d, 1];
    k.solid.box(x0 + a0, g, z0 + b0, x0 + a1, g + 1.5, z0 + b1, yew);
    const along = northSouth ? c : r;
    if ((northSouth && eastWest) || ((along % 3) + 3) % 3 === 0) {
      ball(k.solid, x0 + 0.5, g + 1.78, z0 + 0.5, 0.3, yew, {
        segments: 8,
        tiers: 5,
      });
    }
    return;
  }
  flowersGarden.apron(k, r, c, g, rim);
  const northSouth = r < -Q || r >= N + Q;
  const eastWest = c < -Q || c >= N + Q;
  const along = northSouth ? c : r;
  if (!(northSouth && eastWest) && ((along % 2) + 2) % 2 !== 0) return;
  // The cone on the cell's outer half, clear of the box strip on its walk side
  const x = x0 + (c < -Q ? 0.28 : c >= N + Q ? 0.72 : 0.5);
  const z = z0 + (r < -Q ? 0.28 : r >= N + Q ? 0.72 : 0.5);
  const yew = { top: k.p("yewTop"), side: k.p("yewSide"), low: k.p("yewLow") };
  const top = inFront(k, x, z) ? 0.7 : 1.35;
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers;
    k.solid.prism(
      x,
      z,
      g + top * u,
      g + top * (u + 1 / tiers),
      0.27 * (1 - u) + 0.04,
      8,
      yew.top,
      yew.side,
      yew.low,
    );
  }
};

// ---------------------------------------------------------------- the park's lake

/**
 * An ashoka ring: a low clipped hedge on the ring, a clipped shrub on each
 * corner, the pale granite court bare (the park's own), and in the middle a
 * tall ashoka tree: a narrow column of drooping leaves on a short trunk, as
 * they stand in a city's parks (from above its widest tier fills the core).
 */
export const ashokaEye = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const tall = index === 0 ? 1.1 : 1;
  const hedge = {
    top: k.p("hedgeTop", { lit: B.NIGHT_DIM }),
    side: k.p("hedgeSide"),
    low: k.p("hedgeSide"),
  };
  const i = MARGIN + 0.06;
  const h = 0.5;
  k.leaf.box(x0 + i, g, z0 + i, x0 + 7 - i, g + h, z0 + 1 - i, hedge);
  k.leaf.box(x0 + i, g, z0 + 6 + i, x0 + 7 - i, g + h, z0 + 7 - i, hedge);
  k.leaf.box(x0 + i, g, z0 + 1 - i, x0 + 1 - i, g + h, z0 + 6 + i, hedge);
  k.leaf.box(x0 + 6 + i, g, z0 + 1 - i, x0 + 7 - i, g + h, z0 + 6 + i, hedge);
  for (const [tx, tz] of [
    [x0 + 0.5, z0 + 0.5],
    [x0 + 6.5, z0 + 0.5],
    [x0 + 0.5, z0 + 6.5],
    [x0 + 6.5, z0 + 6.5],
  ] as const) {
    ball(k.leaf, tx, g + h + 0.26, tz, 0.4, hedge, {
      segments: 8,
      squash: 0.8,
      tiers: 4,
    });
  }
  B.whiteCourt(k, eye);
  // The ashoka: a short trunk, then tiers of leaves narrowing to a point
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  k.solid.cbox(cx, cz, 0.22, 0.22, g, g + 0.5, {
    top: k.p("trunk"),
    side: k.p("trunk"),
  });
  const leaves = {
    top: k.p("rainTop", { lit: B.NIGHT_DIM }),
    side: k.p("rainSide"),
    low: k.p("rainLow"),
  };
  const T = 14;
  const H = 4.9 * tall;
  const y0 = g + 0.35;
  for (let t = 0; t < T; t++) {
    const u = t / T;
    // Drooping: each tier flares a little at its foot
    const r = 1.38 * (1 - u) ** 0.85 + 0.12;
    const a = y0 + H * u;
    const b = y0 + H * (u + 1 / T);
    k.leaf.prism(
      cx,
      cz,
      a,
      a + (b - a) * 0.4,
      r,
      10,
      leaves.top,
      leaves.side,
      leaves.low,
    );
    k.leaf.prism(
      cx,
      cz,
      a + (b - a) * 0.4,
      b + 0.02,
      r * 0.84,
      10,
      leaves.top,
      leaves.side,
      leaves.low,
    );
  }
  ball(k.leaf, cx, y0 + H + 0.12, cz, 0.16, leaves, { segments: 7, tiers: 4 });
};

/**
 * The lake park's walk round the code: the park's granite flags, a white
 * railing along its outer edge over the water, lamps and benches in a slow
 * rhythm; no trees on it, so the lake shows.
 */
export const lakesideWalk = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const q = Math.max(-r, r - N + 1, -c, c - N + 1);
  const across = r < 0 || r >= N;
  const t = across ? c : r;
  const corner = across && (c < 0 || c >= N);
  const m = cellAt(k, r, c, g);
  B.paving(k, m, q === 1 || q === Q ? (across ? "x" : "z") : null);
  const every = (n: number, at: number) => ((t % n) + n) % n === at;
  if (q === Q) {
    // The railing: white posts and a rail on the cell's water side
    const rail = {
      top: k.p("paleStone", { lit: B.NIGHT_LIFT }),
      side: k.p("paleStoneSide"),
    };
    const w = 0.05;
    const e = MARGIN + 0.01;
    const edges: [number, number, number, number][] = [];
    if (r === -Q)
      edges.push([m.x0 + e, m.z0 + 0.06, m.x1 - e, m.z0 + 0.06 + w]);
    if (r === N + Q - 1) {
      edges.push([m.x0 + e, m.z1 - 0.06 - w, m.x1 - e, m.z1 - 0.06]);
    }
    if (c === -Q)
      edges.push([m.x0 + 0.06, m.z0 + e, m.x0 + 0.06 + w, m.z1 - e]);
    if (c === N + Q - 1) {
      edges.push([m.x1 - 0.06 - w, m.z0 + e, m.x1 - 0.06, m.z1 - e]);
    }
    for (const [a0, b0, a1, b1] of edges) {
      k.solid.box(a0, g + 0.42, b0, a1, g + 0.47, b1, rail);
      const alongX = a1 - a0 > b1 - b0;
      for (const s of [0.25, 0.75]) {
        const px = alongX ? a0 + (a1 - a0) * s : (a0 + a1) / 2;
        const pz = alongX ? (b0 + b1) / 2 : b0 + (b1 - b0) * s;
        k.solid.cbox(px, pz, 0.05, 0.05, g, g + 0.42, rail);
      }
    }
    return;
  }
  if (!corner && q === Q - 1 && every(5, 2)) {
    lamp(k, m);
    return;
  }
  if (!corner && q === 1 && every(4, 1) && k.hash(r, c) > 0.3) B.bench(k, m);
};

/**
 * The lake round the park: past the walk, still dark water with lily pads
 * and now and then a white rowing boat, to a granite kerb; then the park's
 * own edge at the road (its rain trees behind, low in front).
 */
export const lakeEdge = (k: Kit, r: number, c: number, g: number) => {
  const { N, Q } = k;
  const rim = B.theme.rim;
  const out = Math.max(-Q - r, r - (N + Q - 1), -Q - c, c - (N + Q - 1));
  if (out >= rim) {
    B.parkEdge(k, r, c, g);
    return;
  }
  const m = cellAt(k, r, c, g);
  // Past the code nothing is held to a rectangle: the water runs on unbroken
  cover(k, m.x0, m.z0, m.x1, m.z1, g + 0.01, k.p("lakeWater"), 0);
  const h = k.hash(r * 17 + 3, c * 23 + 5);
  if (h > 0.4 && h < 0.62) {
    // A ruffle of wind on the water
    const ripple = k.p("lakeRipple");
    k.solid.cbox(
      m.x0 + k.R(0.25, 0.75),
      m.z0 + k.R(0.25, 0.75),
      k.R(0.3, 0.5),
      0.04,
      g + 0.011,
      g + 0.013,
      { top: ripple, side: ripple },
    );
  }
  if (out === rim - 1) {
    // The kerb on the lake's far side
    const kerb = { top: k.p("paleStone"), side: k.p("paleStoneSide") };
    if (r < -Q) k.solid.box(m.x0, g, m.z0, m.x1, g + 0.12, m.z0 + 0.12, kerb);
    if (r > N + Q - 1)
      k.solid.box(m.x0, g, m.z1 - 0.12, m.x1, g + 0.12, m.z1, kerb);
    if (c < -Q) k.solid.box(m.x0, g, m.z0, m.x0 + 0.12, g + 0.12, m.z1, kerb);
    if (c > N + Q - 1)
      k.solid.box(m.x1 - 0.12, g, m.z0, m.x1, g + 0.12, m.z1, kerb);
  }
  if (h > 0.74) {
    const lily = k.p("lily", { lit: B.NIGHT_DIM });
    for (let j = 0; j < 3; j++) {
      k.solid.prism(
        m.x0 + k.R(0.2, 0.8),
        m.z0 + k.R(0.25, 0.75),
        g + 0.01,
        g + 0.025,
        k.R(0.1, 0.17),
        6,
        lily,
        lily,
      );
    }
    return;
  }
  if (h < 0.09) {
    // A rowing boat: a white hull with a red stripe, its inside wood
    const alongX = r < -Q || r > N + Q - 1;
    const hull = {
      top: k.p("paleStone"),
      side: k.p("boatStripe"),
      low: k.p("paleStoneSide"),
    };
    const wood = { top: k.p("trunk"), side: k.p("trunk") };
    const cx = m.x0 + 0.5;
    const cz = m.z0 + 0.5;
    const [lx, lz] = alongX ? [0.42, 0.17] : [0.17, 0.42];
    k.solid.box(cx - lx, g + 0.01, cz - lz, cx + lx, g + 0.13, cz + lz, hull);
    k.solid.box(
      cx - lx * 0.8,
      g + 0.13,
      cz - lz * 0.7,
      cx + lx * 0.8,
      g + 0.131,
      cz + lz * 0.7,
      wood,
    );
  }
};

/** Every plan of Generate's own that draws something of its own (the live scenes' own plans draw as they do). */
export const PLAN_DRAWS: Partial<Record<PlanId, PlanDraw>> = {
  parterre: { hooks: { quiet: gravelWalk, apron: parterreEdge } },
  lake: { hooks: { quiet: lakesideWalk, apron: lakeEdge } },
};
