import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  type FoodKit,
  type Painter,
  paintQuietEdge,
  repeatMotif,
  speckle,
  viewFrame,
} from "./food-kit";
import { paintTexture } from "./parts";
import {
  ANGLED,
  FRONT,
  paintBand,
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * What the season and garden scenes share (autumn maple, monsoon, spring
 * blossom, summer beach, sunflower field, lotus pond, cactus garden,
 * banyan): pictures for the flying pieces, limbs and boughs, pads of leaves
 * over a soft heart, rain, the painted floor with its frame band, and the
 * scene's light. The pieces themselves, the beds and the turn are
 * piece-kit.ts; bowls, steam and the things on the band are food-kit.ts.
 */

const UP = new THREE.Vector3(0, 1, 0);
const TURN = 2.399_96;

// ---- Pictures for pieces (128 px cells, the origin at the middle, greys the card's colour tints)

/** A maple leaf: five pointed lobes off its stalk. */
export const maplePicture: Painter = (context, { grey }) => {
  const shade = context.createRadialGradient(0, 10, 4, 0, 0, 64);
  shade.addColorStop(0, grey(165));
  shade.addColorStop(1, grey(248));
  context.fillStyle = shade;
  for (const [turn, long] of [
    [0, 62],
    [0.9, 54],
    [-0.9, 54],
    [1.85, 40],
    [-1.85, 40],
  ] as const) {
    context.save();
    context.translate(0, 12);
    context.rotate(turn);
    context.beginPath();
    context.moveTo(0, 6);
    context.lineTo(long * 0.3, -long * 0.42);
    context.lineTo(long * 0.14, -long * 0.56);
    context.lineTo(0, -long - 10);
    context.lineTo(-long * 0.14, -long * 0.56);
    context.lineTo(-long * 0.3, -long * 0.42);
    context.fill();
    context.strokeStyle = grey(120, 0.6);
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(0, 4);
    context.lineTo(0, -long);
    context.stroke();
    context.restore();
  }
  context.strokeStyle = grey(120, 0.85);
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(0, 12);
  context.lineTo(0, 60);
  context.stroke();
};

/** A blossom: five notched petals round its middle. */
export const blossomPicture: Painter = (context, { ball, grey }) => {
  for (let p = 0; p < 5; p++) {
    context.save();
    context.rotate(p * 1.2566);
    const shade = context.createLinearGradient(0, 0, 0, -62);
    shade.addColorStop(0, grey(150));
    shade.addColorStop(1, grey(250));
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(0, -4);
    context.bezierCurveTo(30, -18, 30, -58, 6, -60);
    context.lineTo(0, -50);
    context.lineTo(-6, -60);
    context.bezierCurveTo(-30, -58, -30, -18, 0, -4);
    context.fill();
    context.restore();
  }
  ball(0, 0, 11, 250);
};

/** A cluster of small pointed leaves, fanned from the twig. */
export const clusterPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(116);
  context.beginPath();
  context.arc(0, 0, 52, 0, 7);
  context.fill();
  for (let k = 0; k < 16; k++) {
    const a = k * TURN;
    const r = 10 + (k % 5) * 9;
    context.save();
    context.translate(Math.cos(a) * r, Math.sin(a) * r);
    context.rotate(a);
    context.fillStyle = grey(176 + ((k * 41) % 70));
    context.beginPath();
    context.moveTo(-6, 0);
    context.quadraticCurveTo(10, -12, 30, 0);
    context.quadraticCurveTo(10, 12, -6, 0);
    context.fill();
    context.restore();
  }
};

/** A cluster of broad round leaves (a banyan's, a rain tree's). */
export const broadPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(108);
  context.beginPath();
  context.arc(0, 0, 54, 0, 7);
  context.fill();
  for (let k = 0; k < 9; k++) {
    const a = k * TURN + 0.4;
    const r = k === 0 ? 0 : 16 + (k % 3) * 11;
    context.save();
    context.translate(Math.cos(a) * r, Math.sin(a) * r);
    context.rotate(a);
    context.fillStyle = grey(168 + ((k * 53) % 80));
    context.beginPath();
    context.ellipse(8, 0, 25, 15, 0, 0, 7);
    context.fill();
    context.strokeStyle = grey(120, 0.7);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-14, 0);
    context.lineTo(30, 0);
    context.stroke();
    context.restore();
  }
};

/** A feather of a frond: leaflets off a rib (a palm, a fern). */
export const frondPicture: Painter = (context, { grey }) => {
  context.lineCap = "round";
  for (let k = -7; k <= 7; k++) {
    const y = k * 7.6;
    const reach = 46 * (1 - (Math.abs(k) / 9) ** 2);
    for (const side of [-1, 1]) {
      context.strokeStyle = grey(side * k > 0 ? 236 : 186);
      context.lineWidth = 6.4;
      context.beginPath();
      context.moveTo(0, y + 5);
      context.quadraticCurveTo(
        side * reach * 0.5,
        y - 2,
        side * reach,
        y - 9 + Math.abs(k),
      );
      context.stroke();
    }
  }
  context.strokeStyle = grey(120);
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(0, -58);
  context.lineTo(0, 60);
  context.stroke();
};

/** A sunflower from the front: two rings of petals round a seeded middle. */
export const sunflowerPicture: Painter = (context, { ball, grey }) => {
  for (const [count, long, tone, turn] of [
    [16, 60, 190, 0.2],
    [16, 54, 246, 0],
  ] as const) {
    for (let p = 0; p < count; p++) {
      context.save();
      context.rotate((p / count) * Math.PI * 2 + turn);
      context.fillStyle = grey(tone - (p % 2) * 14);
      context.beginPath();
      context.moveTo(0, -18);
      context.quadraticCurveTo(13, -38, 0, -long);
      context.quadraticCurveTo(-13, -38, 0, -18);
      context.fill();
      context.restore();
    }
  }
  ball(0, 0, 25, 92);
  const random = speckle(17);
  for (let k = 0; k < 40; k++) {
    const a = k * TURN;
    const r = Math.sqrt(k / 40) * 21;
    context.fillStyle = grey(random() < 0.5 ? 60 : 130, 0.8);
    context.beginPath();
    context.arc(Math.cos(a) * r, Math.sin(a) * r, 2, 0, 7);
    context.fill();
  }
};

/** A lily pad from above: a round leaf with its notch and veins. */
export const padPicture: Painter = (context, { grey }) => {
  const shade = context.createRadialGradient(-12, -14, 6, 0, 0, 60);
  shade.addColorStop(0, grey(250));
  shade.addColorStop(1, grey(170));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, 0);
  context.arc(0, 0, 58, 0.24, Math.PI * 2 - 0.24);
  context.closePath();
  context.fill();
  context.strokeStyle = grey(120, 0.6);
  context.lineWidth = 2.5;
  for (let k = 1; k < 9; k++) {
    const a = 0.24 + (k / 9) * (Math.PI * 2 - 0.48);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
    context.stroke();
  }
  context.strokeStyle = grey(110);
  context.lineWidth = 4;
  context.beginPath();
  context.arc(0, 0, 56, 0.24, Math.PI * 2 - 0.24);
  context.stroke();
};

/** A lotus from above: rings of pointed petals, a seed head. */
export const lotusPicture: Painter = (context, { ball, grey }) => {
  for (const [count, long, tone, turn] of [
    [10, 60, 176, 0],
    [8, 46, 216, 0.3],
    [6, 32, 250, 0.1],
  ] as const) {
    for (let p = 0; p < count; p++) {
      context.save();
      context.rotate((p / count) * Math.PI * 2 + turn);
      const shade = context.createLinearGradient(0, 0, 0, -long);
      shade.addColorStop(0, grey(tone - 50));
      shade.addColorStop(1, grey(tone));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, -4);
      context.quadraticCurveTo(long * 0.36, -long * 0.5, 0, -long);
      context.quadraticCurveTo(-long * 0.36, -long * 0.5, 0, -4);
      context.fill();
      context.restore();
    }
  }
  ball(0, 0, 10, 240);
};

/** A koi from above: a body, a tail, fins, blotches. */
export const koiPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(170);
  // Tail and fins
  context.beginPath();
  context.moveTo(0, 26);
  context.quadraticCurveTo(-30, 44, -22, 62);
  context.quadraticCurveTo(0, 46, 22, 62);
  context.quadraticCurveTo(30, 44, 0, 26);
  context.fill();
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * 14, -18);
    context.quadraticCurveTo(side * 44, -14, side * 36, 8);
    context.quadraticCurveTo(side * 22, -2, side * 14, -4);
    context.fill();
  }
  const body = context.createLinearGradient(-20, 0, 20, 0);
  body.addColorStop(0, grey(250));
  body.addColorStop(1, grey(196));
  context.fillStyle = body;
  context.beginPath();
  context.moveTo(0, -60);
  context.bezierCurveTo(26, -50, 24, 6, 0, 36);
  context.bezierCurveTo(-24, 6, -26, -50, 0, -60);
  context.fill();
  context.fillStyle = grey(112, 0.85);
  for (const [x, y, rx, ry] of [
    [-6, -34, 10, 9],
    [7, -8, 9, 12],
    [-3, 16, 7, 8],
  ] as const) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0.3, 0, 7);
    context.fill();
  }
};

/** A cactus pad from above: an oval with rows of spines. */
export const pearPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(120);
  context.beginPath();
  context.ellipse(0, 0, 48, 58, 0, 0, 7);
  context.fill();
  const face = context.createRadialGradient(-14, -18, 6, 0, 0, 60);
  face.addColorStop(0, grey(252));
  face.addColorStop(1, grey(176));
  context.fillStyle = face;
  context.beginPath();
  context.ellipse(0, 0, 42, 52, 0, 0, 7);
  context.fill();
  for (let row = -3; row <= 3; row++) {
    for (let col = -2; col <= 2; col++) {
      const x = col * 16 + (row % 2 ? 8 : 0);
      const y = row * 15;
      if ((x / 40) ** 2 + (y / 50) ** 2 > 0.8) continue;
      context.strokeStyle = grey(255, 0.9);
      context.lineWidth = 1.6;
      for (let s = 0; s < 4; s++) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(s * 1.6) * 5, y + Math.sin(s * 1.6) * 5);
        context.stroke();
      }
      context.fillStyle = grey(100, 0.8);
      context.beginPath();
      context.arc(x, y, 1.8, 0, 7);
      context.fill();
    }
  }
};

/** A round ribbed thing from above (a barrel cactus, a pumpkin): ribs and a middle. */
export const ribbedPicture =
  (ribs = 10, middle = 9): Painter =>
  (context, { ball, grey }) => {
    context.fillStyle = grey(112);
    context.beginPath();
    context.arc(0, 0, 58, 0, 7);
    context.fill();
    for (let k = 0; k < ribs; k++) {
      context.save();
      context.rotate((k / ribs) * Math.PI * 2);
      const shade = context.createLinearGradient(-14, 0, 14, 0);
      shade.addColorStop(0, grey(150));
      shade.addColorStop(0.5, grey(250));
      shade.addColorStop(1, grey(170));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, -4);
      context.quadraticCurveTo(58 * Math.tan(Math.PI / ribs), -34, 0, -56);
      context.quadraticCurveTo(-58 * Math.tan(Math.PI / ribs), -34, 0, -4);
      context.fill();
      context.restore();
    }
    ball(0, 0, middle, 150);
  };

/** A starfish: five arms with a row of dots down each. */
export const starfishPicture: Painter = (context, { grey }) => {
  for (let p = 0; p < 5; p++) {
    context.save();
    context.rotate(p * 1.2566);
    const shade = context.createLinearGradient(-14, 0, 14, 0);
    shade.addColorStop(0, grey(250));
    shade.addColorStop(1, grey(180));
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(-17, 4);
    context.quadraticCurveTo(-7, -30, 0, -61);
    context.quadraticCurveTo(7, -30, 17, 4);
    context.fill();
    context.fillStyle = grey(120, 0.75);
    for (let k = 1; k < 5; k++) {
      context.beginPath();
      context.arc(0, -k * 11, 3.4 - k * 0.5, 0, 7);
      context.fill();
    }
    context.restore();
  }
};

/** A scallop shell: a fan of ribs off its hinge. */
export const shellPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(120);
  context.beginPath();
  context.moveTo(0, 54);
  context.bezierCurveTo(-76, 30, -60, -60, 0, -58);
  context.bezierCurveTo(60, -60, 76, 30, 0, 54);
  context.fill();
  for (let k = -4; k <= 4; k++) {
    context.save();
    context.translate(0, 50);
    context.rotate(k * 0.26);
    context.fillStyle = grey(k % 2 ? 250 : 200);
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(13, -60, 0, -104 + Math.abs(k) * 4);
    context.quadraticCurveTo(-13, -60, 0, 0);
    context.fill();
    context.restore();
  }
};

/** A pebble or a puddle: a smooth rounded shape, lit from the upper left. */
export const pebblePicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(118);
  context.beginPath();
  context.ellipse(0, 0, 58, 50, 0.2, 0, 7);
  context.fill();
  const face = context.createRadialGradient(-16, -16, 4, 0, 0, 56);
  face.addColorStop(0, grey(255));
  face.addColorStop(1, grey(172));
  context.fillStyle = face;
  context.beginPath();
  context.ellipse(0, 0, 51, 43, 0.2, 0, 7);
  context.fill();
};

/** A folded paper boat from above: a pointed hull, a sail's peak. */
export const boatPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(150);
  context.beginPath();
  context.moveTo(0, -60);
  context.quadraticCurveTo(34, -10, 0, 60);
  context.quadraticCurveTo(-34, -10, 0, -60);
  context.fill();
  context.fillStyle = grey(250);
  context.beginPath();
  context.moveTo(0, -52);
  context.quadraticCurveTo(22, -8, 0, 50);
  context.fill();
  context.fillStyle = grey(205);
  context.beginPath();
  context.moveTo(0, -30);
  context.lineTo(15, 4);
  context.lineTo(0, 30);
  context.lineTo(-15, 4);
  context.closePath();
  context.fill();
};

/** A fat drop of rain with a glint. */
export const dropPicture: Painter = (context, { grey }) => {
  const shade = context.createRadialGradient(-10, 4, 4, 0, 12, 46);
  shade.addColorStop(0, grey(255));
  shade.addColorStop(1, grey(170));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, -60);
  context.bezierCurveTo(8, -30, 42, -6, 42, 20);
  context.bezierCurveTo(42, 46, 22, 60, 0, 60);
  context.bezierCurveTo(-22, 60, -42, 46, -42, 20);
  context.bezierCurveTo(-42, -6, -8, -30, 0, -60);
  context.fill();
  context.strokeStyle = grey(255, 0.9);
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.arc(0, 20, 28, Math.PI * 0.9, Math.PI * 1.35);
  context.stroke();
};

// ---- Textures

/** Bark: streaks running up the trunk, with knots. */
export function barkTexture(
  rand: () => number,
  base: string,
  dark: string,
  light: string,
): THREE.CanvasTexture {
  const texture = paintTexture(256, 256, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 90; k++) {
      const x = rand() * 256;
      context.strokeStyle = k % 3 ? dark : light;
      context.globalAlpha = 0.22 + rand() * 0.3;
      context.lineWidth = 1 + rand() * 4;
      context.beginPath();
      context.moveTo(x, 0);
      context.bezierCurveTo(
        x + (rand() - 0.5) * 22,
        90,
        x + (rand() - 0.5) * 22,
        170,
        x,
        256,
      );
      context.stroke();
    }
    context.globalAlpha = 1;
  });
  texture.repeat.set(2, 1);
  return texture;
}

/** One long drop of rain, for the points of `rainOver`. */
function streakTexture(): THREE.CanvasTexture {
  const texture = paintTexture(32, 64, (context) => {
    context.clearRect(0, 0, 32, 64);
    const streak = context.createLinearGradient(0, 0, 0, 64);
    streak.addColorStop(0, "rgba(255,255,255,0)");
    streak.addColorStop(0.7, "rgba(255,255,255,0.9)");
    streak.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = streak;
    context.fillRect(14.6, 0, 2.8, 64);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Rain: `columns` lines of drops in a box `wide` across and `high` tall
 * (world units), its floor at y = 0 of `to`. The drops of a line are
 * `period` apart, so `fall(time)` can run them down without a seam.
 */
export function rainOver(
  to: THREE.Object3D,
  rand: () => number,
  columns: number,
  wide: number,
  high: number,
  size: number,
  color = 0xcf_e2_f4,
) {
  const period = high / 3;
  const spots: number[] = [];
  for (let k = 0; k < columns; k++) {
    const x = (rand() - 0.5) * wide;
    const z = (rand() - 0.5) * wide;
    const phase = rand() * period;
    for (let n = 0; n < 4; n++) {
      spots.push(x, phase + n * period, z);
    }
  }
  const material = new THREE.PointsMaterial({
    map: streakTexture(),
    size: size / Math.tan((ANGLED.fov / 2) * (Math.PI / 180)),
    color,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    opacity: 0,
  });
  const points = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(spots, 3),
    ),
    material,
  );
  points.frustumCulled = false;
  to.add(points);
  return {
    /** Runs the drops down (a period every second and a bit) */
    fall(time: number) {
      points.position.y = -((time * 0.8) % 1) * period;
    },
    material,
  };
}

/** How strong the rain shows, by light. */
export const RAIN: Record<LightId, number> = {
  day: 0.55,
  golden: 0.5,
  night: 0.4,
};

/**
 * The floor of a garden scene, painted over the whole tile: a pale ground,
 * a faint motif every `every` modules, whatever the hero leaves at the
 * middle, then the frame's band and a thin line at the quiet zone's edge.
 */
export function gardenFloor(
  size: number,
  o: {
    band: (
      context: CanvasRenderingContext2D,
      length: number,
      width: number,
      unit: number,
    ) => void;
    base: string;
    corner?: (
      context: CanvasRenderingContext2D,
      width: number,
      unit: number,
    ) => void;
    edge: string;
    every?: number;
    /** Painted at the middle, in a frame turned to the view: x to its right, y towards the viewer, one unit a u */
    middle?: (context: CanvasRenderingContext2D) => void;
    motif?: (
      context: CanvasRenderingContext2D,
      unit: number,
      row: number,
      col: number,
    ) => void;
    /** Painted over the whole floor before the motifs (px across) */
    wash?: (context: CanvasRenderingContext2D, px: number) => void;
  },
) {
  return tileTexture(size, (context, px) => {
    context.fillStyle = o.base;
    context.fillRect(0, 0, px, px);
    o.wash?.(context, px);
    const { motif } = o;
    if (motif) {
      repeatMotif(context, px, o.every ?? 2, (row, col, unit) =>
        motif(context, unit, row, col),
      );
    }
    if (o.middle) {
      context.save();
      context.translate(px / 2, px / 2);
      // The texture's x is the world's x and its y the world's z
      context.rotate(FRONT - Math.PI / 2);
      context.scale(px / 35, px / 35);
      o.middle(context);
      context.restore();
    }
    paintBand(
      context,
      px,
      (length, width) => o.band(context, length, width, TILE_UNIT),
      o.corner ? (width) => o.corner?.(context, width, TILE_UNIT) : undefined,
    );
    paintQuietEdge(context, px, o.edge);
  });
}

/** A soft ring or shade on the floor's middle painting: an ellipse of `colour`, fading out. */
export function paintShade(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colour: string,
) {
  context.save();
  context.translate(x, y);
  context.scale(rx, ry);
  const shade = context.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  shade.addColorStop(0, colour);
  shade.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
  context.fillStyle = shade;
  context.beginPath();
  context.arc(0, 0, 1, 0, 7);
  context.fill();
  context.restore();
}

/** What a piece on the hero is. */
export interface PieceSpec {
  colour: number;
  /** A pale piece that shrinks away, in place of a deep one that flies to a module */
  pale?: boolean;
  picture: number;
  shape?: number;
  /** Its size, as a share of the pad's own (1 by default) */
  size?: number;
  /** How it is turned on its face (0 keeps its top up the surface; any turn by default) */
  spin?: number;
}

/**
 * The garden's own tools on top of the kit: a frame turned to the view (x
 * to its right, z towards the viewer, y up, in u), limbs and boughs in it,
 * and pads of pieces over a soft heart.
 */
export function createGarden(kit: FoodKit) {
  const view = viewFrame(kit, FRONT);
  const { group: frame } = view;
  const { part, put, rand, u } = kit;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  /** The hearts under the pads, by which of the palette's darks they follow */
  const hearts = new Map<number, THREE.MeshStandardMaterial>();
  const heart = (colour: number) => {
    let material = hearts.get(colour);
    if (!material) {
      material = standard(0x3a_6a_2a, {
        roughness: 1,
        transparent: true,
        envMapIntensity: 0.25,
      });
      hearts.set(colour, material);
    }
    return material;
  };

  /** A tapering limb between two points */
  const limb = (
    material: THREE.Material,
    from: THREE.Vector3,
    end: THREE.Vector3,
    thick: number,
    thin: number,
    to: THREE.Object3D = frame,
    sides = 10,
  ) => {
    const along = end.clone().sub(from);
    const one = part(
      to,
      new THREE.CylinderGeometry(thin, thick, along.length(), sides),
      material,
    );
    one.position.copy(from).addScaledVector(along, 0.5);
    one.quaternion.setFromUnitVectors(UP, along.clone().normalize());
    if (thin > 0.12) {
      part(
        to,
        new THREE.SphereGeometry(thin, sides, 6),
        material,
        end.x,
        end.y,
        end.z,
      );
    }
    return one;
  };
  /** A bough through `points`, from `thick` to `thin` */
  const bough = (
    material: THREE.Material,
    points: readonly THREE.Vector3[],
    thick: number,
    thin = thick * 0.3,
    to: THREE.Object3D = frame,
  ) => {
    const last = points.length - 1;
    for (let k = 1; k <= last; k++) {
      limb(
        material,
        points[k - 1] as THREE.Vector3,
        points[k] as THREE.Vector3,
        thick + ((thin - thick) * (k - 1)) / last,
        thick + ((thin - thick) * k) / last,
        to,
      );
    }
  };
  /** A box standing on y */
  const box = (
    to: THREE.Object3D,
    material: THREE.Material,
    w: number,
    h: number,
    d: number,
    x = 0,
    y = 0,
    z = 0,
  ) => part(to, new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);

  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  /**
   * A pad of `count` pieces over an ellipsoid at `at` (the view's frame, in
   * u), `r` across before its `squash`, with a soft heart inside. Returns
   * its top.
   */
  const pad = (o: {
    at: readonly [number, number, number];
    count: number;
    /** Which of the palette's darks the heart follows; -1 for no heart */
    heart?: number;
    /** The biggest a piece may be (3.4 by default) */
    most?: number;
    /** How far down the sides the pieces go (1.3 by default; 2 is all round) */
    wrap?: number;
    piece: (j: number) => PieceSpec;
    r: number;
    squash?: readonly [number, number, number];
  }) => {
    const [x, y, z] = o.at;
    const [sx, sy, sz] = o.squash ?? [1.1, 0.5, 0.9];
    if ((o.heart ?? 0) >= 0) {
      const inside = part(
        frame,
        new THREE.SphereGeometry(o.r * 0.8, 16, 10),
        heart(o.heart ?? 0),
        x,
        y,
        z,
      );
      inside.scale.set(sx, sy * 0.92, sz);
    }
    // Sized so the pieces overlap and hide the heart
    const size = Math.min(
      o.most ?? 3.4,
      Math.max(0.8, Math.sqrt((7.5 * o.r * o.r * 1.9) / Math.max(1, o.count))),
    );
    for (let j = 0; j < o.count; j++) {
      const up = 1 - ((j + 0.5) / o.count) * (o.wrap ?? 1.3);
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const a = j * TURN + x;
      const out = 1 + (rand() - 0.5) * 0.12;
      const one = o.piece(j);
      point
        .set(
          x + Math.cos(a) * flat * o.r * sx * out,
          y + up * o.r * sy * out + size * 0.2,
          z + Math.sin(a) * flat * o.r * sz * out,
        )
        .applyMatrix4(frame.matrix);
      normal
        .set(
          Math.cos(a) * flat + (rand() - 0.5) * 0.3,
          up * 1.4 + 0.5,
          Math.sin(a) * flat + (rand() - 0.5) * 0.3,
        )
        .transformDirection(frame.matrix);
      put(
        !one.pale,
        point,
        normal,
        size * (one.size ?? 1) * u * (0.9 + rand() * 0.25),
        one.picture,
        one.colour,
        { shape: one.shape, spin: one.spin },
      );
    }
    return y + o.r * sy;
  };
  /** One piece at a point of the view's frame, facing `towards` (the view's frame too) */
  const piece = (
    at: readonly [number, number, number],
    towards: readonly [number, number, number],
    size: number,
    one: PieceSpec,
    spin?: number,
  ) => {
    point.set(...at).applyMatrix4(frame.matrix);
    normal.set(...towards).transformDirection(frame.matrix);
    put(!one.pale, point, normal, size * u, one.picture, one.colour, {
      shape: one.shape,
      spin: spin ?? one.spin,
    });
  };
  /**
   * How many pieces the hero should carry for this code: about `share` of
   * what its dark modules need, and never fewer than `least` (the spare
   * ones tuck away under the beds as it faces you).
   */
  const wanted = (share = 0.62, least = 140) =>
    Math.max(least, Math.round((kit.cells.length + 40) * share));
  return {
    bough,
    box,
    /** The hearts fade as the hero sinks: call from onLight with what is left of it */
    fade(left: number) {
      for (const material of hearts.values()) {
        const f = Math.min(1, Math.max(0, (left - 0.3) / 0.55));
        material.opacity = f * f * (3 - 2 * f);
        material.visible = material.opacity > 0.02;
      }
    },
    frame,
    limb,
    pad,
    piece,
    /** The hearts take the palette's darks, lifted */
    tint(darks: readonly number[], gain = 2.1) {
      for (const [colour, material] of hearts) {
        material.color
          .setHex(darks[colour % darks.length] as number)
          .multiplyScalar(gain);
      }
    },
    v,
    view,
    wanted,
  };
}

export type Garden = ReturnType<typeof createGarden>;

/** What every garden scene's definition shares; `build`, the ground and the sun differ. */
export function gardenScene(
  id: string,
  ground: number,
  build: SceneDefinition["build"],
  o: { bloom?: number; elevation?: number; sky?: number; sun?: number } = {},
): SceneDefinition {
  return {
    id,
    limits: { maxW: 1, maxH: 1 },
    angled: ANGLED,
    sun: {
      azimuth: -50,
      elevation: o.elevation ?? 42,
      color: o.sun ?? 0xff_f2_e0,
      intensity: 2.3,
    },
    hemisphere: {
      sky: o.sky ?? 0xe2_ea_f2,
      bounce: 0xf2_ec_dc,
      intensity: 0.56,
    },
    ground,
    snow: 0,
    hero: {
      ao: { intensity: 0.75, radius: 0.6 },
      environment: 0.5,
      exposure: 1,
      light: {
        sunAngled: 2.3,
        sunFaced: 1.02,
        skyAngled: 0.56,
        skyFaced: 0.36,
      },
      bloom: { strength: o.bloom ?? 0.5, radius: 0.3, threshold: 1.8 },
      snowfall: 0,
    },
    build,
  };
}
