import * as THREE from "three";
import type { LightId } from "../catalog";
import { getSceneMatrix, QUIET_ZONE } from "../matrix";
import { partitionDark } from "../partition";
import { createRandom, seedFrom } from "../random";
import { QUIET } from "../scenes/tile";
import type { SceneDefinition } from "../scenes/types";

/**
 * A scene's faced view drawn without a browser or a GPU, for the
 * server's scan check: the scene is built as the stage builds it (same seed,
 * same blocks), turned to face you, and every mesh's triangles are drawn
 * from straight above (the stage's faced camera is orthographic) with flat
 * colours, material × instance × vertex colour, the highest surface winning.
 * No light, no shadow, no texture: it is right about which tone stands over
 * which module, which is what the score reads, and says nothing about the
 * angled view. Pure three.js, no DOM (scenes/parts.ts and scenes/tile.ts
 * leave their canvas textures blank without one).
 */

/** The faced code and its quiet zone as RGBA pixels (stage.ts `CodePixels` without `drawn`). */
export interface TopViewPixels {
  data: Uint8ClampedArray;
  height: number;
  /** Modules across the code (no quiet zone) */
  modules: number;
  /** Light modules round the code in the picture */
  quiet: number;
  width: number;
}

export interface TopViewOptions {
  colour: string;
  frame?: string;
  light?: LightId;
  /** Pixels across the code and its quiet zone (the page scores at 640) */
  width?: number;
  /** Drawn this many times larger, then averaged down (edges as a canvas smooths them) */
  supersample?: number;
}

/** Builds `definition` for `link` as stage.ts `buildContent` does, coloured and faced. */
export function buildFacedScene(
  definition: SceneDefinition,
  link: string,
  { colour, frame = "fine", light = "day" }: TopViewOptions,
): { group: THREE.Object3D; size: number } {
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const blocks = partitionDark(dark, definition.limits, rand);
  const group = definition.build({
    blocks,
    choice: { colour, frame, light },
    dark,
    motion: false,
    rand,
    size,
  });
  faceAndColour(group, colour, light);
  return { group, size };
}

/** Sets a built scene's colour and turns it to face you (no rebuild, as the page changes palettes). */
export function faceAndColour(
  group: THREE.Object3D,
  colour: string,
  light: LightId = "day",
) {
  (
    group.userData.applyOptions as
      | ((options: { colour: string; light: LightId }) => void)
      | undefined
  )?.({ colour, light });
  (group.userData.onTurn as ((t: number) => void) | undefined)?.(1);
  group.updateMatrixWorld(true);
}

const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const instanceMatrix = new THREE.Matrix4();
const worldMatrix = new THREE.Matrix4();
const instanceColour = new THREE.Color();

/** The faced scene from straight above, `width` px across the code and its quiet zone. */
export function rasterTopView(
  group: THREE.Object3D,
  size: number,
  {
    width = 640,
    supersample = 2,
  }: Pick<TopViewOptions, "width" | "supersample"> = {},
): TopViewPixels {
  const across = Math.round(width * supersample);
  // An island's quiet zone is the code's own (4 modules), a tile scene's 2,
  // as the stage frames them (stage.ts `codePixels`)
  const quiet = group.userData.island ? QUIET_ZONE : QUIET;
  const half = size / 2 + quiet;
  const scale = across / (half * 2);
  const depth = new Float32Array(across * across).fill(-Infinity);
  // Linear colours; white where nothing is drawn
  const linear = new Float32Array(across * across * 3).fill(1);

  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (let o: THREE.Object3D | null = mesh; o; o = o.parent) {
      if (!o.visible) return;
    }
    const geometry = mesh.geometry;
    const position = geometry.getAttribute("position");
    if (!position) return;
    const vertexColour = geometry.getAttribute("color");
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    const groups =
      Array.isArray(mesh.material) && geometry.groups.length > 0
        ? geometry.groups
        : [{ start: 0, count, materialIndex: 0 }];
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh)
      : null;
    const instances = instanced ? instanced.count : 1;
    for (let i = 0; i < instances; i++) {
      worldMatrix.copy(mesh.matrixWorld);
      instanceColour.setRGB(1, 1, 1);
      if (instanced) {
        instanced.getMatrixAt(i, instanceMatrix);
        worldMatrix.multiply(instanceMatrix);
        if (instanced.instanceColor) {
          instanceColour.fromArray(instanced.instanceColor.array, i * 3);
        }
      }
      for (const part of groups) {
        const material = materials[part.materialIndex ?? 0] as
          | THREE.MeshStandardMaterial
          | undefined;
        if (!material?.color || !material.visible || material.transparent) {
          continue;
        }
        const useVertex = Boolean(vertexColour && material.vertexColors);
        const end = Math.min(count, part.start + part.count);
        for (let t = part.start; t + 2 < end; t += 3) {
          let vr = 0;
          let vg = 0;
          let vb = 0;
          for (let k = 0; k < 3; k++) {
            const at = index ? index.getX(t + k) : t + k;
            (corner[k] as THREE.Vector3)
              .fromBufferAttribute(position, at)
              .applyMatrix4(worldMatrix);
            if (useVertex && vertexColour) {
              vr += vertexColour.getX(at) / 3;
              vg += vertexColour.getY(at) / 3;
              vb += vertexColour.getZ(at) / 3;
            }
          }
          const r = material.color.r * instanceColour.r * (useVertex ? vr : 1);
          const g = material.color.g * instanceColour.g * (useVertex ? vg : 1);
          const b = material.color.b * instanceColour.b * (useVertex ? vb : 1);
          fill(corner, r, g, b);
        }
      }
    }
  });

  function fill(points: THREE.Vector3[], r: number, g: number, b: number) {
    const [a, b0, c] = points as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const x0 = (a.x + half) * scale;
    const y0 = (a.z + half) * scale;
    const x1 = (b0.x + half) * scale;
    const y1 = (b0.z + half) * scale;
    const x2 = (c.x + half) * scale;
    const y2 = (c.z + half) * scale;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    // Edge-on from above (walls, sides): nothing to draw
    if (Math.abs(area) < 1e-4) return;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(across - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(across - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let py = minY; py <= maxY; py++) {
      const sy = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const sx = px + 0.5;
        const w0 = ((x1 - sx) * (y2 - sy) - (x2 - sx) * (y1 - sy)) / area;
        const w1 = ((x2 - sx) * (y0 - sy) - (x0 - sx) * (y2 - sy)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const height = w0 * a.y + w1 * b0.y + w2 * c.y;
        const at = py * across + px;
        if (height <= (depth[at] as number)) continue;
        depth[at] = height;
        linear[at * 3] = r;
        linear[at * 3 + 1] = g;
        linear[at * 3 + 2] = b;
      }
    }
  }

  // To sRGB bytes, averaged down `supersample` × `supersample` (in sRGB, as a
  // canvas scales an image)
  const data = new Uint8ClampedArray(width * width * 4);
  const step = across / width;
  for (let y = 0; y < width; y++) {
    const fromY = Math.floor(y * step);
    const toY = Math.max(fromY + 1, Math.floor((y + 1) * step));
    for (let x = 0; x < width; x++) {
      const fromX = Math.floor(x * step);
      const toX = Math.max(fromX + 1, Math.floor((x + 1) * step));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let sy = fromY; sy < toY; sy++) {
        for (let sx = fromX; sx < toX; sx++) {
          const at = (sy * across + sx) * 3;
          r += toSrgb(linear[at] as number);
          g += toSrgb(linear[at + 1] as number);
          b += toSrgb(linear[at + 2] as number);
          n++;
        }
      }
      const out = (y * width + x) * 4;
      data[out] = r / n;
      data[out + 1] = g / n;
      data[out + 2] = b / n;
      data[out + 3] = 255;
    }
  }
  return { data, height: width, modules: size, quiet, width };
}

/** The faced view of `definition` for `link` in `colour`, built and drawn. */
export function topViewPixels(
  definition: SceneDefinition,
  link: string,
  options: TopViewOptions,
): TopViewPixels {
  const { group, size } = buildFacedScene(definition, link, options);
  return rasterTopView(group, size, options);
}

function toSrgb(x: number) {
  const c = Math.min(1, Math.max(0, x));
  return 255 * (c <= 0.003_130_8 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
}
