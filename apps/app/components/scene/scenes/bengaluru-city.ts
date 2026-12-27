import * as THREE from "three";
import { ISLAND_VIEW } from "../island-sky";
import { Geo, type Kit, LIT } from "./island-kit";

/**
 * The city round Bengaluru's park (bengaluru.ts): the park stands on the
 * ground in the middle of a modern city that goes on in every direction.
 *
 * - A road all round the park, its lanes marked, a zebra crossing on each
 *   side, yellow and black kerbs, auto-rickshaws, cars and buses driving
 *   round it (never over the code: the road starts past the park's rim).
 * - The purple metro on its viaduct along the road behind the park, piers
 *   in the median, a station across the road, a train running along it.
 * - Wide pavements with big rain trees behind the park and street lamps.
 * - Rings of buildings past the road, varied in width, depth, height and
 *   kind: apartment blocks in pastel walls with balconies, floor bands and
 *   black water tanks on their roofs; glass office towers with lit floors
 *   at night, thickest behind the park's left; a tower going up with a
 *   crane; low shop-houses and old houses under red tiles in front, low so
 *   the view over them reaches the park; trees between them.
 * - A lake in front, on the camera's side, with granite banks and trees.
 *
 * Low in front, taller behind, the city goes on into the haze (the stage's
 * fog, island-sky.ts `ISLAND_SETTINGS.city`). No signs, no logos, no text.
 *
 * Palette keys (all in bengaluru.ts's base palette): `asphalt`,
 * `asphaltSide`, `roadLine`, `kerbYellow`, `kerbBlack`, `pavement`,
 * `pavementSide`, `aptWalls`, `aptTrim`, `aptRoof`, `tank`, `redTile`,
 * `shop`, `shopDark`, `officeGlass`, `officeTop`, `officeFrame`,
 * `windowDay`, `window`, `viaduct`, `viaductSide`, `metroPurple`,
 * `trainRoof`, `trainGlass`, `trainStripe`, `stationWall`, `stationRoof`,
 * `lakeWater`, `lakeDeep`, `lakeEdge`, `rock`, `rockSide`, `cityLawn`,
 * `cityTreeTop`, `cityTreeSide`, `cityTreeLow`, `trunk`, `crane`,
 * `lampPole`, `lampHead`.
 */

const DEG = Math.PI / 180;
/** A storey's height in the city */
const FLOOR = 0.8;
/** The road round the park, and the pavement past it */
const ROAD = 3.2;
const PAVE = 1.3;
/** From the park's rim to the first blocks: the road and the pavement */
export const CITY_FIRST = ROAD + PAVE;

type Face = "x" | "z";

/** A landmark standing in the city on a lawn of its own, `r` round (x, z). */
export interface CityLandmark {
  build: (x: number, z: number) => void;
  r: number;
  x: number;
  z: number;
}

export interface CityLook {
  /** Landmarks the blocks keep clear of */
  landmarks?: readonly CityLandmark[];
  /** The park's rim past its quiet zone, in modules */
  rim: number;
}

/** Bends a ring of buildings' inner edge. */
function bend(seed: number, s: number) {
  return (
    0.6 * Math.sin(s * 0.11 + seed * 1.7) +
    0.4 * Math.sin(s * 0.27 + seed * 3.1)
  );
}

/** A flat quad facing up. */
function flat(
  geo: Geo,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  id: number,
) {
  geo.quad(
    [
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
    ],
    [0, 1, 0],
    [id, id, id, id],
  );
}

/** A pane on a face the angled camera sees (+x or +z), `at` its plane. */
function pane(
  geo: Geo,
  face: Face,
  at: number,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  id: number,
) {
  if (face === "z") {
    geo.quad(
      [
        [a0, y0, at],
        [a1, y0, at],
        [a1, y1, at],
        [a0, y1, at],
      ],
      [0, 0, 1],
      [id, id, id, id],
    );
    return;
  }
  geo.quad(
    [
      [at, y0, a0],
      [at, y1, a0],
      [at, y1, a1],
      [at, y0, a1],
    ],
    [1, 0, 0],
    [id, id, id, id],
  );
}

/** A vehicle's mesh from boxes in fixed colours: [x0, y0, z0, x1, y1, z1, top, side?]. */
function model(
  parts: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number?,
  ])[],
): THREE.BufferGeometry {
  const colours: number[] = [];
  const idOf = (hex: number) => {
    let i = colours.indexOf(hex);
    if (i < 0) {
      i = colours.length;
      colours.push(hex);
    }
    return i;
  };
  const geo = new Geo(() => undefined);
  for (const [x0, y0, z0, x1, y1, z1, top, side] of parts) {
    geo.box(x0, y0, z0, x1, y1, z1, {
      top: idOf(top),
      side: idOf(side ?? top),
    });
  }
  const rgb = new Float32Array(colours.length * 3);
  const c = new THREE.Color();
  for (const [i, hex] of colours.entries()) {
    c.setHex(hex);
    rgb[i * 3] = c.r;
    rgb[i * 3 + 1] = c.g;
    rgb[i * 3 + 2] = c.b;
  }
  return geo.build(new THREE.MeshBasicMaterial(), rgb).geometry;
}

/**
 * A clump of leaves: a ring of upright faces (`low` below, `side` above)
 * under a sloped shoulder and a flat top, the shoulder and top in `top`,
 * `segments` round, `r` to its corners. No face is hidden inside another.
 */
export function clump(
  geo: Geo,
  x: number,
  z: number,
  y0: number,
  y1: number,
  r: number,
  paint: { low?: number; side: number; top: number },
  segments = 6,
  shoulder = 0.4,
) {
  const ym = y1 - (y1 - y0) * shoulder;
  const ri = r * 0.58;
  const turn = (((x * 7.31 + z * 3.17) % 1) + 1) % 1;
  const low = paint.low ?? paint.side;
  const { side, top } = paint;
  const dy = y1 - ym;
  const dr = r - ri;
  const len = Math.hypot(dy, dr) || 1;
  for (let i = 0; i < segments; i++) {
    const a0 = turn + (i / segments) * Math.PI * 2;
    const a1 = turn + ((i + 1) / segments) * Math.PI * 2;
    const mid = (a0 + a1) / 2;
    const c0x = Math.cos(a0);
    const c0z = Math.sin(a0);
    const c1x = Math.cos(a1);
    const c1z = Math.sin(a1);
    geo.quad(
      [
        [x + c0x * r, y0, z + c0z * r],
        [x + c0x * r, ym, z + c0z * r],
        [x + c1x * r, ym, z + c1z * r],
        [x + c1x * r, y0, z + c1z * r],
      ],
      [Math.cos(mid), 0, Math.sin(mid)],
      [low, side, side, low],
    );
    geo.quad(
      [
        [x + c0x * r, ym, z + c0z * r],
        [x + c0x * ri, y1, z + c0z * ri],
        [x + c1x * ri, y1, z + c1z * ri],
        [x + c1x * r, ym, z + c1z * r],
      ],
      [(Math.cos(mid) * dy) / len, dr / len, (Math.sin(mid) * dy) / len],
      [top, top, top, top],
    );
  }
  // The flat top, as a fan from its first corner
  const c = (i: number): [number, number, number] => {
    const a = turn + (i / segments) * Math.PI * 2;
    return [x + Math.cos(a) * ri, y1, z + Math.sin(a) * ri];
  };
  for (let i = 1; i < segments - 1; i++) {
    geo.tri(c(i + 1), c(i), c(0), [top, top, top]);
  }
}

const BLACK = 0x1c_1c_1e;
const TYRE = 0x22_22_24;

/** An auto-rickshaw: green below, yellow above, a black hood. Front at +x. */
const AUTO = () =>
  model([
    [-0.28, 0.07, -0.17, 0.2, 0.22, 0.17, 0x2f_8a_3c],
    [-0.28, 0.22, -0.17, -0.02, 0.3, 0.17, 0xf2_c2_18],
    [0.12, 0.07, -0.12, 0.3, 0.34, 0.12, 0xf2_c2_18, 0x2f_8a_3c],
    [0.16, 0.34, -0.12, 0.19, 0.44, 0.12, 0x9a_b0_c0],
    [-0.29, 0.22, -0.17, -0.25, 0.46, 0.17, BLACK],
    [0.14, 0.34, -0.17, 0.17, 0.44, -0.14, BLACK],
    [0.14, 0.34, 0.14, 0.17, 0.44, 0.17, BLACK],
    [-0.3, 0.44, -0.19, 0.2, 0.5, 0.19, BLACK],
    [0.2, 0, -0.03, 0.29, 0.09, 0.03, TYRE],
    [-0.23, 0, -0.18, -0.13, 0.09, -0.12, TYRE],
    [-0.23, 0, 0.12, -0.13, 0.09, 0.18, TYRE],
  ]);

/** A car in white (the instance's colour tints it); glass and tyres dark. Front at +x. */
const CAR = () =>
  model([
    [-0.43, 0.07, -0.2, 0.43, 0.2, 0.2, 0xff_ff_ff],
    [-0.22, 0.2, -0.17, 0.16, 0.34, 0.17, 0xff_ff_ff],
    [-0.2, 0.22, -0.176, 0.14, 0.32, 0.176, 0x26_30_3a],
    [0.14, 0.21, -0.15, 0.2, 0.32, 0.15, 0x26_30_3a],
    [-0.26, 0.21, -0.15, -0.2, 0.32, 0.15, 0x26_30_3a],
    [0.42, 0.12, -0.17, 0.44, 0.17, -0.1, 0xff_fa_e6],
    [0.42, 0.12, 0.1, 0.44, 0.17, 0.17, 0xff_fa_e6],
    [-0.44, 0.13, -0.17, -0.42, 0.18, -0.1, 0xd8_30_30],
    [-0.44, 0.13, 0.1, -0.42, 0.18, 0.17, 0xd8_30_30],
    [0.2, 0, -0.21, 0.34, 0.11, 0.21, TYRE],
    [-0.34, 0, -0.21, -0.2, 0.11, 0.21, TYRE],
  ]);

/** A city bus, its colour from the instance; a long band of windows. Front at +x. */
const BUS = () =>
  model([
    [-1.1, 0.09, -0.27, 1.1, 0.74, 0.27, 0xf4_f4_f2, 0xff_ff_ff],
    [-1.04, 0.38, -0.276, 1.0, 0.62, 0.276, 0x2a_32_3c],
    [1.08, 0.3, -0.22, 1.106, 0.66, 0.22, 0x2a_32_3c],
    [-0.6, 0.74, -0.18, 0.3, 0.82, 0.18, 0xe0_e2_e4],
    [0.7, 0, -0.28, 0.9, 0.14, 0.28, TYRE],
    [-0.9, 0, -0.28, -0.7, 0.14, 0.28, TYRE],
  ]);

/**
 * Builds the city round the park. Everything stands past the park's rim
 * (`HALF + rim`): nothing reaches over the code or its quiet zone, and the
 * movers (the vehicles, the train) run on the road and the viaduct.
 */
export function bengaluruCity(k: Kit, look: CityLook) {
  const { p, solid, S, HALF } = k;
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const toCamera = [Math.sin(yaw), Math.cos(yaw)] as const;
  const ahead = (x: number, z: number) => x * toCamera[0] + z * toCamera[1];
  const across = (x: number, z: number) =>
    Math.abs(x * toCamera[1] - z * toCamera[0]);
  const edge = HALF + look.rim;
  const R0 = edge;
  const R1 = edge + ROAD;
  const first = R1 + PAVE;
  const reach = S * 2.4;
  // All round as far as a facing view's frame reaches; past it, only what the angle sees
  const allRound = HALF * 3 + 2;
  const seen = (x: number, z: number) => {
    const out = Math.max(Math.abs(x), Math.abs(z));
    if (Math.hypot(x, z) > reach) return false;
    return !(
      out > allRound &&
      (ahead(x, z) > 10 || across(x, z) > reach * 0.8)
    );
  };

  // The ground catches shadows but casts none; lit windows only at night
  const groundHolder = new THREE.Group();
  k.add(groundHolder);
  const ground = k.geoOf({ holder: groundHolder, untracked: true });
  const nightHolder = new THREE.Group();
  k.add(nightHolder);
  const unlit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const night = k.geoOf({
    holder: nightHolder,
    untracked: true,
    material: unlit,
  });
  k.onLight((light) => {
    nightHolder.visible = light === "night";
    for (const holder of [groundHolder, nightHolder]) {
      holder.traverse((o) => {
        o.castShadow = false;
      });
    }
  });
  const dayPane = p("windowDay", { pick: 0 });
  const litPane = p("window", { lit: [1.2, 1.6, 2.2] });
  const officeLit = p("officeLit", { lit: [0.8, 0.9, 1.05] });

  // ---------------------------------------------------------------- the ground
  const pick3 = (key: string, x: number, z: number, jit = 0.02) =>
    p(key, {
      pick: Math.floor(
        k.hash(Math.round(x * 3) + 400, Math.round(z * 5) + 400) * 3,
      ),
      jit,
    });
  const T = 4;
  const from = -Math.ceil(reach / T) * T;
  for (let x = from; x < -from; x += T) {
    for (let z = from; z < -from; z += T) {
      const inner = x >= -R1 && x + T <= R1 && z >= -R1 && z + T <= R1;
      if (inner || !seen(x + T / 2, z + T / 2)) continue;
      flat(ground, x, z, x + T, z + T, -0.01, pick3("asphalt", x, z, 0.03));
    }
  }
  // The road round the park, in lengths of two
  const road = (x0: number, z0: number, x1: number, z1: number) => {
    const alongX = x1 - x0 > z1 - z0;
    const n = Math.ceil((alongX ? x1 - x0 : z1 - z0) / 2);
    for (let i = 0; i < n; i++) {
      const a = (alongX ? x0 : z0) + (i * (alongX ? x1 - x0 : z1 - z0)) / n;
      const b =
        (alongX ? x0 : z0) + ((i + 1) * (alongX ? x1 - x0 : z1 - z0)) / n;
      const id = pick3("asphalt", a, b, 0.015);
      if (alongX) flat(ground, a, z0, b, z1, 0, id);
      else flat(ground, x0, a, x1, b, 0, id);
    }
  };
  road(-R1, -R1, R1, -R0);
  road(-R1, R0, R1, R1);
  road(-R1, -R0, -R0, R0);
  road(R0, -R0, R1, R0);
  // Its markings: a dashed middle line (the metro's median behind), a zebra on each side
  const line = p("roadLine");
  const mid = edge + ROAD / 2;
  for (let s = -R1 + 0.6; s < R1 - 0.6; s += 1.5) {
    flat(ground, s, mid - 0.04, s + 0.7, mid + 0.04, 0.004, line);
    flat(ground, -mid - 0.04, s, -mid + 0.04, s + 0.7, 0.004, line);
    flat(ground, mid - 0.04, s, mid + 0.04, s + 0.7, 0.004, line);
  }
  for (let i = 0; i < 6; i++) {
    const a = -1.4 + i * 0.5;
    flat(ground, a, R0 + 0.25, a + 0.26, R1 - 0.25, 0.005, line);
    flat(ground, R0 + 0.25, a + 4, R1 - 0.25, a + 4.26, 0.005, line);
    flat(ground, -R1 + 0.25, a - 3, -R0 - 0.25, a - 2.74, 0.005, line);
  }
  // The pavements, their kerbs striped yellow and black at the road
  const paveTop = (x: number, z: number) => pick3("pavement", x, z, 0.02);
  const paveSide = p("pavementSide");
  const pavement = (x0: number, z0: number, x1: number, z1: number) =>
    solid.box(x0, 0, z0, x1, 0.12, z1, {
      top: paveTop(x0, z0),
      side: paveSide,
    });
  pavement(-first, -first, first, -R1);
  pavement(-first, R1, first, first);
  pavement(-first, -R1, -R1, R1);
  pavement(R1, -R1, first, R1);
  const yellow = p("kerbYellow");
  const black = p("kerbBlack");
  for (let s = -R1; s < R1 - 0.01; s += 0.8) {
    const id = Math.round((s + R1) / 0.8) % 2 === 0 ? yellow : black;
    const e = Math.min(R1, s + 0.8);
    const o = { top: id, side: id };
    solid.box(s, 0, -R1 - 0.02, e, 0.15, -R1 + 0.1, o);
    solid.box(s, 0, R1 - 0.1, e, 0.15, R1 + 0.02, o);
    solid.box(-R1 - 0.02, 0, s, -R1 + 0.1, 0.15, e, o);
    solid.box(R1 - 0.1, 0, s, R1 + 0.02, 0.15, e, o);
  }
  // Big rain trees on the pavements behind the park, street lamps all round
  const rainTree = (x: number, z: number, size: number) =>
    cityTree(k, x, z, 0.12, size);
  const lampAt = (x: number, z: number, armX: number, armZ: number) => {
    solid.cbox(x, z, 0.07, 0.07, 0.12, 1.75, { top: p("lampPole") });
    solid.box(
      Math.min(x, x + armX),
      1.68,
      Math.min(z, z + armZ),
      Math.max(x, x + armX) + 0.05,
      1.73,
      Math.max(z, z + armZ) + 0.05,
      { top: p("lampPole") },
    );
    k.glow.cbox(x + armX, z + armZ, 0.2, 0.2, 1.58, 1.68, {
      top: p("lampPole"),
      side: p("lampHead", { lit: LIT.lamp }),
      bottom: p("lampHead", { lit: LIT.lamp }),
      skipBottom: false,
    });
  };
  const pm = R1 + PAVE / 2;
  for (let s = -R1 + 1.2; s < R1 - 1; s += 3.3) {
    const j = k.hash(Math.round(s * 7), 11) * 0.6;
    for (const [x, z, ax, az] of [
      [s + j, -pm, 0, 0.5],
      [-pm, s + j, 0.5, 0],
      [s + j, pm, 0, -0.5],
      [pm, s + j, -0.5, 0],
    ] as const) {
      if (!seen(x, z)) continue;
      const front = ahead(x, z) > edge * 0.35;
      const tree =
        !front && k.hash(Math.round(x * 3), Math.round(z * 3)) > 0.25;
      if (tree)
        rainTree(x, z, 0.9 + k.hash(Math.round(x), Math.round(z)) * 0.35);
      else lampAt(x, z, ax, az);
    }
  }

  // ---------------------------------------------------------------- the metro, behind the park
  const zm = -mid;
  const L = S * 1.7;
  const via = { top: p("viaduct"), side: p("viaductSide") };
  const deck0 = 3.05;
  const deck1 = 3.38;
  for (let x = -L + 1; x <= L; x += 4.6) {
    if (!seen(x, zm)) continue;
    solid.cbox(x, zm, 0.46, 0.46, 0, deck0 - 0.28, via);
    solid.cbox(x, zm, 0.56, 1.5, deck0 - 0.28, deck0, via);
  }
  solid.box(-L, deck0, zm - 0.72, L, deck1, zm + 0.72, via);
  solid.box(-L, deck1, zm - 0.72, L, deck1 + 0.26, zm - 0.62, via);
  solid.box(-L, deck1, zm + 0.62, L, deck1 + 0.26, zm + 0.72, via);
  const rail = p("kerbBlack");
  for (const dz of [-0.2, 0.2]) {
    flat(solid, -L, zm + dz - 0.03, L, zm + dz + 0.03, deck1 + 0.005, rail);
  }
  // A station across the road between the two back eyes: a concourse over
  // the road, the platforms' long roof over the line, a stair tower
  const xs = HALF * 0.12;
  const xs0 = xs - 4.2;
  const xs1 = xs + 4.2;
  const wall = { top: p("stationRoof"), side: p("stationWall") };
  const purple = p("metroPurple");
  solid.box(xs0, 1.85, -(R1 + 0.9), xs1, 2.7, -(R0 + 0.45), wall);
  solid.box(xs0 - 0.02, 2.42, -(R1 + 0.92), xs1 + 0.02, 2.56, -(R0 + 0.43), {
    top: p("stationRoof"),
    side: purple,
  });
  windowsRow(
    k,
    solid,
    night,
    "z",
    -(R0 + 0.45),
    xs0 + 0.2,
    xs1 - 0.2,
    1.98,
    0.36,
    0.5,
    0.7,
    41,
    0.9,
    dayPane,
    litPane,
  );
  for (const x of [xs0 + 0.4, xs1 - 0.4]) {
    solid.cbox(x, -(R1 + 0.55), 0.4, 0.4, 0, 1.85, via);
  }
  solid.box(xs1 + 0.1, 0, -(R1 + 1.25), xs1 + 1.3, 3.1, -(R1 + 0.15), wall);
  windowsRow(
    k,
    solid,
    night,
    "z",
    -(R1 + 0.15),
    xs1 + 0.2,
    xs1 + 1.2,
    0.4,
    2.2,
    0.8,
    1,
    43,
    1,
    p("trainGlass"),
    litPane,
  );
  for (let x = xs0 + 0.3; x <= xs1 - 0.2; x += 1.4) {
    for (const dz of [-1.05, 1.05]) {
      solid.cbox(x, zm + dz, 0.08, 0.08, deck1, deck1 + 1.05, via);
    }
  }
  const roofTop = p("stationRoof");
  const roofSide = p("stationWall");
  let ry = deck1 + 1.05;
  for (const [w, h] of [
    [1.35, 0.1],
    [1.15, 0.1],
    [0.85, 0.08],
    [0.45, 0.06],
  ] as const) {
    solid.box(xs0 - 0.2, ry, zm - w, xs1 + 0.2, ry + h, zm + w, {
      top: roofTop,
      side: roofSide,
    });
    ry += h;
  }
  // The train: five purple cars, a white line under the windows, lit at night
  const train = new THREE.Group();
  const trainSolid = k.geoOf({ holder: train, untracked: true });
  const trainNight = new THREE.Group();
  train.add(trainNight);
  const trainLit = k.geoOf({
    holder: trainNight,
    untracked: true,
    material: unlit,
  });
  const CARS = 5;
  const CAR_L = 2.3;
  const GAP = 0.12;
  const length = CARS * CAR_L + (CARS - 1) * GAP;
  const body = { top: p("trainRoof"), side: purple };
  const glass = { top: p("trainRoof"), side: p("trainGlass") };
  const stripe = { top: p("trainStripe"), side: p("trainStripe") };
  for (let i = 0; i < CARS; i++) {
    const a0 = -length / 2 + i * (CAR_L + GAP);
    const a1 = a0 + CAR_L;
    trainSolid.box(a0, 0.08, -0.3, a1, 0.8, 0.3, body);
    trainSolid.box(a0 + 0.1, 0.42, -0.306, a1 - 0.1, 0.64, 0.306, glass);
    trainSolid.box(a0, 0.33, -0.304, a1, 0.37, 0.304, stripe);
    trainSolid.box(a0 + 0.4, 0.8, -0.16, a0 + 1, 0.88, 0.16, {
      top: p("viaductSide"),
    });
    trainLit.box(a0 + 0.14, 0.44, -0.312, a1 - 0.14, 0.62, 0.312, {
      top: p("trainRoof"),
      side: litPane,
    });
    if (i < CARS - 1) {
      trainSolid.box(a1, 0.2, -0.2, a1 + GAP, 0.7, 0.2, {
        top: p("kerbBlack"),
      });
    }
  }
  for (const end of [-1, 1]) {
    const x = end * (length / 2);
    trainSolid.box(
      Math.min(x, x + end * 0.02),
      0.44,
      -0.24,
      Math.max(x, x + end * 0.02),
      0.7,
      0.24,
      glass,
    );
  }
  k.onLight((light) => {
    trainNight.visible = light === "night";
  });
  train.position.set(0, deck1 + 0.03, zm);
  const span = 2 * L - length;
  k.mover({
    object: train,
    update: (time) => {
      const u = (time * 2.2 + 9) % (2 * span);
      // Along the line and back, slowing into each end
      const s = u < span ? u : 2 * span - u;
      train.position.x = -L + length / 2 + s;
    },
  });

  // ---------------------------------------------------------------- the traffic round the park
  vehicles(k, edge);

  // ---------------------------------------------------------------- the lake, in front
  const lx = first + 9;
  const lz = first + 8;
  const LR = 8.5;
  const lakeR = (a: number) =>
    LR * (1 + 0.16 * Math.sin(3 * a + 1) + 0.09 * Math.sin(5 * a + 2.3));
  const inLake = (x: number, z: number, pad: number) => {
    const a = Math.atan2(z - lz, x - lx);
    return Math.hypot(x - lx, z - lz) < lakeR(a) + pad;
  };
  {
    const n = 40;
    const water = p("lakeWater", { pick: 0 });
    const deep = p("lakeDeep");
    const bank = p("lakeEdge");
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const r0 = lakeR(a0);
      const r1 = lakeR(a1);
      const c0 = [Math.cos(a0), Math.sin(a0)] as const;
      const c1 = [Math.cos(a1), Math.sin(a1)] as const;
      // Deep in the middle, shallower to its bank
      ground.tri(
        [lx + c1[0] * r1 * 0.55, -0.06, lz + c1[1] * r1 * 0.55],
        [lx + c0[0] * r0 * 0.55, -0.06, lz + c0[1] * r0 * 0.55],
        [lx, -0.06, lz],
        [deep, deep, deep],
      );
      ground.quad(
        [
          [lx + c0[0] * r0 * 0.55, -0.06, lz + c0[1] * r0 * 0.55],
          [lx + c0[0] * r0, -0.06, lz + c0[1] * r0],
          [lx + c1[0] * r1, -0.06, lz + c1[1] * r1],
          [lx + c1[0] * r1 * 0.55, -0.06, lz + c1[1] * r1 * 0.55],
        ],
        [0, 1, 0],
        [deep, water, water, deep],
      );
      // The granite bank, a step up to the ground
      ground.quad(
        [
          [lx + c0[0] * r0, -0.06, lz + c0[1] * r0],
          [lx + c0[0] * (r0 + 0.6), 0.1, lz + c0[1] * (r0 + 0.6)],
          [lx + c1[0] * (r1 + 0.6), 0.1, lz + c1[1] * (r1 + 0.6)],
          [lx + c1[0] * r1, -0.06, lz + c1[1] * r1],
        ],
        [0, 1, 0],
        [bank, bank, bank, bank],
      );
      // Trees and rocks on its shore
      const h = k.hash(i * 13 + 5, 77);
      const sx = lx + Math.cos((a0 + a1) / 2) * (lakeR((a0 + a1) / 2) + 1.6);
      const sz = lz + Math.sin((a0 + a1) / 2) * (lakeR((a0 + a1) / 2) + 1.6);
      if (Math.max(Math.abs(sx), Math.abs(sz)) < first + 0.8) continue;
      if (h > 0.55) cityTree(k, sx, sz, 0, 0.7 + h * 0.4);
      else if (h > 0.35) {
        const rock = { top: p("rock"), side: p("rockSide") };
        solid.cbox(sx, sz, 0.6, 0.5, 0, 0.32, rock);
        solid.cbox(sx + 0.3, sz - 0.2, 0.4, 0.4, 0, 0.22, rock);
      }
    }
    // A small island of rocks and two trees in it
    const rock = { top: p("rock"), side: p("rockSide") };
    solid.cbox(lx + 1.5, lz - 1, 1.6, 1.2, -0.1, 0.18, rock);
    cityTree(k, lx + 1.3, lz - 1, 0.18, 0.75);
  }

  // ---------------------------------------------------------------- the landmarks, each on a lawn
  for (const l of look.landmarks ?? []) {
    flat(
      ground,
      l.x - l.r - 0.3,
      l.z - l.r - 0.3,
      l.x + l.r + 0.3,
      l.z + l.r + 0.3,
      0.01,
      paveTop(l.x, l.z),
    );
    flat(
      ground,
      l.x - l.r,
      l.z - l.r,
      l.x + l.r,
      l.z + l.r,
      0.016,
      p("cityLawn"),
    );
    l.build(l.x, l.z);
  }

  // ---------------------------------------------------------------- the buildings, in rings
  let a = first;
  let crane = false;
  for (let ring = 0; a < reach; ring++) {
    const depth = ring === 0 ? 3.6 : 3.2 + k.hash(ring, 5) * 1.8;
    const amp = Math.min(1.4, ring * 0.35);
    const detail: 0 | 1 | 2 = ring === 0 ? 2 : ring <= 3 ? 1 : 0;
    for (const side of ["n", "s", "e", "w"] as const) {
      const alongX = side === "n" || side === "s";
      const sign = side === "s" || side === "e" ? 1 : -1;
      const lo = alongX ? -(a + depth + amp) : -(a - amp - 0.4);
      const hi = -lo;
      const code = side.charCodeAt(0);
      let s = lo;
      let inRow = 0;
      let gapAfter = 2 + Math.floor(k.hash(ring * 11 + 1, code) * 4);
      while (s < hi) {
        const seed = ring * 1000 + code * 37 + s * 3.1;
        const hs = Math.round(seed);
        // Past the blur the blocks are fewer and broader
        const width =
          detail === 0 ? 3 + k.hash(hs, 3) * 4 : 1.8 + k.hash(hs, 3) * 3;
        const s1 = Math.min(hi, s + width);
        if (s1 - s < 1.3) break;
        const middle = (s + s1) / 2;
        const inner = a + amp * bend(ring * 4 + code, middle);
        const d = depth * (0.72 + k.hash(hs, 9) * 0.32);
        const p0 = sign > 0 ? inner : -(inner + d);
        const p1 = sign > 0 ? inner + d : -inner;
        const [x0, x1, z0, z1] = alongX ? [s, s1, p0, p1] : [p0, p1, s, s1];
        const cx = (x0 + x1) / 2;
        const cz = (z0 + z1) / 2;
        s = s1 + 0.25 + k.hash(hs, 2) * 0.5;
        inRow++;
        // A street across the row now and then
        if (inRow >= gapAfter) {
          const street = 1.3 + k.hash(hs, 4) * 0.6;
          // A tree or two on the street's corner
          if (detail > 0 && k.hash(hs, 5) > 0.35) {
            const ts = s + street / 2;
            const tp = sign * (inner + d * k.R(0.2, 0.8));
            const [tx, tz] = alongX ? [ts, tp] : [tp, ts];
            if (seen(tx, tz) && !inLake(tx, tz, 1)) {
              cityTree(k, tx, tz, 0, 0.7 + k.hash(hs, 15) * 0.35, detail < 2);
            }
          }
          s += street;
          inRow = 0;
          gapAfter = 2 + Math.floor(k.hash(hs, 6) * 4);
        }
        if (!seen(cx, cz)) continue;
        if (inLake(cx, cz, Math.max(x1 - x0, z1 - z0) / 2 + 1)) continue;
        if (
          look.landmarks?.some(
            (l) =>
              x1 > l.x - l.r - 0.6 &&
              x0 < l.x + l.r + 0.6 &&
              z1 > l.z - l.r - 0.6 &&
              z0 < l.z + l.r + 0.6,
          )
        ) {
          continue;
        }
        const forward = ahead(cx, cz);
        const low = forward > edge * 0.35;
        const r = k.hash(hs, 7);
        const r2 = k.hash(hs, 8);
        const lot = { x0, x1, z0, z1, seed, detail };
        // The plot: a pale pavement round what stands on it
        flat(
          ground,
          x0 - 0.2,
          z0 - 0.2,
          x1 + 0.2,
          z1 + 0.2,
          0.012,
          paveTop(cx, cz),
        );
        if (low) {
          if (r < 0.24) {
            treeLot(k, ground, lot);
          } else {
            shopHouse(
              k,
              night,
              lot,
              1 + (r2 > 0.55 ? 1 : 0),
              r > 0.82,
              dayPane,
              litPane,
            );
          }
          continue;
        }
        const techPark = cx < 0 && cz < 0 && cx + cz < -edge * 1.6;
        if (ring === 0) {
          if (r < 0.12) treeLot(k, ground, lot);
          else if (r < 0.24)
            shopHouse(k, night, lot, 2, true, dayPane, litPane);
          else
            apartment(k, night, lot, 4 + Math.floor(r2 * 3), dayPane, litPane);
          continue;
        }
        if (!crane && ring === 1 && side === "n" && cx > HALF * 0.4) {
          crane = true;
          construction(k, lot, 7);
          continue;
        }
        if (ring <= 2) {
          if (r < 0.1) treeLot(k, ground, lot);
          else if (techPark ? r < 0.7 : r < 0.3)
            office(k, night, lot, 6 + Math.floor(r2 * 5), officeLit);
          else
            apartment(k, night, lot, 5 + Math.floor(r2 * 4), dayPane, litPane);
          continue;
        }
        if (r < 0.06) treeLot(k, ground, lot);
        else if (techPark ? r < 0.7 : r < 0.22)
          office(k, night, lot, 7 + Math.floor(r2 * 7), officeLit);
        else apartment(k, night, lot, 6 + Math.floor(r2 * 6), dayPane, litPane);
      }
    }
    a += depth + 1.5 + k.hash(ring, 12) * 0.6;
  }
}

interface Lot {
  detail: 0 | 1 | 2;
  seed: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** A row of windows on a face the camera sees, a share of them lit at night. */
function windowsRow(
  k: Kit,
  solid: Geo,
  night: Geo,
  face: Face,
  at: number,
  a0: number,
  a1: number,
  y: number,
  h: number,
  w: number,
  step: number,
  seed: number,
  lit: number,
  day: number,
  glow: number,
) {
  const n = Math.max(1, Math.floor((a1 - a0) / step));
  for (let i = 0; i < n; i++) {
    const m = a0 + ((i + 0.5) * (a1 - a0)) / n;
    pane(solid, face, at + 0.006, m - w / 2, m + w / 2, y, y + h, day);
    if (k.hash(Math.round(seed * 7) + i * 3, Math.round(y * 13) + 7) < lit) {
      pane(night, face, at + 0.014, m - w / 2, m + w / 2, y, y + h, glow);
    }
  }
}

/** A black water tank on a roof. */
function tank(k: Kit, x: number, z: number, y: number, near = true) {
  const id = k.p("tank", { pick: 0 });
  if (!near) {
    k.solid.cbox(x, z, 0.3, 0.3, y, y + 0.32, { top: id });
    return;
  }
  k.solid.prism(x, z, y, y + 0.32, 0.17, 7, id, id);
  k.solid.prism(x, z, y + 0.32, y + 0.36, 0.08, 5, id, id);
}

/**
 * An apartment block: pastel walls, a white band at every floor, windows
 * on the faces the camera sees (some lit at night), balconies, a parapet
 * round the roof with black water tanks and a stair head.
 */
function apartment(
  k: Kit,
  night: Geo,
  lot: Lot,
  floors: number,
  day: number,
  glow: number,
) {
  const { p, solid } = k;
  const hs = Math.round(lot.seed);
  const x0 = lot.x0 + 0.15;
  const x1 = lot.x1 - 0.15;
  const z0 = lot.z0 + 0.15;
  const z1 = lot.z1 - 0.15;
  const H = floors * FLOOR + 0.2;
  const walls = p("aptWalls", {
    pick: Math.floor(k.hash(hs, 21) * 8),
    jit: 0.03,
  });
  const trim = p("aptTrim");
  const roof = p("aptRoof", { pick: Math.floor(k.hash(hs, 27) * 4) });
  solid.box(x0, 0, z0, x1, H, z1, { top: roof, side: walls });
  const band = { top: trim, side: trim };
  for (let f = 1; f <= floors; f++) {
    const y = f * FLOOR + 0.1;
    if (lot.detail === 2 && f < floors) {
      solid.box(
        x0 - 0.04,
        y - 0.05,
        z0 - 0.04,
        x1 + 0.04,
        y + 0.02,
        z1 + 0.04,
        band,
      );
    }
    const wy = (f - 1) * FLOOR + 0.36;
    if (lot.detail === 2) {
      windowsRow(
        k,
        solid,
        night,
        "z",
        z1,
        x0 + 0.1,
        x1 - 0.1,
        wy,
        0.36,
        0.28,
        0.56,
        lot.seed + f,
        0.45,
        day,
        glow,
      );
      windowsRow(
        k,
        solid,
        night,
        "x",
        x1,
        z0 + 0.1,
        z1 - 0.1,
        wy,
        0.36,
        0.28,
        0.56,
        lot.seed + f * 3,
        0.45,
        day,
        glow,
      );
    } else {
      // Far off, a floor's windows are one band, part of it lit at night
      pane(solid, "z", z1 + 0.006, x0 + 0.15, x1 - 0.15, wy, wy + 0.34, day);
      pane(solid, "x", x1 + 0.006, z0 + 0.15, z1 - 0.15, wy, wy + 0.34, day);
      const h = k.hash(hs + f * 13, 29);
      if (h < 0.6) {
        const u = x0 + 0.15 + (x1 - x0 - 0.3) * h * 0.6;
        pane(
          night,
          "z",
          z1 + 0.014,
          u,
          u + (x1 - x0) * 0.4,
          wy,
          wy + 0.34,
          glow,
        );
        const v = z0 + 0.15 + (z1 - z0 - 0.3) * (1 - h) * 0.5;
        pane(
          night,
          "x",
          x1 + 0.014,
          v,
          v + (z1 - z0) * 0.4,
          wy,
          wy + 0.34,
          glow,
        );
      }
    }
    // Balconies on the face towards the camera
    if (lot.detail === 2 && f >= 2) {
      const n = Math.max(1, Math.floor((x1 - x0) / 1.4));
      for (let i = 0; i < n; i++) {
        const m = x0 + ((i + 0.5) * (x1 - x0)) / n;
        const y0 = (f - 1) * FLOOR + 0.12;
        solid.box(m - 0.42, y0, z1, m + 0.42, y0 + 0.06, z1 + 0.26, band);
        solid.box(
          m - 0.42,
          y0 + 0.06,
          z1 + 0.22,
          m + 0.42,
          y0 + 0.28,
          z1 + 0.26,
          {
            top: trim,
            side: walls,
          },
        );
      }
    }
  }
  if (lot.detail === 0) return;
  // The parapet, the tanks, the stair head
  const pt = { top: trim, side: walls };
  solid.box(x0, H, z0, x1, H + 0.16, z0 + 0.08, pt);
  solid.box(x0, H, z1 - 0.08, x1, H + 0.16, z1, pt);
  solid.box(x0, H, z0, x0 + 0.08, H + 0.16, z1, pt);
  solid.box(x1 - 0.08, H, z0, x1, H + 0.16, z1, pt);
  solid.box(x0 + 0.3, H, z0 + 0.3, x0 + 1.1, H + 0.55, z0 + 1.1, {
    top: roof,
    side: walls,
  });
  const tanks = Math.floor(k.hash(hs, 23) * 2.6);
  for (let i = 0; i < tanks; i++) {
    tank(k, x1 - 0.4 - i * 0.45, z0 + 0.45, H, lot.detail === 2);
  }
  // Solar panels in rows on some roofs
  if (k.hash(hs, 25) > 0.6 && x1 - x0 > 2 && z1 - z0 > 2) {
    const panel = { top: p("solar"), side: p("aptTrim") };
    for (let z = z0 + 1.3; z < z1 - 0.4; z += 0.55) {
      solid.box(x0 + 1.3, H + 0.08, z, x1 - 0.3, H + 0.16, z + 0.36, panel);
    }
  }
}

/**
 * A glass office tower: glass on every side, a frame line at every floor,
 * a setback crown with plant on its roof; at night, some floors lit.
 */
function office(k: Kit, night: Geo, lot: Lot, floors: number, glow: number) {
  const { p, solid } = k;
  const hs = Math.round(lot.seed);
  const x0 = lot.x0 + 0.2;
  const x1 = lot.x1 - 0.2;
  const z0 = lot.z0 + 0.2;
  const z1 = lot.z1 - 0.2;
  const glass = p("officeGlass", { pick: Math.floor(k.hash(hs, 31) * 5) });
  const top = p("officeTop");
  const frame = p("officeFrame");
  // A podium in pale stone
  solid.box(x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, FLOOR * 1.3, z1 + 0.1, {
    top,
    side: frame,
  });
  const H = floors * FLOOR;
  solid.box(x0, FLOOR * 1.3, z0, x1, H, z1, { top, side: glass });
  for (let f = 2; f <= floors; f++) {
    const y = f * FLOOR;
    if (lot.detail >= 1) {
      solid.box(x0 - 0.02, y - 0.04, z0 - 0.02, x1 + 0.02, y, z1 + 0.02, {
        top,
        side: frame,
      });
    } else if (f % 2 === 0) {
      // Far off, a frame line every other floor
      pane(solid, "z", z1 + 0.005, x0, x1, y - 0.07, y, frame);
      pane(solid, "x", x1 + 0.005, z0, z1, y - 0.07, y, frame);
    }
    if (f < floors && k.hash(hs + f * 17, 33) < 0.4) {
      pane(
        night,
        "z",
        z1 + 0.02,
        x0 + 0.05,
        x1 - 0.05,
        y + 0.06,
        y + FLOOR - 0.1,
        glow,
      );
      pane(
        night,
        "x",
        x1 + 0.02,
        z0 + 0.05,
        z1 - 0.05,
        y + 0.06,
        y + FLOOR - 0.1,
        glow,
      );
    }
  }
  // Fins up the faces the camera sees
  if (lot.detail === 2) {
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.6) {
      solid.box(x - 0.03, FLOOR * 1.3, z1, x + 0.03, H, z1 + 0.06, {
        top,
        side: frame,
      });
    }
    for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.6) {
      solid.box(x1, FLOOR * 1.3, z - 0.03, x1 + 0.06, H, z + 0.03, {
        top,
        side: frame,
      });
    }
  }
  // The crown: a setback floor, plant, now and then an open frame above
  const inset = Math.min(0.5, (x1 - x0) * 0.18);
  solid.box(
    x0 + inset,
    H,
    z0 + inset,
    x1 - inset,
    H + FLOOR * 0.9,
    z1 - inset,
    {
      top,
      side: glass,
    },
  );
  solid.cbox(
    (x0 + x1) / 2 - 0.3,
    (z0 + z1) / 2,
    0.6,
    0.5,
    H + FLOOR * 0.9,
    H + FLOOR * 1.2,
    {
      top,
      side: frame,
    },
  );
  if (lot.detail > 0 && k.hash(hs, 35) > 0.6) {
    const o = { top: frame, side: frame };
    for (const [fx, fz] of [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ] as const) {
      solid.cbox(fx, fz, 0.08, 0.08, H, H + FLOOR * 1.6, o);
    }
    solid.box(
      x0,
      H + FLOOR * 1.6,
      z0,
      x1,
      H + FLOOR * 1.6 + 0.08,
      z0 + 0.08,
      o,
    );
    solid.box(
      x0,
      H + FLOOR * 1.6,
      z1 - 0.08,
      x1,
      H + FLOOR * 1.6 + 0.08,
      z1,
      o,
    );
    solid.box(
      x0,
      H + FLOOR * 1.6,
      z0,
      x0 + 0.08,
      H + FLOOR * 1.6 + 0.08,
      z1,
      o,
    );
    solid.box(
      x1 - 0.08,
      H + FLOOR * 1.6,
      z0,
      x1,
      H + FLOOR * 1.6 + 0.08,
      z1,
      o,
    );
  }
}

/**
 * A low shop-house: shutters in bright colours on its ground floor, a
 * flat roof with a tank, or an old house under a hipped roof of red tiles.
 */
function shopHouse(
  k: Kit,
  night: Geo,
  lot: Lot,
  floors: number,
  tiled: boolean,
  day: number,
  glow: number,
) {
  const { p, solid } = k;
  const hs = Math.round(lot.seed);
  const x0 = lot.x0 + 0.2;
  const x1 = lot.x1 - 0.2;
  const z0 = lot.z0 + 0.2;
  const z1 = lot.z1 - 0.2;
  const H = floors * FLOOR + 0.15;
  const walls = p("aptWalls", {
    pick: Math.floor(k.hash(hs, 41) * 8),
    jit: 0.04,
  });
  solid.box(x0, 0, z0, x1, H, z1, { top: p("aptRoof"), side: walls });
  // Shutters, and an awning over them
  const far = lot.detail === 0;
  const shutter = (face: Face, at: number, a0: number, a1: number) => {
    if (far) {
      const id = p("shop", { pick: Math.floor(k.hash(hs, 43) * 5) });
      pane(solid, face, at + 0.006, a0 + 0.1, a1 - 0.1, 0.05, 0.6, id);
      pane(night, face, at + 0.014, a0 + 0.2, a1 - 0.2, 0.08, 0.56, glow);
      return;
    }
    const n = Math.max(1, Math.floor((a1 - a0) / 0.9));
    for (let i = 0; i < n; i++) {
      const m = a0 + ((i + 0.5) * (a1 - a0)) / n;
      const id = p("shop", { pick: Math.floor(k.hash(hs + i, 43) * 5) });
      pane(solid, face, at + 0.006, m - 0.32, m + 0.32, 0.05, 0.6, id);
      if (k.hash(hs + i, 45) < 0.6) {
        pane(night, face, at + 0.014, m - 0.3, m + 0.3, 0.08, 0.56, glow);
      }
    }
  };
  shutter("z", z1, x0 + 0.1, x1 - 0.1);
  shutter("x", x1, z0 + 0.1, z1 - 0.1);
  const awning = p("shop", { pick: Math.floor(k.hash(hs, 47) * 5) });
  solid.box(x0, 0.66, z1, x1, 0.72, z1 + 0.3, { top: awning, side: awning });
  for (let f = 2; f <= floors; f++) {
    const wy = (f - 1) * FLOOR + 0.3;
    if (far) {
      pane(solid, "z", z1 + 0.006, x0 + 0.2, x1 - 0.2, wy, wy + 0.34, day);
      pane(solid, "x", x1 + 0.006, z0 + 0.2, z1 - 0.2, wy, wy + 0.34, day);
      continue;
    }
    windowsRow(
      k,
      solid,
      night,
      "z",
      z1,
      x0 + 0.1,
      x1 - 0.1,
      wy,
      0.34,
      0.3,
      0.6,
      lot.seed + f,
      0.5,
      day,
      glow,
    );
    windowsRow(
      k,
      solid,
      night,
      "x",
      x1,
      z0 + 0.1,
      z1 - 0.1,
      wy,
      0.34,
      0.3,
      0.6,
      lot.seed + f * 3,
      0.5,
      day,
      glow,
    );
  }
  if (!tiled) {
    const trim = { top: p("aptTrim"), side: walls };
    solid.box(x0, H, z1 - 0.07, x1, H + 0.14, z1, trim);
    solid.box(x1 - 0.07, H, z0, x1, H + 0.14, z1, trim);
    tank(k, x0 + 0.4, z0 + 0.4, H, lot.detail === 2);
    return;
  }
  // A hipped roof of red tiles, in courses
  const tile = {
    top: p("redTile", { pick: 0 }),
    side: p("redTile", { pick: 1 }),
  };
  let y = H;
  let ax0 = x0 - 0.12;
  let az0 = z0 - 0.12;
  let ax1 = x1 + 0.12;
  let az1 = z1 + 0.12;
  const courses = far ? 3 : 5;
  const step = (Math.min(ax1 - ax0, az1 - az0) / 2 - 0.15) / courses;
  for (let i = 0; i < courses; i++) {
    solid.box(ax0, y, az0, ax1, y + 0.11, az1, tile);
    y += 0.11;
    ax0 += step;
    az0 += step;
    ax1 -= step;
    az1 -= step;
  }
}

/** A tower going up: a concrete frame, floors without walls, a crane over it. */
function construction(k: Kit, lot: Lot, floors: number) {
  const { p, solid } = k;
  const x0 = lot.x0 + 0.3;
  const x1 = lot.x1 - 0.3;
  const z0 = lot.z0 + 0.3;
  const z1 = lot.z1 - 0.3;
  const concrete = { top: p("viaduct"), side: p("viaductSide") };
  for (let f = 0; f <= floors; f++) {
    const y = f * FLOOR;
    solid.box(x0, y, z0, x1, y + 0.1, z1, concrete);
  }
  const H = floors * FLOOR;
  for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 3) {
    for (const z of [z0, z1]) {
      solid.cbox(x, z, 0.12, 0.12, 0, H, concrete);
    }
  }
  const yellow = { top: p("crane"), side: p("crane") };
  const mx = x0 + 0.4;
  const mz = z0 + 0.4;
  const top = H + 3.2;
  solid.cbox(mx, mz, 0.24, 0.24, 0, top, yellow);
  solid.box(mx - 1.6, top, mz - 0.1, mx + 5.5, top + 0.2, mz + 0.1, yellow);
  solid.cbox(mx - 1.3, mz, 0.5, 0.4, top - 0.4, top, { top: p("viaductSide") });
  solid.cbox(mx, mz, 0.3, 0.3, top + 0.2, top + 0.9, yellow);
  solid.cbox(mx + 0.25, mz + 0.25, 0.34, 0.3, top - 0.45, top - 0.05, {
    top: p("crane"),
    side: p("trainGlass"),
  });
  solid.cbox(mx + 3.8, mz, 0.03, 0.03, top - 2.6, top, { top: p("kerbBlack") });
}

/** A lot of trees on grass. */
function treeLot(k: Kit, ground: Geo, lot: Lot) {
  const { x0, x1, z0, z1 } = lot;
  flat(ground, x0, z0, x1, z1, 0.02, k.p("cityLawn"));
  const hs = Math.round(lot.seed);
  const n = Math.max(
    1,
    Math.round(((x1 - x0) * (z1 - z0)) / (lot.detail === 0 ? 9 : 6)),
  );
  for (let i = 0; i < n; i++) {
    const x = x0 + 0.8 + k.hash(hs + i, 51) * Math.max(0.1, x1 - x0 - 1.6);
    const z = z0 + 0.8 + k.hash(hs + i, 53) * Math.max(0.1, z1 - z0 - 1.6);
    cityTree(k, x, z, 0.02, 0.8 + k.hash(hs + i, 55) * 0.5, lot.detail < 2);
  }
}

/** A city tree: a rain tree's spreading crown of a few clumps on a trunk (one clump far off). */
function cityTree(
  k: Kit,
  x: number,
  z: number,
  g: number,
  size: number,
  far = false,
) {
  const paint = {
    top: k.p("cityTreeTop"),
    side: k.p("cityTreeSide"),
    low: k.p("cityTreeLow"),
  };
  const H = 2.1 * size;
  const r = 0.62 * size;
  const base = g + H - r * 0.9;
  k.solid.cbox(x, z, 0.16 * size, 0.16 * size, g, base + r * 0.3, {
    top: k.p("trunk"),
  });
  if (far) {
    clump(k.leaf, x, z, base - r * 0.1, g + H, r * 1.2, paint, 6);
    return;
  }
  clump(k.leaf, x, z, base + r * 0.2, g + H, r, paint, 7);
  const turn = k.hash(Math.round(x * 7), Math.round(z * 7)) * Math.PI * 2;
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * Math.PI * 2;
    clump(
      k.leaf,
      x + Math.cos(a) * r * 0.75,
      z + Math.sin(a) * r * 0.75,
      base,
      base + r * 0.62,
      r * 0.6,
      paint,
      6,
    );
  }
}

/**
 * Auto-rickshaws, cars and buses driving round the park on the road, in
 * two lanes the opposite ways round, bunched now and then as traffic is.
 */
function vehicles(k: Kit, edge: number) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.05,
  });
  const kinds = [AUTO(), CAR(), BUS()];
  const lanes = [
    { d: edge + 0.8, dir: 1, speed: 1.15 },
    { d: edge + ROAD - 0.8, dir: -1, speed: 1.35 },
  ];
  const carColours = [
    0xf2_f2_f0, 0xc8_cc_d0, 0x9a_a0_a8, 0xb8_32_2a, 0x2e_5c_9a, 0x34_38_3e,
    0xe8_e0_d0, 0xf2_f2_f0,
  ];
  const busColours = [0x3a_6a_b8, 0xc8_40_2e, 0x3a_8a_5a];
  const list: { kind: number; lane: number; s0: number; tint: number }[] = [];
  for (const [li, lane] of lanes.entries()) {
    const P = 8 * lane.d;
    let s = k.hash(li, 61) * 4;
    while (s < P - 1.5) {
      const v = k.rand();
      const kind = v < 0.5 ? 0 : v < 0.9 ? 1 : 2;
      const tint =
        kind === 1
          ? (carColours[Math.floor(k.rand() * carColours.length)] ?? 0xff_ff_ff)
          : kind === 2
            ? (busColours[Math.floor(k.rand() * busColours.length)] ??
              0xff_ff_ff)
            : 0xff_ff_ff;
      list.push({ kind, lane: li, s0: s, tint });
      const len = kind === 2 ? 2.3 : kind === 1 ? 0.95 : 0.7;
      // Bunched, then a gap
      s += len + (k.rand() < 0.6 ? k.R(0.25, 0.6) : k.R(2, 6));
    }
  }
  const group = new THREE.Group();
  const meshes = kinds.map((geometry, kind) => {
    const count = list.filter((v) => v.kind === kind).length;
    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      Math.max(1, count),
    );
    mesh.count = count;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const slots = list.map((v) => {
    const mesh = meshes[v.kind] as THREE.InstancedMesh;
    const index = list.filter(
      (w, i) => w.kind === v.kind && i < list.indexOf(v),
    ).length;
    mesh.setColorAt(index, new THREE.Color(v.tint));
    return { ...v, mesh, index };
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  k.mover({
    object: group,
    update: (time) => {
      for (const v of slots) {
        const lane = lanes[v.lane] as (typeof lanes)[number];
        const { d } = lane;
        const P = 8 * d;
        const s = (((v.s0 + lane.dir * lane.speed * time) % P) + P) % P;
        const sideOf = Math.floor(s / (2 * d));
        const u = s - sideOf * 2 * d - d;
        let x = 0;
        let z = 0;
        let dx = 0;
        let dz = 0;
        if (sideOf === 0) [x, z, dx, dz] = [u, -d, 1, 0];
        else if (sideOf === 1) [x, z, dx, dz] = [d, u, 0, 1];
        else if (sideOf === 2) [x, z, dx, dz] = [-u, d, -1, 0];
        else [x, z, dx, dz] = [-d, -u, 0, -1];
        dx *= lane.dir;
        dz *= lane.dir;
        q.setFromAxisAngle(up, Math.atan2(-dz, dx));
        m.compose(at.set(x, 0.01, z), q, one);
        v.mesh.setMatrixAt(v.index, m);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  });
}
