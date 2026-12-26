import * as THREE from "three";
import { ISLAND_VIEW } from "@/components/scene/island-sky";
import {
  type CentreArea,
  inCentre,
} from "@/components/scene/scenes/centre-piece";
import {
  ISLAND_QUIET,
  type IslandData,
  MARGIN,
  TOP_DARK,
  TOP_PALE,
} from "@/components/scene/scenes/island-kit";
import { lightnessOf } from "@/components/scene/scenes/organic-kit";

// The island rule's checks (tests/scene/island.test.ts states the rule), for
// the live scenes' tests and for generated scenes' (generated-*.test.ts):
// rays straight down at every module, the motion, the eyes and the centre
// piece. Moved here from island.test.ts unchanged.

export const LINKS = [
  "https://qrdx.dev",
  // The 105-character link the page checks use
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

/** Where each module is sampled, from its corner. */
export const SAMPLES = [0.02, 0.25, 0.5, 0.75, 0.98];
/** The motion's moments the checks look at, in seconds. */
export const TIMES = [0, 1.3, 7.3, 41];


/** One triangle in world space: corners and their colours (linear). */
export interface Tri {
  c: Float64Array;
  moving: boolean;
  name: string;
  p: Float64Array;
}

export function visible(object: THREE.Object3D) {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}

export function moving(object: THREE.Object3D) {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (o.userData.moving || o.userData.sails) return true;
  }
  return false;
}

/** Every drawn triangle whose plan has an area (vertical faces never meet a ray straight down). */
export function trianglesOf(group: THREE.Object3D): Tri[] {
  group.updateMatrixWorld(true);
  const out: Tri[] = [];
  const world = new THREE.Matrix4();
  const instance = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const tint = new THREE.Color();
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!(mesh.isMesh && visible(mesh))) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    if (!material.visible) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    const colour = geometry.getAttribute("color");
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh)
      : null;
    const base = material.color ?? new THREE.Color(1, 1, 1);
    const useVertex = Boolean(colour && material.vertexColors);
    const isMoving = moving(mesh);
    for (let k = 0; k < (instanced ? instanced.count : 1); k++) {
      world.copy(mesh.matrixWorld);
      tint.setRGB(1, 1, 1);
      if (instanced) {
        instanced.getMatrixAt(k, instance);
        world.multiply(instance);
        if (instanced.instanceColor) {
          tint.fromArray(instanced.instanceColor.array, k * 3);
        }
      }
      for (let t = 0; t + 2 < count; t += 3) {
        const p = new Float64Array(9);
        const c = new Float64Array(9);
        for (let j = 0; j < 3; j++) {
          const i = index ? index.getX(t + j) : t + j;
          v.fromBufferAttribute(position, i).applyMatrix4(world);
          p.set([v.x, v.y, v.z], j * 3);
          c.set(
            [
              base.r * tint.r * (useVertex ? colour.getX(i) : 1),
              base.g * tint.g * (useVertex ? colour.getY(i) : 1),
              base.b * tint.b * (useVertex ? colour.getZ(i) : 1),
            ],
            j * 3,
          );
        }
        const area =
          (p[3] - p[0]) * (p[8] - p[2]) - (p[6] - p[0]) * (p[5] - p[2]);
        if (Math.abs(area) < 1e-9) continue;
        out.push({ c, moving: isMoving, name: mesh.name || mesh.type, p });
      }
    }
  });
  return out;
}

export interface TopHit {
  height: number;
  lightness: number;
  moving: boolean;
  name: string;
}

/** A ray caster for rays straight down, triangles bucketed by the unit cells their plan covers. */
export function topCaster(tris: readonly Tri[], reach: number) {
  const span = Math.ceil(reach * 2) + 2;
  const offset = span / 2;
  const buckets: Tri[][] = Array.from({ length: span * span }, () => []);
  for (const tri of tris) {
    const { p } = tri;
    const x0 = Math.floor(Math.min(p[0], p[3], p[6]) + offset);
    const x1 = Math.floor(Math.max(p[0], p[3], p[6]) + offset);
    const z0 = Math.floor(Math.min(p[2], p[5], p[8]) + offset);
    const z1 = Math.floor(Math.max(p[2], p[5], p[8]) + offset);
    for (let z = Math.max(0, z0); z <= Math.min(span - 1, z1); z++) {
      for (let x = Math.max(0, x0); x <= Math.min(span - 1, x1); x++) {
        buckets[z * span + x]?.push(tri);
      }
    }
  }
  const colour = new THREE.Color();
  return (x: number, z: number): TopHit | null => {
    const bucket =
      buckets[Math.floor(z + offset) * span + Math.floor(x + offset)] ?? [];
    let best: TopHit | null = null;
    for (const { c, moving: m, name, p } of bucket) {
      const d = (p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8]);
      if (Math.abs(d) < 1e-12) continue;
      const w0 = ((p[5] - p[8]) * (x - p[6]) + (p[6] - p[3]) * (z - p[8])) / d;
      const w1 = ((p[8] - p[2]) * (x - p[6]) + (p[0] - p[6]) * (z - p[8])) / d;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
      const height = w0 * p[1] + w1 * p[4] + w2 * p[7];
      if (best && height <= best.height) continue;
      colour.setRGB(
        w0 * c[0] + w1 * c[3] + w2 * c[6],
        w0 * c[1] + w1 * c[4] + w2 * c[7],
        w0 * c[2] + w1 * c[5] + w2 * c[8],
      );
      best = { height, lightness: lightnessOf(colour), moving: m, name };
    }
    return best;
  };
}

export type Down = ReturnType<typeof topCaster>;

/**
 * Straight down at every module of the code (`SAMPLES` across it) and of
 * its quiet zone: dark modules at most `TOP_DARK`, light ones and the quiet
 * zone at least `TOP_PALE`, never anything that moves. Returns what each
 * sample saw.
 */
export function codeTops(
  down: Down,
  dark: readonly (readonly boolean[])[],
  label: string,
  say: (text: string) => void,
  centre?: CentreArea,
): string[] {
  const size = dark.length;
  const half = size / 2;
  const seen: string[] = [];
  for (let y = -ISLAND_QUIET; y < size + ISLAND_QUIET; y++) {
    for (let x = -ISLAND_QUIET; x < size + ISLAND_QUIET; x++) {
      // The centre piece's square: cleared, as under a logo (rule 5)
      if (inCentre(centre, y, x)) continue;
      const inCode = x >= 0 && y >= 0 && x < size && y < size;
      const isDark = inCode && dark[y]?.[x] === true;
      for (const sz of SAMPLES) {
        for (const sx of SAMPLES) {
          const hit = down(x - half + sx, y - half + sz);
          const at = `${label} (${x},${y}) +${sx},${sz}`;
          if (!hit) {
            say(`nothing under ${at}`);
            continue;
          }
          seen.push(`${hit.lightness.toFixed(4)}:${hit.height.toFixed(3)}`);
          if (hit.moving) say(`something moving (${hit.name}) over ${at}`);
          if (isDark && hit.lightness > TOP_DARK) {
            say(`light top ${hit.lightness.toFixed(3)} on dark ${at}`);
          }
          if (!isDark && hit.lightness < TOP_PALE) {
            say(
              `dark top ${hit.lightness.toFixed(3)} on ${inCode ? "light" : "quiet"} ${at}`,
            );
          }
        }
      }
    }
  }
  return seen;
}

export type Plan = [number, number, number, number];

/**
 * The plan boxes (x0, z0, x1, z1) of an object: one per instance of an
 * instanced mesh (a bird, a lantern), one for the rest, from its corners.
 */
export function plansOf(object: THREE.Object3D): Plan[] {
  object.updateMatrixWorld(true);
  const plans: Plan[] = [];
  const whole = new THREE.Box3();
  const m = new THREE.Matrix4();
  const instance = new THREE.Matrix4();
  const v = new THREE.Vector3();
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute("position");
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh)
      : null;
    for (let i = 0; i < (instanced ? instanced.count : 1); i++) {
      m.copy(mesh.matrixWorld);
      if (instanced) {
        instanced.getMatrixAt(i, instance);
        m.multiply(instance);
      }
      const box = instanced ? new THREE.Box3() : whole;
      for (let j = 0; j < position.count; j++) {
        box.expandByPoint(v.fromBufferAttribute(position, j).applyMatrix4(m));
      }
      if (instanced) plans.push([box.min.x, box.min.z, box.max.x, box.max.z]);
    }
  });
  if (!whole.isEmpty()) {
    plans.push([whole.min.x, whole.min.z, whole.max.x, whole.max.z]);
  }
  return plans;
}

/** Moves the island's clock and checks its moving things and sails. */
export function motionChecks(
  group: THREE.Object3D,
  data: IslandData,
  time: number,
  say: (text: string) => void,
) {
  group.userData.onFrame?.(time);
  const half = data.half;
  for (const mover of data.movers) {
    if (mover.object.userData.sails) continue;
    for (const [x0, z0, x1, z1] of plansOf(mover.object)) {
      const clear = x1 <= -half || x0 >= half || z1 <= -half || z0 >= half;
      if (!clear) {
        say(
          `at ${time}s a moving ${mover.object.type} over the code: (${x0.toFixed(2)}, ${z0.toFixed(2)})–(${x1.toFixed(2)}, ${z1.toFixed(2)})`,
        );
      }
    }
  }
  for (const { object, rect } of data.sails) {
    const [x0, z0, x1, z1] = plansOf(object)[0] ?? [0, 0, 0, 0];
    const inside =
      x0 >= rect[0] + MARGIN - 1e-6 &&
      z0 >= rect[1] + MARGIN - 1e-6 &&
      x1 <= rect[2] - MARGIN + 1e-6 &&
      z1 <= rect[3] - MARGIN + 1e-6;
    if (!inside) {
      say(
        `at ${time}s sails past their rectangle: (${x0.toFixed(3)}, ${z0.toFixed(3)})–(${x1.toFixed(3)}, ${z1.toFixed(3)}) in ${rect.map((v) => v.toFixed(2)).join(",")}`,
      );
    }
  }
}

/** The still parts' places, to see the motion leaves them be. */
export function stillState(group: THREE.Object3D): string {
  group.updateMatrixWorld(true);
  const parts: string[] = [];
  group.traverse((o) => {
    if (moving(o)) return;
    parts.push(
      `${o.visible ? 1 : 0}|${o.matrixWorld.elements.map((e) => e.toFixed(5)).join(",")}`,
    );
  });
  return parts.join("\n");
}

/** Whether a ray from `from` along `dir` meets a triangle outside `skip` (an eye's box). */
export function blocked(
  tris: readonly Tri[],
  from: THREE.Vector3,
  dir: THREE.Vector3,
  skip: { x0: number; x1: number; z0: number; z1: number },
): string | null {
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const h = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (const tri of tris) {
    if (tri.moving) continue;
    const { p } = tri;
    e1.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]);
    e2.set(p[6] - p[0], p[7] - p[1], p[8] - p[2]);
    h.crossVectors(dir, e2);
    const det = e1.dot(h);
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det;
    s.set(from.x - p[0], from.y - p[1], from.z - p[2]);
    const u = f * s.dot(h);
    if (u < 0 || u > 1) continue;
    q.crossVectors(s, e1);
    const w = f * dir.dot(q);
    if (w < 0 || u + w > 1) continue;
    const t = f * e2.dot(q);
    if (t <= 0.02) continue;
    const hx = from.x + dir.x * t;
    const hz = from.z + dir.z * t;
    if (hx > skip.x0 && hx < skip.x1 && hz > skip.z0 && hz < skip.z1) continue;
    return `${tri.name} at (${hx.toFixed(1)}, ${(from.y + dir.y * t).toFixed(1)}, ${hz.toFixed(1)})`;
  }
  return null;
}

/**
 * The eyes: their moat and courtyard bare (nothing standing over the
 * ground), their tops well above everything within four modules round
 * them, their spires in sight from the angled camera.
 */
export function eyeChecks(
  down: Down,
  tris: readonly Tri[],
  data: IslandData,
  size: number,
  say: (text: string) => void,
) {
  const half = size / 2;
  const toCamera = new THREE.Vector3(0, 0, 1).applyEuler(
    new THREE.Euler(
      (-ISLAND_VIEW.pitch[0] * Math.PI) / 180,
      (ISLAND_VIEW.yaw[0] * Math.PI) / 180,
      0,
      "YXZ",
    ),
  );
  for (const eye of data.eyes) {
    const at = (r: number, c: number, sx: number, sz: number) =>
      down(c - half + sx, r - half + sz);
    // The moat round it (inside the island) and its courtyard: bare ground
    for (let r = eye.r - 1; r <= eye.r + 7; r++) {
      for (let c = eye.c - 1; c <= eye.c + 7; c++) {
        const y = r - eye.r;
        const x = c - eye.c;
        const sep = y < 0 || y > 6 || x < 0 || x > 6;
        const court =
          !sep &&
          !(y === 0 || y === 6 || x === 0 || x === 6) &&
          !(y >= 2 && y <= 4 && x >= 2 && x <= 4);
        if (!(sep || court)) continue;
        // The moat is sunk inside the code; past it the quiet zone is level
        const inCode = r >= 0 && c >= 0 && r < size && c < size;
        const ground = data.ground(r, c) - (sep && inCode ? 0.2 : 0);
        for (const sx of [0.05, 0.5, 0.95]) {
          for (const sz of [0.05, 0.5, 0.95]) {
            const hit = at(r, c, sx, sz);
            if (hit && hit.height > ground + 0.01) {
              say(
                `${hit.name} ${(hit.height - ground).toFixed(2)} high on the eye's ${sep ? "moat" : "courtyard"} (${c},${r})`,
              );
            }
          }
        }
      }
    }
    // With a centre piece the eyes are low: it is the landmark (rule 5)
    if (data.centre) continue;
    // Well above everything near
    let top = 0;
    for (let r = eye.r + 2; r <= eye.r + 4; r++) {
      for (let c = eye.c + 2; c <= eye.c + 4; c++) {
        for (const s of SAMPLES) {
          top = Math.max(top, at(r, c, s, 0.5)?.height ?? 0);
          top = Math.max(top, at(r, c, 0.5, s)?.height ?? 0);
        }
      }
    }
    // A scene whose eyes are piled only a little higher than the rest (the
    // pizza's food) gives its own rise, measured on the code and its quiet
    // zone (the pizza's crust, past the quiet zone, stands taller)
    const rise = data.eyeRise ?? 2.5;
    const codeOnly = data.eyeRise !== undefined;
    let near = 0;
    for (let r = eye.r - 5; r <= eye.r + 11; r++) {
      for (let c = eye.c - 5; c <= eye.c + 11; c++) {
        if (
          r >= eye.r - 1 &&
          r <= eye.r + 7 &&
          c >= eye.c - 1 &&
          c <= eye.c + 7
        ) {
          continue;
        }
        const offCode =
          r < -ISLAND_QUIET ||
          c < -ISLAND_QUIET ||
          r >= size + ISLAND_QUIET ||
          c >= size + ISLAND_QUIET;
        if (codeOnly && offCode) continue;
        for (const s of [0.1, 0.5, 0.9]) {
          near = Math.max(near, at(r, c, s, s)?.height ?? 0);
        }
      }
    }
    if (top - near < rise) {
      say(
        `the eye at (${eye.c},${eye.r}) tops ${top.toFixed(2)}, only ${(top - near).toFixed(2)} over what's near`,
      );
    }
    // Its spires in sight from the angled camera
    const box = {
      x0: eye.c - half - 1,
      x1: eye.c - half + 8,
      z0: eye.r - half - 1,
      z1: eye.r - half + 8,
    };
    for (const [i, j] of [
      [3, 3],
      [0.5, 0.5],
      [6.5, 0.5],
      [0.5, 6.5],
      [6.5, 6.5],
    ] as const) {
      const x = eye.c - half + i + (Number.isInteger(i) ? 0.5 : 0);
      const z = eye.r - half + j + (Number.isInteger(j) ? 0.5 : 0);
      const height = down(x, z)?.height ?? 0;
      const by = blocked(
        tris,
        new THREE.Vector3(x, height + 0.01, z),
        toCamera,
        box,
      );
      if (by) {
        say(
          `the eye at (${eye.c},${eye.r}): its spire at (${i},${j}) hidden by ${by}`,
        );
      }
    }
  }
}

/**
 * The centre piece (rule 5): well above everything on the code and its
 * quiet zone outside its square, its top in sight from the angled camera.
 */
export function centreChecks(
  down: Down,
  tris: readonly Tri[],
  data: IslandData,
  size: number,
  say: (text: string) => void,
) {
  const area = data.centre;
  if (!area) return;
  const half = size / 2;
  const x = area.c + area.size / 2 - half;
  const z = area.r + area.size / 2 - half;
  const top = down(x, z)?.height ?? 0;
  let near = 0;
  for (let r = -ISLAND_QUIET; r < size + ISLAND_QUIET; r++) {
    for (let c = -ISLAND_QUIET; c < size + ISLAND_QUIET; c++) {
      if (inCentre(area, r, c)) continue;
      for (const s of [0.1, 0.5, 0.9]) {
        near = Math.max(near, down(c - half + s, r - half + s)?.height ?? 0);
      }
    }
  }
  if (top - near < 2.5) {
    say(
      `the centre piece tops ${top.toFixed(2)}, only ${(top - near).toFixed(2)} over the code`,
    );
  }
  const toCamera = new THREE.Vector3(0, 0, 1).applyEuler(
    new THREE.Euler(
      (-ISLAND_VIEW.pitch[0] * Math.PI) / 180,
      (ISLAND_VIEW.yaw[0] * Math.PI) / 180,
      0,
      "YXZ",
    ),
  );
  const by = blocked(tris, new THREE.Vector3(x, top + 0.01, z), toCamera, {
    x0: area.c - half,
    x1: area.c - half + area.size,
    z0: area.r - half,
    z1: area.r - half + area.size,
  });
  if (by) say(`the centre piece's top hidden by ${by}`);
}

/**
 * Every check of the island rule on one built island, as island.test.ts
 * runs them on a live scene: footprints, the motion at `TIMES`, straight
 * down at every module for every colour and light, the eyes and the centre
 * piece. Returns at most `max` problems (none when it passes).
 */
export function islandProblems(
  group: THREE.Object3D,
  dark: readonly (readonly boolean[])[],
  size: number,
  colours: readonly string[],
  lights: readonly string[],
  max = 16,
): string[] {
  const data = group.userData.island as IslandData;
  const problems: string[] = [];
  const say = (text: string) => {
    if (problems.length < max) problems.push(text);
  };
  for (const { plan, rect, what } of data.footprints) {
    if (
      plan[0] < rect[0] + MARGIN - 1e-6 ||
      plan[1] < rect[1] + MARGIN - 1e-6 ||
      plan[2] > rect[2] - MARGIN + 1e-6 ||
      plan[3] > rect[3] - MARGIN + 1e-6
    ) {
      say(
        `a ${what} past its rectangle: (${plan.map((v) => v.toFixed(3)).join(", ")}) in (${rect.map((v) => v.toFixed(2)).join(", ")})`,
      );
    }
  }
  const reach = data.half * 2.4;
  const first = stillState(group);
  let seen0: string | null = null;
  for (const time of TIMES) {
    motionChecks(group, data, time, say);
    if (stillState(group) !== first) say(`at ${time}s a still part moved`);
    const seen = codeTops(
      topCaster(trianglesOf(group), reach),
      dark,
      `${time}s`,
      say,
      data.centre,
    ).join();
    seen0 ??= seen;
    if (seen !== seen0) say(`at ${time}s straight down differs`);
  }
  const apply = group.userData.applyOptions as (options: {
    colour: string;
    light: string;
  }) => void;
  for (const colour of colours) {
    for (const light of lights) {
      apply({ colour, light });
      group.userData.onFrame?.(TIMES[2]);
      codeTops(
        topCaster(trianglesOf(group), reach),
        dark,
        `${colour} ${light}`,
        say,
        data.centre,
      );
    }
  }
  const tris = trianglesOf(group);
  eyeChecks(topCaster(tris, reach), tris, data, size, say);
  centreChecks(topCaster(tris, reach), tris, data, size, say);
  return problems;
}
