import * as THREE from "three";

/**
 * Every hero stands on a square tile: the code in the middle, a light floor
 * round it (the quiet zone), then a decorated frame band at the edge. Seen
 * from straight above the tile is a framed picture; the frame stays.
 */

/** Light floor round the code, in modules (the quiet zone). */
export const QUIET = 2;
/** The frame band past the quiet zone, in modules. */
export const BAND = 3;
/** How thick the tile is under its floor. */
export const SLAB = 0.55;

/** Half the tile's width for a code `size` modules across. */
export const tileHalf = (size: number) => size / 2 + QUIET + BAND;
/** Half the width of the code and its quiet zone. */
export const quietHalf = (size: number) => size / 2 + QUIET;

/**
 * Is a world point inside the frame band (past the quiet zone, on the
 * tile), with `margin` kept clear of the quiet zone's edge?
 */
export function inBand(x: number, z: number, size: number, margin = 0.15) {
  const m = Math.max(Math.abs(x), Math.abs(z));
  return m > quietHalf(size) + margin && m < tileHalf(size) - 0.05;
}

/**
 * The tile: a square slab whose top is the floor (light, plain: grain
 * inside a light module reads as an edge), with dressed sides, a thin trim
 * line and a soft shadow under it.
 */
export function createTile({
  floor,
  half,
  side,
  trim,
}: {
  floor: THREE.Material;
  half: number;
  side: THREE.Material;
  trim: THREE.Material;
}): THREE.Group {
  const group = new THREE.Group();
  const w = half * 2;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, SLAB, w), [
    side,
    side,
    floor,
    side,
    side,
    side,
  ]);
  slab.position.y = -SLAB / 2;
  slab.receiveShadow = true;
  slab.userData.offCode = true;
  group.add(slab);
  // The floor on its own (the slab's top would do, but the tests cast rays
  // at the floor's material: this keeps it one plain mesh)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, w), floor);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.001;
  top.receiveShadow = true;
  group.add(top);
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.02, 0.05, w + 0.02),
    trim,
  );
  line.position.y = -SLAB * 0.62;
  line.userData.offCode = true;
  line.userData.upright = true;
  group.add(line);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.5, w * 1.5),
    new THREE.MeshBasicMaterial({
      map: softShadow(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -SLAB - 0.01;
  shadow.renderOrder = -1;
  shadow.userData.offCode = true;
  group.add(shadow);
  return group;
}

function softShadow(): THREE.CanvasTexture {
  // Without a DOM (the server's scan check) the shadow has no picture; it
  // lies under the tile, outside every view of the code
  if (typeof document === "undefined") {
    const blank = new THREE.CanvasTexture();
    blank.colorSpace = THREE.SRGBColorSpace;
    return blank;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    // A rounded square shadow, soft at the edges
    for (let i = 0; i < 24; i++) {
      const inset = 18 + i * 1.6;
      context.fillStyle = "rgba(50,40,30,0.018)";
      context.beginPath();
      context.roundRect(
        inset - 12,
        inset - 12,
        128 - inset * 2 + 24,
        128 - inset * 2 + 24,
        22,
      );
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Points along the frame band's middle line, every `step`, going round. */
export function bandLoop(
  size: number,
  step: number,
  inset = 0.5,
): THREE.Vector2[] {
  const r = tileHalf(size) - BAND * inset;
  const points: THREE.Vector2[] = [];
  const count = Math.max(4, Math.round((r * 8) / step));
  for (let i = 0; i < count; i++) {
    const t = (i / count) * 8;
    const side = Math.floor(t / 2);
    const f = (t % 2) - 1;
    const p = [
      new THREE.Vector2(f * r, -r),
      new THREE.Vector2(r, f * r),
      new THREE.Vector2(-f * r, r),
      new THREE.Vector2(-r, -f * r),
    ][side];
    points.push(p);
  }
  return points;
}
