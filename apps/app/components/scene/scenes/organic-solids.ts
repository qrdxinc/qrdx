import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRandom } from "../random";
import {
  type Ambience,
  CARD_REACH,
  type CardPose,
  createDrift,
  createTwinkle,
  type FoliageState,
  facing,
  type Module,
  type ModuleGrid,
  PICTURES,
  smoothStep,
} from "./organic-kit";
import { paintTexture } from "./parts";

/**
 * Solid subjects in the organic look (food, buildings, festival things),
 * on top of the frozen organic kit: its base, tiles, turn, air and light.
 *
 * The same rules as the kit's: from straight above a plain code; at an
 * angle the tiles pale to stone and the subject stands on them. A solid
 * subject has two kinds of part:
 *
 * - Bodies (a pizza and its board, a hill and its houses, a brass bowl):
 *   rounded, bevelled, softly shaded, painted on canvases. They stand on
 *   the slab and fold down into it as the scene turns (`foldBody`), gone
 *   before it faces you, as the tree's trunk does.
 * - Pieces (toppings, lamps, flower heads): small solid things, each with
 *   its own dark home module, that come down and lie flat over it as the
 *   scene faces you, taking its tile's tone (`Pieces`, the solid twin of
 *   the kit's `Foliage`; the no-scatter test checks both).
 *
 * Nothing is loaded: every picture is painted when the scene is built.
 */

// ---- Painted surfaces

/** A seeded random for a painter, so a picture is the same every build. */
const painter = (seed: number) => createRandom(seed * 7919 + 101);

/** A soft round blob of colour, its edge fading out (melted cheese, a char mark, a stain). */
function blob(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
  random: () => number,
  edge = 0.35,
) {
  context.save();
  context.translate(x, y);
  context.rotate(random() * Math.PI);
  context.scale(1, 0.7 + random() * 0.5);
  const fill = context.createRadialGradient(
    0,
    0,
    radius * (1 - edge),
    0,
    0,
    radius,
  );
  fill.addColorStop(0, colour);
  fill.addColorStop(1, `${colour}00`);
  context.fillStyle = fill;
  context.beginPath();
  // An uneven outline: a few lobes
  const lobes = 5 + Math.floor(random() * 3);
  const phase = random() * 6.28;
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const r = radius * (0.82 + 0.18 * Math.sin(a * lobes + phase));
    if (k === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  context.fill();
  context.restore();
}

/** Colours a painter takes: CSS strings, six-digit hex. */
export interface DishPaint {
  /** The sauce under everything */
  sauce: string;
  /** Its deeper pools */
  deep: string;
  /** Melted cheese, in blobs over the sauce (none if left out) */
  cheese?: string;
  /** Small baked marks on the cheese */
  char: string;
  /** Flecks of herb (none if left out) */
  herb?: string;
}

/**
 * A round dish's top, seen from above (a pizza's): the sauce to the edge,
 * melted cheese in soft overlapping blobs, a few baked marks and herb
 * flecks, and `cuts` faint slice lines through the middle. Map it on a
 * flat disc (`CircleGeometry`), whose UVs are planar.
 */
export function dishTopTexture(
  paint: DishPaint,
  cuts = 8,
): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    const random = painter(3);
    context.fillStyle = paint.sauce;
    context.fillRect(0, 0, 512, 512);
    // The sauce's own depth: deeper pools, a little cooked at the rim
    context.globalAlpha = 0.45;
    for (let k = 0; k < 40; k++) {
      blob(
        context,
        random() * 512,
        random() * 512,
        14 + random() * 30,
        paint.deep,
        random,
        0.9,
      );
    }
    context.globalAlpha = 1;
    if (paint.cheese) {
      // Melted: many soft pools running into each other, a few browned
      for (let k = 0; k < 70; k++) {
        const a = random() * Math.PI * 2;
        const d = Math.sqrt(random()) * 215;
        blob(
          context,
          256 + Math.cos(a) * d,
          256 + Math.sin(a) * d,
          16 + random() * 22,
          paint.cheese,
          random,
          0.55,
        );
      }
      context.globalAlpha = 0.5;
      for (let k = 0; k < 26; k++) {
        const a = random() * Math.PI * 2;
        const d = Math.sqrt(random()) * 200;
        blob(
          context,
          256 + Math.cos(a) * d,
          256 + Math.sin(a) * d,
          5 + random() * 8,
          "#e8b868",
          random,
          0.7,
        );
      }
      context.globalAlpha = 1;
    }
    for (let k = 0; k < 22; k++) {
      blob(
        context,
        random() * 512,
        random() * 512,
        3 + random() * 7,
        paint.char,
        random,
        0.6,
      );
    }
    if (paint.herb) {
      context.fillStyle = paint.herb;
      for (let k = 0; k < 120; k++) {
        context.fillRect(
          random() * 512,
          random() * 512,
          2 + random() * 3,
          1.5 + random() * 2,
        );
      }
    }
    // Cooked deeper towards the crust
    const rim = context.createRadialGradient(256, 256, 190, 256, 256, 256);
    rim.addColorStop(0, `${paint.deep}00`);
    rim.addColorStop(1, `${paint.deep}aa`);
    context.fillStyle = rim;
    context.fillRect(0, 0, 512, 512);
    // Slice lines: thin, soft, from the middle out
    context.strokeStyle = "rgba(70,30,20,0.28)";
    context.lineWidth = 3;
    for (let k = 0; k < cuts; k++) {
      const a = (k / cuts) * Math.PI * 2 + 0.2;
      context.beginPath();
      context.moveTo(256, 256);
      context.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256);
      context.stroke();
    }
  });
}

/**
 * Baked crust: golden, deeper in its blisters, paler where it rose.
 * Repeats round a ring.
 */
export function crustTexture(base = "#d99a4e"): THREE.CanvasTexture {
  const texture = paintTexture(256, 128, (context) => {
    const random = painter(5);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 60; k++) {
      blob(
        context,
        random() * 256,
        random() * 128,
        6 + random() * 14,
        "#f6d49a",
        random,
        0.8,
      );
    }
    context.globalAlpha = 0.7;
    for (let k = 0; k < 30; k++) {
      blob(
        context,
        random() * 256,
        random() * 128,
        3 + random() * 8,
        "#a8642a",
        random,
        0.6,
      );
    }
    context.globalAlpha = 0.55;
    for (let k = 0; k < 7; k++) {
      blob(
        context,
        random() * 256,
        random() * 128,
        2 + random() * 3,
        "#5a2c12",
        random,
        0.6,
      );
    }
    context.globalAlpha = 1;
  });
  return texture;
}

/** Wood with its grain running along it, in a base colour and a deeper one. */
export function woodTexture(base: string, grain: string): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(7);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 48; k++) {
      const y0 = random() * 256;
      context.strokeStyle = grain;
      context.globalAlpha = 0.12 + random() * 0.22;
      context.lineWidth = 0.8 + random() * 2.2;
      context.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y =
          y0 + Math.sin(x * 0.02 + k) * 4 + Math.sin(x * 0.07 + k * 3) * 1.5;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.globalAlpha = 1;
    // A knot or two
    for (let k = 0; k < 2; k++) {
      blob(
        context,
        random() * 256,
        random() * 256,
        5 + random() * 4,
        grain,
        random,
        0.7,
      );
    }
  });
}

/**
 * Clay roof tiles in rows: each row of rounded tiles lit along its top
 * and shaded under its lower edge, a few tiles a tone off. Repeats both
 * ways: lay rows across a roof's slope.
 */
export function roofTexture(
  base: string,
  deep: string,
  light: string,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(11);
    context.fillStyle = deep;
    context.fillRect(0, 0, 256, 256);
    const rows = 6;
    const across = 8;
    const h = 256 / rows;
    const w = 256 / across;
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < across + 1; i++) {
        const x = i * w + (row % 2) * (w / 2) - w / 2;
        const y = row * h;
        const tone = random() < 0.18 ? light : base;
        const fill = context.createLinearGradient(x, 0, x + w, 0);
        fill.addColorStop(0, deep);
        fill.addColorStop(0.3, tone);
        fill.addColorStop(0.55, light);
        fill.addColorStop(1, deep);
        context.fillStyle = fill;
        context.beginPath();
        context.moveTo(x + 2, y);
        context.lineTo(x + w - 2, y);
        context.quadraticCurveTo(x + w - 1, y + h * 0.9, x + w / 2, y + h - 2);
        context.quadraticCurveTo(x + 1, y + h * 0.9, x + 2, y);
        context.fill();
      }
      // The next row's shadow over this one's foot
      context.fillStyle = "rgba(40,16,8,0.22)";
      context.fillRect(0, row * h + h - 6, 256, 6);
    }
  });
}

/** Soft lime plaster: a base colour mottled lighter and darker, a little grime low down. */
export function plasterTexture(base: string): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(13);
    context.fillStyle = base;
    context.fillRect(0, 0, 128, 128);
    context.globalAlpha = 0.35;
    for (let k = 0; k < 40; k++) {
      blob(
        context,
        random() * 128,
        random() * 128,
        10 + random() * 22,
        random() < 0.6 ? "#ffffff" : "#c8b8a0",
        random,
        0.95,
      );
    }
    context.globalAlpha = 1;
  });
}

/** Fired clay with fine speckle (a lamp's, a pot's). */
export function clayTexture(base: string): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(17);
    context.fillStyle = base;
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 400; k++) {
      context.fillStyle =
        random() < 0.5 ? "rgba(60,24,10,0.25)" : "rgba(255,220,180,0.22)";
      context.fillRect(random() * 128, random() * 128, 1.5, 1.5);
    }
  });
}

/**
 * A floor pattern of powdered colour (a rangoli): rings of petals and dots
 * round a middle, in `colours` by turns, on a clear ground. Lay it on a
 * flat disc; fade it before the scene faces you (it lies over light
 * modules).
 */
export function petalRingsTexture(
  colours: readonly string[],
): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    context.translate(256, 256);
    const ring = (
      count: number,
      at: number,
      long: number,
      wide: number,
      colour: string,
      turn: number,
    ) => {
      context.fillStyle = colour;
      for (let k = 0; k < count; k++) {
        context.save();
        context.rotate((k / count) * Math.PI * 2 + turn);
        context.beginPath();
        context.moveTo(0, -at);
        context.quadraticCurveTo(wide, -at - long / 2, 0, -at - long);
        context.quadraticCurveTo(-wide, -at - long / 2, 0, -at);
        context.fill();
        context.restore();
      }
    };
    const dots = (count: number, at: number, r: number, colour: string) => {
      context.fillStyle = colour;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        context.beginPath();
        context.arc(Math.cos(a) * at, Math.sin(a) * at, r, 0, Math.PI * 2);
        context.fill();
      }
    };
    const c = (i: number) => colours[i % colours.length] as string;
    ring(24, 190, 58, 16, c(0), 0);
    ring(24, 190, 40, 9, c(1), 0);
    dots(48, 176, 5, c(2));
    ring(16, 120, 52, 18, c(3), Math.PI / 16);
    ring(16, 120, 34, 9, c(2), Math.PI / 16);
    dots(32, 108, 4, c(0));
    ring(10, 48, 50, 18, c(1), 0);
    dots(10, 40, 6, c(3));
  });
}

// ---- Bodies

/**
 * A smooth round body turned from a profile (a dish, a board, a bowl, a
 * lamp, a pot): `profile` is radius and height pairs from its foot's
 * middle round its outside and back in over its top.
 * Example: `new THREE.Mesh(latheBody([[0, 0], [10, 0], [10.4, 0.5], [10, 1], [0, 1]]), wood)`.
 */
export function latheBody(
  profile: readonly (readonly [number, number])[],
  segments = 48,
): THREE.LatheGeometry {
  return smoothLathe(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)),
      segments,
    ),
  );
}

/**
 * A lathe body's normals worked out from its faces, the seam where it
 * closes made smooth too (each side of it alone would show as a hairline).
 * Call it again after moving its vertices (a lamp pinched to a spout).
 */
export function smoothLathe(
  geometry: THREE.LatheGeometry,
): THREE.LatheGeometry {
  geometry.computeVertexNormals();
  const { points, segments } = geometry.parameters;
  const rows = points.length;
  const normal = geometry.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const end = segments * rows + j;
    v.fromBufferAttribute(normal, j)
      .add(w.fromBufferAttribute(normal, end))
      .normalize();
    normal.setXYZ(j, v.x, v.y, v.z);
    normal.setXYZ(end, v.x, v.y, v.z);
  }
  normal.needsUpdate = true;
  return geometry;
}

/**
 * A profile with a rounded edge for `latheBody`: a disc `radius` wide and
 * `height` tall, its rim rounded by `round` (a board, a plate, a cake's
 * tier, a slab of a hill).
 */
export function roundedDiscProfile(
  radius: number,
  height: number,
  round: number,
): [number, number][] {
  const points: [number, number][] = [[0, 0]];
  const steps = 6;
  for (let k = 0; k <= steps; k++) {
    const a = -Math.PI / 2 + (k / steps) * Math.PI;
    points.push([
      radius - round + Math.cos(a) * round,
      height / 2 + Math.sin(a) * (height / 2),
    ]);
  }
  points.push([0, height]);
  return points;
}

/** A box with every edge rounded by `round`, standing on y = 0. */
export function roundedBlock(
  width: number,
  height: number,
  depth: number,
  round: number,
): THREE.BufferGeometry {
  const r = Math.min(
    round,
    width / 2 - 0.01,
    height / 2 - 0.01,
    depth / 2 - 0.01,
  );
  return new RoundedBoxGeometry(
    width,
    height,
    depth,
    3,
    Math.max(0.01, r),
  ).translate(0, height / 2, 0);
}

/** A material for a body, painted by `map` (if any), soft and matte. */
export function bodyMaterial(
  colour: number,
  map?: THREE.Texture,
  rough = 0.82,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colour,
    map: map ?? null,
    roughness: rough,
  });
}

/** Casts and takes shadows, all through. */
export function shadowed<T extends THREE.Object3D>(object: T): T {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
}

/** What a house is painted in. */
export interface HouseLook {
  /** The roof's tiles: base, deep (gaps and shade) and light (lit tops), CSS */
  roof: readonly [string, string, string];
  /** The walls' plaster, CSS */
  wall: string;
  /** Door and window frames, hex */
  trim: number;
  /** The door, hex */
  door: number;
}

/**
 * A soft cottage standing on y = 0, its front towards +z: rounded plaster
 * walls, a pitched roof of clay tiles in two bevelled slopes with a
 * rounded ridge and eaves, a door, windows with frames and sills, and a
 * chimney (if `chimney`). Width along x. Returns the group and the
 * chimney's top (for smoke), in the house's own space.
 * Example: `softHouse({ depth: 3, height: 2.4, look, rise: 1.6, width: 4, chimney: true })`.
 */
export function softHouse({
  chimney = false,
  depth,
  height,
  look,
  rise,
  width,
}: {
  chimney?: boolean;
  depth: number;
  height: number;
  look: HouseLook;
  /** How high the roof's ridge stands over the walls */
  rise: number;
  width: number;
}): { chimneyTop: THREE.Vector3 | null; group: THREE.Group } {
  const group = new THREE.Group();
  const wall = bodyMaterial(0xffffff, plasterTexture(look.wall), 0.92);
  group.add(new THREE.Mesh(roundedBlock(width, height, depth, 0.22), wall));
  // The gable ends: two soft triangles over the end walls
  const gable = new THREE.Shape();
  gable.moveTo(-depth / 2, 0);
  gable.lineTo(depth / 2, 0);
  gable.lineTo(0, rise * 0.94);
  gable.closePath();
  const gableGeometry = new THREE.ExtrudeGeometry(gable, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    depth: width - 0.36,
  });
  gableGeometry
    .rotateY(Math.PI / 2)
    .translate(-(width - 0.36) / 2, height - 0.05, 0);
  group.add(new THREE.Mesh(gableGeometry, wall));
  // The roof: two bevelled slopes of tiles meeting at a rounded ridge
  const tiles = roofTexture(...look.roof);
  const overhang = 0.35;
  const slope = Math.hypot(
    depth / 2 + overhang,
    rise + overhang * (rise / (depth / 2)),
  );
  const pitch = Math.atan2(rise, depth / 2);
  const roofMaterial = bodyMaterial(0xffffff, tiles, 0.7);
  tiles.repeat.set(
    Math.max(1, Math.round(width / 1.6)),
    Math.max(1, Math.round(slope / 1.4)),
  );
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(
      roundedBlock(width + overhang * 2, 0.26, slope, 0.12),
      roofMaterial,
    );
    panel.geometry.translate(0, -0.13, -slope / 2);
    panel.position.set(0, height + rise + 0.08, 0);
    // Down from the ridge on its own side (the turn round y comes first)
    panel.rotation.set(-side * pitch, side > 0 ? 0 : Math.PI, 0);
    group.add(panel);
  }
  const ridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.2, width + overhang * 2 - 0.2, 4, 10).rotateZ(
      Math.PI / 2,
    ),
    bodyMaterial(new THREE.Color(look.roof[1]).getHex(), undefined, 0.7),
  );
  ridge.position.set(0, height + rise + 0.06, 0);
  group.add(ridge);
  // Door and windows on the front (+z) and the end towards +x
  const trim = bodyMaterial(look.trim, undefined, 0.7);
  const door = bodyMaterial(look.door, undefined, 0.75);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x3a4a58,
    roughness: 0.25,
    metalness: 0.2,
  });
  const front = depth / 2;
  const doorAt = -width * 0.18;
  const frame = new THREE.Mesh(roundedBlock(0.95, 1.55, 0.12, 0.05), trim);
  frame.position.set(doorAt, 0, front + 0.02);
  const leaf = new THREE.Mesh(roundedBlock(0.75, 1.42, 0.12, 0.05), door);
  leaf.position.set(doorAt, 0, front + 0.06);
  group.add(frame, leaf);
  const window = (x: number, y: number, z: number, turn: number) => {
    const pane = new THREE.Group();
    const outer = new THREE.Mesh(roundedBlock(0.8, 0.8, 0.1, 0.05), trim);
    const inner = new THREE.Mesh(roundedBlock(0.6, 0.6, 0.1, 0.04), glass);
    inner.position.set(0, 0.1, 0.04);
    const sill = new THREE.Mesh(roundedBlock(0.95, 0.1, 0.22, 0.04), trim);
    sill.position.set(0, -0.06, 0.08);
    pane.add(outer, inner, sill);
    pane.position.set(x, y, z);
    pane.rotation.y = turn;
    group.add(pane);
  };
  window(width * 0.22, height * 0.38, front + 0.02, 0);
  if (width > 3.4) window(width * 0.42 - 0.2, height * 0.38, front + 0.02, 0);
  window(width / 2 + 0.02, height * 0.38, 0, Math.PI / 2);
  let chimneyTop: THREE.Vector3 | null = null;
  if (chimney) {
    const stack = new THREE.Mesh(
      roundedBlock(0.6, rise + 0.9, 0.6, 0.1),
      bodyMaterial(0xffffff, plasterTexture("#c9a88a"), 0.9),
    );
    const at = new THREE.Vector3(
      width * 0.28,
      height + rise * 0.3,
      -depth * 0.18,
    );
    stack.position.copy(at);
    const cap = new THREE.Mesh(roundedBlock(0.78, 0.16, 0.78, 0.06), trim);
    cap.position.set(at.x, at.y + rise + 0.9, at.z);
    group.add(stack, cap);
    chimneyTop = chimneyOf({ depth, height, rise, width });
  }
  return { chimneyTop, group: shadowed(group) };
}

/** Where a `softHouse`'s chimney top is, in the house's own space (for smoke placed before the house is built). */
export const chimneyOf = ({
  depth,
  height,
  rise,
  width,
}: {
  depth: number;
  height: number;
  rise: number;
  width: number;
}) => new THREE.Vector3(width * 0.28, height + rise * 1.3 + 1.1, -depth * 0.18);

/**
 * Folds a body down into the slab as the scene turns: full at `k` = 0,
 * flat and hidden by `to` (0.9 by default, gone before the code faces
 * you). It sinks evenly, a little ahead of the pieces that stood on it
 * (they come down evenly too), so they never sink into it. Its group must
 * stand on y = 0.
 */
export function foldBody(body: THREE.Object3D, k: number, from = 0, to = 0.9) {
  const left = 1 - Math.min(1, Math.max(0, (k - from) / (to - from)));
  body.visible = left > 0.002;
  body.scale.y = Math.max(0.001, left);
}

/**
 * Fades a flat body (a painted floor pattern) out between `from` and `to`
 * of the turn; its materials must be transparent. Gone (hidden) at the end.
 */
export function fadeBody(
  body: THREE.Object3D,
  materials: readonly THREE.Material[],
  t: number,
  from = 0.2,
  to = 0.6,
) {
  const left = 1 - smoothStep(from, to, t);
  for (const material of materials) material.opacity = left;
  body.visible = left > 0.01;
}

/**
 * A round hill (a dome) turned from a smooth bell: `radius` at its foot,
 * `height` at its top, its foot easing into the slab. Coloured per vertex
 * from `colours` (foot to top) with soft mottling, so it needs no texture.
 * Returns the mesh and its height over any point of the floor.
 */
export function hillBody({
  colours,
  height,
  radius,
  seed = 1,
}: {
  colours: readonly number[];
  height: number;
  radius: number;
  seed?: number;
}): { heightAt: (x: number, z: number) => number; mesh: THREE.Mesh } {
  const bell = (f: number) => {
    const u = Math.min(1, Math.max(0, f));
    // Round on top, easing out at the foot
    return (1 - u * u) ** 1.6;
  };
  const steps = 18;
  const profile: [number, number][] = [];
  for (let k = steps; k >= 0; k--) {
    const f = k / steps;
    profile.push([radius * f, height * bell(f)]);
  }
  const geometry = latheBody(profile, 56);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  const a = new THREE.Color();
  const b = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const f = Math.min(0.999, y / height) * (colours.length - 1);
    a.setHex(colours[Math.floor(f)] as number);
    b.setHex(
      colours[Math.min(colours.length - 1, Math.floor(f) + 1)] as number,
    );
    c.copy(a).lerp(b, f - Math.floor(f));
    const mottle =
      0.9 +
      0.06 * Math.sin(x * 0.9 + seed) * Math.sin(z * 0.8 - seed) +
      0.04 * Math.sin(x * 2.3 + z * 1.7 + seed * 3);
    c.multiplyScalar(mottle);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  return {
    heightAt: (x, z) => height * bell(Math.hypot(x, z) / radius),
    mesh: shadowed(mesh),
  };
}

// ---- Pieces: small solids that come down onto their own modules

/** One piece: where it stands at an angle, and the dark module it belongs to. */
export interface PiecePose {
  /** Its module's middle */
  home: readonly [number, number];
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** Its size along its own axes at an angle */
  scale: THREE.Vector3;
  /** Its module's tile tone (linear), which it takes as the scene faces you */
  tile: THREE.Color;
  /** Its own colour at an angle (linear) */
  tone: THREE.Color;
}

/**
 * A material for `Pieces`: the instance colour at an angle, easing to
 * each piece's tile tone (`aTile`) with the foliage state's `uTidy`, so a
 * piece lying on its module as the code faces you is its tile.
 */
export function pieceMaterial(
  state: FoliageState,
  options: THREE.MeshStandardMaterialParameters = {},
  glow = 0,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    ...options,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTidy = state.uTidy;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aTile;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvTile = aTile;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTidy;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)} * (1.0 - uTidy);`,
      );
  };
  material.customProgramCacheKey = () => `organic-piece-${glow}`;
  return material;
}

const FLAT_PIECE = new THREE.Quaternion();

/**
 * Small solid pieces as one instanced mesh, the solid twin of the kit's
 * `Foliage`. `turn(k)` moves every piece along a straight line from where
 * it stands (0) to lying flat over its own module (1), a tile the
 * module's size and a hair thick, so it is never further sideways from
 * its module than where it started (and never more than the kit's
 * `CARD_REACH`). `at(i, k, out)` is for the no-scatter test.
 */
export class Pieces {
  readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  constructor(
    readonly poses: readonly PiecePose[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
  ) {
    const count = poses.length;
    const tiles = new Float32Array(count * 3);
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    this.mesh.count = count;
    for (const [i, pose] of poses.entries()) {
      const dx = pose.position.x - pose.home[0];
      const dz = pose.position.z - pose.home[1];
      const away = Math.hypot(dx, dz);
      if (away > CARD_REACH) {
        pose.position.x = pose.home[0] + (dx / away) * CARD_REACH;
        pose.position.z = pose.home[1] + (dz / away) * CARD_REACH;
      }
      tiles.set([pose.tile.r, pose.tile.g, pose.tile.b], i * 3);
      this.mesh.setColorAt(i, pose.tone);
    }
    geometry.setAttribute(
      "aTile",
      new THREE.InstancedBufferAttribute(tiles, 3),
    );
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.keep = true;
    this.turn(0);
  }
  /** Every piece's matrix at `k` (0 standing, 1 flat over its module). */
  turn(k: number) {
    for (const [i, pose] of this.poses.entries()) {
      this.at(i, k, this.p);
      this.q.copy(pose.quaternion).slerp(FLAT_PIECE, k);
      this.s.set(
        pose.scale.x + (0.94 - pose.scale.x) * k,
        pose.scale.y + (0.02 - pose.scale.y) * k,
        pose.scale.z + (0.94 - pose.scale.z) * k,
      );
      this.mesh.setMatrixAt(i, this.matrix.compose(this.p, this.q, this.s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Where piece `i` is at `k`. */
  at(i: number, k: number, out: THREE.Vector3): THREE.Vector3 {
    const pose = this.poses[i] as PiecePose;
    return out.set(
      pose.position.x + (pose.home[0] - pose.position.x) * k,
      pose.position.y + (0.03 + (i % 16) * 0.0004 - pose.position.y) * k,
      pose.position.z + (pose.home[1] - pose.position.z) * k,
    );
  }
}

/**
 * A pose for a piece on a dark module, standing at height `y` near the
 * module's middle (`jitter` modules off it), turned at random round the
 * vertical and tipped by up to `tip` radians.
 */
export function pieceOn(
  cell: Module,
  y: number,
  size: THREE.Vector3,
  tone: THREE.Color,
  tile: THREE.Color,
  rand: () => number,
  { jitter = 0.3, tip = 0.15 }: { jitter?: number; tip?: number } = {},
): PiecePose {
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      (rand() - 0.5) * tip * 2,
      rand() * Math.PI * 2,
      (rand() - 0.5) * tip * 2,
      "YXZ",
    ),
  );
  return {
    home: [cell.cx, cell.cz],
    position: new THREE.Vector3(
      cell.cx + (rand() - 0.5) * jitter * 2,
      y,
      cell.cz + (rand() - 0.5) * jitter * 2,
    ),
    quaternion: q,
    scale: size.clone(),
    tile: tile.clone(),
    tone: tone.clone(),
  };
}

// ---- Piece shapes (each about 1 across, standing on y = 0)

/** A soft flattened round (a dollop of cheese, a flower's heart, a bead). */
export function dollopGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(
    0.5,
    14,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  geometry.scale(1, 0.55, 1);
  return geometry;
}

/** A thin round slice with a soft edge (a tomato's, a sausage's, a coin). */
export function sliceGeometry(): THREE.BufferGeometry {
  return latheBody(
    [
      [0, 0],
      [0.46, 0],
      [0.5, 0.05],
      [0.47, 0.12],
      [0, 0.13],
    ],
    20,
  );
}

/** A ruffled round flower head (a marigold): many soft lobes, flatter than a ball. */
export function ruffleGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(0.5, 3);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const a = Math.atan2(v.z, v.x);
    const b = Math.acos(Math.max(-1, Math.min(1, v.y / 0.5)));
    const ruffle = 1 + 0.1 * Math.sin(a * 11 + b * 7) * Math.sin(b * 9);
    v.multiplyScalar(ruffle);
    v.y = Math.max(-0.05, v.y * 0.7);
    position.setXYZ(i, v.x, v.y + 0.18, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * An oil lamp of clay (a diya): a round shallow bowl drawn out to a lip
 * at its front (+x), with a little oil inside; about 1 across.
 */
export function lampGeometry(): THREE.BufferGeometry {
  const geometry = latheBody(
    [
      [0, 0],
      [0.26, 0],
      [0.4, 0.06],
      [0.48, 0.2],
      [0.5, 0.32],
      [0.44, 0.33],
      [0.38, 0.22],
      [0.2, 0.16],
      [0, 0.16],
    ],
    28,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    // Pinched to a spout towards +x
    const pinch = Math.max(0, Math.cos(a)) ** 6;
    position.setX(i, x * (1 + 0.45 * pinch));
    position.setZ(i, z * (1 - 0.25 * pinch));
  }
  smoothLathe(geometry);
  return geometry;
}

/**
 * A tea light: a shallow metal cup with cream wax in it, about 1 across
 * and 0.36 tall; coloured per vertex, so its pieces' tone is white.
 */
export function teaLightGeometry(): THREE.BufferGeometry {
  const geometry = latheBody(
    [
      [0, 0],
      [0.46, 0],
      [0.5, 0.04],
      [0.5, 0.33],
      [0.47, 0.36],
      [0.43, 0.31],
      [0, 0.3],
    ],
    24,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const metal = new THREE.Color(0xd4_d6_d8);
  const wax = new THREE.Color(0xff_f4_e0);
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    const c = r < 0.44 && position.getY(i) < 0.32 ? wax : metal;
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return geometry;
}

/**
 * A tomato's cut face, for the cap of a slice (`sliceGeometry`): the skin
 * a deep rim, the flesh, and seed pockets of paler gel round a pale core.
 */
export function tomatoSliceTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(19);
    context.fillStyle = "#a8180e";
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = "#e0402a";
    context.beginPath();
    context.arc(64, 64, 58, 0, Math.PI * 2);
    context.fill();
    const pockets = 4 + Math.floor(random() * 2);
    for (let k = 0; k < pockets; k++) {
      const a = (k / pockets) * Math.PI * 2 + random() * 0.3;
      context.save();
      context.translate(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30);
      context.rotate(a);
      context.fillStyle = "#f6a070";
      context.beginPath();
      context.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#f8e6a0";
      for (let j = 0; j < 4; j++) {
        context.beginPath();
        context.ellipse(
          (j - 1.5) * 6,
          (random() - 0.5) * 6,
          2.6,
          1.6,
          random(),
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      context.restore();
    }
    context.fillStyle = "#f08a64";
    context.beginPath();
    context.arc(64, 64, 9, 0, Math.PI * 2);
    context.fill();
  });
}

/** A round slice whose cap takes a picture (`tomatoSliceTexture`): groups 0 its side, 1 and 2 its faces. */
export function cutSliceGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.5, 0.48, 0.12, 22).translate(0, 0.06, 0);
}

/** A slice of mushroom lying flat: its cap and stem in one outline, a soft edge, about 1 across. */
export function mushroomSliceGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, -0.46);
  shape.lineTo(0.13, -0.46);
  shape.quadraticCurveTo(0.16, -0.1, 0.14, 0.02);
  shape.bezierCurveTo(0.52, 0.02, 0.52, 0.48, 0, 0.48);
  shape.bezierCurveTo(-0.52, 0.48, -0.52, 0.02, -0.14, 0.02);
  shape.quadraticCurveTo(-0.16, -0.1, -0.13, -0.46);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    curveSegments: 10,
    depth: 0.08,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  // A brown skin round the cut edge, pale flesh inside
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = -position.getZ(i);
    const cap = z > 0.02 ? Math.hypot(x / 0.5, (z - 0.2) / 0.3) : 0;
    const edge = z > 0.02 ? Math.min(1, Math.max(0, (cap - 0.72) / 0.25)) : 0;
    const v = 1 - 0.42 * edge;
    colour.set([v, v * 0.96, v * 0.9], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** An olive's ring, lying flat. */
export function oliveRingGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(0.33, 0.15, 8, 18)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.15, 0);
}

/** A whole cherry tomato with its green star of a calyx, coloured per vertex (give it a white tone). */
export function wholeTomatoGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 18, 12);
  geometry.scale(1, 0.86, 1).translate(0, 0.43, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const red = new THREE.Color(0xd8_2a_18);
  const deep = new THREE.Color(0x9c_16_0c);
  const green = new THREE.Color(0x3c_7a_22);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    const top = (y - 0.43) / 0.43;
    // A five-pointed calyx round the top
    const star = 0.78 - 0.14 * Math.abs(Math.cos(a * 2.5));
    c.copy(red).lerp(deep, Math.max(0, -top) * 0.6);
    if (top > star) c.copy(green);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return geometry;
}

// ---- Light and air

/**
 * Small flames that flicker (a lamp's, a candle's): a teardrop each, warm
 * white at its foot to orange at its tip, unlit, and a soft glow round
 * each (the kit's twinkle with halos; add `glow.object` to the scene and
 * its effects only with motion on). `size` is one for all or one a flame.
 * `places` are read on every draw: move them (a lamp coming down) and
 * call `shown(s)`, which also shrinks the flames away (0 gone) as the
 * scene turns; `frame(time)` flickers them.
 */
export function flames(
  places: readonly THREE.Vector3[],
  size: number | readonly number[],
  glowColours: readonly number[] = [0xff_c0_5a, 0xff_9a_3a],
): {
  frame: (time: number) => void;
  glow: Ambience & {
    move: (at: (i: number, out: THREE.Vector3) => void) => void;
  };
  mesh: THREE.InstancedMesh;
  shown: (s: number) => void;
} {
  const sizeOf = (i: number) =>
    typeof size === "number" ? size : (size[i] ?? 0);
  const geometry = latheBody(
    Array.from({ length: 9 }, (_, k) => {
      const y = k / 8;
      return [0.3 * Math.sin(Math.PI * y ** 0.62) * (1 - y) ** 0.35, y] as [
        number,
        number,
      ];
    }),
    12,
  );
  const colour = new Float32Array(
    (geometry.attributes.position as THREE.BufferAttribute).count * 3,
  );
  // Warm white at its foot through gold to orange, so it reads in daylight
  const foot = new THREE.Color(0xff_f2_c0);
  const middle = new THREE.Color(0xff_c4_3a);
  const tip = new THREE.Color(0xff_6a_10);
  const c = new THREE.Color();
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    c.copy(foot)
      .lerp(middle, smoothStep(0.05, 0.45, y))
      .lerp(tip, smoothStep(0.45, 0.95, y));
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  const material = new THREE.MeshBasicMaterial({
    toneMapped: false,
    vertexColors: true,
  });
  const mesh = new THREE.InstancedMesh(
    geometry,
    material,
    Math.max(1, places.length),
  );
  mesh.count = places.length;
  mesh.frustumCulled = false;
  mesh.userData.keep = true;
  const mean =
    places.reduce((sum, _, i) => sum + sizeOf(i), 0) /
    Math.max(1, places.length);
  let scale = 1;
  let now = 0;
  const glowAt = (i: number, out: THREE.Vector3) =>
    out
      .copy(places[i] as THREE.Vector3)
      .setY((places[i] as THREE.Vector3).y + sizeOf(i) * scale * 0.7);
  const glow = createTwinkle(
    places.map((_, i) => glowAt(i, new THREE.Vector3())),
    glowColours,
    mean * 2.4,
    true,
  );
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const lean = new THREE.Euler();
  const draw = (time: number) => {
    now = time;
    for (const [i, place] of places.entries()) {
      const f =
        1 +
        0.12 * Math.sin(time * 9 + i * 1.7) +
        0.07 * Math.sin(time * 23 + i * 4.1);
      lean.set(
        0.08 * Math.sin(time * 5 + i),
        0,
        0.08 * Math.sin(time * 6.3 + i * 2.3),
      );
      q.setFromEuler(lean);
      const own = sizeOf(i) * scale;
      s.set(own * (2 - f) * 0.9, own * f * 1.6, own * (2 - f) * 0.9);
      mesh.setMatrixAt(i, matrix.compose(place, q, s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  draw(0);
  return {
    frame: draw,
    glow,
    mesh,
    shown(next) {
      scale = Math.max(0.001, next);
      mesh.visible = next > 0.01;
      draw(now);
      glow.move(glowAt);
    },
  };
}

/**
 * Soft puffs rising and fading (steam off a dish, smoke from a chimney),
 * from a spot `width` across, `height` high. An effect: build it only
 * with motion on; the stage fades it as the scene turns.
 */
export function risingAir({
  at,
  colour = 0xff_ff_ff,
  count,
  height,
  opacity = 0.4,
  size,
  speed,
  width,
}: {
  at: THREE.Vector3;
  colour?: number;
  count: number;
  height: number;
  opacity?: number;
  size: number;
  /** Modules a second */
  speed: number;
  width: number;
}): Ambience {
  const air = createDrift({
    colours: [colour],
    count,
    fall: [-speed * 1.3, -speed * 0.7],
    height,
    opacity,
    seed: Math.round(at.x * 31 + at.z * 17 + 7),
    shape: "soft",
    size,
    spin: 0.2,
    sway: width * 0.25,
    width,
  });
  air.object.position.copy(at);
  return air;
}

// ---- Finding places

/** The dark modules inside a disc on the floor. */
export const darksWithin = (
  grid: ModuleGrid,
  x: number,
  z: number,
  radius: number,
) => grid.darks.filter((cell) => Math.hypot(cell.cx - x, cell.cz - z) < radius);

/**
 * Dark modules for pieces, spread out: from `cells` (in a random order),
 * each at least `gap` modules from every one taken before.
 */
export function spacedDarks(
  cells: readonly Module[],
  gap: number,
  rand: () => number,
  limit = Number.POSITIVE_INFINITY,
): Module[] {
  const order = cells.map((cell) => ({ cell, key: rand() }));
  order.sort((a, b) => a.key - b.key);
  const taken: Module[] = [];
  for (const { cell } of order) {
    if (taken.length >= limit) break;
    if (taken.every((o) => Math.hypot(o.cx - cell.cx, o.cz - cell.cz) >= gap)) {
      taken.push(cell);
    }
  }
  return taken;
}

/**
 * The code's modules as seen from a point on the floor (`x`, `z`): the
 * kit's crown builders measure from the origin, so a crown, a fir or a
 * plant standing anywhere else is built on this grid and its cards moved
 * back with `placeCards`. Each module keeps its `index` (and so its tone).
 */
export function shiftedGrid(
  grid: ModuleGrid,
  x: number,
  z: number,
): ModuleGrid {
  const moved = grid.cells.map((cell) => ({
    ...cell,
    cx: cell.cx - x,
    cz: cell.cz - z,
    r: Math.hypot(cell.cx - x, cell.cz - z),
  }));
  const of = (cell: Module) => moved[cell.index] as Module;
  return {
    at: (cx, cy) => {
      const cell = grid.at(cx, cy);
      return cell ? of(cell) : undefined;
    },
    cells: moved,
    darks: grid.darks.map(of),
    eyes: grid.eyes,
    half: grid.half,
    nearestDark(px, pz, reach, accept) {
      const cell = grid.nearestDark(
        px + x,
        pz + z,
        reach,
        accept ? (c) => accept(of(c)) : undefined,
      );
      return cell ? of(cell) : null;
    },
    size: grid.size,
  };
}

/** Moves cards built on a `shiftedGrid` back to the floor's place (`x`, `z`), `y` higher. */
export function placeCards(
  poses: CardPose[],
  x: number,
  y: number,
  z: number,
): CardPose[] {
  for (const pose of poses) {
    pose.position.x += x;
    pose.position.y += y;
    pose.position.z += z;
    pose.home = [pose.home[0] + x, pose.home[1] + z];
  }
  return poses;
}

/** Lying leaves (on a dish, on a floor): a card each over its own module, nearly flat, its tip any way. */
export function lyingCards({
  cells,
  lift,
  rand,
  size,
  tileOf,
  tones,
  view,
  y,
}: {
  cells: readonly Module[];
  /** How far each may tip off flat, radians */
  lift: number;
  rand: () => number;
  size: number;
  tileOf: (cell: Module) => THREE.Color;
  tones: readonly number[];
  /** Towards the angled view's camera: each tips a little towards it, so it reads full rather than edge-on */
  view?: THREE.Vector3;
  y: number;
}): CardPose[] {
  const up = new THREE.Vector3(0, 1, 0);
  return cells.map((cell) => {
    const a = rand() * Math.PI * 2;
    const tip = new THREE.Vector3(
      Math.cos(a),
      (rand() - 0.3) * lift,
      Math.sin(a),
    );
    const face = up
      .clone()
      .add(
        new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(
          lift * 2,
        ),
      );
    if (view) face.addScaledVector(view, 0.5);
    face.normalize();
    return {
      home: [cell.cx, cell.cz] as const,
      normal: face.clone(),
      position: new THREE.Vector3(
        cell.cx + (rand() - 0.5) * 0.5,
        y + rand() * 0.06,
        cell.cz + (rand() - 0.5) * 0.5,
      ),
      quaternion: facing(face, tip),
      size: size * (0.85 + 0.3 * rand()),
      tile: tileOf(cell).clone(),
      tone: new THREE.Color(tones[Math.floor(rand() * tones.length)] as number),
      variant: Math.floor(rand() * PICTURES),
    };
  });
}

/** What the no-scatter test reads of a set of cards or pieces. */
export interface PlacedSet {
  at: (i: number, k: number, out: THREE.Vector3) => THREE.Vector3;
  poses: readonly { home: readonly [number, number] }[];
}
