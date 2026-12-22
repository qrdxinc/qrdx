import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES, PLAIN_HEROES } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { bengaluruSubject } from "@/components/scene/scenes/bengaluru";
import { delhiSubject } from "@/components/scene/scenes/delhi";
import { jaipurSubject } from "@/components/scene/scenes/jaipur";
import { londonSubject } from "@/components/scene/scenes/london";
import { mumbaiSubject } from "@/components/scene/scenes/mumbai";
import { newYorkSubject } from "@/components/scene/scenes/new-york";
import { parisSubject } from "@/components/scene/scenes/paris";
import {
  type PixelSubject,
  pixelPicture,
} from "@/components/scene/scenes/pixel-kit";
import { tokyoSubject } from "@/components/scene/scenes/tokyo";

// The scenes paint textures on canvases; in node a blank canvas will do.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const SUBJECTS: PixelSubject[] = [
  bengaluruSubject,
  delhiSubject,
  mumbaiSubject,
  jaipurSubject,
  parisSubject,
  newYorkSubject,
  tokyoSubject,
  londonSubject,
];

const LINKS = [
  "https://qrdx.dev",
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

const channels = (hex: number) =>
  [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff] as const;
const lightness = (hex: number) => {
  const [r, g, b] = channels(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
/** A colour's hue in degrees (0 to 360). */
const hue = (hex: number) => {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h =
    max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe("the picture-first scenes", () => {
  it("are every plain scene, and offer one light and nothing in the air", () => {
    expect(SUBJECTS.map((s) => s.id).sort()).toEqual([...PLAIN_HEROES].sort());
    for (const subject of SUBJECTS) {
      const id = subject.id as (typeof PLAIN_HEROES)[number];
      expect(SCENES[id].hero?.calm).toBe(true);
      expect(HERO_CHOICES[id].defaults.light).toBe("day");
      expect(HERO_CHOICES[id].defaults.sky).toBe("none");
      // The editor's palettes are the subject's, the first one the default
      expect([...HERO_CHOICES[id].colours]).toEqual(
        Object.keys(subject.palettes),
      );
      expect(HERO_CHOICES[id].defaults.colour).toBe(
        Object.keys(subject.palettes)[0],
      );
    }
  });

  it("draw every dark module in one colour family, deep, and leave every light module the cream floor, in every palette", () => {
    for (const subject of SUBJECTS) {
      for (const colour of Object.keys(subject.palettes)) {
        for (const link of LINKS) {
          const { dark, size } = getSceneMatrix(link);
          const rows = pixelPicture(subject, dark, createRandom(7), colour);
          const tones = new Set<number>();
          const floors = new Set<number>();
          const hues: number[] = [];
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const tone = rows[y]?.[x] as number;
              const value = lightness(tone);
              const where = `${subject.id} ${colour} (${x},${y})`;
              if (dark[y]?.[x]) {
                tones.add(tone);
                // A near-grey has no hue to speak of
                const [r, g, b] = channels(tone);
                if (Math.max(r, g, b) - Math.min(r, g, b) >= 20) {
                  hues.push(hue(tone));
                }
                if (value > 0.32) {
                  throw new Error(`${where}: dark at ${value.toFixed(2)}`);
                }
              } else {
                floors.add(tone);
                if (value < 0.9) {
                  throw new Error(`${where}: light at ${value.toFixed(2)}`);
                }
              }
            }
          }
          // The floor is one cream, never tinted
          expect(floors.size, `${subject.id} ${colour} floor`).toBe(1);
          // Tiles drift: many tones, not flat fill
          expect(tones.size).toBeGreaterThan(40);
          // One family: every dark hue within a quarter of the wheel of the first
          const first = hues[0] as number;
          const spread = Math.max(
            ...hues.map((h) =>
              Math.min(Math.abs(h - first), 360 - Math.abs(h - first)),
            ),
          );
          expect(spread, `${subject.id} ${colour} hue spread`).toBeLessThan(90);
        }
      }
    }
  });

  for (const id of PLAIN_HEROES) {
    for (const link of LINKS) {
      it(`${id}: every tile and every thing on top stays over its own module through the whole turn (${link.length} chars)`, () => {
        const scene = SCENES[id];
        const { dark, size } = getSceneMatrix(link);
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const group = scene.build({
          blocks: partitionDark(dark, scene.limits, rand),
          dark,
          rand,
          size,
          choice: {
            colour: HERO_CHOICES[id].defaults.colour,
            frame: "fine",
            light: "day",
          },
        });
        const instanced: THREE.InstancedMesh[] = [];
        const single: THREE.Object3D[] = [];
        group.traverse((o) => {
          if ((o as THREE.InstancedMesh).isInstancedMesh) {
            instanced.push(o as THREE.InstancedMesh);
          } else if (o.userData.accent) {
            single.push(o);
          }
        });
        expect(instanced.length).toBeGreaterThanOrEqual(3);
        expect(single.length).toBeGreaterThan(5);
        const matrix = new THREE.Matrix4();
        const point = new THREE.Vector3();
        /** Where each part's middle is, as a module (column, row) */
        const homes = () => {
          group.updateMatrixWorld(true);
          const cells: string[] = [];
          for (const mesh of instanced) {
            // A top is a unit square from (−0.5, 0) to (0.5, 1); a wall or a border motif stands on its middle
            const middle = mesh.userData.decor ? 0.5 : 0;
            for (let i = 0; i < mesh.count; i++) {
              mesh.getMatrixAt(i, matrix);
              point.set(0, middle, 0).applyMatrix4(matrix);
              cells.push(
                `${Math.floor(point.x + size / 2)},${Math.floor(point.z + size / 2)}`,
              );
            }
          }
          for (const o of single) {
            o.getWorldPosition(point);
            cells.push(
              `${Math.floor(point.x + size / 2)},${Math.floor(point.z + size / 2)}`,
            );
          }
          return cells;
        };
        group.userData.onTurn?.(1);
        const faced = homes();
        // A thing over a block of modules stays inside the block, and the
        // block is all dark or all light
        const bounds = new THREE.Box3();
        group.traverse((o) => {
          const block = o.userData.block as
            | [number, number, number]
            | undefined;
          if (!block) return;
          const [x0, z0, span] = block;
          bounds.setFromObject(o, true);
          expect(bounds.min.x).toBeGreaterThanOrEqual(x0 - 0.005);
          expect(bounds.max.x).toBeLessThanOrEqual(x0 + span + 0.005);
          expect(bounds.min.z).toBeGreaterThanOrEqual(z0 - 0.005);
          expect(bounds.max.z).toBeLessThanOrEqual(z0 + span + 0.005);
          const tones = new Set<boolean>();
          for (let j = 0; j < span; j++) {
            for (let i = 0; i < span; i++) {
              tones.add(
                dark[Math.round(z0 + size / 2) + j]?.[
                  Math.round(x0 + size / 2) + i
                ] === true,
              );
            }
          }
          expect(tones.size, `block at (${x0},${z0})`).toBe(1);
        });
        // Dark tops stand on dark modules, light ones on light
        let index = 0;
        for (const mesh of instanced) {
          for (let i = 0; i < mesh.count; i++, index++) {
            const role = mesh.userData.cardRole as string | undefined;
            if (!role) continue;
            const [x, y] = (faced[index] as string).split(",").map(Number) as [
              number,
              number,
            ];
            expect(dark[y]?.[x], `${role} part at (${x},${y})`).toBe(
              role === "dark",
            );
          }
        }
        for (const turn of [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
          group.userData.onTurn?.(turn);
          expect(homes(), `turn ${turn}`).toEqual(faced);
        }
      });
    }
  }
});
