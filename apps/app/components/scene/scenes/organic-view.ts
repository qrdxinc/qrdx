import * as THREE from "three";
import { ORGANIC_VIEW } from "./organic-kit";
import type { SceneDefinition } from "./types";

/**
 * A closer angled view for the low organic scenes (festivals on bare
 * paving): the stage fits its angled view round `userData.framePoints`,
 * which `frameHero` sets to a roomy square well past the slab. For a low
 * subject that leaves it small in an empty frame. These helpers frame the
 * subject itself and only the inner part of the base, so the subject fills
 * the frame and the slab's side corners may run past its edges. Only the
 * angled view changes: the faced view, the code and the scores do not.
 */

type Angled = SceneDefinition["angled"];

/** A low scene's angled view and what it keeps in frame. */
export interface CloseFraming {
  /** The view's field of view in degrees (`ORGANIC_VIEW`'s 22 when left out) */
  fov?: number;
  /**
   * How much of the slab must stay in frame: its corners at this share of
   * its half width at an angle (1 the whole slab; under 1 its outer
   * corners may run off)
   */
  inner: number;
  /** The view's pitch in degrees (`ORGANIC_VIEW`'s 30 when left out) */
  pitch?: number;
  /** Room round the subject: its outline scaled out from the base's middle by this */
  room: number;
  /**
   * The lowest a part may stand (modules above the base's top) and still
   * count as the subject: lower parts (loose petals, flat marks) lie on the
   * paving and may leave the frame with the slab's corners
   */
  stand?: number;
}

/**
 * The low scenes' framing, chosen on the seven festival scenes at a square,
 * a 16:9 and a 9:19.5 frame on both test links (21 Dec): a 38 degree view
 * so the floor pictures (rangoli, kolam, powder, rugs) read while the lamps,
 * canes and canopies still stand; the subject's outline with 45% room round
 * it and the slab's corners at nine tenths. That brings the subject to about
 * the village's height (0.93 to 1.17 of it on the short link) and keeps every
 * part of it inside a square and a phone frame through the turn on both
 * links. The slab's corners run past the edges mid-turn, earlier than with
 * `frameHero`'s room. A quarter's room was fuller but made the subject a
 * third larger than the village's and cut the side props mid-turn on a
 * phone. ORGANIC_VIEW's field of view (22) is kept. A scene with wide side
 * props (Holi, Halloween) takes more room in its own file.
 */
export const CLOSE_FRAMING = {
  inner: 0.9,
  pitch: 38,
  room: 1.45,
} as const satisfies CloseFraming;

/** The organic view with its own pitch and field of view; yaw and the rest as `ORGANIC_VIEW`. */
export function closeView({
  fov = ORGANIC_VIEW.fov,
  pitch = ORGANIC_VIEW.pitch,
}: Pick<CloseFraming, "fov" | "pitch">): Angled {
  return { ...ORGANIC_VIEW, fov, pitch };
}

/** The turn that takes a point in the scene into the angled view's frame (x across, y up the picture). */
function intoView(angled: Angled): THREE.Quaternion {
  return new THREE.Quaternion()
    .setFromEuler(
      new THREE.Euler(
        (-angled.pitch * Math.PI) / 180,
        (angled.yaw * Math.PI) / 180,
        0,
        "YXZ",
      ),
    )
    .invert();
}

/** Points the outline keeps: the furthest along this many directions across the view */
const DIRECTIONS = 32;
/** At most this many of a large mesh's corners are read */
const MOST = 6000;

/**
 * The subject's outline as seen from `angled`: of every visible mesh part
 * standing at least `stand` above the base's top (the slab, the paving and
 * the bed lie lower), the points furthest out in each of 32 directions
 * across the view. Instanced parts count by each instance's box. Reads the
 * build as it stands (call it after the build is posed at its angled
 * view); draws nothing from the scene's random stream.
 */
export function subjectOutline(
  group: THREE.Object3D,
  angled: Angled,
  stand = 0.3,
): THREE.Vector3[] {
  group.updateMatrixWorld(true);
  const toView = intoView(angled);
  const best: { at: THREE.Vector3; reach: number }[] = Array.from(
    { length: DIRECTIONS },
    () => ({ at: new THREE.Vector3(), reach: Number.NEGATIVE_INFINITY }),
  );
  const axes = best.map((_, i) => {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  const seen = new THREE.Vector3();
  const offer = (p: THREE.Vector3) => {
    if (!Number.isFinite(p.x + p.y + p.z) || p.y < stand) return;
    seen.copy(p).applyQuaternion(toView);
    for (const [i, [cx, cy]] of axes.entries()) {
      const reach = seen.x * cx + seen.y * cy;
      const slot = best[i] as { at: THREE.Vector3; reach: number };
      if (reach > slot.reach) {
        slot.reach = reach;
        slot.at.copy(p);
      }
    }
  };
  const point = new THREE.Vector3();
  const box = new THREE.Box3();
  const instance = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  group.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const positions = geometry.attributes.position;
    if (!positions) return;
    if (object instanceof THREE.InstancedMesh) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const own = geometry.boundingBox as THREE.Box3;
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, instance);
        world.multiplyMatrices(object.matrixWorld, instance);
        box.copy(own).applyMatrix4(world);
        if (box.isEmpty() || box.max.y < stand) continue;
        for (const x of [own.min.x, own.max.x]) {
          for (const y of [own.min.y, own.max.y]) {
            for (const z of [own.min.z, own.max.z]) {
              offer(point.set(x, y, z).applyMatrix4(world));
            }
          }
        }
      }
      return;
    }
    const step = Math.max(1, Math.ceil(positions.count / MOST));
    for (let i = 0; i < positions.count; i += step) {
      offer(
        point
          .fromBufferAttribute(positions, i)
          .applyMatrix4(object.matrixWorld),
      );
    }
  });
  return best
    .filter((slot) => Number.isFinite(slot.reach))
    .map((slot) => slot.at.clone());
}

/**
 * How far down the slab reaches: the lowest point of its sides (the parts
 * `organicBase` marks `offCode` and `upright`), or 0 when there are none.
 */
function slabFoot(group: THREE.Object3D): number {
  group.updateMatrixWorld(true);
  const sides = new THREE.Box3();
  const part = new THREE.Box3();
  group.traverse((object) => {
    if (
      !(object instanceof THREE.Mesh) ||
      !object.userData.offCode ||
      !object.userData.upright
    ) {
      return;
    }
    const geometry = object.geometry as THREE.BufferGeometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    part
      .copy(geometry.boundingBox as THREE.Box3)
      .applyMatrix4(object.matrixWorld);
    sides.union(part);
  });
  return sides.isEmpty() ? 0 : Math.min(sides.min.y, 0);
}

/**
 * Sets a low scene's frame points: its subject's outline (`subjectOutline`)
 * scaled out by `room` from the base's middle, the slab's corners at `inner`
 * of its half width at an angle, and the corner nearest the viewer whole,
 * down to the slab's foot, so the base stays off the bottom of a wide frame
 * at the angled view. Replaces what `frameHero` set; keeps its `radius`, `faceRadius` and
 * `footprint`, so the faced view is unchanged.
 */
export function closeFrame(
  group: THREE.Object3D,
  { inner, room, stand, ...view }: CloseFraming,
) {
  const footprint = group.userData.footprint as
    | ((t: number) => number)
    | undefined;
  const whole = footprint?.(0) ?? 0;
  const slab = whole * inner;
  const angled = closeView(view);
  const outline = subjectOutline(group, angled, stand).map((p) =>
    p.multiplyScalar(room),
  );
  const signs = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const;
  // The corner nearest the viewer is the one lowest in the view
  const toView = intoView(angled);
  const foot = slabFoot(group);
  const feet = signs.map(
    ([x, z]) => new THREE.Vector3(x * whole, foot, z * whole),
  );
  const lowest = (p: THREE.Vector3) => p.clone().applyQuaternion(toView).y;
  const near = feet.reduce((a, b) => (lowest(b) < lowest(a) ? b : a));
  group.userData.framePoints = [
    ...outline,
    ...signs.map(([x, z]) => new THREE.Vector3(x * slab, 0, z * slab)),
    near,
  ];
}

/** A scene with a closer angled view: its own pitch and field of view, framed by `closeFrame`. */
export function framedClose(
  definition: SceneDefinition,
  framing: CloseFraming,
): SceneDefinition {
  const { build } = definition;
  return {
    ...definition,
    angled: closeView(framing),
    build: (context) => {
      const group = build(context);
      closeFrame(group, framing);
      return group;
    },
  };
}
