import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES, type HeroId } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { ORGANIC_VIEW } from "@/components/scene/scenes/organic-kit";
import {
  CLOSE_FRAMING,
  closeView,
  framedClose,
  subjectOutline,
} from "@/components/scene/scenes/organic-view";
import type { SceneDefinition } from "@/components/scene/scenes/types";

// The scenes paint their textures on canvases; in node a blank one will do,
// since this test only reads where things stand.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const LINKS = [
  "https://qrdx.dev",
  // The 105-character link the page checks use
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

/** The low organic scenes framed closer (`framedClose`). */
const CLOSE_SCENES = [
  "holi",
  "pongal",
  "lunar",
  "eid",
  "halloween",
  "wedding",
] as const;

/** Builds a scene as the stage does, and the random stream's next number after it. */
function buildOf(definition: SceneDefinition, link: string) {
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const group = definition.build({
    blocks: partitionDark(dark, definition.limits, rand),
    choice: {
      colour: HERO_CHOICES[definition.id as HeroId].defaults.colour,
      frame: "plain",
      light: "day",
    },
    dark,
    rand,
    size,
  });
  return { group, next: rand() };
}

describe("closeView", () => {
  it("keeps the organic view's yaw and turns only its pitch and field of view", () => {
    const view = closeView({ fov: 20, pitch: 38 });
    expect(view).toEqual({ ...ORGANIC_VIEW, fov: 20, pitch: 38 });
    expect(closeView({})).toEqual(ORGANIC_VIEW);
  });
});

describe("subjectOutline", () => {
  it("keeps what stands up and leaves what lies on the paving", () => {
    const group = new THREE.Group();
    // A low mat over the whole floor: under `stand`, so not the subject
    const mat = new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 40));
    mat.position.y = 0.05;
    // A post at one side: the subject
    const post = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 1));
    post.position.set(5, 3, -2);
    group.add(mat, post);
    const points = subjectOutline(group, ORGANIC_VIEW);
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) {
      expect(p.y).toBeGreaterThanOrEqual(0.3);
      expect(Math.abs(p.x - 5)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(p.z + 2)).toBeLessThanOrEqual(0.5 + 1e-9);
    }
    // The post's corners on the paving lie under `stand` too: its top is kept
    for (const p of points) {
      expect(p.y).toBeCloseTo(6);
    }
  });

  it("counts an instanced part by each instance", () => {
    const group = new THREE.Group();
    const instanced = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial(),
      2,
    );
    instanced.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-8, 1, 0));
    instanced.setMatrixAt(1, new THREE.Matrix4().makeTranslation(8, 1, 0));
    group.add(instanced);
    const xs = subjectOutline(group, ORGANIC_VIEW).map((p) => p.x);
    expect(Math.min(...xs)).toBeCloseTo(-8.5);
    expect(Math.max(...xs)).toBeCloseTo(8.5);
  });
});

for (const id of CLOSE_SCENES) {
  describe(`the ${id} scene's closer view`, () => {
    const scene = SCENES[id];

    it("is seen from the close framing's pitch", () => {
      expect(scene.angled).toEqual(closeView(CLOSE_FRAMING));
    });

    for (const link of LINKS) {
      it(`frames its subject and the slab's inner part, and keeps the faced view's settings (${link.length} chars)`, () => {
        const { group } = buildOf(scene, link);
        const points = group.userData.framePoints as THREE.Vector3[];
        const footprint = group.userData.footprint as (t: number) => number;
        // The outline (one point per direction it found), four slab corners
        // and the near corner's foot
        expect(points.length).toBeGreaterThan(12);
        for (const p of points) {
          expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        }
        // The outline stands above the paving, so the points on the floor
        // are the slab's corners: at most its own, at least the shared
        // framing's share of it
        const corners = points.filter((p) => p.y === 0);
        expect(corners).toHaveLength(4);
        for (const p of corners) {
          expect(Math.abs(p.x)).toBeCloseTo(Math.abs(p.z), 9);
          expect(Math.abs(p.x)).toBeLessThanOrEqual(footprint(0) + 1e-9);
          expect(Math.abs(p.x)).toBeGreaterThanOrEqual(
            footprint(0) * CLOSE_FRAMING.inner - 1e-9,
          );
        }
        // One point under the paving: the slab's nearest corner, whole, at
        // its foot (the slab is 1.5 modules deep)
        const feet = points.filter((p) => p.y < 0);
        expect(feet).toHaveLength(1);
        const [foot] = feet as [THREE.Vector3];
        expect(Math.abs(foot.x)).toBeCloseTo(footprint(0), 9);
        expect(Math.abs(foot.z)).toBeCloseTo(footprint(0), 9);
        expect(foot.y).toBeLessThan(-1);
        // The faced view reads the same settings frameHero set
        expect(group.userData.faceRadius).toBeCloseTo(footprint(1), 9);
        expect(group.userData.radius).toBeGreaterThanOrEqual(
          footprint(1) * Math.SQRT2 - 1e-9,
        );
      });
    }

    it("draws nothing from the scene's random stream", () => {
      // Framing it a second time reads the build again: the stream after
      // the build must be where it was
      const once = buildOf(scene, LINKS[0] as string);
      const twice = buildOf(
        framedClose(scene, CLOSE_FRAMING),
        LINKS[0] as string,
      );
      expect(twice.next).toBe(once.next);
    });
  });
}
