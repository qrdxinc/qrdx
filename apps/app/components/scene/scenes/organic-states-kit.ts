import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRandom } from "../random";
import { smoothStep } from "./organic-kit";
import { bentTube } from "./organic-plants-kit";
import { latheBody } from "./organic-solids";
import { paintTexture } from "./parts";

/**
 * Places in the organic look (Indian states: backwaters, a hill fort, a
 * beach, a stepwell, a tank, mustard fields, a courtyard), on the frozen
 * organic kit, its solids, the plant, food and festive kits. The scenes use
 * the festive kit's scaffold (`festiveScene`); this file holds what more
 * than one place draws and the other kits lack: water that lies on the
 * paving and ripples, raised banks and beaches, coconut palms and other
 * tall props that shrink into their own feet, boats, thatched and tiled
 * roofs, stepped tanks, kiosks, fort walls, and painted floors.
 *
 * The rules are the kit's: from straight above a plain code (the dark
 * modules in the place's families, the light ones cream); at an angle the
 * tiles pale to stone and the place stands on them. Bodies fold, shrink or
 * fade away as the code turns to face you; pieces come down onto their own
 * dark modules, never further than the kit's reach. Anything moving in
 * the air is built only with motion on. Nothing is loaded: every picture is
 * painted when the scene is built.
 */

// ---- Painting

/** A seeded random for a painter, so a picture is the same every build. */
const painter = (seed: number) => createRandom(seed * 7919 + 211);

/** A texture that repeats both ways. */
function repeating(texture: THREE.CanvasTexture): THREE.CanvasTexture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Thatch: rows of straw laid in overlapping courses, each course's strands
 * lit at their ends and shaded under the course above. Rows run along u;
 * repeat it so a course is about half a module deep. CSS colours.
 */
export function thatchTexture(
  base: string,
  deep: string,
  light: string,
): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(3);
      context.fillStyle = deep;
      context.fillRect(0, 0, 256, 256);
      const rows = 8;
      const h = 256 / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * h;
        for (let k = 0; k < 150; k++) {
          const x = random() * 256;
          const long = h * (0.9 + random() * 0.5);
          const tone = random();
          context.strokeStyle = tone < 0.55 ? base : tone < 0.85 ? light : deep;
          context.lineWidth = 1.2 + random() * 1.6;
          context.beginPath();
          context.moveTo(x, y - 2);
          context.lineTo(x + (random() - 0.5) * 6, y + long);
          context.stroke();
        }
        // The course above shades this one's head
        const shade = context.createLinearGradient(0, y, 0, y + h * 0.4);
        shade.addColorStop(0, "rgba(30,18,6,0.45)");
        shade.addColorStop(1, "rgba(30,18,6,0)");
        context.fillStyle = shade;
        context.fillRect(0, y, 256, h * 0.4);
      }
    }),
  );
}

/**
 * Dressed stone in courses (sandstone, laterite, granite): blocks of a
 * base colour a little uneven in tone, fine joints, soft wear. Repeat it
 * by world size (`mergeParts` with `planar`). CSS colours.
 */
export function stoneTexture(
  base: string,
  joint: string,
  courses = 4,
  /** How much one stone's shade differs from the next */
  variation = 1,
): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(5);
      context.fillStyle = joint;
      context.fillRect(0, 0, 256, 256);
      const h = 256 / courses;
      for (let row = 0; row < courses; row++) {
        let x = row % 2 === 0 ? 0 : -h * 0.7;
        while (x < 256) {
          const w = h * (1.1 + random() * 1.1);
          context.fillStyle = base;
          context.globalAlpha = 1;
          context.fillRect(x + 1.5, row * h + 1.5, w - 3, h - 3);
          context.globalAlpha = (0.18 + random() * 0.14) * variation;
          context.fillStyle = random() < 0.5 ? "#ffffff" : "#5a4028";
          context.fillRect(x + 1.5, row * h + 1.5, w - 3, h - 3);
          x += w;
        }
      }
      context.globalAlpha = 0.12;
      for (let k = 0; k < 500; k++) {
        context.fillStyle = random() < 0.5 ? "#ffffff" : "#3a2814";
        context.fillRect(random() * 256, random() * 256, 2, 2);
      }
      context.globalAlpha = 1;
    }),
  );
}

/**
 * Brick in stretcher bond: small bricks a little uneven in tone, pale
 * mortar. Repeat it by world size. CSS colours.
 */
export function brickTexture(
  base: string,
  mortar: string,
): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(9);
      context.fillStyle = mortar;
      context.fillRect(0, 0, 256, 256);
      const rows = 8;
      const h = 256 / rows;
      const w = h * 2.2;
      for (let row = 0; row < rows; row++) {
        for (let x = row % 2 === 0 ? 0 : -w / 2; x < 256; x += w) {
          context.fillStyle = base;
          context.globalAlpha = 1;
          context.fillRect(x + 2, row * h + 2, w - 4, h - 4);
          context.globalAlpha = 0.1 + random() * 0.22;
          context.fillStyle = random() < 0.6 ? "#3a140a" : "#ffd8b8";
          context.fillRect(x + 2, row * h + 2, w - 4, h - 4);
        }
      }
      context.globalAlpha = 1;
    }),
  );
}

/**
 * Soft light on water, tiling both ways: pale ribbons and glints on a
 * mid grey (multiply it by the water's colour). Its offset drifts for
 * ripples.
 */
export function rippleTexture(): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(13);
      context.fillStyle = "#c8c8c8";
      context.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 70; k++) {
        const x = random() * 256;
        const y = random() * 256;
        const w = 16 + random() * 46;
        const light = random() < 0.62;
        context.strokeStyle = light
          ? "rgba(255,255,255,0.55)"
          : "rgba(60,70,80,0.22)";
        context.lineWidth = 1.5 + random() * 2.5;
        context.lineCap = "round";
        for (const dx of [-256, 0, 256]) {
          for (const dy of [-256, 0, 256]) {
            context.beginPath();
            context.moveTo(x + dx - w / 2, y + dy);
            context.quadraticCurveTo(
              x + dx,
              y + dy + (random() - 0.5) * 6,
              x + dx + w / 2,
              y + dy,
            );
            context.stroke();
          }
        }
      }
    }),
  );
}

// ---- Joining parts

/** One part of a joined body: its shape, where it goes, its colour (times its own `color` shade, if it has one). */
export interface Part {
  colour?: number | THREE.Color;
  geometry: THREE.BufferGeometry;
  matrix?: THREE.Matrix4;
}

/**
 * Parts as one geometry for one draw call: position, normal, a colour per
 * vertex and uv. With `planar` above 0 the uv is the world's, `planar`
 * modules to a repeat, taken across whichever plane a vertex's normal
 * faces most (walls by height, floors and roofs by the floor), so stone
 * courses and bricks keep one size on every part; otherwise each part
 * keeps its own uv. The parts' geometries are kept (share one shape).
 * Draw it with `vertexColors: true` (and a `map` for `planar`).
 */
export function mergeParts(
  parts: readonly Part[],
  planar = 0,
): THREE.BufferGeometry {
  let vertices = 0;
  for (const part of parts) {
    vertices += (part.geometry.attributes.position as THREE.BufferAttribute)
      .count;
  }
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colours = new Float32Array(vertices * 3);
  const uvs = new Float32Array(vertices * 2);
  const index: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  const normalMatrix = new THREE.Matrix3();
  const identity = new THREE.Matrix4();
  let at = 0;
  for (const part of parts) {
    const geometry = part.geometry.attributes.normal
      ? part.geometry
      : part.geometry.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const matrix = part.matrix ?? identity;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    const shade = geometry.attributes.color as
      | THREE.BufferAttribute
      | undefined;
    const uv = geometry.attributes.uv as THREE.BufferAttribute | undefined;
    if (part.colour instanceof THREE.Color) c.copy(part.colour);
    else c.setHex(part.colour ?? 0xff_ff_ff);
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      positions.set([p.x, p.y, p.z], (at + i) * 3);
      normals.set([n.x, n.y, n.z], (at + i) * 3);
      const s = shade ? shade.getX(i) : 1;
      colours.set([c.r * s, c.g * s, c.b * s], (at + i) * 3);
      if (planar > 0) {
        const ax = Math.abs(n.x);
        const ay = Math.abs(n.y);
        const az = Math.abs(n.z);
        const [u, v] =
          ay >= ax && ay >= az
            ? [p.x, p.z]
            : ax >= az
              ? [p.z, p.y]
              : [p.x, p.y];
        uvs.set([u / planar, v / planar], (at + i) * 2);
      } else if (uv) {
        uvs.set([uv.getX(i), uv.getY(i)], (at + i) * 2);
      }
    }
    if (geometry.index) {
      for (let i = 0; i < geometry.index.count; i++) {
        index.push(at + geometry.index.getX(i));
      }
    } else {
      for (let i = 0; i < position.count; i++) index.push(at + i);
    }
    at += position.count;
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  joined.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  joined.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  joined.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  joined.setIndex(index);
  return joined;
}

/**
 * A group's plain meshes joined into one mesh per material, each mesh's
 * place baked in (relative to `root`), so a tree's limbs or a house's
 * windows cost one draw call a material rather than one each. Instanced
 * meshes, meshes with several materials, points and lines move across as
 * they are. Returns a new group standing where `root` stands.
 */
export function mergeByMaterial(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const sets = new Map<
    THREE.Material,
    { cast: boolean; geometries: THREE.BufferGeometry[]; receive: boolean }
  >();
  const others: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (object === root) return;
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) {
      if ((object as THREE.Points).isPoints || (object as THREE.Line).isLine) {
        others.push(object);
      }
      return;
    }
    if (
      (mesh as THREE.InstancedMesh).isInstancedMesh ||
      Array.isArray(mesh.material)
    ) {
      others.push(mesh);
      return;
    }
    const source = mesh.geometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const set = sets.get(mesh.material) ?? {
      cast: false,
      geometries: [],
      receive: false,
    };
    set.geometries.push(geometry);
    set.cast ||= mesh.castShadow;
    set.receive ||= mesh.receiveShadow;
    sets.set(mesh.material, set);
  });
  const out = new THREE.Group();
  out.position.copy(root.position);
  out.quaternion.copy(root.quaternion);
  out.scale.copy(root.scale);
  for (const [material, set] of sets) {
    // Every part with the same attributes: position, normal, uv, and colour when any has one
    const colour = set.geometries.some((g) => g.attributes.color);
    for (const g of set.geometries) {
      const count = (g.attributes.position as THREE.BufferAttribute).count;
      for (const name of Object.keys(g.attributes)) {
        if (!["position", "normal", "uv", "color"].includes(name)) {
          g.deleteAttribute(name);
        }
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        g.setAttribute(
          "uv",
          new THREE.BufferAttribute(new Float32Array(count * 2), 2),
        );
      }
      if (colour && !g.attributes.color) {
        g.setAttribute(
          "color",
          new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3),
        );
      }
      g.clearGroups();
      g.morphAttributes = {};
    }
    const joined = mergeGeometries(set.geometries, false);
    if (!joined)
      throw new Error("mergeByMaterial: parts that cannot be joined");
    const mesh = new THREE.Mesh(joined, material);
    mesh.castShadow = set.cast;
    mesh.receiveShadow = set.receive;
    out.add(mesh);
  }
  for (const object of others) {
    object.updateMatrixWorld(true);
    const local = inverse.clone().multiply(object.matrixWorld);
    object.removeFromParent();
    local.decompose(object.position, object.quaternion, object.scale);
    out.add(object);
  }
  return out;
}

/** A matrix from a place, a turn round the vertical and a scale (one number or one per axis). */
export function placed(
  x: number,
  y: number,
  z: number,
  turn = 0,
  scale: number | THREE.Vector3 = 1,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
    typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : scale,
  );
}

/** A box standing on y = 0 at its middle (cheaper than a rounded block: 12 triangles). */
export const box = (width: number, height: number, depth: number) =>
  new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0);

/** An upright round post standing on y = 0. */
export const post = (radius: number, height: number, sides = 8) =>
  new THREE.CylinderGeometry(radius, radius, height, sides).translate(
    0,
    height / 2,
    0,
  );

// ---- Props: tall things that shrink into their own feet

/** Where a prop stands: its foot, its turn round the vertical, its size. */
export interface PropSpot {
  scale?: number;
  turn?: number;
  x: number;
  y?: number;
  z: number;
}

/** One part of a prop (a palm's trunk, its fronds): drawn for every spot. `sway` rocks it round `pivot` (in the prop's own space) with motion on. */
export interface PropPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Casts a shadow (default true) */
  shadow?: boolean;
  sway?: { amount: number; pivot: THREE.Vector3 };
}

/**
 * Tall things standing on the floor at many spots (palms, umbrellas,
 * haystacks, kiosks), one instanced mesh per part for all of them. As the
 * code turns each shrinks into its own foot (`turn(k)`, as the plant
 * kit's `shrinkAway` does a group), so nothing lies flattened over the
 * code on the way; with motion on, parts with `sway` rock a little
 * (`frame(time)`).
 */
export class Props {
  readonly group = new THREE.Group();
  readonly meshes: THREE.InstancedMesh[];
  private left = 1;
  private time = 0;
  private readonly m = new THREE.Matrix4();
  private readonly r = new THREE.Matrix4();
  private readonly p = new THREE.Matrix4();
  private readonly e = new THREE.Euler();
  constructor(
    readonly parts: readonly PropPart[],
    readonly spots: readonly PropSpot[],
    private readonly until = 0.55,
  ) {
    this.meshes = parts.map((part) => {
      const mesh = new THREE.InstancedMesh(
        part.geometry,
        part.material,
        Math.max(1, spots.length),
      );
      mesh.count = spots.length;
      mesh.castShadow = part.shadow ?? true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    this.group.userData.keep = true;
    this.update();
  }
  /** Shrinks every prop into its foot: whole at `k` 0, gone by the props' `until`. */
  turn(k: number) {
    this.left = 1 - smoothStep(0, this.until, k);
    this.group.visible = this.left > 0.002;
    this.update();
  }
  /** Rocks the swaying parts (call only with motion on). */
  frame(time: number) {
    this.time = time;
    if (this.parts.some((part) => part.sway)) this.update();
  }
  private update() {
    const s = Math.max(0.001, this.left);
    for (const [j, part] of this.parts.entries()) {
      const mesh = this.meshes[j] as THREE.InstancedMesh;
      for (const [i, spot] of this.spots.entries()) {
        this.m.compose(
          new THREE.Vector3(spot.x, spot.y ?? 0, spot.z),
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            spot.turn ?? 0,
          ),
          new THREE.Vector3(1, 1, 1).multiplyScalar((spot.scale ?? 1) * s),
        );
        if (part.sway && this.time > 0) {
          const { amount, pivot } = part.sway;
          const w = this.time * 0.9 + i * 1.7;
          this.e.set(
            amount * Math.sin(w) * 0.6,
            amount * Math.sin(w * 0.7 + 1) * 0.5,
            amount * Math.sin(w * 1.3 + 2),
          );
          this.r.makeRotationFromEuler(this.e);
          this.p.makeTranslation(pivot.x, pivot.y, pivot.z);
          this.m.multiply(this.p).multiply(this.r);
          this.p.makeTranslation(-pivot.x, -pivot.y, -pivot.z);
          this.m.multiply(this.p);
        }
        mesh.setMatrixAt(i, this.m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---- Palms

/**
 * A palm frond: a long leaf of many narrow leaflets either side of a pale
 * midrib, its leaflets drooping, clear between them. u across, v from
 * the frond's foot (0) to its tip (1); draw it with `alphaTest`. Greys
 * with a little warmth: tint it by the material's colour.
 */
export function frondTexture(): THREE.CanvasTexture {
  return paintTexture(128, 512, (context) => {
    const random = painter(17);
    context.clearRect(0, 0, 128, 512);
    // v runs up the canvas from its foot at the bottom
    for (let i = 0; i < 46; i++) {
      const f = 0.08 + (i / 46) * 0.9;
      const y = 512 - f * 512;
      // Leaflets longest in the middle of the frond
      const reach = 58 * Math.sin(Math.PI * Math.min(1, f * 1.1)) ** 0.7;
      for (const side of [-1, 1]) {
        const tone = 150 + Math.floor(random() * 90);
        context.strokeStyle = `rgb(${tone - 30},${tone},${tone - 60})`;
        context.lineWidth = 3.2 + random() * 1.6;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(64, y);
        context.quadraticCurveTo(
          64 + side * reach * 0.5,
          y - 10,
          64 + side * reach,
          y - 26 - random() * 10,
        );
        context.stroke();
      }
    }
    // The midrib
    const rib = context.createLinearGradient(0, 512, 0, 0);
    rib.addColorStop(0, "rgb(230,214,150)");
    rib.addColorStop(1, "rgb(200,214,140)");
    context.strokeStyle = rib;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(64, 512);
    context.lineTo(64, 20);
    context.stroke();
  });
}

/**
 * A frond's strip from its foot at the origin along +x: rising at `rise`
 * radians and drooping to `droop` by its tip, `width` across at its widest,
 * its two halves folded up from the midrib by `fold` (a shallow V).
 */
export function frondGeometry({
  droop,
  fold = 0.35,
  length,
  rise,
  width,
}: {
  droop: number;
  fold?: number;
  length: number;
  rise: number;
  width: number;
}): THREE.BufferGeometry {
  const along = 12;
  const across = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let x = 0;
  let y = 0;
  const ds = length / along;
  for (let i = 0; i <= along; i++) {
    const v = i / along;
    const a = rise + (droop - rise) * v ** 1.3;
    const w =
      width * Math.max(0.12, Math.sin(Math.PI * Math.min(1, v * 1.05)) ** 0.8);
    for (let j = 0; j <= across; j++) {
      const s = (j / across) * 2 - 1;
      // Up from the midrib on both sides, across it (along z)
      const lift = Math.abs(s) * w * fold;
      positions.push(x - Math.sin(a) * lift, y + Math.cos(a) * lift, s * w);
      uvs.push((s + 1) / 2, v);
    }
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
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
  return geometry;
}

/** What a palm is painted in (hex). */
export interface PalmLook {
  /** The fronds' tint, a lighter one for the young fronds */
  frond: number;
  young: number;
  nut: number;
  trunk: number;
  /** The rings round the trunk */
  ring: number;
}

/**
 * A coconut palm as prop parts, its foot at the origin: a slender ringed
 * trunk `tall` high curving out to `lean` (sideways along +x, in modules)
 * and up again under its crown, a crown of `fronds` arching and drooping
 * fronds about `reach` long (the young ones higher and paler), a cluster
 * of nuts under them. Three parts (trunk, fronds, nuts); the fronds and
 * nuts sway round the crown with motion on. Use it with `Props`; turn each
 * spot so the palms lean different ways.
 */
export function palmParts({
  fronds = 11,
  lean,
  look,
  reach,
  seed = 1,
  tall,
}: {
  fronds?: number;
  lean: number;
  look: PalmLook;
  reach: number;
  seed?: number;
  tall: number;
}): PropPart[] {
  const random = painter(seed);
  const top = new THREE.Vector3(lean, tall, 0);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.18, tall * 0.3, 0),
    new THREE.Vector3(lean * 0.62, tall * 0.68, 0),
    top,
  ]);
  const base = Math.max(0.32, tall * 0.034);
  const trunk = bentTube(
    curve,
    (u) =>
      base *
      (1 - 0.32 * u) *
      (1 + 0.5 * Math.max(0, 1 - u * 9) ** 2) *
      (1 + 0.05 * Math.sin(u * tall * 5.5)),
    28,
    8,
  );
  // Ring bands up the trunk (darker every so often), the foot darker
  {
    const uv = trunk.attributes.uv as THREE.BufferAttribute;
    const shade = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getY(i) / 2;
      const ring = 0.5 + 0.5 * Math.cos(u * tall * 5.5 * Math.PI);
      const s = 0.78 + 0.22 * ring ** 3 - 0.18 * Math.max(0, 1 - u * 5);
      shade.set([s, s, s], i * 3);
    }
    trunk.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  }
  const ringColour = new THREE.Color(look.ring);
  const trunkColour = new THREE.Color(look.trunk);
  // Bands in the ring's colour where the shade dips
  {
    const shade = trunk.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < shade.count; i++) {
      const s = shade.getX(i);
      const c = trunkColour
        .clone()
        .lerp(ringColour, Math.max(0, (0.95 - s) * 2.2));
      shade.setXYZ(i, c.r * s, c.g * s, c.b * s);
    }
  }
  const leaves: THREE.BufferGeometry[] = [];
  const shades: number[] = [];
  for (let i = 0; i < fronds; i++) {
    const young = i < 3;
    const angle = (i / fronds) * Math.PI * 2 + random() * 0.5;
    const length = reach * (young ? 0.72 : 0.88 + random() * 0.22);
    const frond = frondGeometry({
      droop: young ? -0.1 : -0.75 - random() * 0.5,
      fold: 0.4,
      length,
      rise: young ? 1.05 : 0.35 + random() * 0.35,
      width: length * 0.2,
    });
    frond.rotateY(-angle).translate(top.x, top.y - 0.1, top.z);
    leaves.push(frond);
    shades.push(young ? 1 : 0.82 + random() * 0.18);
  }
  const frondColour = new THREE.Color(look.frond);
  const youngColour = new THREE.Color(look.young);
  const crown = mergeParts(
    leaves.map((geometry, i) => ({
      colour: (i < 3 ? youngColour : frondColour)
        .clone()
        .multiplyScalar(shades[i] as number),
      geometry,
    })),
  );
  const nutParts: Part[] = [];
  const nut = new THREE.SphereGeometry(0.34, 7, 4).scale(1, 1.15, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + random();
    nutParts.push({
      colour: look.nut,
      geometry: nut,
      matrix: placed(
        top.x + Math.cos(a) * 0.42,
        top.y - 0.55 - random() * 0.3,
        top.z + Math.sin(a) * 0.42,
      ),
    });
  }
  const nuts = mergeParts(nutParts);
  const pivot = top.clone();
  return [
    {
      geometry: trunk,
      material: new THREE.MeshStandardMaterial({
        roughness: 0.92,
        vertexColors: true,
      }),
    },
    {
      geometry: crown,
      material: new THREE.MeshStandardMaterial({
        alphaTest: 0.45,
        map: frondTexture(),
        roughness: 0.78,
        side: THREE.DoubleSide,
        vertexColors: true,
      }),
      sway: { amount: 0.045, pivot },
    },
    {
      geometry: nuts,
      material: new THREE.MeshStandardMaterial({
        roughness: 0.7,
        vertexColors: true,
      }),
      // Tucked under the fronds: their shadow would not show
      shadow: false,
      sway: { amount: 0.045, pivot },
    },
  ];
}

// ---- Water and land

/** A floor outline: [x, z] points in order round it. */
export type Outline = readonly (readonly [number, number])[];

/** A flat shape on the floor from an outline (shape space is x and -z, so it lies right after `rotateX(-π/2)`). */
function floorShape(outline: Outline): THREE.Shape {
  const shape = new THREE.Shape();
  for (const [i, [x, z]] of outline.entries()) {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  shape.closePath();
  return shape;
}

/** Whether a floor point is inside an outline. */
export function insideOutline(outline: Outline, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i] as readonly [number, number];
    const [xj, zj] = outline[j] as readonly [number, number];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** A smooth closed outline through `points` (a canal's bank, a pond): `steps` points along a closed curve. */
export function smoothOutline(points: Outline, steps = 64): Outline {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    "centripetal",
  );
  return curve
    .getSpacedPoints(steps)
    .slice(0, steps)
    .map((p) => [p.x, p.z] as const);
}

/**
 * Water lying on the paving inside `outline` at height `y`: glossy, its
 * colour paler towards the view's far side the way water takes the sky,
 * soft ribbons of light on it that drift with motion on (`frame`). It lies
 * over light modules, so it fades as the code turns (`turn(t)`).
 */
export function waterSheet({
  colour,
  drift = 1,
  map = rippleTexture(),
  outline,
  repeat = 9,
  roughness = 0.18,
  sky = 0.4,
  y,
}: {
  colour: number;
  /** How fast the picture drifts with motion on (0 for sand) */
  drift?: number;
  /** The sheet's picture: ripples by default, `duneTexture()` for sand */
  map?: THREE.Texture;
  outline: Outline;
  /** Modules to one repeat of the ripples */
  repeat?: number;
  roughness?: number;
  /** How far the far side pales towards white */
  sky?: number;
  y: number;
}): {
  frame: (time: number) => void;
  material: THREE.MeshStandardMaterial;
  mesh: THREE.Mesh;
  paint: (colour: number) => void;
  turn: (t: number) => void;
} {
  const geometry = new THREE.ShapeGeometry(floorShape(outline), 24).rotateX(
    -Math.PI / 2,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  let near = Number.POSITIVE_INFINITY;
  let far = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < position.count; i++) {
    const d = position.getX(i) + position.getZ(i);
    near = Math.min(near, d);
    far = Math.max(far, d);
  }
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    uv.setXY(i, x / repeat, z / repeat);
    // 0 at the far side (smallest x + z), 1 at the near side
    const f = (x + z - near) / Math.max(1, far - near);
    const s = 1 + sky * (1 - f) ** 1.5;
    shade.set([s, s, s], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    map,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    roughness,
    transparent: true,
    vertexColors: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return {
    frame(time) {
      map.offset.set(time * 0.012 * drift, time * 0.007 * drift);
    },
    material,
    mesh,
    paint(next) {
      material.color.setHex(next);
    },
    turn(t) {
      const left = 1 - smoothStep(0.08, 0.45, t);
      material.opacity = left;
      mesh.visible = left > 0.01;
    },
  };
}

/**
 * Raised land (a canal's bank, a beach, a courtyard's plinth) inside
 * `outline`: `height` tall with its edge rounded by `round`, coloured per
 * vertex from its foot (`colours[0]`) to its top (the last), softly
 * mottled. A body: fold it with the turn. `heightAt` stands things on it.
 */
export function landBody({
  colours,
  height,
  outline,
  round,
  seed = 1,
}: {
  colours: readonly number[];
  height: number;
  outline: Outline;
  round: number;
  seed?: number;
}): {
  heightAt: (x: number, z: number) => number;
  mesh: THREE.Mesh;
} {
  const bevel = Math.min(round, height / 2 - 0.01);
  const geometry = new THREE.ExtrudeGeometry(floorShape(outline), {
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 4,
    depth: Math.max(0.01, height - 2 * bevel),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const a = new THREE.Color();
  const b = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const f =
      Math.min(0.999, Math.max(0, y / height)) ** 1.5 * (colours.length - 1);
    a.setHex(colours[Math.floor(f)] as number);
    b.setHex(
      colours[Math.min(colours.length - 1, Math.floor(f) + 1)] as number,
    );
    a.lerp(b, f - Math.floor(f));
    const mottle =
      0.92 +
      0.05 * Math.sin(x * 0.8 + seed) * Math.sin(z * 0.9 - seed) +
      0.03 * Math.sin(x * 2.1 + z * 1.6 + seed * 3);
    a.multiplyScalar(mottle);
    colour.set([a.r, a.g, a.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    heightAt: (x, z) => (insideOutline(outline, x, z) ? height : 0),
    mesh,
  };
}

/**
 * Raises a grass hedge's tufts (the kit's `grassHedge`) to stand on the
 * ground under each (`heightAt`), so grass on a bank or a plinth stands on
 * it, not in it.
 */
export function liftTufts(
  tufts: THREE.InstancedMesh | null,
  heightAt: (x: number, z: number) => number,
) {
  if (!tufts) return;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  for (let i = 0; i < tufts.count; i++) {
    tufts.getMatrixAt(i, m);
    m.decompose(p, q, s);
    p.y += heightAt(p.x, p.z);
    tufts.setMatrixAt(i, m.compose(p, q, s));
  }
  tufts.instanceMatrix.needsUpdate = true;
}

// ---- Boats

/** What a hull is painted in (hex): its sides, a band under the gunwale, its inside. */
export interface HullLook {
  band: number;
  hull: number;
  inside: number;
}

/**
 * A wooden hull along x, `length` long and `beam` wide, its keel on
 * y = 0 and its gunwale `depth` up, rising by `sheer` at both ends (a
 * canoe's, a houseboat's, a fishing boat's), pointed at both ends. Its
 * inside shows as an open boat. Coloured per vertex: sides, a band under
 * the gunwale, a paler inside. Draw it double-sided.
 */
export function hullGeometry({
  beam,
  depth,
  length,
  look,
  sheer = 0.3,
}: {
  beam: number;
  depth: number;
  length: number;
  look: HullLook;
  sheer?: number;
}): THREE.BufferGeometry {
  const stations = 28;
  const across = 10;
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const hull = new THREE.Color(look.hull);
  const band = new THREE.Color(look.band);
  const inside = new THREE.Color(look.inside);
  const shell = (inner: boolean) => {
    const start = positions.length / 3;
    for (let i = 0; i <= stations; i++) {
      const u = i / stations;
      const e = Math.abs(2 * u - 1);
      const x = (u - 0.5) * length;
      const w = (beam / 2) * Math.max(0.02, Math.sin(Math.PI * u) ** 0.55);
      const top = depth + sheer * e ** 3;
      const bottom = depth * 0.12 * e ** 2;
      for (let j = 0; j <= across; j++) {
        const s = (j / across) * 2 - 1;
        const h = Math.abs(s) ** 2.4;
        if (inner) {
          const floor = bottom + (top - bottom) * 0.38;
          positions.push(
            x * 0.97,
            floor + (top - floor) * h - 0.02,
            s * w * 0.86,
          );
          colours.push(inside.r, inside.g, inside.b);
        } else {
          const y = bottom + (top - bottom) * h;
          positions.push(x, y, s * w);
          const c = h > 0.72 ? band : hull;
          const d = 0.8 + 0.2 * h;
          colours.push(c.r * d, c.g * d, c.b * d);
        }
      }
    }
    for (let i = 0; i < stations; i++) {
      for (let j = 0; j < across; j++) {
        const a = start + i * (across + 1) + j;
        const b = a + across + 1;
        if (inner) index.push(a, a + 1, b, b, a + 1, b + 1);
        else index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return start;
  };
  const outer = shell(false);
  const inner = shell(true);
  // The gunwale: join the shells' top edges on both sides
  for (let i = 0; i < stations; i++) {
    for (const j of [0, across]) {
      const a = outer + i * (across + 1) + j;
      const b = inner + i * (across + 1) + j;
      const a2 = a + across + 1;
      const b2 = b + across + 1;
      if (j === 0) index.push(a, b, a2, a2, b, b2);
      else index.push(a, a2, b, a2, b2, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * An arched roof along x (a houseboat's woven canopy, a cart's hood): half
 * a tube `length` long and `radius` across, its foot on y = 0, `thick`
 * through, u round the arch and v along it (for a weave or thatch).
 */
export function archRoof({
  length,
  radius,
  rise = 1,
  thick = 0.16,
}: {
  length: number;
  radius: number;
  /** How tall the arch stands against its radius (1 a half circle) */
  rise?: number;
  thick?: number;
}): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const [r, flip] of [
    [radius, false],
    [radius - thick, true],
  ] as const) {
    const g = new THREE.CylinderGeometry(r, r, length, 20, 1, true, 0, Math.PI);
    // The arch over +y, its axis along x
    g.rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
    g.scale(1, rise, 1);
    if (flip) {
      const idx = g.index as THREE.BufferAttribute;
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, a);
      }
      g.computeVertexNormals();
    }
    // Paler along the crown, darker down the sides, so the arch reads round from above
    const normal = g.attributes.normal as THREE.BufferAttribute;
    const shade = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      const s = 0.62 + 0.38 * Math.abs(normal.getY(i)) ** 1.5;
      shade.set([s, s, s], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    parts.push({ geometry: g });
  }
  return mergeParts(parts);
}

// ---- Pieces for water

/**
 * A lily pad about 1 across standing on y = 0: a flat round leaf a little
 * cupped, a notch cut to its middle, a paler rim. Shaded per vertex, so
 * give it the pad's tone.
 */
export function padGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0, 0],
    [0.46, 0.02],
    [0.5, 0.06],
    [0.47, 0.09],
    [0, 0.07],
  ];
  const geometry = latheBody(profile, 18);
  // Cut the notch: pull the wedge's points in towards the middle
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (Math.abs(a) < 0.22 && r > 0.02) {
      const pull = 1 - (1 - Math.abs(a) / 0.22) ** 0.5;
      position.setX(i, x * pull);
      position.setZ(i, z * pull);
    }
    const rim = Math.min(1, r / 0.5);
    const s = 0.85 + 0.25 * rim ** 3;
    shade.set([s, s, s], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A lotus or water lily about 1 across and 0.6 tall standing on y = 0:
 * two rings of pointed petals cupped upwards round a golden heart. Shaded
 * per vertex (paler tips, gold heart), so give it the petals' tone.
 */
export function lotusGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  const petal = new THREE.SphereGeometry(
    0.5,
    5,
    3,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  petal.scale(0.32, 0.9, 0.14).rotateX(Math.PI);
  // A petal: pointed, its tip up, lying out from the heart
  {
    const position = petal.attributes.position as THREE.BufferAttribute;
    const shade = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      // y is 0 at the base (after the flip it runs 0 to -0.45): point the tip
      const f = Math.min(1, -y / 0.45);
      position.setX(i, position.getX(i) * (1 - 0.75 * f ** 2));
      position.setY(i, -y);
      const s = 0.82 + 0.3 * f;
      shade.set([s, s, s], i * 3);
    }
    petal.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    petal.computeVertexNormals();
  }
  for (const [ring, count, tilt, at] of [
    [0, 7, 0.95, 0.12],
    [1, 5, 0.45, 0.05],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.4;
      const m = new THREE.Matrix4()
        .makeRotationY(-a)
        .multiply(new THREE.Matrix4().makeTranslation(at, 0.02, 0))
        .multiply(new THREE.Matrix4().makeRotationZ(-tilt));
      parts.push({ geometry: petal, matrix: m });
    }
  }
  const heart = new THREE.SphereGeometry(0.13, 6, 4).scale(1, 0.6, 1);
  const gold = new Float32Array(
    (heart.attributes.position as THREE.BufferAttribute).count * 3,
  ).fill(1);
  heart.setAttribute("color", new THREE.BufferAttribute(gold, 3));
  parts.push({
    colour: 0xff_e0_6a,
    geometry: heart,
    matrix: placed(0, 0.12, 0),
  });
  return mergeParts(parts);
}

/**
 * An outline cut to the square `reach` from the middle each way (so a
 * bank or a sea drawn past the code stops at the slab's edge).
 */
export function clipOutline(outline: Outline, reach: number): Outline {
  let points: [number, number][] = outline.map(([x, z]) => [x, z]);
  const edges: [number, number, number][] = [
    [1, 0, reach],
    [-1, 0, reach],
    [0, 1, reach],
    [0, -1, reach],
  ];
  for (const [ex, ez, limit] of edges) {
    const kept: [number, number][] = [];
    const inside = (p: [number, number]) => p[0] * ex + p[1] * ez <= limit;
    for (let i = 0; i < points.length; i++) {
      const a = points[i] as [number, number];
      const b = points[(i + 1) % points.length] as [number, number];
      const ina = inside(a);
      const inb = inside(b);
      if (ina) kept.push(a);
      if (ina !== inb) {
        const da = a[0] * ex + a[1] * ez - limit;
        const db = b[0] * ex + b[1] * ez - limit;
        const f = da / (da - db);
        kept.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
    }
    points = kept;
  }
  return points;
}

/**
 * The floor's two view axes: `along` runs from the view's left to its
 * right, `toward` from its far side to its near side (both in modules
 * through the middle). `at(along, toward)` is the floor point.
 */
export const viewAxes = {
  along: (x: number, z: number) => (x - z) / Math.SQRT2,
  at: (along: number, toward: number): [number, number] => [
    (along + toward) / Math.SQRT2,
    (toward - along) / Math.SQRT2,
  ],
  toward: (x: number, z: number) => (x + z) / Math.SQRT2,
};

/** The turn round the vertical that points a prop's +x along the floor direction (`dx`, `dz`). */
export const turnTo = (dx: number, dz: number) => -Math.atan2(dz, dx);

// ---- Sand, rock, forts, palaces and kiosks

/** Wind ripples in sand: long soft crests, a pale side and a shaded side. Grey, to tint with a sheet's colour. */
export function duneTexture(): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(23);
      context.fillStyle = "#d0d0d0";
      context.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 14; row++) {
        const y0 = (row / 14) * 256 + random() * 6;
        const phase = random() * Math.PI * 2;
        for (const [dy, style, width] of [
          [0, "rgba(255,255,255,0.5)", 3],
          [4, "rgba(120,90,60,0.22)", 4],
        ] as const) {
          context.strokeStyle = style;
          context.lineWidth = width;
          for (const shift of [-256, 0, 256]) {
            context.beginPath();
            for (let x = 0; x <= 256; x += 8) {
              const y =
                y0 + dy + shift + 5 * Math.sin((x / 256) * Math.PI * 4 + phase);
              if (x === 0) context.moveTo(x, y);
              else context.lineTo(x, y);
            }
            context.stroke();
          }
        }
      }
      context.globalAlpha = 0.18;
      for (let k = 0; k < 600; k++) {
        context.fillStyle = random() < 0.5 ? "#ffffff" : "#6a5034";
        context.fillRect(random() * 256, random() * 256, 1.5, 1.5);
      }
      context.globalAlpha = 1;
    }),
  );
}

/** A rough boulder about 1 across, faceted, standing on y = 0 (20 triangles). */
export function rockGeometry(seed = 1): THREE.BufferGeometry {
  const random = painter(seed);
  const geometry = new THREE.IcosahedronGeometry(0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  // The same corner appears in several faces: move each place once
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    let to = moved.get(key);
    if (!to) {
      const k = 0.75 + random() * 0.45;
      to = [
        position.getX(i) * k,
        position.getY(i) * k * 0.72,
        position.getZ(i) * k,
      ];
      moved.set(key, to);
    }
    position.setXYZ(i, to[0], to[1], to[2]);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.translate(0, -(geometry.boundingBox as THREE.Box3).min.y - 0.08, 0);
  return geometry;
}

/**
 * A merlon `width` across, `tall` high and `thick` through standing on
 * y = 0: square, or rounded on top (the arched teeth of an Indian fort).
 */
export function merlonGeometry(
  width: number,
  tall: number,
  thick: number,
  round = false,
): THREE.BufferGeometry {
  if (!round) return box(width, tall, thick);
  const r = width / 2;
  const foot = Math.max(0.01, tall - r);
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, foot);
  shape.absarc(0, foot, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  return new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: false,
    curveSegments: 5,
    depth: thick,
  }).translate(0, 0, -thick / 2);
}

/**
 * Walls along a closed outline (a fort's curtain, a courtyard's wall):
 * `height` tall and `thick` through, merlons along the top every `merlon`
 * (0 for none; `round` arches them). Boxes, for `mergeParts`; give them a
 * `planar` stone map.
 */
export function wallParts({
  colour,
  height,
  merlon = 0,
  outline,
  round = false,
  thick,
}: {
  colour: number;
  height: number;
  merlon?: number;
  outline: Outline;
  round?: boolean;
  thick: number;
}): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i] as readonly [number, number];
    const [bx, bz] = outline[(i + 1) % outline.length] as readonly [
      number,
      number,
    ];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.05) continue;
    const turn = turnTo(bx - ax, bz - az);
    parts.push({
      colour,
      geometry: box(length + thick * 0.5, height, thick),
      matrix: placed((ax + bx) / 2, 0, (az + bz) / 2, turn),
    });
    if (merlon > 0) {
      const count = Math.max(1, Math.floor(length / merlon));
      const tooth = merlonGeometry(
        merlon * 0.55,
        merlon * 0.7,
        thick * 1.04,
        round,
      );
      for (let k = 0; k < count; k++) {
        const f = (k + 0.5) / count;
        parts.push({
          colour,
          geometry: tooth,
          matrix: placed(ax + (bx - ax) * f, height, az + (bz - az) * f, turn),
        });
      }
    }
  }
  return parts;
}

/**
 * A round bastion standing on y = 0: a tower `radius` across at its foot,
 * leaning in a little to `height`, a ledge and a parapet with `teeth`
 * merlons round the top. Parts for `mergeParts`.
 */
export function bastionParts({
  colour,
  height,
  radius,
  round = false,
  teeth = 8,
}: {
  colour: number;
  height: number;
  radius: number;
  /** Arched merlons */
  round?: boolean;
  teeth?: number;
}): Part[] {
  const body = latheBody(
    [
      [0, 0],
      [radius, 0],
      [radius * 0.86, height],
      [radius * 0.95, height + 0.12],
      [radius * 0.95, height + 0.55],
      [0, height + 0.55],
    ],
    14,
  );
  const parts: Part[] = [{ colour, geometry: body }];
  const tooth = merlonGeometry(radius * 0.36, 0.5, radius * 0.22, round);
  for (let k = 0; k < teeth; k++) {
    const a = (k / teeth) * Math.PI * 2;
    const r = radius * 0.86;
    parts.push({
      colour,
      geometry: tooth,
      matrix: placed(
        Math.cos(a) * r,
        height + 0.55,
        Math.sin(a) * r,
        -a + Math.PI / 2,
      ),
    });
  }
  return parts;
}

/**
 * A kiosk (a chhatri) about `width` across standing on y = 0: a plinth,
 * four slim pillars `height` tall, a wide eave and a dome with a small
 * knob on top. Parts for `mergeParts`; `dome` colours the dome.
 */
export function kioskParts({
  colour,
  dome,
  height,
  width,
}: {
  colour: number;
  dome: number;
  height: number;
  width: number;
}): Part[] {
  const parts: Part[] = [
    { colour, geometry: box(width, 0.16, width) },
    {
      colour,
      geometry: box(width * 1.22, 0.14, width * 1.22),
      matrix: placed(0, height + 0.16, 0),
    },
    {
      colour,
      geometry: box(width * 0.86, 0.22, width * 0.86),
      matrix: placed(0, height + 0.3, 0),
    },
    {
      colour: dome,
      geometry: new THREE.SphereGeometry(
        width * 0.44,
        10,
        5,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      ).scale(1, 1.15, 1),
      matrix: placed(0, height + 0.52, 0),
    },
    {
      colour: dome,
      geometry: new THREE.SphereGeometry(width * 0.08, 6, 4),
      matrix: placed(0, height + 0.52 + width * 0.5, 0),
    },
  ];
  const pillar = post(width * 0.06, height, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push({
        colour,
        geometry: pillar,
        matrix: placed(sx * width * 0.38, 0.16, sz * width * 0.38),
      });
    }
  }
  return parts;
}

/**
 * A stepped tank standing on y = 0 (a step well, a village tank, a
 * fort's water tank): a square block `width` across and `height`
 * tall, cut down inside in `steps` square steps to a floor at
 * `floor`, each step `tread` wide. The water goes in the last square
 * (`inner` across) at whatever level the scene likes. Parts for
 * `mergeParts`: give them a `planar` stone map.
 */
export function steppedTankParts({
  colour,
  floor,
  height,
  steps,
  tread,
  width,
}: {
  colour: number;
  floor: number;
  height: number;
  steps: number;
  tread: number;
  width: number;
}): { inner: number; parts: Part[] } {
  const parts: Part[] = [];
  const rise = (height - floor) / steps;
  for (let k = 0; k <= steps; k++) {
    const outer = width / 2 - k * tread;
    const inner = k === steps ? 0 : outer - tread;
    const top = height - k * rise;
    // Each step down a shade darker, so the steps read going down
    const shade = new THREE.Color(colour).multiplyScalar(1 - 0.08 * k);
    if (k === steps) {
      // The floor under the water
      parts.push({ colour: shade, geometry: box(outer * 2, floor, outer * 2) });
      break;
    }
    // A square ring: four boxes, the near and far ones full width
    const band = outer - inner;
    for (const side of [-1, 1]) {
      parts.push({
        colour: shade,
        geometry: box(outer * 2, top, band),
        matrix: placed(0, 0, side * (inner + band / 2)),
      });
      parts.push({
        colour: shade,
        geometry: box(band, top, inner * 2),
        matrix: placed(side * (inner + band / 2), 0, 0),
      });
    }
  }
  return { inner: (width / 2 - steps * tread) * 2, parts };
}

// ---- Roofs, shores and surf

/**
 * A hipped roof standing on y = 0 over a `width` by `depth` floor (x by
 * z): four slopes up to a ridge `ridge` long along x at `rise`, eaves
 * `overhang` out past the walls. `droop` bows the ridge up and pulls the
 * eaves down towards the corners (a Bengal hut's curved roof); 0 keeps
 * them straight. u runs along the eaves and v up the slope, both in
 * modules over `repeat`, for a thatch or tile texture laid across it.
 * Draw it double-sided.
 */
export function hipRoofGeometry({
  depth,
  droop = 0,
  overhang = 0.4,
  repeat = 2,
  ridge = 0,
  rise,
  width,
}: {
  depth: number;
  droop?: number;
  overhang?: number;
  repeat?: number;
  ridge?: number;
  rise: number;
  width: number;
}): THREE.BufferGeometry {
  const w = width / 2 + overhang;
  const d = depth / 2 + overhang;
  const r = Math.min(ridge, width) / 2;
  const across = 8;
  const up = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  // Each slope: its eave from a to b, its ridge from c to e (c = e at an end)
  const slopes: [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    [-w, d, w, d, -r, 0, r, 0],
    [w, -d, -w, -d, r, 0, -r, 0],
    [w, d, w, -d, r, 0, r, 0],
    [-w, -d, -w, d, -r, 0, -r, 0],
  ];
  for (const [ax, az, bx, bz, cx, cz, ex, ez] of slopes) {
    const start = positions.length / 3;
    const eave = Math.hypot(bx - ax, bz - az);
    const slope = Math.hypot(
      (ax + bx) / 2 - (cx + ex) / 2,
      (az + bz) / 2 - (cz + ez) / 2,
      rise,
    );
    for (let j = 0; j <= up; j++) {
      const t = j / up;
      for (let i = 0; i <= across; i++) {
        const s = i / across;
        const bow = 1 - (2 * s - 1) ** 2;
        const lowX = ax + (bx - ax) * s;
        const lowZ = az + (bz - az) * s;
        const lowY = -droop * (1 - bow);
        const highX = cx + (ex - cx) * s;
        const highZ = cz + (ez - cz) * s;
        const highY = rise + droop * 0.5 * bow;
        positions.push(
          lowX + (highX - lowX) * t,
          lowY + (highY - lowY) * t,
          lowZ + (highZ - lowZ) * t,
        );
        uvs.push((s * eave) / repeat, (t * slope) / repeat);
      }
    }
    for (let j = 0; j < up; j++) {
      for (let i = 0; i < across; i++) {
        const a = start + j * (across + 1) + i;
        const b = a + 1;
        const c = a + across + 1;
        const e = c + 1;
        index.push(a, b, e, a, e, c);
      }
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
  return geometry;
}

/**
 * A flat band `width` across following a line of floor points at height
 * `y` (a surf line, a path, a water channel): u runs along it in modules
 * over `repeat`, v across it from 0 on its left edge to 1 on its right.
 */
export function ribbonGeometry(
  points: Outline,
  width: number,
  y: number,
  repeat = 4,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i] as readonly [number, number];
    const [px, pz] = points[Math.max(0, i - 1)] as readonly [number, number];
    const [nx, nz] = points[Math.min(points.length - 1, i + 1)] as readonly [
      number,
      number,
    ];
    const dx = nx - px;
    const dz = nz - pz;
    const length = Math.hypot(dx, dz) || 1;
    // Left of the way along, on the floor
    const lx = dz / length;
    const lz = -dx / length;
    if (i > 0) run += Math.hypot(x - px, z - pz);
    positions.push(x + (lx * width) / 2, y, z + (lz * width) / 2);
    positions.push(x - (lx * width) / 2, y, z - (lz * width) / 2);
    uvs.push(run / repeat, 0, run / repeat, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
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
  return geometry;
}

/** Surf: broken white foam lines along u, thinning towards v = 1 (the sea side), on a clear ground. */
export function foamTexture(): THREE.CanvasTexture {
  const texture = paintTexture(256, 128, (context) => {
    const random = painter(29);
    context.clearRect(0, 0, 256, 128);
    // The edge of the wash: solid along the top (the sand side)
    const wash = context.createLinearGradient(0, 0, 0, 128);
    wash.addColorStop(0, "rgba(255,255,255,0.95)");
    wash.addColorStop(0.28, "rgba(255,255,255,0.55)");
    wash.addColorStop(0.5, "rgba(255,255,255,0.12)");
    wash.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = wash;
    context.fillRect(0, 0, 256, 128);
    context.strokeStyle = "rgba(255,255,255,0.85)";
    context.lineCap = "round";
    for (let k = 0; k < 40; k++) {
      const y = 20 + random() * 90;
      const x = random() * 256;
      const w = 18 + random() * 50;
      context.lineWidth = 2 + random() * 3 * (1 - y / 140);
      for (const shift of [-256, 0, 256]) {
        context.beginPath();
        context.moveTo(x + shift - w / 2, y);
        context.quadraticCurveTo(x + shift, y - 4, x + shift + w / 2, y);
        context.stroke();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// ---- Brass

/**
 * A round brass water pot (a lota or a matka shape) about 0.9 across and
 * 0.95 tall on y = 0: a low foot, a full round belly, a narrow neck and a
 * turned-out lip. One geometry; draw it with a warm metal.
 */
export function brassPotGeometry(): THREE.BufferGeometry {
  return latheBody(
    [
      [0, 0],
      [0.26, 0],
      [0.3, 0.06],
      [0.42, 0.22],
      [0.46, 0.4],
      [0.4, 0.6],
      [0.22, 0.74],
      [0.17, 0.82],
      [0.24, 0.92],
      [0.22, 0.95],
      [0.14, 0.86],
      [0, 0.84],
    ],
    14,
  );
}

// ---- Soil

/**
 * Soil for a raised field's block (white, so a vertex colour tints it):
 * fine dark and light speckle all over, so a block's sides read as earth
 * and its top as grass or soil. Repeat it by world size
 * (`mergeParts(parts, planar)`).
 */
export function soilTexture(): THREE.CanvasTexture {
  return repeating(
    paintTexture(256, 256, (context) => {
      const random = painter(41);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 1600; k++) {
        context.globalAlpha = 0.1 + random() * 0.14;
        context.fillStyle = random() < 0.6 ? "#4a3a28" : "#ffffff";
        const r = 0.8 + random() * 1.6;
        context.fillRect(random() * 256, random() * 256, r, r);
      }
      context.globalAlpha = 1;
    }),
  );
}

// ---- Floor pictures

/**
 * A picture lying flat on the floor (a kolam, an alpana): a square (or
 * `width` by `depth`) at (`x`, `y`, `z`) with `map` stretched over it once,
 * drawn after the sheets under it. It lies over light modules too, so it
 * fades as the code turns (`turn(t)`), the way the water sheets do.
 */
export function floorPicture({
  depth,
  map,
  width,
  x,
  y,
  z,
}: {
  depth?: number;
  map: THREE.Texture;
  width: number;
  x: number;
  y: number;
  z: number;
}): {
  material: THREE.MeshStandardMaterial;
  mesh: THREE.Mesh;
  turn: (t: number) => void;
} {
  const material = new THREE.MeshStandardMaterial({
    depthWrite: false,
    map,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.9,
    transparent: true,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth ?? width).rotateX(-Math.PI / 2),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return {
    material,
    mesh,
    turn(t) {
      const left = 1 - smoothStep(0.08, 0.45, t);
      material.opacity = left;
      mesh.visible = left > 0.01;
    },
  };
}
