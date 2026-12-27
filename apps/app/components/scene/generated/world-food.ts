import { ISLAND_VIEW } from "../island-sky";
import * as C from "../scenes/cake";
import {
  BOARD,
  cakeBoard,
  cakeParty,
  cakeRim,
  cakeSides,
  fork,
  lemonade,
  plate,
  strawberry,
} from "../scenes/cake-party";
import * as T from "../scenes/chai";
import {
  chaiStall,
  chaiSteam,
  offTray,
  type Tray,
  trayEdge,
  traySide,
} from "../scenes/chai-stall";
import type {
  Geo,
  IslandPalette,
  IslandTheme,
  Kit,
} from "../scenes/island-kit";
import {
  counterSetting,
  quadToward,
  viewFrame,
  woodBoard,
} from "../scenes/island-settings";
import * as P from "../scenes/pizza";
import { lathe, orb, pizzaKitchen } from "../scenes/pizza-kitchen";
import type { SceneSpec } from "./spec";
import { ripeSlice } from "./world-own";
import { guestKit } from "./world-parts";
import type { GroundId, ShapeId, SurroundId } from "./world-vocab";

// The food grounds in rooms (world-vocab.ts SURROUNDS of kind food): each
// food's body round its code (a pizza's crust and toppings, a cake's edge
// and sides, a tray's enamel) and its stand (a wooden board, a cake board,
// the tray's own side), then the room round it. The live scenes' rooms
// (pizza-kitchen.ts, cake-party.ts, chai-stall.ts) take any food's stand
// through options that default to their own; Generate's own rooms (a
// picnic on the grass, a wedding table) are built here from their pieces.
// A room draws with its home ground's colours (guestKit), and the keys of
// its own (ROOM_KEYS) under its id.

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

type V3 = readonly [number, number, number];

export const FOOD_GROUNDS = ["dish", "cake", "tray"] as const;
export type FoodGround = (typeof FOOD_GROUNDS)[number];

export function isFood(ground: GroundId): ground is FoodGround {
  return (FOOD_GROUNDS as readonly GroundId[]).includes(ground);
}

/** What a food stands on, for a room to stand round it. */
export interface Stand {
  /** Its footprint on the table, in the island's frame: a room keeps its things off it */
  print: Tray;
  /** How far the table's top lies under the island's foot */
  lift: number;
  /** The kitchen's size round it (pizza-kitchen.ts: its things are placed in radius / 23) */
  kitchen: number;
  /** The party's size round it (cake-party.ts: its things are placed in edge / 21.5) */
  party: number;
  /** The stand itself, from the table up to the island's foot */
  draw: (k: Kit) => void;
  /** The live scene's own food on its own stand: its room draws as the live scene does */
  own?: boolean;
}

interface FoodBody {
  /** The food round its code: its edge, its sides, what lies on it past the code */
  body: (k: Kit, spec: SceneSpec) => void;
  stand: (k: Kit) => Stand;
  /** What it changes in its ground's island (a round shape, a lower foot) */
  theme?: Partial<IslandTheme>;
}

/** The pizza's own radius (pizza.ts kitchen): the island's round edge at its widest. */
const pizzaRadius = (k: Kit) => k.HALF * Math.SQRT2 + P.theme.rim * 0.55 + 0.9;

/** The toppings round a pizza's code: the spec's own, its weights, cheese bubbles between. */
const ROUND: Record<string, Omit<P.RoundFood, "weight">> = {
  pepperoni: { name: "pepperoni", size: [0.85, 1.2] },
  "black-olives": { name: "olives", size: [0.8, 0.8] },
  "basil-leaves": { name: "basil", size: [0.75, 1.05] },
  mushrooms: { name: "mushroom", size: [0.55, 0.75] },
  "red-onion": { name: "onion", size: [0.5, 0.7] },
  "onion-rings": { name: "onion", size: [0.5, 0.7] },
  "green-peppers": { name: "pepper", size: [0.5, 0.7] },
  "yellow-peppers": { name: "pepper", size: [0.5, 0.7] },
  sausage: { name: "sausage", size: [0.7, 0.7] },
  "charred-crust": { name: "burnt", size: [0.28, 0.4] },
  "tomato-slices": { name: "tomato", size: [0.8, 1.05], draw: ripeSlice },
};

function roundFoods(spec: SceneSpec): P.RoundFood[] {
  const byName = new Map<string, P.RoundFood>();
  for (const { part, weight } of [...spec.dark, ...spec.light]) {
    const food = ROUND[part];
    if (!food) continue;
    const known = byName.get(food.name);
    byName.set(food.name, {
      ...food,
      weight: (known?.weight ?? 0) + weight,
    });
  }
  const foods = [...byName.values()];
  const total = foods.reduce((sum, f) => sum + f.weight, 0) || 1;
  // Cheese bubbles between, a browned one now and then: a fifth of the round
  foods.push({ name: "bubble", size: [0.25, 0.4], weight: total * 0.18 });
  if (!byName.has("burnt")) {
    foods.push({ name: "burnt", size: [0.28, 0.4], weight: total * 0.06 });
  }
  return foods;
}

export const FOOD_BODIES: Record<FoodGround, FoodBody> = {
  dish: {
    body: (k, spec) => {
      P.sheetOf(k).draw();
      P.pizzaRound(k, roundFoods(spec));
      P.steam(k, P.crustRing(k));
    },
    stand: (k) => {
      const radius = pizzaRadius(k);
      const u = radius / 23;
      const rb = radius + 1.8 * u;
      return {
        own: true,
        print: { corner: rb, floor: rb, outside: rb, top: 0 },
        lift: 2 * u,
        kitchen: radius,
        party: (21.5 * rb) / 29,
        draw: (gk) =>
          woodBoard(
            gk,
            viewFrame(gk),
            -gk.foot,
            -gk.foot - 2 * u,
            rb,
            u,
            false,
          ),
      };
    },
  },
  cake: {
    body: (k) => {
      const frosting = C.frostingOf(k);
      frosting.draw();
      const edge = k.HALF + C.theme.rim;
      cakeRim(k, edge, frosting.at);
      cakeSides(k, edge, C.HEIGHT);
    },
    stand: (k) => {
      const edge = k.HALF + C.theme.rim;
      const u = edge / 21.5;
      const h = edge + BOARD.reach * u;
      const lift = BOARD.thick * u;
      return {
        own: true,
        print: { corner: 0.6, floor: h, outside: h, top: 0 },
        lift,
        kitchen: (23 * h * Math.SQRT2) / 30,
        party: edge,
        draw: (gk) =>
          cakeBoard(gk, { board: -gk.foot, counter: -gk.foot - lift, u }, edge),
      };
    },
  },
  tray: {
    body: (k) => T.bedOf(k).draw(),
    stand: (k) => {
      const tray = trayEdge(k);
      return {
        own: true,
        print: tray,
        lift: 0,
        kitchen: (23 * tray.outside * Math.SQRT2) / 30,
        party: (21.5 * tray.outside) / 24.7,
        draw: (gk) => traySide(gk, tray),
      };
    },
  },
};

// ---------------------------------------------------------------- shapes

/** A kit whose paint keys are read as others: a piece drawn in another's colours. */
function renamed(k: Kit, keys: Readonly<Record<string, string>>): Kit {
  const p: Kit["p"] = (key, options) => k.p(keys[key] ?? key, options);
  return new Proxy(k, {
    get: (target, prop, receiver) =>
      prop === "p" ? p : Reflect.get(target, prop, receiver),
  });
}

/** How far a pizza's crust reaches on this island (pizza.ts crustRing: past every cell's corner). */
function ringOutside(k: Kit) {
  const inside = P.crustInside(k);
  let far = inside + 1;
  for (let r = -k.Q - 12; r < k.N + k.Q + 12; r++) {
    for (let c = -k.Q - 12; c < k.N + k.Q + 12; c++) {
      if (!k.inIsland(r, c)) continue;
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      for (const [x, z] of [
        [x0, z0],
        [x0 + 1, z0],
        [x0, z0 + 1],
        [x0 + 1, z0 + 1],
      ] as const) {
        far = Math.max(far, Math.hypot(x, z));
      }
    }
  }
  return Math.max(far + 0.3, inside + 2.4);
}

/** A soft waver round a side, -1 to 1 (cake-party.ts cakeSides' own). */
const waver = (seed: number, t: number) =>
  0.6 * Math.sin(t * 0.55 + seed * 2.3) + 0.4 * Math.sin(t * 1.37 + seed * 5.1);

/**
 * A round cake's side down to its board, the square cake's layers
 * (cake-party.ts cakeSides) bent round: ganache, cream, sponge, cream and
 * jam, sponge, their lines wavering a little, the cream and the jam proud.
 * All of it is past the quiet zone.
 */
function roundSides(k: Kit, radius: number, height: number) {
  const ganache = k.p("choc", { pick: 0 });
  const frost = k.p("frostSide");
  const spongeIds = [0, 1, 2].map((i) => k.p("sponge", { pick: i }));
  const filling = k.p("filling");
  const jam = k.p("jam");
  const jamSide = k.p("jamSide");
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
  const total = height + 0.05;
  const lineAt = (b: number, t: number) => {
    if (b < 0) return 0.05;
    const [, share, wave] = bands[b] as (typeof bands)[number];
    if (share >= 1) return -height;
    return 0.05 - share * total + wave * waver(b, t);
  };
  const n = Math.ceil((TAU * radius) / 0.7);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU;
    const a1 = ((i + 1) / n) * TAU;
    const am = (a0 + a1) / 2;
    const t0 = a0 * radius;
    const t1 = a1 * radius;
    const at = (a: number, y: number, d: number): V3 => [
      Math.cos(a) * d,
      y,
      Math.sin(a) * d,
    ];
    const normal: V3 = [Math.cos(am), 0, Math.sin(am)];
    for (const [b, [kind, , , proud]] of bands.entries()) {
      const top0 = lineAt(b - 1, t0);
      const top1 = lineAt(b - 1, t1);
      const low0 = lineAt(b, t0);
      const low1 = lineAt(b, t1);
      const d = radius + proud;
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
        [at(a0, low0, d), at(a1, low1, d), at(a1, top1, d), at(a0, top0, d)],
        normal,
        [paint, paint, paint, paint],
      );
      if (proud > 0.05) {
        const lip = kind === "jam" ? jamSide : paint;
        for (const [y0, y1, facing] of [
          [top0, top1, [0, 1, 0]],
          [low0, low1, [0, -1, 0]],
        ] as const) {
          quadToward(
            k.solid,
            [
              at(a0, y0, radius),
              at(a1, y1, radius),
              at(a1, y1, d),
              at(a0, y0, d),
            ],
            facing,
            [lip, lip, lip, lip],
          );
        }
      }
    }
  }
}

/** A round cake board: a drum in the cake's foil, a ribbon round its edge. */
function roundBoard(
  k: Kit,
  board: number,
  counter: number,
  rb: number,
  u: number,
) {
  k.solid.prism(
    0,
    0,
    counter,
    board,
    rb,
    64,
    k.p("cakeBoard", { pick: 0 }),
    k.p("cakeBoardSide"),
  );
  const ribbon = k.p("cakeBoardRibbon");
  k.solid.prism(
    0,
    0,
    counter + 0.35 * u,
    board - 0.35 * u,
    rb + 0.06 * u,
    64,
    ribbon,
    ribbon,
  );
}

/** A round food's stand: its round board, sized as the pizza's. */
function roundStand(k: Kit): Stand {
  const radius = ringOutside(k);
  const u = radius / 23;
  const rb = radius + 1.8 * u;
  const lift = BOARD.thick * u;
  return {
    print: { corner: rb, floor: rb, outside: rb, top: 0 },
    lift,
    kitchen: radius,
    party: (21.5 * rb) / 29,
    draw: (gk) => roundBoard(gk, -gk.foot, -gk.foot - lift, rb, u),
  };
}

/** A round cake's piped border: the pizza's crust ring in the cake's cream. */
const ICED: Readonly<Record<string, string>> = {
  crustLip: "frost",
  crustGold: "frost",
  crustBrown: "frostSide",
  crustFoot: "frostSide",
  char: "frost",
};

/** How deep a tart's pastry case is, under its filling. */
const TART_FOOT = 2.4;

/**
 * Shapes of Generate's own (world-vocab.ts SHAPES), on the cake's island
 * made round: its frosting over the round top, and round it a round cake's
 * piped border and layered sides, or a tart's golden pastry case (the
 * pizza's crust ring in the tart's pastry, OWN_KEYS), on a round board.
 */
export const SHAPE_BODIES: Record<ShapeId, FoodBody> = {
  round: {
    theme: { shape: "round" },
    body: (k) => {
      C.frostingOf(k).draw();
      const ring = P.crustRing(renamed(k, ICED));
      roundSides(k, ring.outside, C.HEIGHT);
    },
    stand: roundStand,
  },
  tart: {
    theme: { shape: "round", foot: TART_FOOT },
    body: (k) => {
      C.frostingOf(k).draw();
      P.crustRing(k);
    },
    stand: roundStand,
  },
};

/** How far a footprint reaches from the middle (its corners). */
function reachOf(print: Tray) {
  const c = print.floor - print.corner;
  return c * Math.SQRT2 + (print.outside - c);
}

/** A food's room: `k` the ground's own kit, `ground` the food, `stand` what it stands on. */
type Room = (k: Kit, ground: FoodGround, stand: Stand) => void;

/** The kit a room's home ground paints with on this ground. */
const homeKit = (k: Kit, ground: FoodGround, home: FoodGround) =>
  ground === home ? k : guestKit(k, home);

// ---------------------------------------------------------------- Generate's rooms

/** The view's frame (the island's turned by the angled view's yaw), and a point of it in the island's frame. */
function turned() {
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return (x: number, z: number) =>
    [x * cos + z * sin, -x * sin + z * cos] as const;
}

/** A thing's spot in the view's frame, nudged out along (dx, dz) until it clears the food and the things placed. */
function placer(print: Tray, margin: number) {
  const toIsland = turned();
  const placed: { r: number; x: number; z: number }[] = [];
  const free = (x: number, z: number, r: number) => {
    const [ix, iz] = toIsland(x, z);
    return (
      offTray(print, ix, iz) > r + margin &&
      placed.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + r + margin)
    );
  };
  return (x: number, z: number, dx: number, dz: number, r: number) => {
    const len = Math.hypot(dx, dz) || 1;
    for (let t = 0; t < 200; t += margin) {
      const px = x + (dx / len) * t;
      const pz = z + (dz / len) * t;
      if (free(px, pz, r)) {
        placed.push({ r, x: px, z: pz });
        return [px, pz] as const;
      }
    }
    return [x, z] as const;
  };
}

/** A round-crowned tree: a trunk and a few overlapping crowns. */
function tree(k: Kit, geo: Geo, x: number, z: number, y: number, size: number) {
  const trunk = k.p("trunk");
  geo.cbox(x, z, size * 0.12, size * 0.12, y, y + size * 0.7, {
    top: trunk,
    side: trunk,
  });
  const crowns = [
    [0, 0.95, 0, 0.5],
    [-0.28, 0.8, 0.12, 0.36],
    [0.3, 0.82, -0.1, 0.38],
    [0.05, 1.22, 0.05, 0.34],
  ] as const;
  for (const [dx, dy, dz, r] of crowns) {
    const pick = Math.floor(k.rand() * 3);
    orb(
      geo,
      x + dx * size,
      y + dy * size,
      z + dz * size,
      r * size,
      {
        top: k.p("leaf", { pick }),
        side: k.p("leafSide"),
        low: k.p("leafLow"),
      },
      { rings: 5, segments: 9 },
    );
  }
}

/** A wicker picnic basket: woven bands, two lids, a handle over them. */
function basket(k: Kit, geo: Geo, x: number, z: number, y: number, u: number) {
  const w = 15 * u;
  const d = 10 * u;
  const h = 8 * u;
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const paint = k.p("basket", { pick: i % 2 });
    geo.box(
      x - w / 2,
      y + (i / bands) * h,
      z - d / 2,
      x + w / 2,
      y + ((i + 1) / bands) * h,
      z + d / 2,
      { top: paint, side: paint, low: k.p("basketSide") },
    );
  }
  const lid = { top: k.p("basket", { pick: 1 }), side: k.p("basketSide") };
  geo.box(
    x - w / 2 - 0.4 * u,
    y + h,
    z - d / 2 - 0.4 * u,
    x - 0.15 * u,
    y + h + 1 * u,
    z + d / 2 + 0.4 * u,
    lid,
  );
  geo.box(
    x + 0.15 * u,
    y + h,
    z - d / 2 - 0.4 * u,
    x + w / 2 + 0.4 * u,
    y + h + 1 * u,
    z + d / 2 + 0.4 * u,
    lid,
  );
  // The handle: an arch over the lids
  const handle = { top: k.p("basketHandle"), side: k.p("basketHandle") };
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const a = (i / (steps - 1)) * Math.PI;
    const hx = x - Math.cos(a) * w * 0.4;
    const hy = y + h + 1 * u + Math.sin(a) * 7 * u;
    geo.cbox(hx, z, 1.8 * u, 1.4 * u, hy - 0.8 * u, hy + 0.8 * u, handle);
  }
  // A cloth tucked in under one lid
  const cloth = k.p("check", { pick: 0 });
  geo.box(
    x + 2 * u,
    y + h - 1 * u,
    z + d / 2,
    x + 6 * u,
    y + h + 0.6 * u,
    z + d / 2 + 2.2 * u,
    {
      top: cloth,
      side: cloth,
    },
  );
}

/** Apples, a few loose on the grass. */
function apples(
  k: Kit,
  geo: Geo,
  spots: readonly (readonly [number, number])[],
  y: number,
  u: number,
) {
  for (const [x, z] of spots) {
    const pick = Math.floor(k.rand() * 2);
    const r = k.R(2, 2.4) * u;
    orb(
      geo,
      x,
      y + r * 0.9,
      z,
      r,
      {
        top: k.p("apple", { pick }),
        side: k.p("apple", { pick }),
        low: k.p("appleLow"),
      },
      { rings: 5, segments: 10 },
    );
  }
}

/**
 * A picnic on a lawn: the food on a gingham blanket, plates of strawberries
 * and a jug of lemonade on the blanket by it, a wicker basket and apples on
 * the grass, daisies, trees in a row behind and the lawn going on into the
 * haze. Outdoor light (the `valley` setting: the land's light, the camera
 * low and back, so the lawn and the trees show).
 */
const picnic: Room = (k, ground, stand) => {
  stand.draw(k);
  const pk = guestKit(k, "picnic");
  const ck = homeKit(k, ground, "cake");
  const u = stand.kitchen / 23;
  const top = -k.foot - stand.lift;
  const frame = viewFrame(pk);
  const geo = frame.solid;
  // The lawn: long mown stripes toward the camera, into the haze
  const back = -420 * u;
  const front = 260 * u;
  const stripe = 18 * u;
  for (let x = -520 * u, i = 0; x < 520 * u; x += stripe, i++) {
    geo.box(x, top - 6 * u, back, x + stripe, top, front, {
      top: pk.p("lawn", { pick: i % 2 }),
      side: pk.p("lawnSide"),
    });
  }
  // The blanket: gingham, square under the food (the island's frame)
  const reach = reachOf(stand.print);
  const half = Math.max(stand.print.outside, reach / Math.SQRT2) + 11 * u;
  const n = 16;
  const cell = (2 * half) / n;
  const y = top + 0.06 * u;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = -half + i * cell;
      const z0 = -half + j * cell;
      // Under the food the cloth's pale squares only: it shows through a
      // tray's handles over the quiet zone
      const under =
        Math.max(Math.abs(x0 + cell / 2), Math.abs(z0 + cell / 2)) - cell / 2 <
        stand.print.outside;
      const both = i % 2 === 1 && j % 2 === 1;
      const one = i % 2 === 1 || j % 2 === 1;
      const paint = under
        ? pk.p("check", { pick: 2 })
        : both
          ? pk.p("check", { pick: 0 })
          : one
            ? pk.p("check", { pick: 1 })
            : pk.p("check", { pick: 2 });
      k.solid.box(x0, top, z0, x0 + cell, y, z0 + cell, {
        top: paint,
        side: pk.p("checkSide"),
      });
    }
  }
  // On the blanket, by the food: plates of strawberries, the lemonade
  const spot = placer(stand.print, 1.5 * u);
  const toIsland = turned();
  const onBlanket = (x: number, z: number, r: number) => {
    const [ix, iz] = toIsland(x, z);
    return Math.max(Math.abs(ix), Math.abs(iz)) + r < half - 1 * u;
  };
  const r0 = reach * 0.55;
  for (const [fx, fz, dx, dz] of [
    [-r0, r0 * 0.5, -1, 0.3],
    [r0 * 0.4, r0 * 0.9, 0.3, 1],
  ] as const) {
    const [px, pz] = spot(fx, fz, dx, dz, 7 * u);
    if (!onBlanket(px, pz, 7 * u)) continue;
    plate(ck, geo, px, pz, y, 7 * u);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + k.R(-0.3, 0.3);
      strawberry(
        ck,
        px + Math.cos(a) * 2.6 * u,
        pz + Math.sin(a) * 2.6 * u,
        y + 0.6 * u,
        2 * u,
      );
    }
    fork(ck, geo, px + 8 * u, pz + 1 * u, y, 1.4, u);
  }
  const [lx, lz] = spot(r0 * 0.9, -r0 * 0.2, 1, 0.2, 9 * u);
  lemonade(ck, geo, lx, lz, onBlanket(lx, lz, 6 * u) ? y : top, u);
  // On the grass: the basket, apples
  const [bx, bz] = spot(-reach * 0.75, -reach * 0.55, -1, -0.4, 11 * u);
  basket(pk, geo, bx, bz, top, u);
  apples(
    pk,
    geo,
    (
      [
        [bx + 10 * u, bz + 7 * u],
        [bx + 13.5 * u, bz + 5 * u],
        [bx + 7 * u, bz + 11 * u],
      ] as const
    ).filter(([x, z]) => {
      // Never over the food (a tray's side is low enough to roll onto)
      const [ix, iz] = toIsland(x, z);
      return offTray(stand.print, ix, iz) > 3.4 * u;
    }),
    top,
    u,
  );
  // Daisies in the grass, off the blanket
  for (let i = 0; i < 520; i++) {
    const x = k.R(-260, 260) * u;
    const z = k.R(-300, 140) * u;
    const [ix, iz] = toIsland(x, z);
    if (Math.max(Math.abs(ix), Math.abs(iz)) < half + 2 * u) continue;
    const s = k.R(0.5, 0.9) * u;
    const paint = pk.p("daisy", {
      pick: k.rand() < 0.7 ? 0 : k.rand() < 0.5 ? 1 : 2,
    });
    geo.box(x - s, top, z - s, x + s, top + 0.25 * u, z + s, {
      top: paint,
      side: paint,
    });
  }
  // Trees in a row behind, a second row further back, into the haze
  for (const [row, z0, size] of [
    [0, -170, 34],
    [1, -260, 40],
  ] as const) {
    for (let x = -300 + row * 30; x < 300; x += 62 + k.R(-10, 10)) {
      tree(
        pk,
        geo,
        (x + k.R(-12, 12)) * u,
        (z0 + k.R(-14, 14)) * u,
        top,
        k.R(0.85, 1.15) * size * u,
      );
    }
  }
};

/**
 * A wedding table: the food on a long table under a white cloth, tall white
 * candles in silver holders, vases of white and blush flowers, place
 * settings with folded napkins and glasses, petals on the cloth, a garland
 * and a string of small lights along the wall behind, a window to the right.
 */
const weddingTable: Room = (k, ground, stand) => {
  const wk = guestKit(k, "wedding-table");
  const ck = homeKit(k, ground, "cake");
  const room = counterSetting(wk, {
    radius: stand.kitchen,
    board: false,
    flour: false,
    lift: stand.lift,
    shelves: false,
    wall: "plaster",
  });
  stand.draw(k);
  const { frame, u, counter, wall } = room;
  const geo = frame.solid;
  const spot = placer(stand.print, 1.5 * u);
  const reach = reachOf(stand.print);
  // Candles in silver holders, behind and to the sides
  const silver = { top: wk.p("silver"), side: wk.p("silverSide") };
  const flame = wk.p("flame", { lit: [1.6, 2, 3] });
  for (const [fx, fz, dx, dz, tall] of [
    [-0.35 * reach, -0.85 * reach, -0.3, -1, 12],
    [0.3 * reach, -0.9 * reach, 0.3, -1, 15],
    [-0.95 * reach, -0.2 * reach, -1, -0.2, 11],
    [0.95 * reach, -0.25 * reach, 1, -0.2, 13],
  ] as const) {
    const [x, z] = spot(fx, fz, dx, dz, 3.4 * u);
    lathe(
      geo,
      x,
      z,
      counter,
      [
        [3.2 * u, 0],
        [3.2 * u, 0.8 * u],
        [1 * u, 1.6 * u],
        [0.8 * u, 7 * u],
        [1.6 * u, 8.6 * u],
        [1.4 * u, 9.6 * u],
      ],
      [
        silver.side,
        silver.side,
        silver.side,
        silver.side,
        silver.top,
        silver.top,
      ],
      { cap: wk.p("silver"), segments: 12 },
    );
    const candle = wk.p("candle");
    const h = tall * u;
    geo.prism(
      x,
      z,
      counter + 9.6 * u,
      counter + 9.6 * u + h,
      0.9 * u,
      10,
      candle,
      candle,
    );
    frame.glow.prism(
      x,
      z,
      counter + 9.8 * u + h,
      counter + 12.4 * u + h,
      0.6 * u,
      6,
      flame,
      flame,
    );
  }
  // Vases of flowers between them
  for (const [fx, fz, dx, dz] of [
    [-0.05 * reach, -1.0 * reach, 0, -1],
    [-0.75 * reach, -0.6 * reach, -1, -0.5],
    [0.75 * reach, -0.65 * reach, 1, -0.5],
  ] as const) {
    const [x, z] = spot(fx, fz, dx, dz, 6 * u);
    vase(wk, geo, x, z, counter, u);
  }
  // Place settings in front, to either side: a plate, a folded napkin, a fork, a glass
  for (const [fx, fz, dx] of [
    [-0.85 * reach, 0.45 * reach, -1],
    [0.85 * reach, 0.4 * reach, 1],
  ] as const) {
    const [x, z] = spot(fx, fz, dx, 0.2, 9 * u);
    const py = plate(ck, geo, x, z, counter, 8 * u);
    const napkin = { top: wk.p("napkin"), side: wk.p("napkinSide") };
    geo.box(
      x - 3 * u,
      py,
      z - 2 * u,
      x + 3 * u,
      py + 1.2 * u,
      z + 2 * u,
      napkin,
    );
    fork(ck, geo, x + dx * 10 * u, z, counter, 1.57, u);
    const glassPaint = ck.p("glass");
    lathe(
      geo,
      x - dx * 2 * u,
      z - 10 * u,
      counter,
      [
        [2 * u, 0],
        [2 * u, 0.4 * u],
        [0.4 * u, 0.8 * u],
        [0.4 * u, 5 * u],
        [2 * u, 7 * u],
        [2.4 * u, 11 * u],
      ],
      glassPaint,
      { segments: 12 },
    );
  }
  // Petals scattered on the cloth
  for (let i = 0; i < 70; i++) {
    const a = k.rand() * TAU;
    const d = reach + k.R(2, 26) * u;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d * 0.8;
    const s = k.R(0.5, 0.9) * u;
    const paint = wk.p("petal", { pick: i % 3 });
    geo.box(
      x - s,
      counter,
      z - s * 0.6,
      x + s,
      counter + 0.05 * u,
      z + s * 0.6,
      {
        top: paint,
        side: paint,
      },
    );
  }
  // The wall behind: a garland of leaves and white flowers, small lights along it
  const gy = counter + 30 * u;
  for (let x = -140 * u, i = 0; x < 140 * u; x += 3.2 * u, i++) {
    // Not across the window
    if (x > 22 * u && x < 62 * u) continue;
    const sag = Math.sin(((x / u + 140) / 70) * Math.PI) * -4 * u;
    const leafPick = i % 3;
    orb(
      geo,
      x,
      gy + sag + k.R(-0.8, 0.8) * u,
      -wall + 2.5 * u,
      k.R(1.8, 2.6) * u,
      {
        top: wk.p("garland", { pick: leafPick }),
        side: wk.p("garland", { pick: leafPick }),
        low: wk.p("garlandLow"),
      },
      { rings: 4, segments: 7 },
    );
    if (i % 4 === 0) {
      orb(
        geo,
        x + 1 * u,
        gy + sag + 1.2 * u,
        -wall + 4.2 * u,
        1.4 * u,
        {
          top: wk.p("bloom", { pick: i % 2 }),
          side: wk.p("bloom", { pick: i % 2 }),
        },
        { rings: 4, segments: 7 },
      );
    }
    if (i % 3 === 1) {
      const bulb = wk.p("fairy", { lit: [1.2, 1.8, 3.2] });
      frame.glow.cbox(
        x,
        -wall + 5 * u,
        0.7 * u,
        0.7 * u,
        gy + sag - 3.4 * u,
        gy + sag - 2.7 * u,
        {
          top: bulb,
          side: bulb,
        },
      );
    }
  }
};

/** A glass vase of white and blush roses and leaves. */
function vase(k: Kit, geo: Geo, x: number, z: number, y: number, u: number) {
  const glass = k.p("vase");
  lathe(
    geo,
    x,
    z,
    y,
    [
      [2.6 * u, 0],
      [3.4 * u, 3 * u],
      [3.2 * u, 7 * u],
      [2 * u, 10 * u],
      [2.4 * u, 11 * u],
    ],
    glass,
    { segments: 12 },
  );
  const top = y + 11 * u;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + k.R(-0.2, 0.2);
    const d = i === 0 ? 0 : k.R(2, 4.2) * u;
    const pick = Math.floor(k.rand() * 3);
    orb(
      geo,
      x + Math.cos(a) * d,
      top + k.R(2, 4.5) * u - d * 0.3,
      z + Math.sin(a) * d,
      k.R(1.8, 2.4) * u,
      {
        top: k.p("bloom", { pick }),
        side: k.p("bloom", { pick }),
        low: k.p("bloomLow"),
      },
      { rings: 4, segments: 8 },
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const pick = i % 3;
    orb(
      geo,
      x + Math.cos(a) * 4.8 * u,
      top + 0.6 * u,
      z + Math.sin(a) * 4.8 * u,
      1.6 * u,
      {
        top: k.p("garland", { pick }),
        side: k.p("garland", { pick }),
        low: k.p("garlandLow"),
      },
      { rings: 3, segments: 6, squash: 0.5 },
    );
  }
}

// ---------------------------------------------------------------- every room

/** Every food room's drawing: the live scenes' (their own food as they draw it) and Generate's. */
export const FOOD_ROOMS: Partial<Record<SurroundId, Room>> = {
  kitchen: (k, ground, stand) => {
    if (ground === "dish" && stand.own) {
      pizzaKitchen(k, stand.kitchen);
      return;
    }
    pizzaKitchen(homeKit(k, ground, "dish"), stand.kitchen, {
      board: false,
      lift: stand.lift,
    });
    stand.draw(k);
  },
  "party-room": (k, ground, stand) => {
    if (ground === "cake" && stand.own) {
      cakeParty(k, stand.party, C.HEIGHT);
      return;
    }
    const u = stand.party / 21.5;
    cakeParty(homeKit(k, ground, "cake"), stand.party, C.HEIGHT, {
      lift: stand.lift,
      reach: reachOf(stand.print) + 1 * u,
      stand: false,
    });
    stand.draw(k);
  },
  "tea-stall": (k, ground, stand) => {
    if (ground === "tray" && stand.own) {
      chaiSteam(k, chaiStall(k, stand.print));
      return;
    }
    const tk = homeKit(k, ground, "tray");
    chaiSteam(
      tk,
      chaiStall(tk, stand.print, { lift: stand.lift, side: false }),
    );
    stand.draw(k);
  },
  picnic,
  "wedding-table": weddingTable,
};

/** The keys Generate's own rooms paint with, under their ids (guestKit). */
export const ROOM_KEYS: Partial<Record<SurroundId, IslandPalette>> = {
  picnic: {
    lawn: [0x6a_a8_4a, 0x78_b4_56],
    lawnSide: 0x4a_7a_32,
    check: [0xc8_2e_34, 0xec_a0_a0, 0xfa_f4_ec],
    checkSide: 0xa8_24_2a,
    basket: [0xc8_96_5a, 0xb4_82_48],
    basketSide: 0x8a_5e_2e,
    basketHandle: 0x7a_52_28,
    apple: [0xc8_2a_22, 0x8a_b8_3a],
    appleLow: 0x6a_1a_14,
    daisy: [0xff_ff_ff, 0xff_ec_7a, 0xf6_d0_e4],
    leaf: [0x3e_7a_34, 0x4a_8a_3a, 0x36_6e_2e],
    leafSide: 0x2e_5e_26,
    leafLow: 0x24_4a_1e,
    trunk: 0x6a_4a_30,
  },
  "wedding-table": {
    // The cloth on the table, the plaster wall, the window
    worktop: [0xf8_f6_f0, 0xf6_f3_ec, 0xf9_f7_f2],
    worktopSide: 0xe4_de_d2,
    worktopGrain: 0xf2_ee_e6,
    tile: [0xfa_f2_ee, 0xfc_f6_f2],
    grout: 0xf0_e4_de,
    windowFrame: 0xfa_f8_f4,
    windowPane: 0xe8_f0_f4,
    silver: 0xe4_e6_ea,
    silverSide: 0xb4_b8_c0,
    candle: 0xfb_f8_f0,
    flame: 0xff_c0_60,
    vase: 0xd8_ea_ee,
    bloom: [0xff_fc_f6, 0xf8_dc_e0, 0xf4_e8_d8],
    bloomLow: 0xe0_c4_c4,
    garland: [0x5a_8a_5a, 0x6a_9a_66, 0x4e_7a_50],
    garlandLow: 0x3a_5e_3e,
    napkin: 0xf4_e4_e0,
    napkinSide: 0xe0_c8_c2,
    petal: [0xf8_d4_dc, 0xff_f6_f2, 0xf0_c4_cc],
    fairy: 0xff_e4_a8,
  },
};
