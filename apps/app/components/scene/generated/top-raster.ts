import * as THREE from "three";
import type { LightId } from "../catalog";
import { ISLAND_SETTINGS } from "../island-sky";
import { getSceneMatrix, QUIET_ZONE } from "../matrix";
import { partitionDark } from "../partition";
import { createRandom, seedFrom } from "../random";
import { QUIET } from "../scenes/tile";
import type { IslandSetting, SceneDefinition } from "../scenes/types";

/**
 * A scene's faced view drawn without a browser or a GPU, for the
 * server's scan check: the scene is built as the stage builds it (same seed,
 * same blocks), turned to face you, and every mesh's triangles are drawn
 * from straight above (the stage's faced camera is orthographic), the
 * highest surface winning, in material × instance × vertex colour.
 *
 * By day and at golden hour those are drawn as flat colours: the faced
 * light there is near white at exposure 1, and flat colours score as the
 * page scores. At night an island (every generated scene) is lit as the
 * stage lights it faced (LIT_LIGHTS): its setting's faced sun and fill
 * overhead and its sky light (island-sky.ts), each surface shaded as
 * three.js shades a standard material (Lambert diffuse and the GGX
 * highlight a camera straight above catches; an unlit material's colour as
 * it is), then the faced exposure (2.6 at night), the stage's Neutral tone
 * mapping, sRGB and the faced picture's lift (stage.ts FACED_LIFT). Flat
 * colours miss night's blue moonlight, and clip the pale tops a scene lifts
 * for it (the live rocket: 85 on the short link at night, where the page
 * scores 92).
 *
 * Measured against Chrome on 26 Dec (the ten live scenes and 17 generated
 * specs, every palette, 160 pictures a link): the short link's score equal
 * in 158, Node lower in the other 2 (85 for 92); the long link's equal in
 * 125, one step off in the rest, never on the other side of the bar from
 * the page's. Lit by day and at golden hour it matched less well (7 of the
 * short link's lower), flat at night worse (the rocket's 3).
 *
 * No shadow (the faced sun is overhead), no texture: it is right about the
 * tone over each module, which is what the score reads, and says nothing
 * about the angled view. Pure three.js, no DOM (scenes/parts.ts and
 * scenes/tile.ts leave their canvas textures blank without one).
 */

/** The lights an island's faced raster is lit in (the others are drawn in flat colours). */
export const LIT_LIGHTS: readonly LightId[] = ["night"];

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
  // The light rasterTopView lights it in
  group.userData.facedLight = light;
  (group.userData.onTurn as ((t: number) => void) | undefined)?.(1);
  group.updateMatrixWorld(true);
}

/** The faced picture's lift on pale display colours (stage.ts FACED_LIFT, held equal by a test). */
export const RASTER_FACED_LIFT = 0.05;

/** One overhead light: towards it, and its colour × intensity (linear). */
interface DirectLight {
  rgb: readonly [number, number, number];
  x: number;
  y: number;
  z: number;
}

/** An island setting's light, faced (stage.ts applyIslandTurn at t = 1). */
export interface FacedIslandLight {
  direct: readonly DirectLight[];
  exposure: number;
  ground: readonly [number, number, number];
  sky: readonly [number, number, number];
}

const linearOf = (hex: number, scale: number) => {
  const c = new THREE.Color().setHex(hex);
  return [c.r * scale, c.g * scale, c.b * scale] as const;
};

/**
 * The faced light of an island in `setting` and `light`: the sun climbed to
 * 89.4° (azimuth 0), the fill from the side away from it (which, with the
 * sun overhead, is overhead too), the sky light's faced colours, the faced
 * exposure.
 */
export function facedIslandLight(
  setting: IslandSetting,
  light: LightId,
): FacedIslandLight {
  const look = ISLAND_SETTINGS[setting].lights[light];
  const elevation = (89.4 * Math.PI) / 180;
  const sun = { x: 0, y: Math.sin(elevation), z: Math.cos(elevation) };
  const fillLength = Math.hypot(sun.x, 0.6, sun.z);
  const sky = look.hemisphere.faced?.sky ?? look.hemisphere.sky;
  const ground = look.hemisphere.faced?.ground ?? look.hemisphere.ground;
  const hemisphere = look.hemisphere.intensity[1];
  return {
    direct: [
      { ...sun, rgb: linearOf(look.sun.colour[1], look.sun.intensity[1]) },
      {
        x: -sun.x / fillLength,
        y: 0.6 / fillLength,
        z: -sun.z / fillLength,
        rgb: linearOf(look.fill.colour, look.fill.intensity),
      },
    ],
    exposure: look.exposure[1],
    ground: linearOf(ground, hemisphere),
    sky: linearOf(sky, hemisphere),
  };
}

/** three.js's GGX highlight (BRDF_GGX) for light towards (lx, ly, lz), the camera straight above. */
function ggx(
  roughness: number,
  nx: number,
  ny: number,
  nz: number,
  l: DirectLight,
) {
  const r = Math.min(1, Math.max(0.0525, roughness));
  const alpha = r * r;
  const a2 = alpha * alpha;
  // The view is straight up
  let hx = l.x;
  let hy = l.y + 1;
  let hz = l.z;
  const hl = Math.hypot(hx, hy, hz);
  hx /= hl;
  hy /= hl;
  hz /= hl;
  const dotNL = Math.max(0, nx * l.x + ny * l.y + nz * l.z);
  const dotNV = Math.max(0, ny);
  const dotNH = Math.max(0, nx * hx + ny * hy + nz * hz);
  const dotVH = Math.max(0, hy);
  const fresnel = 0.04 + 0.96 * (1 - dotVH) ** 5;
  const gv = dotNL * Math.sqrt(a2 + (1 - a2) * dotNV * dotNV);
  const gl = dotNV * Math.sqrt(a2 + (1 - a2) * dotNL * dotNL);
  const visibility = 0.5 / Math.max(gv + gl, 1e-6);
  const denominator = dotNH * dotNH * (a2 - 1) + 1;
  const distribution = a2 / (Math.PI * denominator * denominator);
  return { dotNL, fresnel, specular: fresnel * visibility * distribution };
}

/**
 * A surface's light out (linear, before the exposure) under `light`: `rgb`
 * its albedo, (nx, ny, nz) its normal facing up. A standard material as
 * three.js shades it (diffuse less what the highlight reflects, the
 * highlight, the sky light's diffuse less the specular's share, emissive);
 * an unlit one its colour.
 */
function shade(
  out: [number, number, number],
  rgb: readonly [number, number, number],
  normal: readonly [number, number, number],
  material: THREE.Material,
  light: FacedIslandLight,
) {
  const standard = material as THREE.MeshStandardMaterial;
  if (!standard.isMeshStandardMaterial) {
    out[0] = rgb[0];
    out[1] = rgb[1];
    out[2] = rgb[2];
    return;
  }
  const [nx, ny, nz] = normal;
  const metal = standard.metalness ?? 0;
  let dr = 0;
  let dg = 0;
  let db = 0;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (const l of light.direct) {
    const { dotNL, fresnel, specular } = ggx(standard.roughness, nx, ny, nz, l);
    const diffuse = (dotNL * (1 - fresnel)) / Math.PI;
    dr += l.rgb[0] * diffuse;
    dg += l.rgb[1] * diffuse;
    db += l.rgb[2] * diffuse;
    sr += l.rgb[0] * dotNL * specular;
    sg += l.rgb[1] * dotNL * specular;
    sb += l.rgb[2] * dotNL * specular;
  }
  // The sky light (hemisphere, up), its diffuse less the specular's share
  const w = 0.5 * ny + 0.5;
  const indirect = 0.95 / Math.PI;
  dr += (light.ground[0] + (light.sky[0] - light.ground[0]) * w) * indirect;
  dg += (light.ground[1] + (light.sky[1] - light.ground[1]) * w) * indirect;
  db += (light.ground[2] + (light.sky[2] - light.ground[2]) * w) * indirect;
  const emissive = standard.emissive;
  const glow = standard.emissiveIntensity ?? 1;
  out[0] = rgb[0] * (1 - metal) * dr + sr + (emissive ? emissive.r * glow : 0);
  out[1] = rgb[1] * (1 - metal) * dg + sg + (emissive ? emissive.g * glow : 0);
  out[2] = rgb[2] * (1 - metal) * db + sb + (emissive ? emissive.b * glow : 0);
}

/** three.js's NeutralToneMapping, `rgb` already exposed (in place). */
function neutralToneMap(rgb: [number, number, number]) {
  const start = 0.8 - 0.04;
  const desaturation = 0.15;
  const x = Math.min(rgb[0], rgb[1], rgb[2]);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  rgb[0] -= offset;
  rgb[1] -= offset;
  rgb[2] -= offset;
  const peak = Math.max(rgb[0], rgb[1], rgb[2]);
  if (peak < start) return;
  const d = 1 - start;
  const newPeak = 1 - (d * d) / (peak + d - start);
  const g = 1 - 1 / (desaturation * (peak - newPeak) + 1);
  for (let c = 0; c < 3; c++) {
    const v = ((rgb[c] as number) * newPeak) / peak;
    rgb[c] = v + (newPeak - v) * g;
  }
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A lit linear colour to display bytes: exposure, tone mapping, sRGB, the faced lift. */
function displayOf(
  out: [number, number, number],
  exposure: number,
): [number, number, number] {
  out[0] *= exposure;
  out[1] *= exposure;
  out[2] *= exposure;
  neutralToneMap(out);
  for (let c = 0; c < 3; c++) {
    const v = toSrgb(out[c] as number) / 255;
    const lifted = v * (1 + RASTER_FACED_LIFT * smoothstep(0.3, 0.75, v));
    out[c] = 255 * Math.min(1, lifted);
  }
  return out;
}

const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const normal: [number, number, number] = [0, 1, 0];
const shaded: [number, number, number] = [0, 0, 0];

/** A triangle's normal, turned to face up (the side the camera above sees), into `normal`. */
function faceNormal(points: THREE.Vector3[]) {
  const [a, b, c] = points as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz) || 1;
  const sign = ny < 0 ? -1 : 1;
  nx = (nx / length) * sign;
  ny = (ny / length) * sign;
  nz = (nz / length) * sign;
  normal[0] = nx;
  normal[1] = ny;
  normal[2] = nz;
}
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
    light = (group.userData.facedLight as LightId | undefined) ?? "day",
  }: Pick<TopViewOptions, "width" | "supersample" | "light"> = {},
): TopViewPixels {
  const across = Math.round(width * supersample);
  // An island's quiet zone is the code's own (4 modules), a tile scene's 2,
  // as the stage frames them (stage.ts `codePixels`)
  const quiet = group.userData.island ? QUIET_ZONE : QUIET;
  const setting = (
    group.userData.island as { setting?: IslandSetting } | undefined
  )?.setting;
  const lit =
    setting && LIT_LIGHTS.includes(light)
      ? facedIslandLight(setting, light)
      : null;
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
          if (lit) {
            faceNormal(corner);
            shade(shaded, [r, g, b], normal, material, lit);
            fill(corner, shaded[0], shaded[1], shaded[2]);
          } else {
            fill(corner, r, g, b);
          }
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

  // To display bytes, averaged down `supersample` × `supersample` (in sRGB, as a
  // canvas scales an image)
  const display = new Float32Array(across * across * 3);
  const one: [number, number, number] = [0, 0, 0];
  for (let at = 0; at < across * across; at++) {
    const i = at * 3;
    if (lit && depth[at] !== Number.NEGATIVE_INFINITY) {
      one[0] = linear[i] as number;
      one[1] = linear[i + 1] as number;
      one[2] = linear[i + 2] as number;
      displayOf(one, lit.exposure);
      display[i] = one[0];
      display[i + 1] = one[1];
      display[i + 2] = one[2];
    } else {
      display[i] = toSrgb(linear[i] as number);
      display[i + 1] = toSrgb(linear[i + 1] as number);
      display[i + 2] = toSrgb(linear[i + 2] as number);
    }
  }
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
          r += display[at] as number;
          g += display[at + 1] as number;
          b += display[at + 2] as number;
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
