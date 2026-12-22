import * as THREE from "three";

/**
 * Ground shared by the scenes that stand on a shaped surface (the village's
 * mound, the flower dome, the island): a heightfield drawn on a grid over
 * the code, and the mats that drape a module's square of it.
 */

/** Grid cells per world unit: the surface is drawn and measured on this grid. */
const GRID = 4;
/** Grid cells per drawn piece. */
const CHUNK = 16;

export interface Heightfield {
  object: THREE.Group;
  /** The drawn surface's height at a point (its own triangles), 0 off the grid */
  surfaceAt: (x: number, z: number) => number;
  /** The grid's spacing */
  cell: number;
}

/**
 * A surface over [-half, half]² following `shape`, drawn in square pieces
 * (the stage merges them into one draw; the top-view test casts rays at the
 * few pieces over each module). Where the shape is 0 the surface sits a
 * hair under the tile, so the tile draws there without flicker. It casts no
 * shadow: with the light overhead its own shadow map drew grey bands along
 * the slopes across the light modules.
 */
export function drawHeightfield({
  half,
  material,
  shape,
}: {
  half: number;
  material: THREE.Material;
  shape: (x: number, z: number) => number;
}): Heightfield {
  const group = new THREE.Group();
  const n = Math.ceil(half * 2 * GRID);
  const cell = (half * 2) / n;
  const heights = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      heights[j * (n + 1) + i] = shape(-half + i * cell, -half + j * cell);
    }
  }
  for (let cj = 0; cj < n; cj += CHUNK) {
    for (let ci = 0; ci < n; ci += CHUNK) {
      const ni = Math.min(CHUNK, n - ci);
      const nj = Math.min(CHUNK, n - cj);
      const positions: number[] = [];
      const uvs: number[] = [];
      for (let j = 0; j <= nj; j++) {
        for (let i = 0; i <= ni; i++) {
          const x = -half + (ci + i) * cell;
          const z = -half + (cj + j) * cell;
          const h = heights[(cj + j) * (n + 1) + ci + i];
          positions.push(x, h > 0.003 ? h : -0.02, z);
          uvs.push(x, -z);
        }
      }
      const index: number[] = [];
      for (let j = 0; j < nj; j++) {
        for (let i = 0; i < ni; i++) {
          const a = j * (ni + 1) + i;
          const b = a + ni + 1;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      const piece = new THREE.Mesh(geometry, material);
      piece.castShadow = false;
      piece.receiveShadow = true;
      group.add(piece);
    }
  }
  /** The grid's triangles, as indexed above (split along u + v = 1). */
  const surfaceAt = (x: number, z: number) => {
    const fx = (x + half) / cell;
    const fz = (z + half) / cell;
    if (fx < 0 || fz < 0 || fx >= n || fz >= n) {
      return 0;
    }
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const at = (di: number, dj: number) => heights[(j + dj) * (n + 1) + i + di];
    if (u + v <= 1) {
      return at(0, 0) + (at(1, 0) - at(0, 0)) * u + (at(0, 1) - at(0, 0)) * v;
    }
    return (
      at(1, 1) +
      (at(0, 1) - at(1, 1)) * (1 - u) +
      (at(1, 0) - at(1, 1)) * (1 - v)
    );
  };
  return { object: group, surfaceAt, cell };
}

/** The highest ground within `reach` of a point, plus `lift`. */
export function groundAt(
  heightAt: (x: number, z: number) => number,
  x: number,
  z: number,
  reach: number,
  lift = 0.04,
) {
  let top = Number.NEGATIVE_INFINITY;
  for (const dx of [-reach, 0, reach]) {
    for (const dz of [-reach, 0, reach]) {
      top = Math.max(top, heightAt(x + dx, z + dz));
    }
  }
  return top + lift;
}

/**
 * A mat over exactly one module's square [x0, x0 + 1] × [z0, z0 + 1],
 * draped on the ground: each vertex sits just above the highest ground
 * within one grid step of it, so no ground pokes through anywhere inside
 * the square. From straight above it is the module's tone.
 */
export function drapedMat(
  heightAt: (x: number, z: number) => number,
  x0: number,
  z0: number,
  material: THREE.Material,
): THREE.Mesh {
  const n = 6;
  const step = 1 / n;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      positions.push(x, groundAt(heightAt, x, z, step), z);
      uvs.push(x, -z);
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + n + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * The largest round inside the code (`margin` in from its edge) clear of
 * the three finder eyes and their separators (with `clearance` round them):
 * where a scene's centrepiece stands so the finder eyes stay free.
 */
export function largestRound(
  size: number,
  finders: readonly { x: number; y: number }[],
  { clearance = 0.45, margin = 0.6 } = {},
): { centre: { x: number; z: number }; radius: number } {
  const half = size / 2;
  const boxes = finders.map((f) => ({
    x0: f.x - half - clearance,
    x1: f.x + 8 - half + clearance,
    z0: f.y - half - clearance,
    z1: f.y + 8 - half + clearance,
  }));
  let centre = { x: 0, z: 0 };
  let radius = 3.2;
  for (let cx = -half / 2; cx <= half / 2; cx += 0.5) {
    for (let cz = -half / 2; cz <= half / 2; cz += 0.5) {
      let r = half - Math.max(Math.abs(cx), Math.abs(cz)) - margin;
      for (const b of boxes) {
        const dx = Math.max(b.x0 - cx, 0, cx - b.x1);
        const dz = Math.max(b.z0 - cz, 0, cz - b.z1);
        r = Math.min(r, Math.hypot(dx, dz));
      }
      if (r > radius + 0.01) {
        radius = r;
        centre = { x: cx, z: cz };
      }
    }
  }
  return { centre, radius };
}
