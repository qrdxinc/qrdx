import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES, HERO_IDS, LIGHT_IDS } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { ACCENT_SHARE, functionMask } from "@/components/scene/qr-layout";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { QUIET } from "@/components/scene/scenes/tile";

// The scenes paint textures on canvases; in node a blank canvas will do,
// since this test only casts rays at the geometry.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

/** Lightness (0–1) of a material's base colour, as a camera would see it. */
function lightness(material: THREE.Material): number {
  const color = (material as THREE.MeshStandardMaterial).color;
  const c = color.clone().convertLinearToSRGB();
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

/** A small coloured accent (a bauble, a berry), held to its own rules. */
function isAccent(hit: THREE.Intersection): boolean {
  for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
    if (o.userData.accent) {
      return true;
    }
  }
  return false;
}

/** Drawn at all: the object and its parents visible, and the material too. */
function shown(hit: THREE.Intersection): boolean {
  for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
    if (!o.visible) {
      return false;
    }
  }
  const material = materialOf(hit);
  // Faded parts (snow that melts as the scene faces you) count as gone
  return (
    !material ||
    (material.visible && !(material.transparent && material.opacity < 0.5))
  );
}

function materialOf(hit: THREE.Intersection): THREE.Material | undefined {
  const mesh = hit.object as THREE.Mesh;
  return Array.isArray(mesh.material)
    ? mesh.material[hit.face?.materialIndex ?? 0]
    : mesh.material;
}

/**
 * The objects a ray cast straight down can hit, grouped by the module their
 * bounding box covers. A downward ray inside a module can only hit objects
 * whose box covers that module, so casting at that module's group finds the
 * same hits as casting at the whole scene, much faster.
 */
function objectsByModule(
  group: THREE.Object3D,
  size: number,
): THREE.Object3D[][][] {
  const cells: THREE.Object3D[][][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => []),
  );
  const box = new THREE.Box3();
  const clamp = (value: number) =>
    Math.min(size - 1, Math.max(0, Math.floor(value + size / 2)));
  group.traverse((object) => {
    if (
      object === group ||
      object.type === "Group" ||
      object.type === "Object3D" ||
      // Upright walls: a ray straight down never meets them; the base's
      // rim and plinth lie wholly outside the code and its quiet zone
      object.userData.upright ||
      object.userData.offCode ||
      // Instanced cards (the flower dome's petals and leaves) are checked
      // card by card below; the beds under them carry each module's tone
      object.userData.decor
    ) {
      return;
    }
    // Only this object's own geometry: its children get their own entries.
    box.makeEmpty();
    const geometry = (object as THREE.Mesh).geometry;
    if (geometry) {
      geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
      }
    }
    if (box.isEmpty()) {
      box.set(
        new THREE.Vector3(-size, -Infinity, -size),
        new THREE.Vector3(size, Infinity, size),
      );
    }
    const eps = 1e-6;
    for (let y = clamp(box.min.z - eps); y <= clamp(box.max.z + eps); y++) {
      for (let x = clamp(box.min.x - eps); x <= clamp(box.max.x + eps); x++) {
        cells[y][x].push(object);
      }
    }
  });
  return cells;
}

const LINKS = [
  "https://qrdx.dev",
  // The 105-character link the page checks use
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];
// Inside each module, away from its edges (parts keep hairline gaps there;
// the stage's dark bed fills them)
const SAMPLES = [0.25, 0.5, 0.75];

/**
 * The margin kept between the lightest dark top and the darkest light top
 * (base colours' sRGB lightness, 0–1), in every combination.
 */
const CONTRAST_MARGIN = 0.45;

/**
 * Accents keep their module's tone, looser than the base: at most this
 * light on a dark module, at least this light on a light one.
 */
const ACCENT_DARK_MAX = 0.4;
const ACCENT_LIGHT_MIN = 0.55;

interface Hit {
  accent: boolean;
  dark: boolean;
  material: THREE.Material | undefined;
  where: string;
}

describe("every combination seen from straight above, as it faces you", () => {
  // The sky islands keep their own rule (island.test.ts): their top is the
  // code with a quiet zone of 4 and a free rim round it
  for (const id of HERO_IDS.filter((hero) => !SCENES[hero].island)) {
    const scene = SCENES[id];
    const { colours, frames } = HERO_CHOICES[id];
    for (const frame of frames) {
      for (const link of LINKS) {
        it(`${id}, frame ${frame}: every colour and light keeps dark tops on dark modules and light ones elsewhere (${link.length} chars)`, () => {
          const { dark, size } = getSceneMatrix(link);
          const rand = createRandom(seedFrom(`${id}:${link}`));
          const blocks = partitionDark(dark, scene.limits, rand);
          // The geometry depends on the frame only; colour and light are
          // applied in place, so one build and one set of rays serves them all
          const group = scene.build({
            blocks,
            dark,
            rand,
            size,
            choice: { colour: colours[0], frame, light: "day" },
          });
          group.userData.onTurn?.(1);
          group.updateMatrixWorld(true);
          // Every decoration placed on a module stays inside that module's
          // square (nothing overhangs a neighbour of the other tone)
          const overhangs: string[] = [];
          const bounds = new THREE.Box3();
          group.traverse((o) => {
            const cell = o.userData.cell as [number, number] | undefined;
            if (!cell) {
              return;
            }
            bounds.setFromObject(o, true);
            const [x0, z0] = cell;
            if (
              bounds.min.x < x0 - 0.005 ||
              bounds.max.x > x0 + 1.005 ||
              bounds.min.z < z0 - 0.005 ||
              bounds.max.z > z0 + 1.005
            ) {
              overhangs.push(`(${x0 + size / 2},${z0 + size / 2})`);
            }
          });
          // Instanced cards, one by one, each inside its module's square: on
          // a dark module's top (dark cards), a light module's top (light
          // cards), or under a module's top surface, out of sight (under)
          const cards: THREE.InstancedMesh[] = [];
          group.traverse((o) => {
            if (
              o.userData.decor &&
              (o as THREE.InstancedMesh).isInstancedMesh
            ) {
              cards.push(o as THREE.InstancedMesh);
            }
          });
          const matrix = new THREE.Matrix4();
          const point = new THREE.Vector3();
          /** The highest corner of the cards under each module's top */
          const underTops = new Map<string, number>();
          for (const mesh of cards) {
            const role = (mesh.userData.cardRole as string) ?? "dark";
            for (let i = 0; i < mesh.count; i++) {
              mesh.getMatrixAt(i, matrix);
              point.setFromMatrixPosition(matrix);
              const mx = Math.floor(point.x + size / 2);
              const mz = Math.floor(point.z + size / 2);
              if (role === "dark" && !dark[mz]?.[mx]) {
                overhangs.push(`dark card on light (${mx},${mz})`);
                continue;
              }
              if (role === "light" && dark[mz]?.[mx]) {
                overhangs.push(`light card on dark (${mx},${mz})`);
                continue;
              }
              let highest = Number.NEGATIVE_INFINITY;
              for (const [u, v] of [
                [-0.5, 0],
                [0.5, 0],
                [-0.5, 1],
                [0.5, 1],
              ]) {
                point.set(u, v, 0).applyMatrix4(matrix);
                highest = Math.max(highest, point.y);
                const x = point.x + size / 2;
                const z = point.z + size / 2;
                if (
                  x < mx - 0.005 ||
                  x > mx + 1.005 ||
                  z < mz - 0.005 ||
                  z > mz + 1.005
                ) {
                  overhangs.push(`card past (${mx},${mz})`);
                  break;
                }
              }
              if (role === "under") {
                const key = `${mx},${mz}`;
                underTops.set(
                  key,
                  Math.max(underTops.get(key) ?? highest, highest),
                );
              }
            }
          }
          expect(
            overhangs.slice(0, 5),
            "decorations past their module",
          ).toEqual([]);
          const raycaster = new THREE.Raycaster();
          const down = new THREE.Vector3(0, -1, 0);
          const cells = objectsByModule(group, size);
          const hits: Hit[] = [];
          const problems: string[] = [];
          // The cards under a module stay under its top surface
          for (const [key, highest] of underTops) {
            const [ux, uz] = key.split(",").map(Number) as [number, number];
            raycaster.set(
              new THREE.Vector3(ux - size / 2 + 0.5, 100, uz - size / 2 + 0.5),
              down,
            );
            const base = raycaster
              .intersectObjects(cells[uz]?.[ux] ?? [], false)
              .filter(shown)
              .find((h) => !isAccent(h));
            if (!base) {
              problems.push(`cards under nothing (${ux},${uz})`);
            } else if (highest > base.point.y + 0.002) {
              problems.push(`card above its module's top (${ux},${uz})`);
            }
          }
          const fixed = functionMask(dark);
          // Accents stay off the finder eyes, separators, timing and
          // alignment patterns, within the budget
          let dataModules = 0;
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              dataModules += fixed[y][x] ? 0 : 1;
            }
          }
          const budget = Math.floor(dataModules * ACCENT_SHARE);
          const accentCount = group.userData.accentCount ?? 0;
          if (accentCount > budget) {
            problems.push(
              `${accentCount} accents, over the budget of ${budget}`,
            );
          }
          if (accentCount < 1) {
            problems.push("no accents");
          }
          if (process.env.SCENE_ACCENT_LOG) {
            console.log(
              `ACCENTS ${id} ${frame} size=${size} data=${dataModules} budget=${budget} placed=${accentCount}`,
            );
          }
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              for (const sy of SAMPLES) {
                for (const sx of SAMPLES) {
                  raycaster.set(
                    new THREE.Vector3(
                      x - size / 2 + sx,
                      100,
                      y - size / 2 + sy,
                    ),
                    down,
                  );
                  const all = raycaster
                    .intersectObjects(cells[y][x], false)
                    .filter(shown);
                  const top = all[0];
                  // The base is the first surface under any accent
                  const base = all.find((h) => !isAccent(h));
                  if (top && isAccent(top)) {
                    if (fixed[y][x]) {
                      problems.push(
                        `an accent on a function pattern (${x},${y})`,
                      );
                    }
                    hits.push({
                      accent: true,
                      dark: dark[y][x],
                      material: materialOf(top),
                      where: `(${x},${y})`,
                    });
                  }
                  if (dark[y][x] && sx === 0.5 && sy === 0.5 && !base) {
                    problems.push(`no part on dark (${x},${y})`);
                  }
                  hits.push({
                    accent: false,
                    dark: dark[y][x],
                    material: base ? materialOf(base) : undefined,
                    where: `(${x},${y})`,
                  });
                }
              }
            }
          }
          // The quiet zone stays light: the frame sits outside it
          const quiet: THREE.Object3D[] = [];
          group.traverse((o) => {
            if (
              o !== group &&
              (o as THREE.Mesh).isMesh &&
              !o.userData.upright &&
              !o.userData.offCode &&
              !o.userData.decor
            ) {
              quiet.push(o);
            }
          });
          // Just inside the quiet zone's outer edge, and a module further in
          const edge = size / 2 + QUIET;
          for (const inset of [0.15, 1]) {
            for (let i = -edge; i < edge; i += 0.5) {
              for (const [x, z] of [
                [i, -edge + inset],
                [i, edge - inset],
                [-edge + inset, i],
                [edge - inset, i],
              ]) {
                raycaster.set(new THREE.Vector3(x, 100, z), down);
                const hit = raycaster
                  .intersectObjects(quiet, false)
                  .find(shown);
                const material = hit ? materialOf(hit) : undefined;
                if (material && lightness(material) < 0.75) {
                  problems.push(
                    `dark ${lightness(material).toFixed(2)} in the quiet zone (${x},${z})`,
                  );
                }
              }
            }
          }
          expect(problems).toEqual([]);
          for (const colour of colours) {
            for (const light of LIGHT_IDS) {
              group.userData.applyOptions?.({ colour, light });
              group.userData.onTurn?.(1);
              // Instanced cards' own tones: dark on dark tops, light on
              // light tops (the ones under a top are never seen from above)
              const tone = new THREE.Color();
              for (const mesh of cards) {
                const role = (mesh.userData.cardRole as string) ?? "dark";
                const colours = mesh.instanceColor;
                if (!colours || role === "under") continue;
                for (let i = 0; i < mesh.count; i++) {
                  tone.fromArray(colours.array, i * 3).convertLinearToSRGB();
                  const value =
                    0.299 * tone.r + 0.587 * tone.g + 0.114 * tone.b;
                  if (role === "dark" ? value > 0.32 : value < 0.75) {
                    throw new Error(
                      `${colour} ${light}: ${role} card ${i} lightness ${value.toFixed(2)}`,
                    );
                  }
                }
              }
              let darkest = 1;
              let lightest = 0;
              const wrong: string[] = [];
              for (const hit of hits) {
                if (!hit.material) {
                  continue;
                }
                const value = lightness(hit.material);
                if (hit.accent) {
                  if (hit.dark && value > ACCENT_DARK_MAX) {
                    wrong.push(
                      `accent ${value.toFixed(2)} on dark ${hit.where}`,
                    );
                  } else if (!hit.dark && value < ACCENT_LIGHT_MIN) {
                    wrong.push(
                      `accent ${value.toFixed(2)} on light ${hit.where}`,
                    );
                  }
                  continue;
                }
                if (hit.dark) {
                  lightest = Math.max(lightest, value);
                  if (value > 0.32)
                    wrong.push(
                      `light top ${value.toFixed(2)} on dark ${hit.where}`,
                    );
                } else {
                  darkest = Math.min(darkest, value);
                  if (value < 0.75)
                    wrong.push(
                      `part ${value.toFixed(2)} on light ${hit.where}`,
                    );
                }
              }
              expect(wrong.slice(0, 5), `${colour} ${light}`).toEqual([]);
              expect(
                darkest - lightest,
                `${colour} ${light} margin`,
              ).toBeGreaterThanOrEqual(CONTRAST_MARGIN);
            }
          }
          // Four scenes' long-link builds and rays: slow on a loaded machine
        }, 120_000);
      }
    }
  }
});
