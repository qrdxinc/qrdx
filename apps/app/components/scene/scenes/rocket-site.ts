import * as THREE from "three";
import { ISLAND_VIEW } from "../island-sky";
import { clump } from "./bengaluru-city";
import type { Geo, Kit } from "./island-kit";

/**
 * The launch site round the rocket's code (rocket.ts), on a coast, on the
 * ground. Everything stands past the site's rim (`HALF + rim`): nothing
 * reaches over the code or its quiet zone, and what moves (the gantries'
 * blinking lights) is well outside it.
 *
 * - Launch gantries on the site's back edges, red lattice towers with
 *   blinking lights on top; floodlights and a fence on the apron (rocket.ts).
 * - Scrubland round the site, roads, a gravel crawlerway out to the far pad.
 * - The sea on the left: a sand beach with dunes and palms, the surf's
 *   foam, the water shading from the shallows to deep blue at the horizon.
 * - Behind: a low control hill with the control building and two big
 *   tracking dishes; to the right the tall assembly building, white
 *   spherical tanks and a water tower.
 * - Far behind: an empty launch pad with its tower and lightning masts.
 *   The only rocket is the one in the middle of the code (rocket.ts).
 * - At night: the moon and a ringed planet low in the sky.
 *
 * No names, logos, flags or text. Palette keys (rocket.ts's base palette):
 * `scrub`, `scrubDark`, `sand`, `sandSide`, `wetSand`, `sea`, `seaNear`,
 * `seaDeep`, `foam`, `asphalt`, `roadLine`, `gravel`, `grass`, `grassSide`,
 * `palm`, `palmTrunk`, `wall`, `wallLow`, `glass`, `vab`, `vabPanel`,
 * `vabRoof`, `sphere`, `moon`, `moonDark`, `planet`, `planetRing`, `steel`,
 * `steelLow`, `deck`, `dish`, `dishSide`, `post`.
 */

type V3 = readonly [number, number, number];
const DEG = Math.PI / 180;

/** A triangle and a quad, wound so they face `out` (their normals from the winding). */
export function face(
  geo: Geo,
  pts: readonly V3[],
  id: number,
  out: V3,
  ids?: readonly number[],
) {
  const [a, b, c] = pts as [V3, V3, V3];
  const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0;
  const order = flip ? [...pts].reverse() : [...pts];
  const idOf = (i: number) => {
    const at = flip ? pts.length - 1 - i : i;
    return ids?.[at] ?? id;
  };
  geo.tri(order[0] as V3, order[1] as V3, order[2] as V3, [
    idOf(0),
    idOf(1),
    idOf(2),
  ]);
  if (order.length === 4) {
    geo.tri(order[0] as V3, order[2] as V3, order[3] as V3, [
      idOf(0),
      idOf(2),
      idOf(3),
    ]);
  }
}

/**
 * An upright frustum on (x, z): `r0` round at y0, `r1` at y1, `segments`
 * sides; closed on top with `top` when given. `inward` faces it in (a
 * dish's bowl).
 */
export function frustum(
  geo: Geo,
  x: number,
  z: number,
  y0: number,
  y1: number,
  r0: number,
  r1: number,
  segments: number,
  side: number,
  options: { inward?: boolean; low?: number; top?: number; turn?: number } = {},
) {
  const turn = options.turn ?? Math.PI / segments;
  const low = options.low ?? side;
  const at = (i: number, r: number, y: number): V3 => {
    const a = turn + (i / segments) * Math.PI * 2;
    return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  };
  for (let i = 0; i < segments; i++) {
    const mid = turn + ((i + 0.5) / segments) * Math.PI * 2;
    const sign = options.inward ? -1 : 1;
    const out: V3 = [
      sign * Math.cos(mid) * (y1 - y0),
      (r0 - r1) * sign,
      sign * Math.sin(mid) * (y1 - y0),
    ];
    face(
      geo,
      [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)],
      side,
      out,
      [low, low, side, side],
    );
  }
  if (options.top !== undefined) {
    for (let i = 1; i < segments - 1; i++) {
      face(
        geo,
        [at(0, r1, y1), at(i, r1, y1), at(i + 1, r1, y1)],
        options.top,
        [0, 1, 0],
      );
    }
  }
}

/**
 * A dome on (x, z) from y, `r` round at its foot: `rings` bands up to a
 * point. `from` (radians) cuts it to a cap of a larger sphere, its foot
 * already sloping that much: flatter, and lit more evenly from above.
 */
export function dome(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  r: number,
  segments: number,
  rings: number,
  paint: { low?: number; top: number },
  from = 0,
) {
  const R = r / Math.cos(from);
  const y0 = y - Math.sin(from) * R;
  const at = (j: number) => from + (j / rings) * (Math.PI / 2 - from);
  for (let j = 0; j < rings; j++) {
    const a0 = at(j);
    const a1 = at(j + 1);
    const id = j === 0 && paint.low !== undefined ? paint.low : paint.top;
    frustum(
      geo,
      x,
      z,
      y0 + Math.sin(a0) * R,
      y0 + Math.sin(a1) * R,
      Math.cos(a0) * R,
      j === rings - 1 ? 0.001 : Math.cos(a1) * R,
      segments,
      id,
    );
  }
}

export interface SiteLook {
  /** The site's rim past its quiet zone, in modules */
  rim: number;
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

/** A low-poly ball (an octahedron split once), squashed by `sy`. */
function ball(
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  sy: number,
  top: number,
  low = top,
) {
  const P: V3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const faces = [
    [0, 2, 4],
    [4, 2, 1],
    [1, 2, 5],
    [5, 2, 0],
    [4, 3, 0],
    [1, 3, 4],
    [5, 3, 1],
    [0, 3, 5],
  ] as const;
  const norm = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const mid = (a: V3, b: V3) =>
    norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  const at = (v: V3): V3 => [x + v[0] * r, y + v[1] * r * sy, z + v[2] * r];
  const paint = (v: V3) => (v[1] > -0.2 ? top : low);
  for (const [i, j, l] of faces) {
    const a = P[i] as V3;
    const b = P[j] as V3;
    const c = P[l] as V3;
    const ab = mid(a, b);
    const bc = mid(b, c);
    const ca = mid(c, a);
    for (const [u, v, w] of [
      [a, ab, ca],
      [ab, b, bc],
      [ca, bc, c],
      [ab, bc, ca],
    ] as const) {
      geo.tri(at(u), at(v), at(w), [paint(u), paint(v), paint(w)]);
    }
  }
}

/** A sphere of `rings` × `segments` quads, for the moon and the planet. */
function sphere(
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  rings: number,
  segments: number,
  paintAt: (lat: number, lon: number) => number,
) {
  const at = (i: number, j: number): V3 => {
    const lat = -Math.PI / 2 + (i / rings) * Math.PI;
    const lon = (j / segments) * Math.PI * 2;
    return [
      x + Math.cos(lat) * Math.cos(lon) * r,
      y + Math.sin(lat) * r,
      z + Math.cos(lat) * Math.sin(lon) * r,
    ];
  };
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const id = paintAt(
        -Math.PI / 2 + ((i + 0.5) / rings) * Math.PI,
        ((j + 0.5) / segments) * Math.PI * 2,
      );
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      if (i > 0) geo.tri(a, b, d, [id, id, id]);
      if (i < rings - 1) geo.tri(b, c, d, [id, id, id]);
    }
  }
}

/** A lattice tower: four legs, a girder every storey round it, a deck on top. */
function lattice(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  paint: { deck: number; low: number; steel: number },
  storey = 0.6,
) {
  const t = w * 0.09;
  const o = { top: paint.deck, side: paint.steel, low: paint.low };
  const x0 = x - w / 2;
  const z0 = z - w / 2;
  const x1 = x + w / 2;
  const z1 = z + w / 2;
  for (const [lx, lz] of [
    [x0, z0],
    [x1 - t, z0],
    [x0, z1 - t],
    [x1 - t, z1 - t],
  ] as const) {
    geo.box(lx, y, lz, lx + t, y + h, lz + t, o);
  }
  const gt = t * 0.7;
  for (let yy = y + storey; yy < y + h - storey * 0.4; yy += storey) {
    geo.box(x0, yy, z0, x1, yy + gt, z0 + gt, o);
    geo.box(x0, yy, z1 - gt, x1, yy + gt, z1, o);
    geo.box(x0, yy, z0, x0 + gt, yy + gt, z1, o);
    geo.box(x1 - gt, yy, z0, x1, yy + gt, z1, o);
  }
  geo.box(x0 - t, y + h, z0 - t, x1 + t, y + h + t * 1.2, z1 + t, o);
}

/**
 * Builds the site round the code. Everything stands past the site's rim
 * (`HALF + rim`); the movers stay far outside the code's square.
 */
export function rocketSite(k: Kit, look: SiteLook) {
  const { p, S, HALF, K } = k;
  const yaw = ISLAND_VIEW.yaw[0] * DEG;
  const toCamera = [Math.sin(yaw), Math.cos(yaw)] as const;
  const ahead = (x: number, z: number) => x * toCamera[0] + z * toCamera[1];
  const across = (x: number, z: number) =>
    Math.abs(x * toCamera[1] - z * toCamera[0]);
  const edge = HALF + look.rim;
  const reach = S * 2.4;
  const allRound = HALF * 3 + 2;
  const seen = (x: number, z: number) => {
    const out = Math.max(Math.abs(x), Math.abs(z));
    if (Math.hypot(x, z) > reach * 1.4) return false;
    return !(
      out > allRound &&
      (ahead(x, z) > 10 || across(x, z) > reach * 0.9)
    );
  };

  // The ground catches shadows but casts none
  const groundHolder = new THREE.Group();
  k.add(groundHolder);
  const ground = k.geoOf({ holder: groundHolder, untracked: true });
  k.onLight(() => {
    groundHolder.traverse((o) => {
      o.castShadow = false;
    });
  });
  const solid = k.geoOf({ untracked: true });
  const glow = k.geoOf({
    untracked: true,
    material: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  const hash3 = (key: string, x: number, z: number, jit = 0.02) =>
    p(key, {
      pick: Math.floor(
        k.hash(Math.round(x * 3) + 400, Math.round(z * 5) + 400) * 4,
      ),
      jit,
    });

  // ---------------------------------------------------------------- the coast
  // The shore runs along z on the left (−x), gently curved
  const shoreAt = (z: number) => {
    const back = Math.max(0, -edge - z);
    return -(
      edge +
      6 +
      2.2 * Math.sin(z * 0.06 + 1) +
      1.4 * Math.sin(z * 0.13) +
      back * Math.min(1.1, back / 12)
    );
  };
  const BEACH = 3.4;
  const T = 4;
  const from = -Math.ceil((reach * 1.4) / T) * T;
  for (let x = from; x < -from; x += T) {
    for (let z = from; z < -from; z += T) {
      const inner = x >= -edge && x + T <= edge && z >= -edge && z + T <= edge;
      if (inner || !seen(x + T / 2, z + T / 2)) continue;
      // Land past the beach (the tiles meet the shore in strips)
      const shore = Math.max(shoreAt(z), shoreAt(z + T)) + BEACH;
      if (x + T <= shore) continue;
      const x0 = Math.max(x, shore);
      const id = hash3("scrub", x, z, 0.015);
      flat(ground, x0, z, x + T, z + T, -0.01, id);
    }
  }
  // The beach, the surf and the sea, in strips along the shore
  const STEP = 2;
  const seaY = -0.32;
  const sand = p("sand", { pick: 0 });
  const sand2 = p("sand", { pick: 1 });
  const wet = p("wetSand");
  const foam = p("foam", { pick: 0 });
  const seaNear = p("seaNear", { pick: 0 });
  const sea = p("sea", { pick: 0 });
  const deep = p("seaDeep", { pick: 0 });
  const horizon = -reach * 3.2;
  for (let z = from; z < -from; z += STEP) {
    const s0 = shoreAt(z);
    const s1 = shoreAt(z + STEP);
    if (!seen(s0, z + STEP / 2) && !seen(s0 - 20, z + STEP / 2)) continue;
    const strip = (
      a0: number,
      a1: number,
      b0: number,
      b1: number,
      y: number,
      id0: number,
      id1 = id0,
    ) =>
      ground.quad(
        [
          [a0, y, z],
          [a1, y, z + STEP],
          [b1, y, z + STEP],
          [b0, y, z],
        ],
        [0, 1, 0],
        [id0, id0, id1, id1],
      );
    // Dry sand up to the scrub, wet sand to the water's edge
    strip(
      s0 + 0.9,
      s1 + 0.9,
      s0 + BEACH + 1.4,
      s1 + BEACH + 1.4,
      -0.02,
      sand,
      sand2,
    );
    strip(s0 - 0.2, s1 - 0.2, s0 + 0.9, s1 + 0.9, -0.08, wet, sand);
    // The surf's foam, a little out, and a second line further out
    strip(s0 - 1.1, s1 - 1.1, s0 - 0.2, s1 - 0.2, seaY + 0.02, foam, wet);
    const w = 0.5 + 0.3 * Math.sin(z * 0.4);
    strip(s0 - 3.6 - w, s1 - 3.6 - w, s0 - 3.2, s1 - 3.2, seaY + 0.015, foam);
    // The water: the shallows, then blue, deep out to the horizon
    strip(s0 - 9, s1 - 9, s0 - 1.1, s1 - 1.1, seaY, sea, seaNear);
    strip(s0 - 40, s1 - 40, s0 - 9, s1 - 9, seaY, deep, sea);
    strip(horizon, horizon, s0 - 40, s1 - 40, seaY, deep);
  }
  // Wave crests out on the water
  for (let i = 0; i < 60; i++) {
    const z = from + k.hash(i, 7) * (-from - from);
    const x = shoreAt(z) - 5 - k.hash(i, 9) * 34;
    if (!seen(x, z)) continue;
    const l = 0.8 + k.hash(i, 11) * 1.6;
    flat(ground, x - 0.12, z - l, x + 0.12, z + l, seaY + 0.01, foam);
  }
  // Dunes along the beach: low grassy humps, palms here and there
  const grassTop = p("grass", { pick: 0 });
  const grassSide = p("grassSide");
  const palmLeaf = p("palm", { pick: 0 });
  const trunk = p("palmTrunk");
  for (let z = from + 1; z < -from; z += 2.6) {
    const x = shoreAt(z) + BEACH + 0.8;
    if (!seen(x, z)) continue;
    const h = k.hash(Math.round(z * 3), 5);
    clump(
      solid,
      x + h * 1.5,
      z,
      -0.02,
      0.25 + h * 0.35,
      0.8 + h * 0.8,
      { top: grassTop, side: grassSide, low: p("sandSide") },
      6,
      0.6,
    );
    if (h > 0.55 && ahead(x, z) < edge * 1.8)
      palm(solid, x + 1.5, z + 0.6, 2.6 + h * 1.6, trunk, palmLeaf);
  }

  // Low scrub bushes over the land, never on the site, the roads or the hill
  const bushTop = p("scrubDark", { pick: 0 });
  const bushSide = p("scrubDark", { pick: 1 });
  for (let i = 0; i < 160; i++) {
    const x = (k.hash(i, 3) * 2 - 1) * reach;
    const z = (k.hash(i, 13) * 2 - 1) * reach;
    if (Math.max(Math.abs(x), Math.abs(z)) < edge + 1.5) continue;
    if (x < shoreAt(z) + BEACH + 2 || !seen(x, z)) continue;
    if (Math.abs(x - (edge + 3)) < 2 || Math.abs(z - (edge + 3.5)) < 2)
      continue;
    const r = 0.35 + k.hash(i, 23) * 0.5;
    clump(
      solid,
      x,
      z,
      -0.01,
      r * 0.9,
      r,
      { top: bushTop, side: bushSide },
      5,
      0.5,
    );
  }

  // ---------------------------------------------------------------- roads and the crawlerway
  const asphalt = (x: number, z: number) => hash3("asphalt", x, z, 0.015);
  const line = p("roadLine");
  const roadX = edge + 3;
  // A road down the right side and one across the front, from the dunes on
  for (let z = -reach; z < reach; z += 4) {
    if (!seen(roadX, z)) continue;
    flat(ground, roadX - 1.2, z, roadX + 1.2, z + 4, 0.002, asphalt(roadX, z));
    flat(ground, roadX - 0.05, z + 0.6, roadX + 0.05, z + 2.4, 0.006, line);
  }
  const roadZ = edge + 3.5;
  for (let x = shoreAt(roadZ) + BEACH + 2; x < reach; x += 4) {
    if (!seen(x, roadZ)) continue;
    flat(ground, x, roadZ - 1.2, x + 4, roadZ + 1.2, 0.003, asphalt(x, roadZ));
    flat(ground, x + 0.6, roadZ - 0.05, x + 2.4, roadZ + 0.05, 0.007, line);
  }
  // The far pad: well behind the site, left of the middle rocket as the
  // angled camera sees it (the two never line up), short of the beach
  const padX = -S * 1.36;
  const padZ = -S * 1.42;
  // The crawlerway: two gravel lanes from the site's back to the far pad
  const gravel = p("gravel", { pick: 0 });
  const crawlZ0 = -edge - 0.5;
  for (let z = crawlZ0; z > padZ + 5; z -= 3) {
    const t = (crawlZ0 - z) / (crawlZ0 - padZ);
    const x = padX * t - S * 0.42 * (1 - t);
    for (const dx of [-1.6, 1.6]) {
      flat(ground, x + dx - 0.7, z - 3, x + dx + 0.7, z, 0.004, gravel);
    }
  }

  // ---------------------------------------------------------------- behind: the control hill
  const hillX = -S * 0.26;
  const hillZ = -S * 0.98;
  const hillR = S * 0.13 + 4;
  const hillH = 2.6 * K;
  {
    const top = p("grass", { pick: 1 });
    const side = p("grassSide");
    const rings = 3;
    for (let j = 0; j < rings; j++) {
      const r0 = hillR * (1 - j / rings);
      const r1 =
        hillR * (1 - (j + 1) / rings) + (j === rings - 1 ? hillR * 0.35 : 0);
      const y0 = hillH * Math.sin(((j / rings) * Math.PI) / 2);
      const y1 = hillH * Math.sin((((j + 1) / rings) * Math.PI) / 2);
      frustum(
        solid,
        hillX,
        hillZ,
        y0 - 0.01,
        y1,
        r0,
        Math.max(r1, hillR * 0.35),
        18,
        top,
        {
          low: j === 0 ? side : top,
          top: j === rings - 1 ? top : undefined,
        },
      );
    }
    // The control building on its top: white walls, a dark band of glass
    const wall = p("wall", { pick: 0 });
    const wallLow = p("wallLow");
    const glass = p("glass", { pick: 0 });
    const lit = p("window", { lit: [0.2, 0.5, 1.6] });
    const y = hillH;
    const bw = 5 * K;
    const bd = 3 * K;
    const bh = 1.5 * K;
    solid.box(
      hillX - bw / 2,
      y - 0.1,
      hillZ - bd / 2,
      hillX + bw / 2,
      y + bh,
      hillZ + bd / 2,
      {
        top: p("vabRoof"),
        side: wall,
        low: wallLow,
      },
    );
    solid.box(
      hillX - bw / 2 - 0.02,
      y + bh * 0.45,
      hillZ - bd / 2 - 0.02,
      hillX + bw / 2 + 0.02,
      y + bh * 0.8,
      hillZ + bd / 2 + 0.02,
      {
        top: glass,
        side: glass,
      },
    );
    glow.box(
      hillX - bw / 2 + 0.2,
      y + bh * 0.5,
      hillZ + bd / 2 + 0.03,
      hillX + bw / 2 - 0.2,
      y + bh * 0.75,
      hillZ + bd / 2 + 0.04,
      {
        top: glass,
        side: lit,
      },
    );
    // Two big tracking dishes on its flanks, tipped up towards the sky
    for (const [dx, dz, tilt] of [
      [-hillR * 0.55, hillR * 0.1, 30],
      [hillR * 0.45, -hillR * 0.35, 40],
    ] as const) {
      trackingDish(
        k,
        solid,
        hillX + dx,
        hillZ + dz,
        hillH * 0.55,
        2.2 * K,
        tilt,
      );
    }
  }

  // ---------------------------------------------------------------- right: the assembly building, tanks, a water tower
  {
    const vx = -S * 0.3;
    const vz = -S * 1.42;
    const w = 7 * K;
    const d = 9 * K;
    const h = 11 * K;
    const vab = p("vab", { pick: 0 });
    const panel = p("vabPanel", { pick: 0 });
    solid.box(vx - w / 2, 0, vz - d / 2, vx + w / 2, h, vz + d / 2, {
      top: p("vabRoof"),
      side: vab,
      low: p("wallLow"),
    });
    // Vertical panel bands and the tall door on the faces the camera sees
    for (let i = 0; i < 4; i++) {
      const a = vz - d / 2 + ((i + 0.5) * d) / 4;
      solid.box(
        vx + w / 2,
        h * 0.08,
        a - 0.35,
        vx + w / 2 + 0.04,
        h * 0.96,
        a + 0.35,
        { top: panel },
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = vx - w / 2 + ((i + 0.5) * w) / 3;
      solid.box(
        a - 0.35,
        h * 0.08,
        vz + d / 2,
        a + 0.35,
        h * 0.96,
        vz + d / 2 + 0.04,
        { top: panel },
      );
    }
    glow.box(
      vx - 1.1 * K,
      0,
      vz + d / 2 + 0.05,
      vx + 1.1 * K,
      h * 0.7,
      vz + d / 2 + 0.07,
      {
        top: panel,
        side: p("door", { lit: [0.3, 0.45, 1.3] }),
      },
    );
    // White spherical tanks on legs, a water tower
    const white = p("sphere", { pick: 0 });
    const legs = p("post");
    for (const [sx, sz, r] of [
      [vx + w / 2 + 4 * K, vz + d / 2 + 1 * K, 1.6 * K],
      [vx + w / 2 + 8 * K, vz + d / 2 - 2 * K, 1.4 * K],
    ] as const) {
      for (const [lx, lz] of [
        [-0.6, -0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [0.6, 0.6],
      ] as const) {
        solid.cbox(sx + lx * r, sz + lz * r, 0.16, 0.16, 0, r * 1.1, {
          top: legs,
        });
      }
      ball(solid, sx, r * 1.35, sz, r, 1, white, p("tankLow"));
    }
    const tx = vx + w / 2 + 11 * K;
    const tz = vz + d / 2 + 2 * K;
    solid.cbox(tx, tz, 0.2, 0.2, 0, 4.2 * K, { top: legs });
    ball(solid, tx, 4.6 * K, tz, 1.1 * K, 0.8, white, p("tankLow"));
  }

  // ---------------------------------------------------------------- far behind: an empty pad and its tower
  // F: the far complex's scale (it stands well back, so it reads small).
  // No rocket stands there: the one rocket is the one in the middle of the code
  const F = 0.62 * K;
  const towerH = 14 * F;
  const mastH = 16 * F;
  {
    const steel = p("steel", { pick: 0 });
    const low = p("steelLow");
    const deck = p("deck", { pick: 0 });
    const tower = { deck, low, steel };
    // The pad: a concrete square
    solid.box(padX - 7 * F, 0, padZ - 7 * F, padX + 7 * F, 0.5, padZ + 7 * F, {
      top: p("rim", { pick: 0 }),
      side: p("rimSide"),
    });
    lattice(
      solid,
      padX + 4 * F,
      padZ - 2.2 * F,
      0.5,
      2.4 * F,
      towerH,
      tower,
      1.4 * F,
    );
    // Lightning towers round it
    for (const [dx, dz] of [
      [-6, -6],
      [6, -6],
      [-6, 6],
    ] as const) {
      solid.cbox(padX + dx * F, padZ + dz * F, 0.22, 0.22, 0, mastH, {
        top: deck,
        side: p("mast"),
      });
    }
  }
  // ---------------------------------------------------------------- the site's launch gantries, blinking
  const beaconA: [number, number, number][] = [];
  const beaconB: [number, number, number][] = [];
  {
    const steel = p("steel", { pick: 1 });
    const low = p("steelLow");
    const deck = p("deck", { pick: 0 });
    const N = k.N;
    const Q = k.Q;
    const outRow = -Q - 2;
    // Along the back edge (−z) and the left edge (−x), every few modules
    const spots: [number, number][] = [];
    for (let c = -Q + 2; c < N + Q - 2; c += 7) spots.push([outRow, c]);
    for (let r = -Q + 5; r < N + Q - 6; r += 7) spots.push([r, outRow]);
    for (const [i, [r, c]] of spots.entries()) {
      const x = k.X0(c) + 0.5;
      const z = k.Z0(r) + 0.5;
      const g = k.G(r, c);
      const h = 2.6 + k.hash(r + 50, c + 50) * 1.2;
      lattice(solid, x, z, g, 0.8, h, { deck, low, steel }, 0.5);
      (i % 2 === 0 ? beaconA : beaconB).push([x, g + h + 0.2, z]);
    }
    // The far tower's top and the lightning towers blink too
    beaconA.push([padX + 4 * F, 0.5 + towerH + 0.4, padZ - 2.2 * F]);
    beaconB.push([padX - 6 * F, mastH + 0.2, padZ - 6 * F]);
    beaconB.push([padX + 6 * F, mastH + 0.2, padZ - 6 * F]);
    beaconA.push([padX - 6 * F, mastH + 0.2, padZ + 6 * F]);
  }
  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xff_3a_2a });
  const beaconGeometry = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  for (const [list, phase] of [
    [beaconA, 0],
    [beaconB, 0.5],
  ] as const) {
    const mesh = new THREE.InstancedMesh(
      beaconGeometry,
      beaconMaterial,
      list.length,
    );
    const m = new THREE.Matrix4();
    for (const [i, [x, y, z]] of list.entries()) {
      mesh.setMatrixAt(i, m.makeTranslation(x, y, z));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    k.mover({
      object: mesh,
      update: (time) => {
        mesh.visible = !k.motion || (time * 0.9 + phase) % 1 < 0.5;
      },
    });
  }

  // ---------------------------------------------------------------- at night: the moon and a ringed planet, low
  const night = new THREE.Group();
  k.add(night);
  {
    const geo = k.geoOf({
      holder: night,
      untracked: true,
      material: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
    });
    const moon = p("moon", { pick: 0, lit: [1, 1, 1.15] });
    const moonDark = p("moonDark", { lit: [1, 1, 1.15] });
    sphere(geo, -S * 3.4, S * 0.36, -S * 2.7, S * 0.12, 10, 16, (lat, lon) =>
      Math.sin(lat * 3 + lon * 2) > 0.55 || Math.sin(lon * 5 - lat * 2) > 0.8
        ? moonDark
        : moon,
    );
    const planet = [0, 1, 2].map((i) =>
      p("planet", { pick: i, lit: [1, 1, 1.1] }),
    );
    const px = -S * 2.1;
    const py = S * 0.24;
    const pz = -S * 4.2;
    const pr = S * 0.15;
    sphere(geo, px, py, pz, pr, 12, 20, (lat) => {
      const b = Math.floor((lat + Math.PI / 2) * 3.2) % 3;
      return planet[b] as number;
    });
    // The ring, tilted
    const ring = p("planetRing", { pick: 0, lit: [1, 1, 1.1] });
    const ring2 = p("planetRing", { pick: 1, lit: [1, 1, 1.1] });
    const tilt = 18 * DEG;
    const at = (a: number, r: number): V3 => {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      return [px + x, py + z * Math.sin(tilt), pz + z * Math.cos(tilt)];
    };
    const segs = 36;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      for (const [r0, r1, id] of [
        [pr * 1.35, pr * 1.7, ring],
        [pr * 1.75, pr * 2.05, ring2],
      ] as const) {
        geo.quad(
          [at(a0, r0), at(a0, r1), at(a1, r1), at(a1, r0)],
          [0, 1, 0],
          [id, id, id, id],
        );
      }
    }
  }
  k.onLight((light) => {
    night.visible = light === "night";
  });
}

/** A palm: a leaning trunk, a fan of fronds. */
function palm(
  geo: Geo,
  x: number,
  z: number,
  h: number,
  trunk: number,
  leaf: number,
) {
  const lean = 0.5;
  geo.box(x - 0.09, 0, z - 0.09, x + 0.09, h * 0.5, z + 0.09, { top: trunk });
  geo.box(
    x - 0.08 + lean * 0.4,
    h * 0.5,
    z - 0.08,
    x + 0.08 + lean * 0.4,
    h,
    z + 0.08,
    { top: trunk },
  );
  const cx = x + lean * 0.4;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const ex = cx + Math.cos(a) * 1.1;
    const ez = z + Math.sin(a) * 1.1;
    const sx = -Math.sin(a) * 0.18;
    const sz = Math.cos(a) * 0.18;
    geo.tri(
      [cx - sx, h, z - sz],
      [cx + sx, h, z + sz],
      [ex, h - 0.5, ez],
      [leaf, leaf, leaf],
    );
    geo.tri(
      [cx + sx, h, z + sz],
      [cx - sx, h, z - sz],
      [ex, h - 0.5, ez],
      [leaf, leaf, leaf],
    );
  }
}

/** A big tracking dish on a pedestal, its bowl tipped `tilt` degrees from straight up. */
function trackingDish(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  r: number,
  tilt: number,
) {
  const white = k.p("dish", { pick: 0 });
  const side = k.p("dishSide");
  frustum(geo, x, z, y - 0.1, y + r * 0.7, r * 0.3, r * 0.2, 8, side, {
    top: side,
  });
  // The bowl, built upright then tipped about the x axis round its foot
  const holder = new THREE.Group();
  const local = k.geoOf({ holder, untracked: true });
  const y0 = r * 0.05;
  frustum(local, 0, 0, y0, y0 + r * 0.38, r * 0.2, r, 16, white, {
    inward: true,
  });
  frustum(local, 0, 0, y0 - 0.06, y0 + r * 0.38 - 0.06, r * 0.2, r, 16, side);
  local.cbox(0, 0, 0.1, 0.1, y0, y0 + r * 0.9, { top: white, side });
  local.cbox(0, 0, r * 0.18, r * 0.18, y0 + r * 0.85, y0 + r, {
    top: white,
    side,
  });
  holder.position.set(x, y + r * 0.7, z);
  holder.rotation.x = tilt * DEG;
  holder.rotation.y = 30 * DEG;
  k.add(holder);
}
