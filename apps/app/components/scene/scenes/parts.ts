import * as THREE from "three";
import type { Block } from "../partition";

/** A block's footprint in the world: one unit per module, code centred. */
export function footprint(block: Block, size: number) {
  const x0 = block.x - size / 2;
  const z0 = block.y - size / 2;
  return {
    cx: x0 + block.w / 2,
    cz: z0 + block.h / 2,
    w: block.w,
    d: block.h,
  };
}

/**
 * A gable roof over a `width` × `depth` footprint, ridge along x, eaves at
 * y = 0. Group 0 is the two slopes, group 1 the gable ends.
 */
export function gableRoof(
  width: number,
  depth: number,
  height: number,
): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const fl = [-w, 0, d];
  const fr = [w, 0, d];
  const bl = [-w, 0, -d];
  const br = [w, 0, -d];
  const rl = [-w, height, 0];
  const rr = [w, height, 0];
  const slopes = [fl, fr, rr, fl, rr, rl, br, bl, rl, br, rl, rr];
  const gables = [bl, fl, rl, fr, br, rr];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([...slopes, ...gables].flat(), 3),
  );
  geometry.addGroup(0, slopes.length, 0);
  geometry.addGroup(slopes.length, gables.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

/** A small window or door: a thin box standing off a wall. */
export function pane(
  width: number,
  height: number,
  material: THREE.Material,
): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), material);
}

/**
 * Sets a box's side UVs to world units × `density`, so one repeating
 * texture lays the same window grid on boxes of any size. The top and
 * bottom keep 0–1.
 */
export function worldUVs(
  geometry: THREE.BoxGeometry,
  { w, h, d }: { w: number; h: number; d: number },
  density: { u: number; v: number },
  offset: { u: number; v: number } = { u: 0, v: 0 },
) {
  const uv = geometry.attributes.uv;
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z, four vertices each
  const sides: [number, number][] = [
    [0, d],
    [1, d],
    [4, w],
    [5, w],
  ];
  for (const [face, across] of sides) {
    for (let i = 0; i < 4; i++) {
      const index = face * 4 + i;
      uv.setXY(
        index,
        uv.getX(index) * across * density.u + offset.u,
        uv.getY(index) * h * density.v + offset.v,
      );
    }
  }
  uv.needsUpdate = true;
}

/**
 * A repeating canvas texture drawn by `draw` (sRGB colours). Without a DOM
 * (the server's scan check builds scenes to draw their top view, which reads
 * material colours only) the texture has no picture and `draw` isn't called.
 */
export function paintTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  if (typeof document === "undefined") {
    return repeating(new THREE.CanvasTexture());
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    draw(context);
  }
  return repeating(new THREE.CanvasTexture(canvas));
}

function repeating(texture: THREE.CanvasTexture): THREE.CanvasTexture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Fine speckle on a light ground (paper grain, snow crust, tissue). */
export function grainTexture(
  base: string,
  rand: () => number,
  { spread = 8, streaks = false } = {},
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < (streaks ? 260 : 2200); i++) {
      const shade = Math.round((rand() - 0.5) * spread * 2);
      context.fillStyle =
        shade > 0
          ? `rgba(255,255,255,${(shade / spread) * 0.5})`
          : `rgba(70,60,50,${(-shade / spread) * 0.08})`;
      if (streaks) {
        context.fillRect(0, rand() * 256, 256, 0.6 + rand() * 1.6);
      } else {
        context.fillRect(
          rand() * 256,
          rand() * 256,
          1 + rand() * 2,
          1 + rand(),
        );
      }
    }
  });
}

/**
 * Street lamps round the scene, past the quiet zone (never on the code):
 * a slim post and a warm head.
 */
export function perimeterLamps(
  half: number,
  rand: () => number,
  { count = 14, height = 1.1 } = {},
): THREE.Group {
  const group = new THREE.Group();
  const post = new THREE.MeshStandardMaterial({
    color: 0x2a_2c_31,
    roughness: 0.6,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xff_e7_c2,
    emissive: 0xff_d3_94,
    emissiveIntensity: 2.2,
  });
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.2;
    // A square ring just outside the quiet zone
    const r = half + 1.2 + rand() * 0.6;
    const x = Math.max(-r, Math.min(r, Math.cos(angle) * r * 1.42));
    const z = Math.max(-r, Math.min(r, Math.sin(angle) * r * 1.42));
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, height, 8),
      post,
    );
    pole.position.set(x, height / 2, z);
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), glow);
    head.position.set(x, height + 0.06, z);
    group.add(pole, head);
  }
  return group;
}

/** Is the module at column `x`, row `y` dark (outside the code: light)? */
export function isDark(
  dark: readonly (readonly boolean[])[],
  x: number,
  y: number,
): boolean {
  return y >= 0 && y < dark.length && x >= 0 && x < dark.length && dark[y][x];
}
