import * as THREE from "three";
import type { Geo, Kit } from "./island-kit";
import {
  type Counter,
  counterSetting,
  quadToward,
  rod,
  triToward,
  turnToView,
} from "./island-settings";

/**
 * The pizzeria round the pizza (pizza.ts): a wood-fired oven glowing at the
 * back, and real-size things in little groups on the counter, all outside
 * the code and its quiet zone, in the frame turned to the angled view (x
 * across the view, z towards the camera). Sizes are in `u`, a real-size
 * unit (a short link's pizza is about 46 u across, a real pizza's 34 cm).
 *
 * Palette keys (pizza.ts): the oven's `ovenBrick` (a list), `ovenMortar`,
 * `ovenFace`, `ovenArch`, `ovenLedge`, `ovenSoot`, `ovenMouth`, `ovenFloor`, `ember`
 * (a list), `fire` (a list, deep to pale), `wood`, `woodEnd`; on the
 * counter `tomatoReal`, `tomatoRealLow`, `tomatoSheen`, `calyx`,
 * `crateWood`, `crateWoodSide`, `cheeseCut`, `cheeseFleck`, `rind`,
 * `slate`, `bowl`, `bowlSide`, `oliveGreen`, `oliveBlack`, `burlap`,
 * `burlapSide`, `steel`, `steelSide`, `handle`, `chilli` (a list), `lid`,
 * `glassSheen`, `pot`, `potSide`, `potSoil`, `basilLeaf` (a list),
 * `basilLeafTip`, `basilStem`, `doughReal`, `doughRealLow`, `flour` (a
 * list), `pin`, `pinEnd`, `oil`, `oilLow`, `oilCap`, `pizzaBox`,
 * `pizzaBoxSide`, `pizzaBoxEdge`.
 */

type V3 = readonly [number, number, number];

const UP: V3 = [0, 1, 0];
const FRONT: V3 = [0, 0, 1];

/** A square beam from `a` to `b`, `w` thick (stems, handles, vines). */
function beam(geo: Geo, a: V3, b: V3, w: number, paint: number) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0] as number, d[1] as number, d[2] as number) || 1;
  const dx = (d[0] as number) / len;
  const dy = (d[1] as number) / len;
  const dz = (d[2] as number) / len;
  // Two sides square to the beam
  const ref = Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let s1 = [
    dy * (ref[2] as number) - dz * (ref[1] as number),
    dz * (ref[0] as number) - dx * (ref[2] as number),
    dx * (ref[1] as number) - dy * (ref[0] as number),
  ];
  const l1 = Math.hypot(s1[0] as number, s1[1] as number, s1[2] as number);
  s1 = s1.map((v) => ((v as number) / l1) * (w / 2));
  const s2 = [
    dy * (s1[2] as number) - dz * (s1[1] as number),
    dz * (s1[0] as number) - dx * (s1[2] as number),
    dx * (s1[1] as number) - dy * (s1[0] as number),
  ];
  const corner = (p: V3, i: number, j: number): V3 => [
    p[0] + i * (s1[0] as number) + j * (s2[0] as number),
    p[1] + i * (s1[1] as number) + j * (s2[1] as number),
    p[2] + i * (s1[2] as number) + j * (s2[2] as number),
  ];
  const ids = [paint, paint, paint, paint] as const;
  for (const [i0, j0, i1, j1] of [
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
    [-1, 1, 1, 1],
  ] as const) {
    const out: V3 = [
      (i0 + i1) * (s1[0] as number) + (j0 + j1) * (s2[0] as number),
      (i0 + i1) * (s1[1] as number) + (j0 + j1) * (s2[1] as number),
      (i0 + i1) * (s1[2] as number) + (j0 + j1) * (s2[2] as number),
    ];
    quadToward(
      geo,
      [
        corner(a, i0, j0),
        corner(a, i1, j1),
        corner(b, i1, j1),
        corner(b, i0, j0),
      ],
      out,
      ids,
    );
  }
}

/**
 * A faceted ball (rings of quads, not stacked discs), its middle at
 * (x, y, z), `squash` flattening it; painted `top` over its crown, `side`
 * round its middle and `low` under it.
 */
export function orb(
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  paint: { low?: number; side: number; top: number },
  { rings = 7, segments = 12, squash = 1 } = {},
) {
  const at = (i: number, j: number): V3 => {
    const phi = (j / rings) * Math.PI;
    const th = (i / segments) * Math.PI * 2;
    return [
      x + Math.sin(phi) * Math.cos(th) * r,
      y + Math.cos(phi) * r * squash,
      z + Math.sin(phi) * Math.sin(th) * r,
    ];
  };
  const paintAt = (j: number) =>
    j / rings < 0.3
      ? paint.top
      : j / rings < 0.62
        ? paint.side
        : (paint.low ?? paint.side);
  for (let j = 0; j < rings; j++) {
    const top = paintAt(j);
    const low = paintAt(j + 1);
    for (let i = 0; i < segments; i++) {
      const phi = ((j + 0.5) / rings) * Math.PI;
      const th = ((i + 0.5) / segments) * Math.PI * 2;
      const out: V3 = [
        Math.sin(phi) * Math.cos(th),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(th),
      ];
      if (j === 0) {
        triToward(geo, at(i, 0), at(i + 1, 1), at(i, 1), out, [top, low, low]);
      } else if (j === rings - 1) {
        triToward(geo, at(i, j), at(i + 1, j), at(i, rings), out, [
          top,
          top,
          low,
        ]);
      } else {
        quadToward(
          geo,
          [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
          out,
          [top, top, low, low],
        );
      }
    }
  }
}

/**
 * A turned shape with sloped facets (not stacked discs): `profile` is
 * [radius, height] from the foot up, each ring painted by `paints` (one
 * paint, or one a ring), capped at the top with `cap` when given. Returns
 * its top's height.
 */
export function lathe(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  profile: readonly (readonly [number, number])[],
  paints: number | readonly number[],
  { cap, segments = 14 }: { cap?: number; segments?: number } = {},
) {
  const paintAt = (k: number) =>
    typeof paints === "number"
      ? paints
      : (paints[Math.min(k, paints.length - 1)] as number);
  const ring = (k: number, i: number): V3 => {
    const [r, h] = profile[k] as readonly [number, number];
    const a = (i / segments) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  };
  for (let k = 0; k + 1 < profile.length; k++) {
    const [r0, h0] = profile[k] as readonly [number, number];
    const [r1, h1] = profile[k + 1] as readonly [number, number];
    const p0 = paintAt(k);
    const p1 = paintAt(k + 1);
    for (let i = 0; i < segments; i++) {
      const am = ((i + 0.5) / segments) * Math.PI * 2;
      quadToward(
        geo,
        [ring(k, i), ring(k, i + 1), ring(k + 1, i + 1), ring(k + 1, i)],
        [Math.cos(am) * (h1 - h0), r0 - r1, Math.sin(am) * (h1 - h0)],
        [p0, p0, p1, p1],
      );
    }
  }
  const last = profile.length - 1;
  const [rt, ht] = profile[last] as readonly [number, number];
  if (cap !== undefined && rt > 0) {
    for (let i = 0; i < segments; i++) {
      triToward(geo, ring(last, i), ring(last, i + 1), [x, y + ht, z], UP, [
        cap,
        cap,
        cap,
      ]);
    }
  }
  return y + ht;
}

// ------------------------------------------------------------------ the oven

/**
 * A wood-fired oven at the back: a round brick dome on a brick stand, its
 * arched mouth to the view with a stone ledge, logs and embers inside and
 * irregular flames, orange to yellow, that flicker with motion. Its warm
 * light reaches the counter round it and stops well short of the code.
 */
function woodOven(k: Kit, room: Counter) {
  const { frame, u, counter } = room;
  const { solid } = frame;
  const { p, R } = k;
  const ox = -14 * u;
  const oz = -80 * u;
  const RD = 24 * u;
  const HD = 17 * u;
  const floor = counter + 6 * u;
  const fz = oz + RD + 6 * u;
  const brick = (i: number) => p("ovenBrick", { pick: ((i % 4) + 4) % 4 });
  const mortar = p("ovenMortar");
  // The stand: mortar behind, courses of brick on its front
  solid.box(ox - RD - u, counter, oz - RD - u, ox + RD + u, floor, fz, {
    top: p("ovenLedge"),
    side: mortar,
  });
  const course = 2.6 * u;
  const long = 7 * u;
  for (let row = 0, y = counter; y < floor - 0.5 * u; row++, y += course) {
    const shift = row % 2 ? long / 2 : 0;
    for (let x = ox - RD - u - shift; x < ox + RD + u; x += long) {
      const xa = Math.max(ox - RD - u, x + 0.25 * u);
      const xb = Math.min(ox + RD + u, x + long - 0.25 * u);
      if (xb <= xa) continue;
      const b = brick(row * 3 + Math.round(x / long));
      solid.quad(
        [
          [xa, y + 0.25 * u, fz + 0.05 * u],
          [xb, y + 0.25 * u, fz + 0.05 * u],
          [xb, Math.min(floor, y + course) - 0.2 * u, fz + 0.05 * u],
          [xa, Math.min(floor, y + course) - 0.2 * u, fz + 0.05 * u],
        ],
        FRONT,
        [b, b, b, b],
      );
    }
  }
  // A stone ledge in front of the mouth
  solid.box(
    ox - 13 * u,
    floor - 1.2 * u,
    fz - 2 * u,
    ox + 13 * u,
    floor + 0.3 * u,
    fz + 4 * u,
    {
      top: p("ovenLedge"),
      side: k.pmix(p("ovenLedge"), mortar, 0.4),
    },
  );
  // The dome: a mortar shell, bricks in courses over it, a cap
  const rings = 13;
  const segs = 28;
  const top = Math.PI * 0.47;
  const at = (a: number, b: number, rr: number): V3 => [
    ox + Math.cos(b) * Math.cos(a) * rr,
    floor + Math.sin(a) * HD * (rr / RD),
    oz + Math.sin(b) * Math.cos(a) * rr,
  ];
  for (let ri = 0; ri < rings; ri++) {
    const a0 = (ri / rings) * top;
    const a1 = ((ri + 1) / rings) * top;
    const n = Math.max(8, Math.round(segs * Math.cos((a0 + a1) / 2)));
    const offset = (ri % 2) * 0.5;
    for (let si = 0; si < n; si++) {
      const b0 = ((si + offset) / n) * Math.PI * 2;
      const b1 = ((si + 1 + offset) / n) * Math.PI * 2;
      const bm = (b0 + b1) / 2;
      const am = (a0 + a1) / 2;
      const out: V3 = [
        Math.cos(bm) * Math.cos(am),
        Math.sin(am),
        Math.sin(bm) * Math.cos(am),
      ];
      quadToward(
        solid,
        [
          at(a0, b0, RD * 0.985),
          at(a0, b1, RD * 0.985),
          at(a1, b1, RD * 0.985),
          at(a1, b0, RD * 0.985),
        ],
        out,
        [mortar, mortar, mortar, mortar],
      );
      const ga = (a1 - a0) * 0.12;
      const gb = (b1 - b0) * 0.06;
      const b = brick(ri * 7 + si);
      quadToward(
        solid,
        [
          at(a0 + ga, b0 + gb, RD),
          at(a0 + ga, b1 - gb, RD),
          at(a1 - ga, b1 - gb, RD),
          at(a1 - ga, b0 + gb, RD),
        ],
        out,
        [b, b, b, b],
      );
    }
  }
  const apex: V3 = [ox, floor + HD, oz];
  for (let si = 0; si < 16; si++) {
    const b0 = (si / 16) * Math.PI * 2;
    const b1 = ((si + 1) / 16) * Math.PI * 2;
    triToward(solid, at(top, b0, RD), at(top, b1, RD), apex, UP, [
      brick(si),
      brick(si),
      brick(si),
    ]);
  }
  // The facade round the mouth: plaster, an arch of bricks, a stone coping
  const face = p("ovenFace");
  const faces = [face, face, face, face] as const;
  const W = 12 * u;
  const ri = 6.5 * u;
  const ro = 8.5 * u;
  const cy = floor + 4.5 * u;
  const yT = cy + ro + 2 * u;
  const back = oz + Math.sqrt(RD * RD - W * W) - 2 * u;
  const deep = 9 * u;
  const backZ = fz - deep;
  quadToward(
    solid,
    [
      [ox - W, floor, fz],
      [ox - ri, floor, fz],
      [ox - ri, cy, fz],
      [ox - W, cy, fz],
    ],
    FRONT,
    faces,
  );
  quadToward(
    solid,
    [
      [ox + ri, floor, fz],
      [ox + W, floor, fz],
      [ox + W, cy, fz],
      [ox + ri, cy, fz],
    ],
    FRONT,
    faces,
  );
  quadToward(
    solid,
    [
      [ox - W, floor, back],
      [ox - W, floor, fz],
      [ox - W, yT, fz],
      [ox - W, yT, back],
    ],
    [-1, 0, 0],
    faces,
  );
  quadToward(
    solid,
    [
      [ox + W, floor, back],
      [ox + W, floor, fz],
      [ox + W, yT, fz],
      [ox + W, yT, back],
    ],
    [1, 0, 0],
    faces,
  );
  solid.box(
    ox - W - 0.7 * u,
    yT,
    back,
    ox + W + 0.7 * u,
    yT + 0.9 * u,
    fz + 0.7 * u,
    {
      top: p("ovenLedge"),
      side: k.pmix(p("ovenLedge"), mortar, 0.3),
    },
  );
  const hit = (a: number): V3 => {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const tSide =
      Math.abs(c) > 1e-6 ? W / Math.abs(c) : Number.POSITIVE_INFINITY;
    const tTop = sn > 1e-6 ? (yT - cy) / sn : Number.POSITIVE_INFINITY;
    const t = Math.min(tSide, tTop);
    return [ox + c * t, cy + sn * t, fz];
  };
  const pt = (a: number, r: number, z: number): V3 => [
    ox + Math.cos(a) * r,
    cy + Math.sin(a) * r,
    z,
  ];
  const soot = p("ovenSoot");
  const voussoirs = 13;
  for (let i = 0; i < voussoirs; i++) {
    const a0 = (i / voussoirs) * Math.PI;
    const a1 = ((i + 1) / voussoirs) * Math.PI;
    const g = 0.05;
    const arch = p("ovenArch", { jit: 0.06 });
    const lip = fz + 0.4 * u;
    quadToward(
      solid,
      [
        pt(a0 + g, ri, lip),
        pt(a0 + g, ro, lip),
        pt(a1 - g, ro, lip),
        pt(a1 - g, ri, lip),
      ],
      FRONT,
      [arch, arch, arch, arch],
    );
    // The arch's outer edge, and its soffit sooted deeper in
    const am = (a0 + a1) / 2;
    quadToward(
      solid,
      [pt(a0, ro, lip), pt(a1, ro, lip), pt(a1, ro, fz), pt(a0, ro, fz)],
      [Math.cos(am), Math.sin(am), 0],
      [arch, arch, arch, arch],
    );
    quadToward(
      solid,
      [pt(a0, ri, lip), pt(a1, ri, lip), pt(a1, ri, backZ), pt(a0, ri, backZ)],
      [-Math.cos(am), -Math.sin(am), 0],
      [arch, arch, soot, soot],
    );
    // The plaster out to the facade's edge
    const q0 = hit(a0);
    const q1 = hit(a1);
    quadToward(solid, [pt(a0, ro, fz), q0, q1, pt(a1, ro, fz)], FRONT, faces);
    if (Math.abs(q0[1] - q1[1]) > 1e-6 && Math.abs(q0[0] - q1[0]) > 1e-6) {
      const corner: V3 = [
        Math.abs(q0[0] - ox) > Math.abs(q1[0] - ox) ? q0[0] : q1[0],
        yT,
        fz,
      ];
      triToward(solid, q0, corner, q1, FRONT, [face, face, face]);
    }
  }
  // The tunnel's walls and the dark beyond
  const dark = p("ovenMouth");
  quadToward(
    solid,
    [
      [ox - ri, floor, fz],
      [ox - ri, cy, fz],
      [ox - ri, cy, backZ],
      [ox - ri, floor, backZ],
    ],
    [1, 0, 0],
    [face, face, soot, soot],
  );
  quadToward(
    solid,
    [
      [ox + ri, floor, fz],
      [ox + ri, cy, fz],
      [ox + ri, cy, backZ],
      [ox + ri, floor, backZ],
    ],
    [-1, 0, 0],
    [face, face, soot, soot],
  );
  quadToward(
    solid,
    [
      [ox - ri, floor, backZ],
      [ox + ri, floor, backZ],
      [ox + ri, cy, backZ],
      [ox - ri, cy, backZ],
    ],
    FRONT,
    [dark, dark, dark, dark],
  );
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI;
    const a1 = ((i + 1) / 12) * Math.PI;
    triToward(
      solid,
      [ox, cy, backZ],
      pt(a0, ri, backZ),
      pt(a1, ri, backZ),
      FRONT,
      [dark, dark, dark],
    );
  }
  // A short flue on top of the facade
  solid.box(
    ox - 2.4 * u,
    yT + 0.9 * u,
    fz - 6 * u,
    ox + 2.4 * u,
    yT + 9 * u,
    fz - 1.4 * u,
    { top: soot, side: brick(2) },
  );
  solid.box(
    ox - 3 * u,
    yT + 9 * u,
    fz - 6.6 * u,
    ox + 3 * u,
    yT + 10 * u,
    fz - 0.8 * u,
    { top: soot, side: brick(3) },
  );

  // The fire: its own unlit mesh, so it glows; it flickers with motion
  const holder = turnToView(new THREE.Group());
  const base = new THREE.Group();
  base.position.set(ox, floor, fz - 6 * u);
  holder.add(base);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const fire = k.geoOf({ holder: base, untracked: true, material });
  const lit = [1.5, 1.8, 2.4] as const;
  const fireAt = (i: number) => p("fire", { pick: i, lit });
  // The floor of the oven glowing, brightest under the fire
  const glowFloor = p("ovenFloor", { lit: [1.2, 1.5, 2] });
  const emberFloor = p("ember", { pick: 0, lit });
  quadToward(
    fire,
    [
      [-ri, 0.05 * u, 6 * u],
      [ri, 0.05 * u, 6 * u],
      [ri, 0.05 * u, -3 * u],
      [-ri, 0.05 * u, -3 * u],
    ],
    UP,
    [glowFloor, glowFloor, emberFloor, emberFloor],
  );
  // Embers: a bed of small coals
  for (let i = 0; i < 70; i++) {
    const x = R(-ri * 0.9, ri * 0.9);
    const z = R(-3 * u, 2.5 * u);
    const s = R(0.35, 0.8) * u;
    const e = p("ember", { pick: i % 3, lit });
    fire.box(
      x - s / 2,
      0.05 * u,
      z - s / 2,
      x + s / 2,
      0.05 * u + R(0.2, 0.5) * u,
      z + s / 2,
      { top: e, side: e },
    );
  }
  // Logs across the bed, charred, their ends and undersides glowing
  for (const [y, z, x0, x1, r] of [
    [1, -1.5, -5.5, 4, 1.1],
    [1.1, 0.8, -3.5, 5.5, 1],
    [2.4, -0.4, -4.5, 3, 0.9],
  ] as const) {
    rod(
      solid,
      x0 * u + ox,
      x1 * u + ox,
      floor + y * u,
      fz - 6 * u + z * u,
      r * u,
      p("wood"),
      p("woodEnd"),
      8,
    );
    const e = p("ember", { pick: 1, lit });
    fire.box(
      x0 * u,
      y * u - r * u * 0.95,
      z * u - r * u * 0.5,
      x1 * u,
      y * u - r * u * 0.6,
      z * u + r * u * 0.5,
      { top: e, side: e },
    );
  }
  // Flames: irregular tongues, deep orange at the root to yellow at the tip
  const tongues = 11;
  for (let i = 0; i < tongues; i++) {
    const cx = -ri * 0.8 + (i / (tongues - 1)) * ri * 1.6 + R(-0.5, 0.5) * u;
    const middle = 1 - Math.abs(cx) / (ri * 1.1);
    const height = R(3.5, 6.5) * u * (0.5 + middle * 0.7);
    const width = R(1.4, 2.4) * u;
    const z = R(-2.5, 0.5) * u;
    const levels = 6;
    let x = cx;
    let lastL: V3 = [cx - width / 2, 0.6 * u, z];
    let lastR: V3 = [cx + width / 2, 0.6 * u, z];
    for (let l = 1; l <= levels; l++) {
      const t = l / levels;
      x += R(-0.35, 0.35) * width * (0.4 + t);
      const w = width * (1 - t) ** 0.85 * R(0.75, 1.15);
      const y = 0.6 * u + t * height;
      const left: V3 = [x - w / 2, y, z];
      const right: V3 = [x + w / 2, y, z];
      const c0 = fireAt(Math.min(3, Math.floor(((l - 1) / levels) * 4)));
      const c1 = fireAt(Math.min(3, Math.floor((l / levels) * 4)));
      quadToward(fire, [lastL, lastR, right, left], FRONT, [c0, c0, c1, c1]);
      lastL = left;
      lastR = right;
    }
  }
  // The oven's warm light: it falls on the counter and the things near it
  // and stops (its cut-off distance) well short of the pizza's code
  const light = new THREE.PointLight(0xff_8a_3c, 0, 26 * u, 2);
  light.position.set(ox, floor + 5 * u, fz + 1 * u);
  holder.add(light);
  const LEVEL = { day: 0.5, golden: 0.9, night: 1.7 } as const;
  let level: number = LEVEL.golden;
  k.onLight((id) => {
    level = LEVEL[id];
    light.intensity = 90 * u * u * level;
  });
  k.mover({
    object: holder,
    update: (time) => {
      const f = k.motion
        ? 0.88 +
          0.08 * Math.sin(time * 9.3) +
          0.05 * Math.sin(time * 14.7 + 1.3) +
          0.03 * Math.sin(time * 23.1 + 0.4)
        : 0.92;
      material.color.setScalar(f);
      base.scale.y = k.motion
        ? 0.94 + 0.1 * Math.sin(time * 6.1) * Math.sin(time * 2.3 + 1)
        : 1;
      light.intensity = 90 * u * u * level * f;
    },
  });
}

// ------------------------------------------------------------------ on the counter

/** A tomato with its sheen and its green star, `r` round, sitting at (x, z); returns its top. */
function tomatoAt(
  k: Kit,
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
) {
  const { p } = k;
  const red = p("tomatoReal");
  orb(
    geo,
    x,
    y + r * 0.86,
    z,
    r,
    { top: red, side: red, low: p("tomatoRealLow") },
    { squash: 0.86 },
  );
  // The sheen, where the window's light catches it
  const sheen = p("tomatoSheen");
  orb(
    geo,
    x + r * 0.3,
    y + r * 1.32,
    z + r * 0.38,
    r * 0.22,
    { top: sheen, side: sheen },
    { squash: 0.35, segments: 6, rings: 3 },
  );
  const cy = y + r * 1.72;
  const calyx = p("calyx");
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const tip: V3 = [
      x + Math.cos(a) * r * 0.62,
      cy - r * 0.05,
      z + Math.sin(a) * r * 0.62,
    ];
    const l: V3 = [
      x + Math.cos(a - 0.32) * r * 0.18,
      cy + 0.02 * r,
      z + Math.sin(a - 0.32) * r * 0.18,
    ];
    const rr: V3 = [
      x + Math.cos(a + 0.32) * r * 0.18,
      cy + 0.02 * r,
      z + Math.sin(a + 0.32) * r * 0.18,
    ];
    triToward(geo, l, tip, rr, UP, [calyx, calyx, calyx]);
  }
  return cy;
}

/** Cherry tomatoes on the vine, along a gentle curve. */
function vineTomatoes(
  k: Kit,
  geo: Geo,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  n: number,
  r: number,
  y: number,
) {
  const tops: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t + k.R(-0.3, 0.3) * r;
    const z = z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * r * 0.9;
    const top = tomatoAt(k, geo, x, y, z, r * k.R(0.9, 1.08));
    tops.push([x, top, z]);
  }
  // The vine: a stalk over them, a short stem down to each
  const stem = k.p("calyx");
  for (let i = 0; i + 1 < tops.length; i++) {
    const a = tops[i] as V3;
    const b = tops[i + 1] as V3;
    beam(
      geo,
      [a[0], a[1] + r * 0.7, a[2]],
      [b[0], b[1] + r * 0.7, b[2]],
      r * 0.22,
      stem,
    );
  }
  for (const t of tops)
    beam(geo, t, [t[0], t[1] + r * 0.7, t[2]], r * 0.16, stem);
}

/** A slatted wooden crate, tomatoes heaped in it. */
function tomatoCrate(
  k: Kit,
  geo: Geo,
  cx: number,
  cz: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const hw = 8 * u;
  const hd = 5.5 * u;
  const h = 6.5 * u;
  const wood = { top: p("crateWood"), side: p("crateWoodSide") };
  geo.box(cx - hw, y, cz - hd, cx + hw, y + 0.8 * u, cz + hd, wood);
  for (const [px, pz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    geo.cbox(
      cx + px * (hw - 0.6 * u),
      cz + pz * (hd - 0.6 * u),
      1.2 * u,
      1.2 * u,
      y,
      y + h,
      wood,
    );
  }
  for (const [y0, y1] of [
    [1.2, 3.4],
    [4.2, 6.4],
  ] as const) {
    geo.box(
      cx - hw,
      y + y0 * u,
      cz + hd - 0.6 * u,
      cx + hw,
      y + y1 * u,
      cz + hd,
      wood,
    );
    geo.box(
      cx - hw,
      y + y0 * u,
      cz - hd,
      cx + hw,
      y + y1 * u,
      cz - hd + 0.6 * u,
      wood,
    );
    geo.box(
      cx - hw,
      y + y0 * u,
      cz - hd,
      cx - hw + 0.6 * u,
      y + y1 * u,
      cz + hd,
      wood,
    );
    geo.box(
      cx + hw - 0.6 * u,
      y + y0 * u,
      cz - hd,
      cx + hw,
      y + y1 * u,
      cz + hd,
      wood,
    );
  }
  const r = 2.5 * u;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      tomatoAt(
        k,
        geo,
        cx - hw + r + 0.9 * u + i * (2 * r + 0.2 * u) + R(-0.3, 0.3) * u,
        y + 1.6 * u,
        cz - hd + r + 0.6 * u + j * (2 * r + 0.1 * u),
        r,
      );
    }
  }
  for (const [dx, dz] of [
    [-2.2, -0.8],
    [2.6, 0.6],
    [0, 1.6],
  ] as const) {
    tomatoAt(k, geo, cx + dx * u, y + 4.4 * u, cz + dz * u, r * 0.95);
  }
}

/** A wedge of hard cheese on a slate: pale cut faces with flecks, a darker rind. */
function cheeseWedge(
  k: Kit,
  geo: Geo,
  cx: number,
  cz: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  geo.box(cx - 9 * u, y, cz - 5.5 * u, cx + 9 * u, y + 0.8 * u, cz + 5.5 * u, {
    top: p("slate"),
    side: k.pmix(p("slate"), p("rind"), 0.15),
  });
  const y0 = y + 0.8 * u;
  const h = 5.5 * u;
  // The point towards the front left, the rind round the back right
  const apex: [number, number] = [cx - 6 * u, cz + 2.6 * u];
  const arc: [number, number][] = [];
  for (let i = 0; i <= 5; i++) {
    const a = -0.75 + (i / 5) * 0.65;
    arc.push([apex[0] + Math.cos(a) * 11 * u, apex[1] + Math.sin(a) * 11 * u]);
  }
  const mid = arc[3] as [number, number];
  const centroid: [number, number] = [
    apex[0] + (mid[0] - apex[0]) * 0.62,
    apex[1] + (mid[1] - apex[1]) * 0.62,
  ];
  const away = (a: [number, number], b: [number, number]): V3 => [
    (a[0] + b[0]) / 2 - centroid[0],
    0,
    (a[1] + b[1]) / 2 - centroid[1],
  ];
  const cut = p("cheeseCut");
  const rind = p("rind");
  const top = y0 + h;
  for (let i = 0; i + 1 < arc.length; i++) {
    const a = arc[i] as [number, number];
    const b = arc[i + 1] as [number, number];
    triToward(
      geo,
      [apex[0], top, apex[1]],
      [a[0], top, a[1]],
      [b[0], top, b[1]],
      UP,
      [cut, cut, cut],
    );
    quadToward(
      geo,
      [
        [a[0], y0, a[1]],
        [b[0], y0, b[1]],
        [b[0], top, b[1]],
        [a[0], top, a[1]],
      ],
      away(a, b),
      [rind, rind, rind, rind],
    );
    // The rind's band round the top's edge
    const ain: V3 = [
      a[0] + (apex[0] - a[0]) * 0.07,
      top + 0.02 * u,
      a[1] + (apex[1] - a[1]) * 0.07,
    ];
    const bin: V3 = [
      b[0] + (apex[0] - b[0]) * 0.07,
      top + 0.02 * u,
      b[1] + (apex[1] - b[1]) * 0.07,
    ];
    quadToward(
      geo,
      [[a[0], top + 0.02 * u, a[1]], [b[0], top + 0.02 * u, b[1]], bin, ain],
      UP,
      [rind, rind, rind, rind],
    );
  }
  for (const end of [arc[0], arc.at(-1)] as [number, number][]) {
    quadToward(
      geo,
      [
        [apex[0], y0, apex[1]],
        [end[0], y0, end[1]],
        [end[0], top, end[1]],
        [apex[0], top, apex[1]],
      ],
      away(apex, end),
      [cut, cut, cut, cut],
    );
  }
  // Crumbly flecks on the cut top
  for (let i = 0; i < 16; i++) {
    const t = R(0.2, 0.85);
    const a = arc[Math.floor(R(0.1, 0.9) * (arc.length - 1))] as [
      number,
      number,
    ];
    const x = apex[0] + (a[0] - apex[0]) * t;
    const z = apex[1] + (a[1] - apex[1]) * t;
    const w = R(0.25, 0.5) * u;
    geo.box(x - w / 2, top, z - w / 2, x + w / 2, top + 0.05 * u, z + w / 2, {
      top: p("cheeseFleck"),
    });
  }
}

/** A small glazed bowl heaped with green and black olives. */
function oliveBowl(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const glaze = p("bowlSide");
  const rim = lathe(
    geo,
    x,
    z,
    y,
    [
      [2.4 * u, 0],
      [3.2 * u, 0.5 * u],
      [4.3 * u, 1.7 * u],
      [5 * u, 3 * u],
      [4.6 * u, 3.1 * u],
    ],
    [glaze, glaze, glaze, glaze, p("bowl")],
    { cap: p("bowl"), segments: 18 },
  );
  for (let i = 0; i < 16; i++) {
    const a = R(0, Math.PI * 2);
    const d = R(0, 3.2) * u;
    const lift = (1 - d / (3.6 * u)) * 1.4 * u;
    const ox = x + Math.cos(a) * d;
    const oz = z + Math.sin(a) * d;
    const green = i % 3 !== 0;
    const c = p(green ? "oliveGreen" : "oliveBlack", { jit: 0.04 });
    orb(
      geo,
      ox,
      rim + lift,
      oz,
      1.05 * u,
      { top: c, side: c },
      { squash: 0.8, segments: 8, rings: 5 },
    );
    geo.cbox(
      ox + 0.25 * u,
      oz + 0.3 * u,
      0.3 * u,
      0.3 * u,
      rim + lift + 0.76 * u,
      rim + lift + 0.86 * u,
      { top: p("glassSheen") },
    );
  }
}

/** A burlap flour sack, its neck rolled down, a scoop out and flour spilt round. */
function flourSack(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const sack = p("burlap");
  const side = p("burlapSide");
  const flour = p("flour", { pick: 0 });
  const dust = p("flour", { pick: 1 });
  // A sack slumped a little, its neck rolled down, paler at the roll
  const roll = k.pmix(sack, flour, 0.3);
  const top = lathe(
    geo,
    x,
    z,
    y,
    [
      [4.6 * u, 0],
      [5.4 * u, 1.4 * u],
      [5.7 * u, 4.4 * u],
      [5.3 * u, 7.4 * u],
      [4.6 * u, 8.8 * u],
      [5.1 * u, 9.4 * u],
      [5.1 * u, 10.4 * u],
      [4.3 * u, 10.7 * u],
    ],
    [side, sack, sack, sack, sack, roll, roll, roll],
    { segments: 12 },
  );
  // The flour inside, heaped
  lathe(
    geo,
    x,
    z,
    top - 0.3 * u,
    [
      [4.3 * u, 0],
      [3.2 * u, 0.9 * u],
      [1.6 * u, 1.5 * u],
      [0.2 * u, 1.7 * u],
    ],
    flour,
    { segments: 12 },
  );
  // A steel scoop on the counter, flour heaped in it
  const sx = x + 6.2 * u;
  const sz = z + 6.5 * u;
  lathe(
    geo,
    sx,
    sz,
    y,
    [
      [1.6 * u, 0],
      [1.9 * u, 1.8 * u],
      [1.6 * u, 1.9 * u],
    ],
    [p("steelSide"), p("steel"), p("steel")],
    { cap: flour, segments: 12 },
  );
  lathe(
    geo,
    sx,
    sz,
    y + 1.9 * u,
    [
      [1.5 * u, 0],
      [0.8 * u, 0.6 * u],
      [0.1 * u, 0.8 * u],
    ],
    flour,
    { segments: 12 },
  );
  beam(
    geo,
    [sx - 1.4 * u, y + 1.4 * u, sz - 1 * u],
    [sx - 5.5 * u, y + 2.4 * u, sz - 4.2 * u],
    0.8 * u,
    p("handle"),
  );
  // Spilt flour: low mounds and a trail
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const fx = x + 3 * u + t * 7 * u + R(-1, 1) * u;
    const fz = z + 3 * u + t * 6 * u + R(-1, 1) * u;
    const r = R(1, 2.8) * u * (1 - t * 0.5);
    lathe(
      geo,
      fx,
      fz,
      y,
      [
        [r * 1.4, 0],
        [r, R(0.06, 0.12) * u],
        [r * 0.5, R(0.15, 0.35) * u],
      ],
      [dust, flour, flour],
      { cap: flour, segments: 9 },
    );
  }
}

/** A pizza cutter lying on the counter: its steel wheel and its handle. */
function pizzaCutter(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p } = k;
  geo.prism(x, z, y, y + 0.35 * u, 3.3 * u, 20, p("steel"), p("steelSide"));
  geo.prism(
    x,
    z,
    y + 0.35 * u,
    y + 0.6 * u,
    0.9 * u,
    10,
    p("steelSide"),
    p("steelSide"),
  );
  const end: V3 = [x + 8 * u, y + 0.9 * u, z - 4.5 * u];
  beam(
    geo,
    [x + 1.6 * u, y + 0.5 * u, z - 0.9 * u],
    [x + 3.4 * u, y + 0.8 * u, z - 1.9 * u],
    0.7 * u,
    p("steel"),
  );
  beam(geo, [x + 3.4 * u, y + 0.8 * u, z - 1.9 * u], end, 1.5 * u, p("handle"));
}

/** A glass jar of chilli flakes with a steel lid. */
function chilliJar(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const flakes = p("chilli", { pick: 0 });
  const glass = k.pmix(p("glassSheen"), flakes, 0.25);
  geo.prism(x, z, y, y + 0.4 * u, 2.5 * u, 14, glass, glass);
  geo.prism(x, z, y + 0.4 * u, y + 5.2 * u, 2.6 * u, 14, flakes, flakes);
  geo.prism(x, z, y + 5.2 * u, y + 7.2 * u, 2.6 * u, 14, glass, glass);
  for (let i = 0; i < 34; i++) {
    const a = R(0, Math.PI * 2);
    const yy = y + R(0.6, 5) * u;
    const c = p("chilli", { pick: 1 + (i % 2) });
    const px = x + Math.cos(a) * 2.62 * u;
    const pz = z + Math.sin(a) * 2.62 * u;
    geo.box(
      px - 0.16 * u,
      yy,
      pz - 0.16 * u,
      px + 0.16 * u,
      yy + 0.26 * u,
      pz + 0.16 * u,
      { top: c, side: c },
    );
  }
  // The glass's sheen: a thin pale stripe towards the window
  geo.box(
    x + 1.5 * u,
    y + 1.2 * u,
    z + 1.9 * u,
    x + 1.9 * u,
    y + 6.6 * u,
    z + 2.15 * u,
    { top: p("glassSheen"), side: p("glassSheen") },
  );
  geo.prism(x, z, y + 7.2 * u, y + 7.5 * u, 2.2 * u, 14, glass, glass);
  geo.prism(
    x,
    z,
    y + 7.5 * u,
    y + 8.9 * u,
    2.5 * u,
    14,
    p("lid"),
    p("steelSide"),
  );
}

/** A basil leaf: a pointed oval with a raised midrib, from `at` out along `a`, tilted up. */
export function leaf(
  geo: Geo,
  at: V3,
  a: number,
  length: number,
  width: number,
  tilt: number,
  top: number,
  tip: number,
) {
  const dx = Math.cos(a) * Math.cos(tilt);
  const dz = Math.sin(a) * Math.cos(tilt);
  const dy = Math.sin(tilt);
  const px = -Math.sin(a);
  const pz = Math.cos(a);
  const along = (t: number, side: number, lift = 0): V3 => [
    at[0] + dx * length * t + px * side,
    at[1] + dy * length * t + lift,
    at[2] + dz * length * t + pz * side,
  ];
  const b = along(0, 0);
  const t = along(1, 0);
  const m = along(0.45, 0, width * 0.18);
  const l = along(0.42, width / 2);
  const r = along(0.42, -width / 2);
  const l2 = along(0.75, width * 0.3);
  const r2 = along(0.75, -width * 0.3);
  triToward(geo, b, l, m, UP, [top, top, top]);
  triToward(geo, b, m, r, UP, [top, top, top]);
  triToward(geo, l, l2, m, UP, [top, top, top]);
  triToward(geo, m, r2, r, UP, [top, top, top]);
  triToward(geo, l2, t, m, UP, [top, tip, top]);
  triToward(geo, m, t, r2, UP, [top, tip, top]);
}

/** A terracotta pot of basil: a bush of short stems, pairs of real leaves on each. */
function basilPot(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const pot = p("pot");
  const potSide = p("potSide");
  const rim = lathe(
    geo,
    x,
    z,
    y,
    [
      [3 * u, 0],
      [3.7 * u, 4.6 * u],
      [4.4 * u, 4.8 * u],
      [4.4 * u, 6.2 * u],
      [3.9 * u, 6.3 * u],
    ],
    [potSide, potSide, pot, pot, pot],
    { segments: 16 },
  );
  geo.prism(
    x,
    z,
    rim - 0.9 * u,
    rim - 0.5 * u,
    3.95 * u,
    16,
    p("potSoil"),
    p("potSoil"),
  );
  const stems = 11;
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * Math.PI * 2 + R(-0.3, 0.3);
    const lean = R(0.2, 0.55);
    const h = R(3.5, 7) * u;
    const start = s < 3 ? 0.3 : R(1, 2.6);
    const foot: V3 = [
      x + Math.cos(a) * start * u,
      rim - 0.5 * u,
      z + Math.sin(a) * start * u,
    ];
    const head: V3 = [
      foot[0] + Math.cos(a) * h * lean,
      foot[1] + h,
      foot[2] + Math.sin(a) * h * lean,
    ];
    beam(geo, foot, head, 0.32 * u, p("basilStem"));
    const nodes = 2 + Math.floor(R(0, 2));
    for (let n = 0; n < nodes; n++) {
      const t = 0.4 + (n / nodes) * 0.6;
      const node: V3 = [
        foot[0] + (head[0] - foot[0]) * t,
        foot[1] + (head[1] - foot[1]) * t,
        foot[2] + (head[2] - foot[2]) * t,
      ];
      const size = (1.45 - t * 0.5) * u;
      const turn = n % 2 ? Math.PI / 2 : 0;
      for (const side of [0, Math.PI]) {
        const c = p("basilLeaf", { jit: 0.05 });
        leaf(
          geo,
          node,
          a + turn + side + R(-0.35, 0.35),
          3.3 * size,
          2.3 * size,
          R(0.05, 0.45),
          c,
          p("basilLeafTip"),
        );
      }
    }
    // The young leaves at the top, folded up
    for (const side of [0, Math.PI]) {
      leaf(
        geo,
        head,
        a + side + 0.8,
        2.1 * u,
        1.4 * u,
        0.8,
        p("basilLeafTip"),
        p("basilLeafTip"),
      );
    }
  }
}

/** Dough balls on a floured patch. */
function doughBalls(
  k: Kit,
  geo: Geo,
  balls: readonly (readonly [number, number, number])[],
  y: number,
  u: number,
) {
  const { p, R } = k;
  for (const [x, z, r] of balls) {
    for (let i = 0; i < 3; i++) {
      geo.prism(
        x + R(-1.5, 1.5) * u,
        z + R(-1.5, 1.5) * u,
        y,
        y + 0.05 * u,
        r * R(1.2, 1.6),
        12,
        p("flour", { pick: 0 }),
        p("flour", { pick: 1 }),
      );
    }
    orb(
      geo,
      x,
      y + r * 0.66,
      z,
      r,
      {
        top: p("flour", { pick: 0 }),
        side: p("doughReal"),
        low: p("doughRealLow"),
      },
      { squash: 0.68, segments: 14, rings: 7 },
    );
  }
}

/** A rolling pin with its handles. */
function rollingPin(
  k: Kit,
  geo: Geo,
  x0: number,
  x1: number,
  z: number,
  y: number,
  u: number,
) {
  const { p } = k;
  rod(geo, x0, x1, y + 1.5 * u, z, 1.5 * u, p("pin"), p("pinEnd"), 14);
  rod(
    geo,
    x0 - 3 * u,
    x0,
    y + 1.5 * u,
    z,
    0.7 * u,
    p("pinEnd"),
    p("pinEnd"),
    10,
  );
  rod(
    geo,
    x1,
    x1 + 3 * u,
    y + 1.5 * u,
    z,
    0.7 * u,
    p("pinEnd"),
    p("pinEnd"),
    10,
  );
}

/** A bottle of olive oil, no label. */
function oilBottle(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p } = k;
  const oil = p("oil");
  const low = p("oilLow");
  const top = lathe(
    geo,
    x,
    z,
    y,
    [
      [2.5 * u, 0],
      [2.6 * u, 0.3 * u],
      [2.6 * u, 8.4 * u],
      [2.2 * u, 9.6 * u],
      [1.2 * u, 10.6 * u],
      [0.8 * u, 11.4 * u],
      [0.8 * u, 14.2 * u],
    ],
    [low, low, oil, oil, oil, oil, oil],
    { cap: oil, segments: 16 },
  );
  geo.box(
    x + 1.5 * u,
    y + 1 * u,
    z + 1.9 * u,
    x + 1.9 * u,
    y + 8 * u,
    z + 2.15 * u,
    { top: p("glassSheen"), side: p("glassSheen") },
  );
  lathe(
    geo,
    x,
    z,
    top,
    [
      [0.95 * u, 0],
      [0.95 * u, 1.5 * u],
      [0.7 * u, 1.7 * u],
    ],
    p("oilCap"),
    { cap: p("oilCap"), segments: 10 },
  );
}

/** A head of garlic: papery cloves round a pointed top. */
function garlic(k: Kit, geo: Geo, x: number, z: number, y: number, u: number) {
  const { p } = k;
  const skin = p("garlic");
  const shade = p("garlicSide");
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    orb(
      geo,
      x + Math.cos(a) * 0.9 * u,
      y + 1.4 * u,
      z + Math.sin(a) * 0.9 * u,
      1.3 * u,
      { top: skin, side: skin, low: shade },
      { squash: 1.05, segments: 8, rings: 5 },
    );
  }
  orb(
    geo,
    x,
    y + 1.8 * u,
    z,
    1.4 * u,
    { top: skin, side: skin, low: shade },
    { squash: 1.1, segments: 8, rings: 5 },
  );
  beam(geo, [x, y + 3 * u, z], [x + 0.2 * u, y + 4.2 * u, z], 0.35 * u, shade);
}

/** A wooden pepper mill. */
function pepperMill(
  k: Kit,
  geo: Geo,
  x: number,
  z: number,
  y: number,
  u: number,
) {
  const { p } = k;
  const wood = p("pin");
  const dark = p("pinEnd");
  const top = lathe(
    geo,
    x,
    z,
    y,
    [
      [1.7 * u, 0],
      [1.7 * u, 0.6 * u],
      [1.3 * u, 1.4 * u],
      [1.2 * u, 3.6 * u],
      [1.6 * u, 4.2 * u],
      [1.6 * u, 4.6 * u],
      [1.2 * u, 5.4 * u],
      [1.3 * u, 7 * u],
      [1.6 * u, 7.6 * u],
      [1 * u, 8.4 * u],
    ],
    [dark, wood, wood, wood, dark, dark, wood, wood, wood, wood],
    { cap: wood, segments: 12 },
  );
  geo.prism(x, z, top, top + 0.8 * u, 0.45 * u, 8, p("steel"), p("steelSide"));
}

/** A few basil leaves dropped on the counter. */
function looseLeaves(
  k: Kit,
  geo: Geo,
  spots: readonly (readonly [number, number])[],
  y: number,
  u: number,
) {
  for (const [x, z] of spots) {
    leaf(
      geo,
      [x, y + 0.05 * u, z],
      k.R(0, Math.PI * 2),
      3 * u,
      2 * u,
      0.04,
      k.p("basilLeaf"),
      k.p("basilLeafTip"),
    );
  }
}

/** A stack of plain pizza boxes, a little askew. */
function pizzaBoxes(
  k: Kit,
  geo: Geo,
  x0: number,
  z0: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  let at = y;
  for (let i = 0; i < 5; i++) {
    const dx = R(-1.2, 1.2) * u;
    const dz = R(-1.2, 1.2) * u;
    const x = x0 + dx;
    const z = z0 + dz;
    geo.box(x, at, z, x + 42 * u, at + 2.2 * u, z + 42 * u, {
      top: p("pizzaBox"),
      side: p("pizzaBoxSide"),
    });
    geo.box(
      x + 0.3 * u,
      at + 2.2 * u,
      z + 0.3 * u,
      x + 41.7 * u,
      at + 2.6 * u,
      z + 41.7 * u,
      { top: p("pizzaBox"), side: p("pizzaBoxEdge") },
    );
    geo.box(x, at + 2.6 * u, z, x + 42 * u, at + 4.6 * u, z + 42 * u, {
      top: p("pizzaBox"),
      side: p("pizzaBoxSide"),
    });
    at += 4.6 * u;
  }
}

/** Firewood stacked by the oven. */
function firewood(
  k: Kit,
  geo: Geo,
  x0: number,
  x1: number,
  z: number,
  y: number,
  u: number,
) {
  const { p, R } = k;
  const r = 1.7 * u;
  for (let row = 0; row < 3; row++) {
    const n = 4 - row;
    for (let i = 0; i < n; i++) {
      const lz = z + (i - (n - 1) / 2) * 2 * r * 1.02;
      const lx0 = x0 + R(-1.5, 1.5) * u;
      const lx1 = x1 + R(-1.5, 1.5) * u;
      rod(
        geo,
        lx0,
        lx1,
        y + r + row * r * 1.72,
        lz,
        r * R(0.85, 1.05),
        p("wood", { jit: 0.05 }),
        p("woodEnd"),
        8,
      );
    }
  }
}

/**
 * The kitchen round the pizza: the board, the counter and its wall
 * (island-settings.ts), the oven, and the real things in little groups.
 */
export function pizzaKitchen(
  k: Kit,
  radius: number,
  /**
   * Generate stands other food here (components/scene/generated): its own
   * stand instead of the board (`board: false`), its foot `lift` over the
   * counter. Left out, the pizza's board, as the scene draws it.
   */
  stand: { board?: boolean; flour?: boolean; lift?: number } = {},
) {
  const room = counterSetting(k, { radius, ...stand });
  const { frame, u, counter } = room;
  const geo = frame.solid;
  woodOven(k, room);
  firewood(k, geo, -72 * u, -52 * u, -78 * u, counter, u);
  // The things on the counter, a little under real size so the pizza leads
  const v = 0.72 * u;
  // Everything stands behind the board, in little groups either side of the
  // oven's mouth, where the angled view is wide enough to hold them
  // On the left, at the back: a crate of tomatoes, a bowl of olives, the
  // flour sack with its scoop and spilt flour by the firewood
  tomatoCrate(k, geo, -40 * u, -44 * u, counter, v);
  oliveBowl(k, geo, -29 * u, -45 * u, counter, v);
  flourSack(k, geo, -48 * u, -57 * u, counter, v);
  // In front of them: tomatoes on the vine, a loose one, garlic
  vineTomatoes(
    k,
    geo,
    -37 * u,
    -35 * u,
    -29 * u,
    -35.5 * u,
    5,
    1.9 * v,
    counter,
  );
  tomatoAt(k, geo, -22.5 * u, counter, -38.5 * u, 2.5 * v);
  garlic(k, geo, -21 * u, -31.5 * u, counter, v);
  // Nearest: dough balls on a floured patch
  doughBalls(
    k,
    geo,
    [
      [-32 * u, -25 * u, 3.1 * v],
      [-27 * u, -27.5 * u, 2.9 * v],
      [-35.5 * u, -29 * u, 2.7 * v],
    ],
    counter,
    v,
  );
  // On the right: cheese on its slate, chillies, a pepper mill, oil, basil
  // under the window with a few of its leaves, the cutter, the rolling pin
  cheeseWedge(k, geo, 21 * u, -37 * u, counter, v);
  chilliJar(k, geo, 29 * u, -28 * u, counter, 0.78 * v);
  pepperMill(k, geo, 33.5 * u, -33 * u, counter, v);
  oilBottle(k, geo, 36 * u, -42 * u, counter, v);
  basilPot(k, geo, 26 * u, -49 * u, counter, v);
  looseLeaves(
    k,
    geo,
    [
      [19 * u, -46 * u],
      [32 * u, -47.5 * u],
      [13 * u, -31 * u],
    ],
    counter,
    v,
  );
  pizzaCutter(k, geo, 17 * u, -27 * u, counter, v);
  rollingPin(k, geo, 33 * u, 44 * u, -56 * u, counter, v);
  pizzaBoxes(k, geo, 62 * u, -94 * u, counter, u);
  return room;
}
