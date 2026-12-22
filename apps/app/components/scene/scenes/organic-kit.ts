import * as THREE from "three";
import type { Effect } from "../effects";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { createRandom } from "../random";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * The organic scenes' shared part (seasons.ts): foliage made of small cards
 * with a painted leaf or blossom spray on each, cut out by its alpha, lit
 * as one soft body; grass blades; bark; paving that carries the code's
 * colour only as it faces you; and the calm things in the air.
 *
 * Seen from straight above such a scene is a plain code: every dark module
 * one flat tile in a natural tone of its family, every light module the
 * cream floor. At an angle the tiles pale to stone and every foliage card
 * rises from its own module to its place in the crown. Nothing is loaded:
 * every picture is painted on a canvas when the scene is built.
 */

/** The floor: warm cream. */
export const CREAM = 0xf7_f1_e3;
/** The lightest a dark module's tile may be (sRGB lightness, two measures). */
export const TILE_MAX = 0.3;
/** The lightest a small fleck on a dark module may be. */
export const FLECK_MAX = 0.38;

const toSrgb = (v: number) =>
  v <= 0.003_130_8 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

/** A colour's lightness as a camera sees it (sRGB, 0 to 1). */
export const lightnessOf = (c: THREE.Color) =>
  0.299 * toSrgb(c.r) + 0.587 * toSrgb(c.g) + 0.114 * toSrgb(c.b);

/** A colour's grey as decoders weigh it (green counts for more). */
const greyOf = (c: THREE.Color) =>
  0.2126 * toSrgb(c.r) + 0.7152 * toSrgb(c.g) + 0.0722 * toSrgb(c.b);

/** The hue kept, deepened until it reads as dark by both measures. */
export function deepen(colour: THREE.Color, max: number): THREE.Color {
  for (
    let i = 0;
    i < 120 && (lightnessOf(colour) > max || greyOf(colour) > max + 0.01);
    i++
  ) {
    colour.multiplyScalar(0.975);
  }
  return colour;
}

export const smoothStep = (from: number, to: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** A steady number from 0 to 1 for a module. */
export const speck = (x: number, y: number, seed: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.545_3;
  return v - Math.floor(v);
};

const grey = (tone: number) => {
  const v = Math.round(Math.min(255, Math.max(0, tone)));
  return `rgb(${v},${v},${v})`;
};

/** A small seeded generator for the painters (the same picture every time). */
const painterRandom = (seed: number) => createRandom(seed * 7919 + 13);

/** How many pictures every foliage atlas holds, side by side. */
export const PICTURES = 4;
const S = 256;

function atlas(
  draw: (
    context: CanvasRenderingContext2D,
    picture: number,
    random: () => number,
  ) => void,
  width = S,
  height = S,
): THREE.CanvasTexture {
  const texture = paintTexture(width * PICTURES, height, (context) => {
    context.clearRect(0, 0, width * PICTURES, height);
    for (let picture = 0; picture < PICTURES; picture++) {
      context.save();
      context.translate(picture * width, 0);
      // Kept inside its own part of the atlas, with a clear margin
      context.beginPath();
      context.rect(3, 3, width - 6, height - 6);
      context.clip();
      draw(context, picture, painterRandom(picture + 1));
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** One open blossom: five rounded petals, lighter at their tips, round a deeper heart. */
function blossom(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  turn: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  // The shade it throws on what lies under it
  context.fillStyle = "rgba(168,150,160,0.34)";
  context.beginPath();
  context.arc(2, 3, radius * 1.02, 0, Math.PI * 2);
  context.fill();
  for (let k = 0; k < 5; k++) {
    context.save();
    context.rotate((k / 5) * Math.PI * 2);
    const petal = context.createLinearGradient(0, 0, 0, -radius);
    petal.addColorStop(0, grey(tone - 30));
    petal.addColorStop(0.45, grey(tone - 8));
    petal.addColorStop(1, grey(tone + 8));
    context.fillStyle = petal;
    context.beginPath();
    context.moveTo(0, -radius * 0.08);
    context.bezierCurveTo(
      -radius * 0.62,
      -radius * 0.3,
      -radius * 0.5,
      -radius * 1.02,
      0,
      -radius * 0.9,
    );
    context.bezierCurveTo(
      radius * 0.5,
      -radius * 1.02,
      radius * 0.62,
      -radius * 0.3,
      0,
      -radius * 0.08,
    );
    context.fill();
    context.restore();
  }
  // The heart: deeper, with a few pale stamens
  const heart = context.createRadialGradient(0, 0, 0, 0, 0, radius * 0.34);
  heart.addColorStop(0, "rgba(236,150,172,0.9)");
  heart.addColorStop(1, "rgba(236,150,172,0)");
  context.fillStyle = heart;
  context.beginPath();
  context.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgb(255,236,190)";
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.6;
    context.beginPath();
    context.arc(
      Math.cos(a) * radius * 0.16,
      Math.sin(a) * radius * 0.16,
      Math.max(1.2, radius * 0.045),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  context.restore();
}

/** A leaf from (x, y) towards `angle`: a lit half, a shaded half, a pale midrib, over its own shade. */
function leaf(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  long: number,
  wide: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = "rgba(40,48,30,0.6)";
  context.beginPath();
  context.moveTo(-2, 2);
  context.quadraticCurveTo(long * 0.42, wide + 6, long + 3, 3);
  context.quadraticCurveTo(long * 0.42, -wide - 2, -2, 2);
  context.fill();
  context.fillStyle = grey(tone - 58);
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, wide, long, 0);
  context.closePath();
  context.fill();
  const lit = context.createLinearGradient(0, 0, long, 0);
  lit.addColorStop(0, grey(tone - 22));
  lit.addColorStop(1, grey(tone + 14));
  context.fillStyle = lit;
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, -wide, long, 0);
  context.closePath();
  context.fill();
  context.strokeStyle = grey(tone + 30);
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(2, 0);
  context.lineTo(long * 0.94, 0);
  context.stroke();
  context.restore();
}

/** A spray of leaves on a twig, from the card's foot up: the pictures differ in how they spread. */
function spray(
  context: CanvasRenderingContext2D,
  random: () => number,
  {
    long,
    pairs,
    splay,
    wide,
  }: { long: number; pairs: number; splay: number; wide: number },
) {
  const gap = 176 / pairs;
  const lean = (random() - 0.5) * 0.3;
  const at = (i: number): [number, number] => [
    128 + Math.sin(lean) * (244 - (236 - i * gap)) + Math.sin(i * 1.3) * 5,
    236 - i * gap,
  ];
  context.strokeStyle = grey(84);
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(...at(0));
  for (let i = 1; i <= pairs; i++) context.lineTo(...at(i));
  context.stroke();
  for (let i = 0; i < pairs; i++) {
    const [x, y] = at(i + 0.35);
    const height = i / Math.max(1, pairs - 1);
    for (const side of [-1, 1]) {
      const reach = long * (1 - 0.3 * height) * (0.82 + random() * 0.32);
      leaf(
        context,
        x,
        y + (random() - 0.5) * 8,
        -Math.PI / 2 + lean + side * (splay + (random() - 0.5) * 0.36),
        reach,
        wide * (0.85 + random() * 0.3),
        172 + height * 52 + random() * 26 + (side < 0 ? 12 : 0),
      );
    }
  }
  const [x, y] = at(pairs);
  leaf(context, x, y + 8, -Math.PI / 2 + lean, long * 0.78, wide, 238);
}

/**
 * Blossom: three pictures of open blossoms crowded on a twig's end (many
 * small, a few large, a loose handful with buds) and one of young leaves.
 */
export function blossomAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    if (picture === 3) {
      spray(context, random, { long: 74, pairs: 4, splay: 0.92, wide: 21 });
      return;
    }
    const count = [13, 6, 9][picture] as number;
    const size = [31, 46, 36][picture] as number;
    const spread = [78, 62, 84][picture] as number;
    // Buds first, under the blossoms
    for (let k = 0; k < 5; k++) {
      const a = random() * Math.PI * 2;
      const d = spread * (0.75 + random() * 0.4);
      context.fillStyle = grey(168 + random() * 30);
      context.beginPath();
      context.ellipse(
        128 + Math.cos(a) * d,
        128 + Math.sin(a) * d,
        7,
        10,
        a,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    // From the rim inwards, so the middle ones lie on top
    const spots: [number, number, number][] = [];
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 * 1.618 + random() * 0.8;
      const d = spread * Math.sqrt((k + 0.6) / count) * (0.86 + random() * 0.2);
      spots.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, d]);
    }
    spots.sort((p, q) => q[2] - p[2]);
    for (const [x, y, d] of spots) {
      blossom(
        context,
        x,
        y,
        size * (0.8 + random() * 0.36),
        random() * Math.PI * 2,
        236 - 26 * (d / spread) + random() * 14,
      );
    }
  });
}

/** Leaves: four sprays (long and narrow, broad, loose, a short fan). */
export function leafAtlas(broad = false): THREE.CanvasTexture {
  const sprays = broad
    ? [
        { long: 78, pairs: 4, splay: 0.94, wide: 34 },
        { long: 88, pairs: 3, splay: 1.08, wide: 40 },
        { long: 72, pairs: 4, splay: 0.8, wide: 31 },
        { long: 92, pairs: 3, splay: 1.2, wide: 38 },
      ]
    : [
        { long: 84, pairs: 5, splay: 0.86, wide: 24 },
        { long: 92, pairs: 4, splay: 1.02, wide: 29 },
        { long: 76, pairs: 5, splay: 0.74, wide: 22 },
        { long: 96, pairs: 3, splay: 1.16, wide: 30 },
      ];
  return atlas((context, picture, random) => {
    spray(context, random, sprays[picture] as (typeof sprays)[number]);
  });
}

/** The shapes a single-leaf card can carry. */
export type LeafShape = "maple" | "oak" | "oval";

/** How a single-leaf card is painted (CSS colours; the card's own tone multiplies them). */
export interface LeafPaint {
  /** Its colour by the stem: the deeper end of its gradient */
  heart: string;
  shape: LeafShape;
  /** Its colour at the lobes' tips: the paler end */
  tip: string;
  /** A few small dots round the heart (a blossom leaf's stamens); none if left out */
  dots?: string;
  /** Its veins, drawn thin over the blade; none if left out */
  vein?: string;
}

/** A leaf's outline in a 256 square, stem at the foot: points round it, and where its tips are. */
function leafOutline(
  shape: LeafShape,
  picture: number,
  random: () => number,
): {
  centre: [number, number];
  points: [number, number][];
  tips: [number, number][];
} {
  const points: [number, number][] = [];
  const tips: [number, number][] = [];
  if (shape === "maple") {
    // Five pointed lobes round a middle a little above the card's centre,
    // the top three long, the two by the stem short; fine teeth on the lobes
    const centre: [number, number] = [128, 136];
    const reach = 112 - picture * 3;
    const lobes = [
      { a: 0, long: 1, wide: 0.74 },
      { a: 0.98 + picture * 0.04, long: 0.92, wide: 0.72 },
      { a: -0.98 - picture * 0.04, long: 0.9, wide: 0.72 },
      { a: 2.02, long: 0.6, wide: 0.6 },
      { a: -2.02, long: 0.58, wide: 0.6 },
    ].map((lobe) => ({
      ...lobe,
      a: lobe.a + (random() - 0.5) * 0.12,
      long: lobe.long * (0.92 + random() * 0.12),
    }));
    for (let k = 0; k < 220; k++) {
      const a = -Math.PI + (k / 220) * Math.PI * 2;
      let lobe = 0;
      for (const { a: at, long, wide } of lobes) {
        let d = Math.abs(a - at);
        d = Math.min(d, Math.PI * 2 - d);
        lobe = Math.max(lobe, long * Math.max(0, 1 - d / wide) ** 0.85);
      }
      // A notch where the stem meets the blade
      const stem = Math.max(0, 1 - (Math.PI - Math.abs(a)) / 0.4);
      const teeth = lobe > 0.25 ? 0.02 * ((k * 0.37) % 1) : 0;
      const r = reach * (0.44 + 0.56 * lobe + teeth) * (1 - 0.6 * stem);
      points.push([centre[0] + Math.sin(a) * r, centre[1] - Math.cos(a) * r]);
    }
    for (const { a, long } of lobes) {
      const r = reach * (0.44 + 0.56 * long);
      tips.push([centre[0] + Math.sin(a) * r, centre[1] - Math.cos(a) * r]);
    }
    return { centre, points, tips };
  }
  // A blade from the stem (y 226) to its tip (y 12): smooth for the oval,
  // in rounded lobes for the oak
  const foot = 226;
  const length = 212;
  const wide = (shape === "oval" ? 74 : 86) * (0.86 + picture * 0.06);
  const lobes = 4 + (picture % 2);
  const lean = (random() - 0.5) * 10;
  const halfWidth = (v: number) => {
    const body = Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.98)) ** 0.85;
    const swell = shape === "oval" ? 1 - 0.25 * v : 1 - 0.15 * v;
    if (shape === "oval") return wide * body * swell;
    const lobe = 0.58 + 0.42 * Math.abs(Math.sin(v * Math.PI * lobes)) ** 0.55;
    return wide * body * swell * lobe;
  };
  const steps = 90;
  for (let k = 0; k <= steps; k++) {
    const v = k / steps;
    points.push([128 + halfWidth(v) + lean * v, foot - v * length]);
  }
  for (let k = steps; k >= 0; k--) {
    const v = k / steps;
    points.push([128 - halfWidth(v) + lean * v, foot - v * length]);
  }
  tips.push([128 + lean, foot - length]);
  if (shape === "oak") {
    for (let k = 0; k < lobes; k++) {
      const v = (k + 0.5) / lobes;
      for (const side of [-1, 1]) {
        tips.push([128 + side * halfWidth(v) + lean * v, foot - v * length]);
      }
    }
  }
  return { centre: [128, foot - length * 0.35], points, tips };
}

/**
 * Single large leaves, one to a card, four pictures: a five-lobed maple, an
 * oak's rounded lobes or a plain oval with its midrib. Each is deeper by
 * its stem and paler to its tips (a soft gradient from `heart` to `tip`),
 * with its stem at the card's foot. Paint the colours you want to see on a
 * lit leaf; the card's own tone (its place in the crown) multiplies them.
 */
export function leafCardAtlas(paint: LeafPaint): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    const { centre, points, tips } = leafOutline(paint.shape, picture, random);
    // The stem, from the card's foot into the blade
    context.strokeStyle = paint.heart;
    context.lineCap = "round";
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(128, 252);
    context.lineTo(centre[0], Math.min(232, centre[1] + 70));
    context.stroke();
    context.beginPath();
    for (const [k, [x, y]] of points.entries()) {
      if (k === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    const fill =
      paint.shape === "maple"
        ? context.createRadialGradient(
            centre[0],
            centre[1] + 28,
            4,
            centre[0],
            centre[1],
            118,
          )
        : context.createLinearGradient(128, 228, 128, 12);
    fill.addColorStop(0, paint.heart);
    fill.addColorStop(paint.shape === "maple" ? 0.18 : 0.2, paint.heart);
    fill.addColorStop(paint.shape === "maple" ? 0.62 : 1, paint.tip);
    fill.addColorStop(1, paint.tip);
    context.fillStyle = fill;
    context.fill();
    context.save();
    context.clip();
    if (paint.shape !== "maple") {
      // One half of the blade a shade deeper, as it folds along its midrib
      context.fillStyle = "rgba(0,0,0,0.07)";
      context.fillRect(0, 0, 128, 256);
    }
    if (paint.vein) {
      context.strokeStyle = paint.vein;
      context.globalAlpha = 0.55;
      context.lineWidth = 2.4;
      const from: [number, number] =
        paint.shape === "maple" ? [centre[0], centre[1] + 30] : [128, 226];
      for (const [x, y] of tips) {
        context.beginPath();
        context.moveTo(...from);
        context.quadraticCurveTo(
          (from[0] + x) / 2 + (random() - 0.5) * 8,
          (from[1] + y) / 2,
          x,
          y,
        );
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    context.restore();
    if (paint.dots) {
      context.fillStyle = paint.dots;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + random() * 0.5;
        const d = 7 + random() * 9;
        context.beginPath();
        context.arc(
          centre[0] + Math.cos(a) * d,
          centre[1] + 14 + Math.sin(a) * d,
          2.6,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  });
}

/**
 * A fir's bough: four sprays of needles, from the card's foot up. A stem
 * with side twigs, each lined with short needles on both sides, the ones
 * nearer the tip lighter.
 */
export function needleAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    context.lineCap = "round";
    const twig = (
      x0: number,
      y0: number,
      angle: number,
      long: number,
      tone: number,
    ) => {
      const steps = Math.max(5, Math.round(long / 7));
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      context.strokeStyle = grey(tone - 70);
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(x0, y0);
      context.lineTo(x0 + dx * long, y0 + dy * long);
      context.stroke();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const x = x0 + dx * long * f;
        const y = y0 + dy * long * f;
        const needle = (13 + random() * 6) * (1 - 0.45 * f);
        for (const side of [-1, 1]) {
          const a = angle + side * (0.62 + random() * 0.3);
          context.strokeStyle = grey(
            tone - 34 + f * 40 + random() * 34 + (side < 0 ? 10 : -6),
          );
          context.lineWidth = 2.9 + random() * 1.1;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + Math.cos(a) * needle, y + Math.sin(a) * needle);
          context.stroke();
        }
      }
    };
    const lean = (random() - 0.5) * 0.24;
    const up = -Math.PI / 2 + lean;
    const twigs = 4 + (picture % 2);
    // Side twigs first, the lowest longest; the stem over them
    for (let k = 0; k < twigs; k++) {
      const f = (k + 0.4) / twigs;
      const x = 128 + Math.cos(up) * 200 * f;
      const y = 244 + Math.sin(up) * 200 * f;
      for (const side of [-1, 1]) {
        twig(
          x,
          y,
          up + side * (0.7 + 0.25 * random() + picture * 0.05),
          (98 - 52 * f) * (0.85 + random() * 0.3),
          176 + f * 30,
        );
      }
    }
    twig(128, 246, up, 226, 206);
  });
}

/** Grass: four tufts of curved blades, deeper at the foot, pale at the tips. */
export function bladeAtlas(): THREE.CanvasTexture {
  return atlas(
    (context, picture, random) => {
      const blades = 7 + picture;
      for (let k = 0; k < blades; k++) {
        const f = (k + 0.5) / blades - 0.5;
        const foot = 64 + f * 46 + (random() - 0.5) * 8;
        const tall = 150 + random() * 96;
        const lean = f * 96 + (random() - 0.5) * 40;
        const wide = 6.5 + random() * 4;
        const shade = context.createLinearGradient(0, 256, 0, 256 - tall);
        const tone = 190 + random() * 50 - (k % 2) * 34;
        shade.addColorStop(0, grey(tone - 96));
        shade.addColorStop(0.55, grey(tone - 20));
        shade.addColorStop(1, grey(tone + 16));
        context.fillStyle = shade;
        context.beginPath();
        context.moveTo(foot - wide, 256);
        context.quadraticCurveTo(
          foot - wide * 0.4 + lean * 0.25,
          256 - tall * 0.6,
          foot + lean,
          256 - tall,
        );
        context.quadraticCurveTo(
          foot + wide * 0.9 + lean * 0.3,
          256 - tall * 0.55,
          foot + wide,
          256,
        );
        context.closePath();
        context.fill();
      }
    },
    128,
    256,
  );
}

/** Snow lying on a bough: four soft clumps of overlapping rounds, shaded under. */
export function snowAtlas(): THREE.CanvasTexture {
  return atlas((context, _picture, random) => {
    const rounds = 5 + Math.floor(random() * 3);
    for (let k = 0; k < rounds; k++) {
      const x = 128 + (random() - 0.5) * 120;
      const y = 132 + (random() - 0.5) * 70;
      const r = 34 + random() * 30;
      const soft = context.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
      soft.addColorStop(0, grey(255));
      soft.addColorStop(0.75, grey(246));
      soft.addColorStop(1, grey(222));
      context.fillStyle = soft;
      context.beginPath();
      context.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/**
 * Bark, painted to repeat up a trunk: `bark` furrowed brown, `cherry`
 * reddish with pale breathing marks and dark ring bands round it, `birch`
 * pale with dark flecks. `rings` lays that many ring bands across one
 * repeat (cherry has three of its own).
 */
export function barkTexture(
  kind: "bark" | "birch" | "cherry",
  rings = kind === "cherry" ? 3 : 0,
): THREE.CanvasTexture {
  const texture = paintTexture(128, 256, (context) => {
    const random = painterRandom(
      kind === "bark" ? 5 : kind === "birch" ? 9 : 7,
    );
    if (kind === "birch") {
      context.fillStyle = "#ece7da";
      context.fillRect(0, 0, 128, 256);
      for (let k = 0; k < 16; k++) {
        context.fillStyle = `rgba(150,146,132,${0.12 + random() * 0.14})`;
        context.fillRect(random() * 128, 0, 2 + random() * 5, 256);
      }
      for (let k = 0; k < 46; k++) {
        const scar = random() < 0.16;
        context.fillStyle = `rgba(44,40,36,${scar ? 0.9 : 0.5 + random() * 0.4})`;
        context.beginPath();
        context.ellipse(
          random() * 128,
          random() * 256,
          scar ? 9 + random() * 7 : 4 + random() * 12,
          scar ? 4 + random() * 3 : 1.2 + random() * 1.4,
          (random() - 0.5) * 0.2,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    } else {
      context.fillStyle = kind === "cherry" ? "#8a5444" : "#7d5b45";
      context.fillRect(0, 0, 128, 256);
      for (let k = 0; k < (kind === "cherry" ? 14 : 34); k++) {
        const x = random() * 128;
        const deep = random() < 0.6;
        context.strokeStyle = deep
          ? `rgba(52,34,24,${0.35 + random() * 0.4})`
          : `rgba(176,140,108,${0.25 + random() * 0.3})`;
        context.lineWidth = deep ? 2 + random() * 4 : 1 + random() * 2;
        context.beginPath();
        let y = -10 + random() * 60;
        context.moveTo(x, y);
        const end = y + 60 + random() * 180;
        let px = x;
        while (y < end) {
          y += 14 + random() * 12;
          px += (random() - 0.5) * 9;
          context.lineTo(px, y);
        }
        context.stroke();
      }
      if (kind === "cherry") {
        // Pale breathing marks across the trunk
        for (let k = 0; k < 40; k++) {
          context.fillStyle = `rgba(196,150,120,${0.35 + random() * 0.35})`;
          context.fillRect(
            random() * 128,
            random() * 256,
            6 + random() * 12,
            1.6,
          );
        }
      }
    }
    for (let k = 0; k < rings; k++) {
      // A band round the trunk: a dark groove with a lit lip over it
      const y = ((k + 0.5) / rings) * 256 + (random() - 0.5) * 18;
      context.fillStyle = "rgba(40,22,16,0.62)";
      context.fillRect(0, y, 128, 4);
      context.fillStyle = "rgba(214,170,140,0.35)";
      context.fillRect(0, y - 3, 128, 2);
    }
  });
  texture.anisotropy = 8;
  return texture;
}

/**
 * A trunk standing on y = 0, `height` tall: tapered, a little bent,
 * flared at its foot, with `rings` slight bulges up it (set the bark's
 * `rings` to match the repeats so the bands sit on them).
 * Example: `new THREE.Mesh(trunkGeometry({ height: 18, radius: 1.1, rings: 9 }), barkMaterial)`.
 */
export function trunkGeometry({
  bend = 0,
  flare = 0.9,
  height,
  radius,
  rings = 0,
}: {
  bend?: number;
  flare?: number;
  height: number;
  radius: number;
  rings?: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(
    1,
    1,
    1,
    14,
    Math.max(12, rings * 4),
    true,
  );
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const a = Math.atan2(position.getZ(i), position.getX(i));
    const ring = rings > 0 ? 0.04 * Math.cos(y * rings * Math.PI * 2) ** 8 : 0;
    const r =
      radius *
      (0.7 + 0.3 * (1 - y)) *
      (1 + flare * Math.exp(-y * 11)) *
      (1 + 0.07 * Math.sin(a * 3 + y * 9) + ring);
    position.setXYZ(
      i,
      Math.cos(a) * r + Math.sin(y * 2.4) * bend,
      y * height,
      Math.sin(a) * r + Math.sin(y * 1.7 + 1) * bend * 0.6,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A tube along a curve, its radius easing from `r0` to `r1`, its end capped round. */
function taperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  r0: number,
  r1: number,
  segments = 12,
  sides = 7,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, p);
    // Thick at the foot, thinning fast, then slowly
    const r = r1 + (r0 - r1) * (1 - u) ** 1.6;
    const n = frames.normals[i] as THREE.Vector3;
    const b = frames.binormals[i] as THREE.Vector3;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      positions.push(
        p.x + r * (Math.cos(a) * n.x + Math.sin(a) * b.x),
        p.y + r * (Math.cos(a) * n.y + Math.sin(a) * b.y),
        p.z + r * (Math.cos(a) * n.z + Math.sin(a) * b.z),
      );
      uvs.push(j / sides, u * 2);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      // Wound so each face looks out of the tube (the light falls on its
      // outside, not through to the far wall's inside)
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // A round tip, so a limb's end never shows as a cut rod
  const tip = positions.length / 3;
  curve.getPointAt(1, p);
  const t = curve.getTangentAt(1);
  positions.push(p.x + t.x * r1, p.y + t.y * r1, p.z + t.z * r1);
  uvs.push(0.5, 2);
  for (let j = 0; j < sides; j++) {
    const a = segments * (sides + 1) + j;
    index.push(a, a + 1, tip);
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
 * A branch from one point to another, as a tree grows one: it leaves its
 * foot steeply, sweeps out in a curve and ends round inside its spray,
 * tapering all the way, with a short fork turned up off its outer half
 * (none when `fork` is 0). Never a straight rod.
 * Example: `limb(new THREE.Vector3(0, 12, 0), new THREE.Vector3(6, 19, 2), 0.6, 0.18, bark)`.
 */
export function limb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  r0: number,
  r1: number,
  material: THREE.Material,
  fork = 0.45,
): THREE.Mesh {
  const rise = Math.max(0.5, to.y - from.y);
  const out = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
  // Steep from its foot, then out over its last half
  const curve = new THREE.CubicBezierCurve3(
    from.clone(),
    from
      .clone()
      .addScaledVector(out, 0.12)
      .add(new THREE.Vector3(0, rise * 0.55, 0)),
    from
      .clone()
      .lerp(to, 0.62)
      .add(new THREE.Vector3(0, rise * 0.22, 0)),
    to.clone(),
  );
  const mesh = new THREE.Mesh(taperedTube(curve, r0, r1), material);
  if (fork > 0) {
    // A fork off its outer half, rising and turned to one side of the limb
    const at = curve.getPointAt(0.58);
    const side = new THREE.Vector3(-out.z, 0, out.x).normalize();
    const length = from.distanceTo(to) * fork;
    const end = at
      .clone()
      .addScaledVector(out.clone().normalize(), length * 0.45)
      .addScaledVector(side, length * 0.55)
      .add(new THREE.Vector3(0, length * 0.65, 0));
    const twig = new THREE.QuadraticBezierCurve3(
      at,
      at
        .clone()
        .lerp(end, 0.5)
        .add(new THREE.Vector3(0, length * 0.15, 0)),
      end,
    );
    const branch = new THREE.Mesh(
      taperedTube(twig, r1 + (r0 - r1) * 0.35, r1 * 0.6, 6, 6),
      material,
    );
    branch.castShadow = true;
    mesh.add(branch);
  }
  mesh.castShadow = true;
  return mesh;
}

/**
 * Leaves lying flat on the paving round a trunk, `count` of them, mostly
 * near it and thinning out to `reach`: the picture is the first of a leaf
 * card atlas (`leafCardAtlas`), so they match the crown. `gone(g)` thins
 * them to nothing (0 all there, 1 none), as a scene faces you; they lie
 * over light modules too, so they must be gone at the top view.
 */
export function fallenLeaves({
  atlas,
  colours,
  count,
  rand,
  reach,
  size,
}: {
  atlas: THREE.Texture;
  colours: readonly number[];
  count: number;
  rand: () => number;
  /** How far out from the trunk they lie, in modules */
  reach: number;
  /** Their size in modules */
  size: number;
}): { gone: (g: number) => void; mesh: THREE.InstancedMesh } {
  const map = atlas.clone();
  map.repeat.set(1 / PICTURES, 1);
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    alphaTest: 0.3,
    map,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
    Math.max(1, count),
  );
  mesh.count = count;
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const d = reach * (0.1 + 0.9 * rand() ** 1.4);
    const s = size * (0.75 + rand() * 0.4);
    euler.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, 0, "YXZ");
    matrix.compose(
      new THREE.Vector3(
        Math.cos(a) * d,
        0.05 + (i % 9) * 0.004,
        Math.sin(a) * d,
      ),
      q.setFromEuler(euler),
      new THREE.Vector3(s, 1, s),
    );
    mesh.setMatrixAt(i, matrix);
    colour
      .setHex(colours[Math.floor(rand() * colours.length)] as number)
      .multiplyScalar(0.92 + 0.12 * rand());
    mesh.setColorAt(i, colour);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    gone(g) {
      mesh.visible = g < 0.99;
      material.alphaTest = 0.3 + 0.72 * g;
    },
    mesh,
  };
}

/** What the foliage shaders read, set by the scene each turn and frame. */
export interface FoliageState {
  /** How far the cards' soft normals replace their own (0 as it faces you) */
  uPuff: { value: number };
  /** 0 with reduced motion or facing you */
  uSway: { value: number };
  /** 0 at an angle: the painted card. 1 facing you: a plain square in its tile's tone */
  uTidy: { value: number };
  uTime: { value: number };
  /** The tint a blade's tip takes (the season's), and how much of it */
  uTip: { value: THREE.Color };
  uTipMix: { value: number };
}

export const foliageState = (): FoliageState => ({
  uPuff: { value: 1 },
  uSway: { value: 0 },
  uTidy: { value: 0 },
  uTime: { value: 0 },
  uTip: { value: new THREE.Color(0xff_ff_ff) },
  uTipMix: { value: 0 },
});

/**
 * A foliage material and its shadow-casting twin. Each card shows one
 * picture of the atlas (`aVar.x`), sways a little (`aVar.y` is its phase),
 * is lit by its soft normal (`aPuff`: out from the crown's heart) so that
 * thousands of flat cards shade as one body, and eases to a plain square in
 * its tile's own tone (`aTile`) as the scene faces you. A `blade` sways
 * from its foot and keeps its picture.
 */
export function foliageMaterial(
  map: THREE.Texture,
  state: FoliageState,
  kind: "blade" | "card",
  puff = 0.82,
): { depth: THREE.MeshDepthMaterial; material: THREE.MeshStandardMaterial } {
  const sway =
    kind === "card"
      ? `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 0.9 + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23);
	float flutter = sin(uTime * 2.3 + swayPhase + position.x * 3.0);
	transformed.x += (gust * 0.075 + flutter * 0.028) * uSway;
	transformed.y += gust * 0.03 * uSway;
	transformed.z += flutter * 0.1 * (uv.y - 0.3) * uSway;`
      : `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 1.1 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29);
	float flutter = sin(uTime * 2.7 + swayPhase);
	transformed.x += (gust * 0.2 + flutter * 0.06) * uv.y * uv.y * uSway;`;
  const vertex = (shader: { uniforms: object; vertexShader: string }) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aTile;\nattribute vec3 aPuff;\nattribute vec2 aVar;\nuniform float uTime;\nuniform float uSway;\nuniform float uPuff;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv.x = (vMapUv.x + aVar.x) / ${PICTURES.toFixed(1)};\n#endif`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>${sway}\n\tvTile = aTile;`,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * aPuff), ${puff.toFixed(3)} * uPuff));`,
      );
  };
  const cut =
    kind === "card"
      ? "mix(texel.a, 1.0, uTidy)"
      : // A blade keeps its outline: it sinks into the floor instead
        "texel.a";
  const material = new THREE.MeshStandardMaterial({
    alphaTest: 0.42,
    map,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTidy;\nuniform vec3 uTip;\nuniform float uTipMix;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <map_fragment>",
        // The picture, its colour freed of the dark fringe a cut-out's edge filters in
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tvec3 painted = texel.rgb / max(texel.a, 0.04);\n\tdiffuseColor *= vec4(mix(painted, vec3(1.0), uTidy), ${cut});\n#endif`,
      )
      .replace(
        "#include <color_fragment>",
        kind === "blade"
          ? "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uTip, uTipMix * smoothstep(0.42, 0.95, vMapUv.y));\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);"
          : "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        // Lit the same from both sides: the soft normal is the crown's, not the card's
        THREE.ShaderChunk.normal_fragment_begin.replace(
          "gl_FrontFacing ? 1.0 : - 1.0",
          "1.0",
        ),
      );
  };
  material.customProgramCacheKey = () => `organic-foliage-${kind}-${puff}`;
  const depth = new THREE.MeshDepthMaterial({
    alphaTest: 0.42,
    depthPacking: THREE.RGBADepthPacking,
    map,
  });
  depth.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTidy;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tdiffuseColor.a *= ${cut};\n#endif`,
      );
  };
  depth.customProgramCacheKey = () => `organic-foliage-depth-${kind}`;
  return { depth, material };
}

/** One foliage card: where it stands in the crown, and the module it belongs to. */
export interface CardPose {
  /** Its module's middle */
  home: readonly [number, number];
  /** Out from the crown's heart: what it is lit by */
  normal: THREE.Vector3;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  size: number;
  /** Its module's tile tone (linear), which it becomes as the scene faces you */
  tile: THREE.Color;
  /** Its own colour at an angle (linear) */
  tone: THREE.Color;
  variant: number;
}

/** The furthest a card stands sideways from its own module's middle, in modules. */
export const CARD_REACH = 1.4;

const FLAT = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  -Math.PI / 2,
);

/**
 * A crown's cards as one instanced mesh. `turn(k)` moves every card between
 * its place in the crown (0) and lying flat over its own module as a square
 * the module's size (1), along a straight line, so it is never further
 * sideways from its module than where it started.
 */
export class Foliage {
  readonly mesh: THREE.InstancedMesh;
  private readonly from: Float32Array;
  private readonly matrix = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly q0 = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly to: Float32Array;
  constructor(
    readonly poses: readonly CardPose[],
    material: THREE.Material,
    depth: THREE.Material,
    random: () => number,
  ) {
    const count = poses.length;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(count * 3);
    const puff = new Float32Array(count * 3);
    const variant = new Float32Array(count * 2);
    this.from = new Float32Array(count * 8);
    this.to = new Float32Array(count * 3);
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    this.mesh.count = count;
    for (const [i, pose] of poses.entries()) {
      // Never far sideways from its own module, wherever the crown put it
      const dx = pose.position.x - pose.home[0];
      const dz = pose.position.z - pose.home[1];
      const away = Math.hypot(dx, dz);
      if (away > CARD_REACH) {
        pose.position.x = pose.home[0] + (dx / away) * CARD_REACH;
        pose.position.z = pose.home[1] + (dz / away) * CARD_REACH;
      }
      tile.set([pose.tile.r, pose.tile.g, pose.tile.b], i * 3);
      puff.set([pose.normal.x, pose.normal.y, pose.normal.z], i * 3);
      variant.set([pose.variant, random()], i * 2);
      this.from.set(
        [
          pose.position.x,
          pose.position.y,
          pose.position.z,
          pose.quaternion.x,
          pose.quaternion.y,
          pose.quaternion.z,
          pose.quaternion.w,
          pose.size,
        ],
        i * 8,
      );
      // Flat over its module, a hair above the tile, no two at one height
      this.to.set(
        [pose.home[0], 0.03 + (i % 16) * 0.0004, pose.home[1]],
        i * 3,
      );
      this.mesh.setColorAt(i, pose.tone);
    }
    geometry.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 3));
    geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(puff, 3));
    geometry.setAttribute(
      "aVar",
      new THREE.InstancedBufferAttribute(variant, 2),
    );
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.keep = true;
    this.turn(0);
  }
  /** Each card's matrix at `k` (0 in the crown, 1 flat over its module). */
  turn(k: number) {
    const { from, to } = this;
    for (let i = 0; i < this.poses.length; i++) {
      const a = i * 8;
      const b = i * 3;
      this.p.set(
        (from[a] as number) + ((to[b] as number) - (from[a] as number)) * k,
        (from[a + 1] as number) +
          ((to[b + 1] as number) - (from[a + 1] as number)) * k,
        (from[a + 2] as number) +
          ((to[b + 2] as number) - (from[a + 2] as number)) * k,
      );
      this.q0.set(
        from[a + 3] as number,
        from[a + 4] as number,
        from[a + 5] as number,
        from[a + 6] as number,
      );
      this.q.copy(this.q0).slerp(FLAT, k);
      const size = (from[a + 7] as number) + (1 - (from[a + 7] as number)) * k;
      this.s.set(size, size, 1);
      this.matrix.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Where card `i` is at `k`, for checks. */
  at(i: number, k: number, out: THREE.Vector3): THREE.Vector3 {
    const a = i * 8;
    const b = i * 3;
    return out.set(
      (this.from[a] as number) +
        ((this.to[b] as number) - (this.from[a] as number)) * k,
      (this.from[a + 1] as number) +
        ((this.to[b + 1] as number) - (this.from[a + 1] as number)) * k,
      (this.from[a + 2] as number) +
        ((this.to[b + 2] as number) - (this.from[a + 2] as number)) * k,
    );
  }
}

/** A card's turn in the crown: its face along `normal`, its foot-to-tip along `up` as near as may be. */
export function facing(
  normal: THREE.Vector3,
  up: THREE.Vector3,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const z = normal.clone().normalize();
  const x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** One module of the code, as an organic scene sees it (positions in modules from the code's middle; z towards the viewer's side of the rows). */
export interface Module {
  cx: number;
  cz: number;
  dark: boolean;
  /** How near the code's edge: 0 in the middle, 1 on the outermost ring */
  edge: number;
  /** In a finder eye or its separator */
  eye: boolean;
  /** In a finder eye's dark 3 by 3 middle */
  eyeCore: boolean;
  /** Part of a finder, timing or alignment pattern */
  fixed: boolean;
  /** Its place in `cells`: `y * size + x` */
  index: number;
  /** Distance from the code's middle, in modules */
  r: number;
  x: number;
  y: number;
}

/** Every module of a code, with lookups the organic builders share. */
export interface ModuleGrid {
  /** The module at a column and row, if there is one */
  at: (x: number, y: number) => Module | undefined;
  cells: readonly Module[];
  darks: readonly Module[];
  /** The three finder eyes' top-left modules */
  eyes: readonly { x: number; y: number }[];
  half: number;
  /** The dark module nearest a point on the floor, no further than `reach` modules (and that `accept` allows), or null */
  nearestDark: (
    x: number,
    z: number,
    reach: number,
    accept?: (cell: Module) => boolean,
  ) => Module | null;
  size: number;
}

/** The code's modules for the organic builders: `moduleGrid(dark)`. */
export function moduleGrid(dark: readonly (readonly boolean[])[]): ModuleGrid {
  const size = dark.length;
  const half = size / 2;
  const fixed = functionMask(dark);
  const eyes = finderOrigins(size);
  const cells: Module[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = x + 0.5 - half;
      const cz = y + 0.5 - half;
      const eye = eyes.find(
        (o) => x >= o.x - 1 && x < o.x + 8 && y >= o.y - 1 && y < o.y + 8,
      );
      cells.push({
        cx,
        cz,
        dark: dark[y]?.[x] === true,
        edge: Math.max(Math.abs(cx), Math.abs(cz)) / (half - 0.5),
        eye: eye !== undefined,
        eyeCore:
          eye !== undefined &&
          x >= eye.x + 2 &&
          x < eye.x + 5 &&
          y >= eye.y + 2 &&
          y < eye.y + 5,
        fixed: fixed[y]?.[x] === true,
        index: y * size + x,
        r: Math.hypot(cx, cz),
        x,
        y,
      });
    }
  }
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size ? cells[y * size + x] : undefined;
  return {
    at,
    cells,
    darks: cells.filter((cell) => cell.dark),
    eyes,
    half,
    nearestDark(x, z, reach, accept) {
      const span = Math.ceil(reach) + 1;
      const mx = Math.floor(x + half);
      const my = Math.floor(z + half);
      let best: Module | null = null;
      let bestAway = reach;
      for (let y = my - span; y <= my + span; y++) {
        for (let k = mx - span; k <= mx + span; k++) {
          const cell = at(k, y);
          if (!cell?.dark || (accept && !accept(cell))) continue;
          const away = Math.hypot(cell.cx - x, cell.cz - z);
          if (away <= bestAway) {
            best = cell;
            bestAway = away;
          }
        }
      }
      return best;
    },
    size,
  };
}

/** One spray of a broadleaf crown: a broad, flattish pad of leaves, lit on top and shaded under. */
export interface Spray {
  /** How far its underside drops below its middle, in modules */
  down: number;
  /** Its outline: the radius at evenly spaced angles round it, as a share of `rx` and `rz` (smooth between) */
  lobes: readonly number[];
  /** Half its width along its own x and z (before `turn`), in modules */
  rx: number;
  rz: number;
  /** Turned this far round the vertical, radians */
  turn: number;
  /** How far its top rises over its middle, in modules */
  up: number;
  x: number;
  y: number;
  z: number;
}

/** Where a point of the floor lies under a spray: `q` 0 at its middle, 1 on its outline; (`ox`, `oz`) outwards. */
export function sprayAt(
  spray: Spray,
  x: number,
  z: number,
): { lobe: number; ox: number; oz: number; q: number } {
  const c = Math.cos(spray.turn);
  const s = Math.sin(spray.turn);
  const dx = x - spray.x;
  const dz = z - spray.z;
  const lx = (dx * c + dz * s) / spray.rx;
  const lz = (-dx * s + dz * c) / spray.rz;
  const phi = Math.atan2(lz, lx);
  const n = spray.lobes.length;
  const f = ((((phi / (Math.PI * 2)) * n) % n) + n) % n;
  const i = Math.floor(f);
  const w = (1 - Math.cos((f - i) * Math.PI)) / 2;
  const lobe =
    (spray.lobes[i] as number) * (1 - w) +
    (spray.lobes[(i + 1) % n] as number) * w;
  const away = Math.hypot(dx, dz) || 1;
  return { lobe, ox: dx / away, oz: dz / away, q: Math.hypot(lx, lz) / lobe };
}

/** How deep a point lies inside a spray: 1 at its heart, 0 on its skin, below 0 outside. */
export function sprayDepth(spray: Spray, p: THREE.Vector3): number {
  const { q } = sprayAt(spray, p.x, p.z);
  const v = (p.y - spray.y) / (p.y >= spray.y ? spray.up : spray.down);
  return 1 - Math.hypot(q, v);
}

/** True where any of the sprays is overhead: the crown's footprint on the code. */
export const underCrown = (sprays: readonly Spray[], x: number, z: number) =>
  sprays.some((spray) => sprayAt(spray, x, z).q < 1);

/** The shape of a broadleaf crown, for `crownSprays`. */
export interface CrownLayout {
  /** The long axis's direction on the floor, radians from +x towards +z. Put it along the view's left to right and the crown reads wide */
  axis?: number;
  /** The height of the crown's underside and of its top, in modules */
  base: number;
  /**
   * A large see-through window on the view's left (the long axis' far
   * end): the low spray under it reaches out and drops a little, the
   * sprays beside it in the tiers above are taken out or drawn up and in
   * (0 none, 1 widest; default 0.6)
   */
  open?: number;
  /** The crown's half width along its long axis and across it, in modules */
  reach: readonly [number, number];
  /** How many tiers of sprays, 3 to 5 (default 4) */
  tiers?: number;
  top: number;
}

/** How far an angle is from another, 0 to pi. */
const angleFrom = (a: number, b: number) => {
  const d = (((a - b) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
};

/**
 * A broadleaf crown as broad, flattish sprays at uneven heights and
 * spreads: a wide ring low down, smaller ones set in and higher, two or
 * three at the top, each spray's height drawn across half a tier either
 * way so no tier reads as a layer of cake. On the view's left a large
 * see-through window (`open`) between a low spray reaching out under it
 * and the sprays above. Wider than tall, with gaps between the sprays.
 * Feed it to `sprayCrown`.
 * Example: `crownSprays({ base: 15, top: 32, reach: [14, 12], axis: -Math.PI / 4 }, rand)`.
 */
export function crownSprays(layout: CrownLayout, rand: () => number): Spray[] {
  const tiers = Math.min(5, Math.max(3, Math.round(layout.tiers ?? 4)));
  const counts = { 3: [6, 4, 2], 4: [6, 4, 3, 2], 5: [6, 5, 4, 3, 2] }[
    tiers as 3 | 4 | 5
  ];
  const [along, across] = layout.reach;
  const axis = layout.axis ?? 0;
  const open = Math.min(1, Math.max(0, layout.open ?? 0.6));
  const ca = Math.cos(axis);
  const sa = Math.sin(axis);
  const sprays: (Spray & { f: number })[] = [];
  const turn0 = rand() * Math.PI * 2;
  const step = 1 / (tiers - 1);
  // The window looks out along the long axis' far end (the view's left)
  const window = Math.PI;
  for (let tier = 0; tier < tiers; tier++) {
    const f = tier * step;
    const count = counts[tier] as number;
    // Out from the middle, and how big, as shares of the reach
    const out = 0.58 * (1 - f) ** 0.8;
    const big = (tier === 0 ? 0.5 : 0.45) - 0.08 * f;
    for (let i = 0; i < count; i++) {
      const a =
        tier === 0
          ? (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.4
          : turn0 +
            tier * 0.9 +
            ((i + 0.5) / count) * Math.PI * 2 +
            (rand() - 0.5) * (2.4 / count);
      // Each its own height, spread and size: tiers run into each other
      let rise = (rand() - 0.5) * step * (tier === 0 ? 0.45 : 0.95);
      const spread = 0.74 + 0.5 * rand();
      let grow = 0.78 + 0.44 * rand();
      const near = angleFrom(a, window);
      // How far out, as a share of the reach (the window's frame sets its own)
      let reachOut = out * spread;
      if (open > 0 && tier === 0 && near < 0.55) {
        // The low spray under the window reaches out and drops a little
        reachOut = out * (1.05 + 0.2 * open);
        rise = -step * 0.3 * open;
        grow = Math.max(grow, 0.92);
      } else if (open > 0 && tier === 1 && near < 0.45 + 0.8 * open) {
        // The window itself: nothing at its height on that side
        continue;
      } else if (open > 0 && tier === 2 && near < 0.6) {
        // Over the window a spray reaches out as far as its middle and
        // rises, so the window is framed above and below with sky between
        reachOut = 0.3 + 0.16 * open;
        rise = Math.abs(rise) + step * 0.3 * open;
        grow = Math.max(grow, 0.95);
      }
      const lx = Math.cos(a) * reachOut * along;
      const lz = Math.sin(a) * reachOut * across;
      const rx = big * along * grow * (0.85 + 0.3 * rand());
      const rz = big * across * grow * (0.85 + 0.3 * rand());
      const size = Math.max(rx, rz);
      sprays.push({
        down: size * (0.13 + 0.05 * rand()),
        f: f + rise,
        lobes: Array.from({ length: 7 }, () => 0.78 + 0.36 * rand()),
        rx,
        rz,
        turn: axis,
        up: size * (0.3 + 0.16 * f + 0.08 * rand()),
        x: lx * ca - lz * sa,
        y: 0,
        z: lx * sa + lz * ca,
      });
    }
  }
  // Heights: the lowest spray's underside at the base, the highest's top at
  // the top, every spray at its own share between
  const lowF = Math.min(...sprays.map((s) => s.f));
  const highF = Math.max(...sprays.map((s) => s.f));
  const lows = sprays.filter((s) => s.f - lowF < step * 0.5);
  const highs = sprays.filter((s) => highF - s.f < step * 0.5);
  const from = layout.base + Math.max(...lows.map((s) => s.down));
  const to = layout.top - Math.max(...highs.map((s) => s.up));
  return sprays.map(({ f, ...spray }) => ({
    ...spray,
    y: from + ((to - from) * (f - lowF)) / Math.max(1e-6, highF - lowF),
  }));
}

/** Tones for a crown of leaf cards. */
export interface CrownTones {
  /** Lit leaves, from the lightest */
  lit: readonly number[];
  /** How far the tones scatter across the light (0.2: calm, 0.6: mottled; default 0.35) */
  mix?: number;
  /** The undersides and the shade inside: the crown's colour in shadow, not grey */
  shade: number;
}

/** Towards a calm day's sun at an angle (azimuth -50, elevation 40, as the organic scenes light it). */
export const ORGANIC_SUN = new THREE.Vector3(-0.587, 0.643, 0.492);
/** High overhead, a little to the sun's side: the light a crown's sprays shade each other from. */
const OVERHEAD = new THREE.Vector3(-0.28, 0.92, 0.26).normalize();

/**
 * The leaf cards of a broadleaf crown made of sprays: on each spray's top
 * many large single leaves (lit, pale), round its rim more, and under its
 * rim a few in the shade colour. Every card belongs to the dark module
 * nearest it (no further than `reach`, 1.3 modules by default; a place
 * with none near is left open), so it can come down onto that module.
 * `leaf` is the cards' size in modules (about 1.35 on a 29-module code;
 * grow it with the code so the crown keeps its look). `tileOf` is a
 * module's tone as the code faces you.
 */
export function sprayCrown({
  density = 5.5,
  grid,
  leaf,
  rand,
  reach = 1.3,
  shadowFrom = OVERHEAD,
  sprays,
  sun = ORGANIC_SUN,
  tileOf,
  tones,
  view,
}: {
  /** Leaves to a leaf's area of spray top (5.5: full, with gaps between the sprays) */
  density?: number;
  grid: ModuleGrid;
  leaf: number;
  rand: () => number;
  reach?: number;
  /** Where the light that the sprays shade each other from comes from (high overhead by default) */
  shadowFrom?: THREE.Vector3;
  sprays: readonly Spray[];
  /** The scene's sun: the side of the crown towards it is lighter */
  sun?: THREE.Vector3;
  tileOf: (cell: Module) => THREE.Color;
  tones: CrownTones;
  /** Towards the angled view's camera: leaves turn a little towards it, so they read full rather than edge-on */
  view?: THREE.Vector3;
}): CardPose[] {
  const poses: CardPose[] = [];
  const low = Math.min(...sprays.map((s) => s.y - s.down));
  const high = Math.max(...sprays.map((s) => s.y + s.up));
  const heart = new THREE.Vector3(0, low + (high - low) * 0.4, 0);
  const shade = new THREE.Color(tones.shade);
  const mix = tones.mix ?? 0.35;
  const p = new THREE.Vector3();
  const ray = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const area = leaf * leaf * 0.55;
  for (const [index, spray] of sprays.entries()) {
    const c = Math.cos(spray.turn);
    const s = Math.sin(spray.turn);
    const meanLobe =
      spray.lobes.reduce((sum, lobe) => sum + lobe * lobe, 0) /
      spray.lobes.length;
    const count = Math.round(
      (density * Math.PI * spray.rx * spray.rz * meanLobe) / area,
    );
    for (let j = 0; j < count; j++) {
      const phi = rand() * Math.PI * 2;
      const q0 = Math.sqrt(rand()) * 0.97;
      // Its point on the floor (the lobe found from where it lands)
      const ux = Math.cos(phi);
      const uz = Math.sin(phi);
      let lx = ux * spray.rx * q0;
      let lz = uz * spray.rz * q0;
      let x = spray.x + lx * c - lz * s;
      let z = spray.z + lx * s + lz * c;
      const lobe = sprayAt(spray, x, z).lobe;
      lx *= lobe;
      lz *= lobe;
      x = spray.x + lx * c - lz * s;
      z = spray.z + lx * s + lz * c;
      const q = q0;
      const rim = Math.sqrt(Math.max(0, 1 - q * q));
      // On top; near the rim some round its edge, some under it
      const roll = rand();
      const kind =
        q > 0.55 && roll < 0.28 * q
          ? "under"
          : q > 0.7 && roll < 0.55
            ? "rim"
            : "top";
      const y =
        kind === "top"
          ? spray.y + spray.up * rim ** 0.85
          : kind === "under"
            ? spray.y - spray.down * rim
            : spray.y + (rand() * 1.1 - 0.45) * spray.up * Math.max(0.35, rim);
      p.set(x, y, z);
      if (
        sprays.some((other, k) => k !== index && sprayDepth(other, p) > 0.16)
      ) {
        continue;
      }
      const home = grid.nearestDark(x, z, reach);
      if (!home) continue;
      // Out of the spray's skin (an ellipsoid's gradient)
      const a = spray.rx * lobe;
      const b = kind === "under" ? spray.down : spray.up;
      const d = spray.rz * lobe;
      const gx = lx / (a * a);
      const gz = lz / (d * d);
      normal
        .set(gx * c - gz * s, (y - spray.y) / (b * b), gx * s + gz * c)
        .normalize();
      const soft = normal
        .clone()
        .multiplyScalar(0.6)
        .addScaledVector(p.clone().sub(heart).normalize(), 0.4)
        .normalize();
      const outward = new THREE.Vector3(ux * c - uz * s, 0, ux * s + uz * c);
      if (q < 0.25) outward.set(rand() - 0.5, 0, rand() - 0.5).normalize();
      // Its face: out of the skin, tipped every way a little; its tip outwards and a little down
      const face = normal
        .clone()
        .add(
          new THREE.Vector3(
            rand() - 0.5,
            rand() - 0.5,
            rand() - 0.5,
          ).multiplyScalar(0.6),
        );
      if (view) face.addScaledVector(view, 0.45);
      face.normalize();
      const tip = outward
        .clone()
        .multiplyScalar(0.9)
        .add(
          new THREE.Vector3(
            (rand() - 0.5) * 0.9,
            kind === "under" ? -0.5 : -0.2 + (rand() - 0.5) * 0.6,
            (rand() - 0.5) * 0.9,
          ),
        );
      const light = 0.5 + 0.5 * soft.dot(sun);
      const tall = (y - low) / Math.max(1e-3, high - low);
      // In another spray's shadow: a few steps towards the sun meet it
      let shadowed = 0;
      for (let step = 1.2; step < 14; step += 1.1) {
        ray.copy(p).addScaledVector(shadowFrom, step);
        if (
          sprays.some(
            (other, k) => k !== index && sprayDepth(other, ray) > 0.08,
          )
        ) {
          shadowed = 1;
          break;
        }
      }
      const tone = new THREE.Color();
      if (kind === "under") {
        tone.copy(shade).multiplyScalar(0.82 + 0.16 * rand());
      } else {
        const place = Math.min(
          0.999,
          Math.max(
            0,
            1.05 - light * 0.95 - tall * 0.3 + (rand() - 0.5) * mix * 2,
          ),
        );
        tone.setHex(tones.lit[Math.floor(place * tones.lit.length)] as number);
        // Deeper towards the rim's lower edge and on the side away from the sun
        const shadeBy =
          (kind === "rim" ? 0.5 + 0.3 * rand() : 0.15 * (1 - rim)) +
          0.5 * Math.max(0, 0.5 - light) +
          0.85 * shadowed;
        tone.lerp(shade, Math.min(0.92, shadeBy));
      }
      poses.push({
        home: [home.cx, home.cz],
        normal: soft,
        position: p
          .clone()
          .addScaledVector(normal, (rand() - 0.35) * 0.3 * leaf),
        quaternion: facing(face, tip),
        size: leaf * (kind === "under" ? 0.8 : 0.82 + 0.36 * rand()),
        tile: tileOf(home).clone(),
        tone,
        variant: Math.floor(rand() * PICTURES),
      });
    }
  }
  return poses;
}

/** A tiered cone (a fir): how high its skin is over each radius, tier by tier. */
export interface ConeShape {
  /** Its tip's height */
  apex: number;
  /** Its lowest skirt's height at its rim */
  base: number;
  /** Its skirt's radius */
  reach: number;
  /** The skin over radius `r`: its height `y`, how far across its tier (`u`, 0 by the tier above, 1 at its rim) and that tier's `drop` */
  skin: (r: number) => { drop: number; u: number; y: number };
  tiers: number;
}

/**
 * A fir's shape: `tiers` skirts from `base` at the rim up to `apex`, each a
 * little flatter than the cone and its rim standing out over the next one
 * by `step` of a tier's height, so the tiers read.
 * Example: `coneShape({ apex: 30, base: 4, reach: 14, tiers: 6 })`.
 */
export function coneShape({
  apex,
  base,
  reach,
  step = 0.62,
  tiers,
}: {
  apex: number;
  base: number;
  reach: number;
  step?: number;
  tiers: number;
}): ConeShape {
  const cone = (f: number) =>
    base + (apex - base) * (1 - Math.min(1, f)) ** 1.12;
  return {
    apex,
    base,
    reach,
    skin(r) {
      const f = Math.min(0.999, r / reach);
      const tier = Math.floor(f * tiers);
      const u = f * tiers - tier;
      const top = cone(tier / tiers);
      const drop = top - cone((tier + 1) / tiers);
      return { drop, u, y: top - drop * 0.06 - u * drop * (1 - step) };
    },
    tiers,
  };
}

/**
 * A fir's boughs: every dark module under the cone (`canopy`) sends
 * `sprays` needle cards up to the tier over it, drooping outwards low down
 * and standing up near the tip, the ones tucked under a tier deeper. Some
 * upper sprays carry a card of lying snow (`snowShare`; give those cards
 * `snowAtlas`). `leaf` is the cards' size in modules.
 */
export function coneCrown({
  canopy,
  grid,
  leaf,
  rand,
  shape,
  snowShare = 0,
  sprays = 5.5,
  tileOf,
  tones,
}: {
  canopy: (cell: Module) => boolean;
  grid: ModuleGrid;
  leaf: number;
  rand: () => number;
  shape: ConeShape;
  snowShare?: number;
  /** Cards to a module, on average */
  sprays?: number;
  tileOf: (cell: Module) => THREE.Color;
  /** The boughs' tones (picked at random, then lit by their place) */
  tones: readonly number[];
}): { boughs: CardPose[]; snow: CardPose[] } {
  const boughs: CardPose[] = [];
  const snow: CardPose[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const radial = new THREE.Vector3();
  for (const cell of grid.darks) {
    if (!canopy(cell)) continue;
    const count = Math.floor(sprays) + (rand() < sprays % 1 ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.9;
      const x = cell.cx + Math.cos(a) * d;
      const z = cell.cz + Math.sin(a) * d;
      const r = Math.hypot(x, z);
      const { drop, u, y } = shape.skin(r);
      if (r < 0.01) radial.set(1, 0, 0);
      else radial.set(x / r, 0, z / r);
      // Near the tip the sprays stand up; lower down they droop outwards
      const f = r / shape.reach;
      const droop =
        f < 0.14 ? -1.1 + f * 4 : 0.28 + 0.45 * u + (rand() - 0.5) * 0.3;
      const tip = radial
        .clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(up, -Math.sin(droop));
      const face = up
        .clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(radial, Math.sin(droop))
        .add(
          new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.5),
        )
        .normalize();
      const under = j > 0 ? rand() * drop * 0.6 : 0;
      const tone = new THREE.Color(
        tones[Math.floor(rand() * tones.length)] as number,
      );
      // Lighter out at a tier's rim, deep in the shade just under the tier above
      tone.multiplyScalar(
        (0.62 + 0.38 * (1 - f)) *
          (j > 0 ? 0.56 + 0.2 * rand() : 0.92 + 0.2 * rand()) *
          (0.62 + 0.38 * u),
      );
      const position = new THREE.Vector3(
        x,
        y - under + (rand() - 0.5) * 0.3,
        z,
      );
      boughs.push({
        home: [cell.cx, cell.cz],
        normal: radial.clone().multiplyScalar(0.7).addScaledVector(up, 0.72),
        position,
        quaternion: facing(face, tip),
        size: leaf * (0.85 + rand() * 0.45) * (0.66 + 0.5 * f),
        tile: tileOf(cell).clone(),
        tone,
        variant: Math.floor(rand() * PICTURES),
      });
      if (j === 0 && rand() < snowShare) {
        snow.push({
          home: [cell.cx, cell.cz],
          normal: up.clone().multiplyScalar(0.9).addScaledVector(radial, 0.3),
          position: position.clone().addScaledVector(up, 0.22),
          quaternion: facing(
            up.clone().addScaledVector(radial, 0.35 + 0.6 * Math.sin(droop)),
            tip,
          ),
          size: leaf * (0.33 + rand() * 0.24),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(0xf2_f6_fb).multiplyScalar(0.9 + 0.1 * rand()),
          variant: Math.floor(rand() * PICTURES),
        });
      }
    }
  }
  return { boughs, snow };
}

/**
 * The paving: one flat square per dark module, exactly over it. Its
 * instance colour is the module's tone as the code faces you; `uStone`
 * (1 at an angle) pales it to one of two close stone tones.
 */
export function pavingMaterial(stone: {
  uStone: { value: number };
  uStoneA: { value: THREE.Color };
  uStoneB: { value: THREE.Color };
}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stone);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aStone;\nvarying float vStone;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvStone = aStone;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uStone;\nuniform vec3 uStoneA;\nuniform vec3 uStoneB;\nvarying float vStone;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, mix(uStoneA, uStoneB, vStone), uStone);",
      );
  };
  material.customProgramCacheKey = () => "organic-paving";
  return material;
}

type Shape =
  | "dot"
  | "flake"
  | "glow"
  | "leaf"
  | "petal"
  | "seed"
  | "soft"
  | "streak";

function sprite(shape: Shape): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.clearRect(0, 0, 64, 64);
    context.fillStyle = "#fff";
    context.strokeStyle = "#fff";
    if (shape === "glow" || shape === "soft") {
      // A light's bright heart in a wide soft halo, or a flake out of focus
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 31);
      if (shape === "glow") {
        soft.addColorStop(0, "rgba(255,255,255,1)");
        soft.addColorStop(0.16, "rgba(255,255,255,0.95)");
        soft.addColorStop(0.3, "rgba(255,255,255,0.34)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      } else {
        soft.addColorStop(0, "rgba(255,255,255,0.7)");
        soft.addColorStop(0.55, "rgba(255,255,255,0.5)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      }
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "dot" || shape === "flake") {
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 30);
      soft.addColorStop(0, "rgba(255,255,255,1)");
      soft.addColorStop(
        shape === "flake" ? 0.5 : 0.25,
        "rgba(255,255,255,0.9)",
      );
      soft.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "streak") {
      const fade = context.createLinearGradient(0, 4, 0, 60);
      fade.addColorStop(0, "rgba(255,255,255,0)");
      fade.addColorStop(0.6, "rgba(255,255,255,0.9)");
      fade.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = fade;
      context.fillRect(31, 4, 2.2, 56);
    } else if (shape === "seed") {
      context.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.3;
        context.beginPath();
        context.moveTo(32, 44);
        context.lineTo(32 + Math.cos(a) * 26, 44 + Math.sin(a) * 30);
        context.stroke();
      }
      context.beginPath();
      context.ellipse(32, 50, 2.6, 6, 0, 0, Math.PI * 2);
      context.fill();
    } else if (shape === "petal") {
      context.beginPath();
      context.moveTo(32, 58);
      context.bezierCurveTo(8, 42, 12, 10, 32, 8);
      context.bezierCurveTo(52, 10, 56, 42, 32, 58);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(32, 4);
      context.quadraticCurveTo(58, 30, 32, 60);
      context.quadraticCurveTo(6, 30, 32, 4);
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** An effect the scene can switch off (another season's), whatever the stage fades it to. */
export interface Ambience extends Effect {
  setActive: (active: boolean) => void;
}

/**
 * Calm, sparse things in the air in a box `width` wide and `height` tall
 * over the tile: petals, leaves or seeds that drift down and tumble, snow,
 * or thin rain. Sizes in modules. One draw call; only the time changes.
 */
export function createDrift({
  blink = 0,
  bottom = 0,
  colours,
  count,
  fall,
  front = false,
  height,
  opacity = 0.9,
  seed = 41,
  shape,
  size,
  spin = 1,
  sway,
  width,
}: {
  /** How much each one blinks on and off on its own time (fireflies: 1) */
  blink?: number;
  bottom?: number;
  colours: readonly number[];
  count: number;
  /** Slowest and fastest fall, modules a second */
  fall: readonly [number, number];
  /** Drawn over everything, as if close to the eye */
  front?: boolean;
  height: number;
  opacity?: number;
  seed?: number;
  shape: Shape;
  size: number;
  /** How fast each one tumbles (0: it keeps upright, as rain does) */
  spin?: number;
  sway: number;
  width: number;
}): Ambience {
  const rand = createRandom(seed);
  const seeds = new Float32Array(count * 4);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    seeds.set(
      [(rand() - 0.5) * width, rand() * height, (rand() - 0.5) * width, rand()],
      i * 4,
    );
    colour.setHex(colours[Math.floor(rand() * colours.length)] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthTest: !front,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uBlink: { value: blink },
      uBottom: { value: bottom },
      uFall: { value: new THREE.Vector2(fall[0], fall[1]) },
      uHeight: { value: height },
      uMap: { value: sprite(shape) },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uSpin: { value: spin },
      uStrength: { value: opacity },
      uSway: { value: sway },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute vec3 tint;
      uniform float uTime, uHeight, uBottom, uSize, uScale, uSway, uSpin, uBlink;
      uniform vec2 uFall;
      varying float vBlink;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        float speed = mix(uFall.x, uFall.y, seed.w);
        float y = mod(seed.y - uTime * speed, uHeight);
        vec3 p = vec3(
          seed.x + sin(uTime * 0.45 + seed.w * 40.0) * uSway,
          uBottom + y,
          seed.z + cos(uTime * 0.33 + seed.w * 23.0) * uSway
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        gl_PointSize = uSize * (0.7 + seed.w * 0.5) * projectionMatrix[1][1] * perspective * uScale;
        vFade = smoothstep(0.0, 0.1, y / uHeight) * (1.0 - smoothstep(0.82, 1.0, y / uHeight));
        vSpin = uSpin * (uTime * (0.5 + seed.w) + seed.w * 6.28);
        float on = 0.5 + 0.5 * sin(uTime * (0.9 + seed.w * 1.4) + seed.w * 50.0);
        vBlink = mix(1.0, on * on * on, uBlink);
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity, uStrength;
      varying float vBlink;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float s = sin(vSpin), k = cos(vSpin);
        vec2 r = vec2(k * c.x - s * c.y, s * c.x + k * c.y) + 0.5;
        float a = texture2D(uMap, r).a * uOpacity * uStrength * vFade * vBlink;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint, a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  if (front) points.renderOrder = 6;
  return ambience(points, material);
}

/**
 * Small warm lights at fixed places (a tree's), each glowing and dimming
 * softly on its own time. `move(k)` lets the scene carry them down with
 * the crown.
 */
export function createTwinkle(
  places: readonly THREE.Vector3[],
  colours: readonly number[],
  size: number,
  halo: boolean | "soft" = false,
): Ambience & { move: (at: (i: number, out: THREE.Vector3) => void) => void } {
  const rand = createRandom(53);
  const count = places.length;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (const [i, place] of places.entries()) {
    positions.set([place.x, place.y, place.z], i * 3);
    seeds[i] = rand();
    colour.setHex(colours[i % colours.length] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: {
      uMap: {
        value: sprite(halo === "soft" ? "soft" : halo ? "glow" : "dot"),
      },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float seed;
      attribute vec3 tint;
      uniform float uTime, uSize, uScale;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // Pulled a little towards the eye, so a bough just in front does not hide it
        gl_Position.z -= 0.0015 * gl_Position.w;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        vGlow = 0.62 + 0.38 * sin(uTime * (1.1 + seed * 1.3) + seed * 40.0);
        gl_PointSize = uSize * (0.8 + 0.3 * vGlow) * projectionMatrix[1][1] * perspective * uScale;
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vGlow;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.35 * a), a);
      }
    `,
  });
  const out = new THREE.Vector3();
  return {
    ...ambience(new THREE.Points(geometry, material), material),
    move(at) {
      for (let i = 0; i < count; i++) {
        at(i, out);
        position.setXYZ(i, out.x, out.y, out.z);
      }
      position.needsUpdate = true;
    },
  };
}

function ambience(
  object: THREE.Points,
  material: THREE.ShaderMaterial,
): Ambience {
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  let active = true;
  let shown = 1;
  const apply = () => {
    object.visible = active && shown > 0.01;
  };
  return {
    object,
    setActive(next) {
      active = next;
      apply();
    },
    setOpacity(opacity) {
      shown = opacity;
      (material.uniforms.uOpacity as { value: number }).value = opacity;
      apply();
    },
    update(time) {
      (material.uniforms.uTime as { value: number }).value = time;
    },
  };
}

/**
 * A knitted band for a base's edge: cream, a solid stripe along each side
 * in `a`, and between them a row of bold filled diamonds in `a` and `b` by
 * turns, each with a cream stitch at its heart and small `b` stitches
 * between. It repeats along its length (one repeat twice as long as the
 * band is wide).
 */
export function knitTexture(a: string, b: string): THREE.CanvasTexture {
  const texture = paintTexture(128, 64, (context) => {
    context.fillStyle = "#f7f1e3";
    context.fillRect(0, 0, 128, 64);
    // Stitches: squares on a 4 px grid, as knitting draws a pattern
    const stitch = (x: number, y: number, colour: string) => {
      context.fillStyle = colour;
      context.fillRect(x * 4 + 0.4, y * 4 + 0.4, 3.2, 3.2);
    };
    for (let x = 0; x < 32; x++) {
      for (const y of [1, 2, 13, 14]) stitch(x, y, a);
    }
    for (let half = 0; half < 2; half++) {
      const x0 = half * 16 + 8;
      const colour = half === 0 ? a : b;
      for (let dy = -4; dy <= 4; dy++) {
        const wide = 4 - Math.abs(dy);
        for (let dx = -wide; dx <= wide; dx++) {
          stitch(x0 + dx, 8 + dy, dx === 0 && dy === 0 ? "#f7f1e3" : colour);
        }
      }
      // Small stitches in the other colour between the diamonds
      const other = half === 0 ? b : a;
      stitch(x0 + 8, 5, other);
      stitch(x0 + 8, 11, other);
      stitch(x0 + 7, 8, other);
      stitch(x0 + 9, 8, other);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

// ---------------------------------------------------------------------------
// Scene parts: what a scene puts round its crown, and how it all turns.
// A scene is a look (colours), a crown (`sprayCrown` or `coneCrown`) and
// these parts; seasons.ts is one, and the organic scene guide walks
// through making another.
// ---------------------------------------------------------------------------

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const pickOne = <T>(list: readonly T[], rand: () => number) =>
  list[Math.floor(rand() * list.length)] as T;

/** The angled view every organic scene shares: from the code's front corner, 30 degrees up, long lens. */
export const ORGANIC_VIEW = {
  fov: 22,
  pitch: 30,
  targetY: 0,
  yaw: 45,
  zoom: 1,
} as const satisfies SceneDefinition["angled"];

/** Calm daylight: a warm sun from the back left, a pale sky, a cream floor; no stage snow. */
export const ORGANIC_LIGHT = {
  ground: 0xf7_f4_ee,
  hemisphere: { bounce: 0xff_f4_e8, intensity: 0.6, sky: 0xdc_e6_f6 },
  snow: 0,
  sun: { azimuth: -50, color: 0xff_f0_e0, elevation: 40, intensity: 2.2 },
} as const satisfies Pick<
  SceneDefinition,
  "ground" | "hemisphere" | "snow" | "sun"
>;

/**
 * The turn every organic scene shares: calm light, no bloom, a small spin
 * and a strong soft blur at the turn's middle (none with reduced motion),
 * one second for the whole turn.
 */
export const ORGANIC_HERO = {
  bloom: { radius: 0.2, strength: 0, threshold: 9 },
  calm: true,
  environment: 0.5,
  exposure: 1,
  light: { skyAngled: 0.6, skyFaced: 0.36, sunAngled: 2.2, sunFaced: 1.02 },
  snowfall: 0,
  spin: 13,
  turnBlur: 16,
  turnSeconds: 1,
} as const satisfies NonNullable<SceneDefinition["hero"]>;

/**
 * The same turn seen from the code's far side (types.ts `hero.back`): the
 * camera behind the finder eye opposite the free corner, so all three eyes
 * show in front of the subject; the turn spins 135 degrees under its blur
 * to face you upright. Use `organicSide(true)` for what faces the camera.
 */
export const ORGANIC_BACK_HERO = {
  ...ORGANIC_HERO,
  back: true,
} as const satisfies NonNullable<SceneDefinition["hero"]>;

/** Which way an organic scene's angled view looks, for parts that face the camera or take the sun's side. */
export interface OrganicSide {
  /** The floor's angle (radians from +x towards +z) of the view's nearest corner */
  front: number;
  /** Towards the sun at an angle (the stage turns it with a far-side view) */
  sun: THREE.Vector3;
  /** Towards the camera at an angle (yaw 45 or 225, pitch 30) */
  toward: THREE.Vector3;
  /** A turn round the vertical that faces a flat thing (a star) to the camera */
  yaw: number;
}

/** The view's side: `organicSide(false)` from the free corner (yaw 45), `true` from the far side (`ORGANIC_BACK_HERO`). */
export function organicSide(back: boolean): OrganicSide {
  const k = back ? -1 : 1;
  return {
    front: back ? (-3 * Math.PI) / 4 : Math.PI / 4,
    sun: new THREE.Vector3(ORGANIC_SUN.x * k, ORGANIC_SUN.y, ORGANIC_SUN.z * k),
    toward: new THREE.Vector3(0.612 * k, 0.5, 0.612 * k),
    yaw: ((ORGANIC_VIEW.yaw + (back ? 180 : 0)) * Math.PI) / 180,
  };
}

/** Where each part of an organic scene is at a turn `t` (0 angled, 1 faced). */
export interface TurnCurves {
  /** How far the cards have come down onto their modules (0 standing, 1 flat) */
  k: number;
  /** The cards' soft rounded light (1 at an angle, 0 faced: flat tiles) */
  puff: number;
  /** The shade under the crown (1 full, 0 gone) */
  shade: number;
  /** The paving's stone (1 at an angle, 0 faced: the code's tones) */
  stone: number;
  /** How much the cards sway in the wind (0 throughout with reduced motion) */
  sway: number;
  /** How far the cards have taken their module's tone (0 own colour, 1 the tile's) */
  tidy: number;
}

/** The turn's curves; with reduced motion nothing sways. */
export function turnCurves(t: number, motion: boolean): TurnCurves {
  return {
    k: smoothStep(0.04, 0.9, t),
    puff: 1 - smoothStep(0.3, 0.9, t),
    shade: 1 - smoothStep(0.1, 0.6, t),
    stone: 1 - smoothStep(0.45, 0.97, t),
    sway: motion ? 1 - smoothStep(0.1, 0.7, t) : 0,
    tidy: smoothStep(0.5, 0.94, t),
  };
}

/** Hands the turn's curves to the foliage shaders. */
export function setFoliageTurn(state: FoliageState, curves: TurnCurves) {
  state.uTidy.value = curves.tidy;
  state.uPuff.value = curves.puff;
  state.uSway.value = curves.sway;
}

/** What the stage reads to frame a hero scene; set on the build's group. */
export function frameHero(
  group: THREE.Group,
  {
    footprint,
    half,
    tallest,
    tile,
  }: {
    /** The base's half width at a turn (the slab widens as it faces you) */
    footprint: (t: number) => number;
    half: number;
    /** The highest point of the tallest subject (its star, its crown) */
    tallest: number;
    tile: number;
  },
) {
  // The slab about two fifths of a wide stage, the top near its top fifth
  const roomy = half * 1.62;
  group.userData.framePoints = [
    new THREE.Vector3(0, tallest * 1.24, 0),
    new THREE.Vector3(0, -half * 0.5, 0),
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(
      ([sx, sz]) =>
        new THREE.Vector3((sx as number) * roomy, 0, (sz as number) * roomy),
    ),
  ];
  group.userData.radius = Math.max(tile * Math.SQRT2, tallest * 1.1);
  group.userData.faceRadius = tile;
  group.userData.footprint = footprint;
}

// ---- The base: a stone slab, the dark bed and the paving

/** A slab's faces (+x, −x, top, bottom, +z, −z): the lit and shaded sides of a pale warm stone. */
export const SLAB_SIDES = [
  0xd9_cf_c8,
  0xc6_ba_b2,
  CREAM,
  0xb4_a8_a0,
  0xcf_c4_bc,
  0xbd_b1_a9,
] as const;

/** The paving's stone, as `pavingMaterial` reads it. */
export interface PavingStone {
  uStone: { value: number };
  uStoneA: { value: THREE.Color };
  uStoneB: { value: THREE.Color };
}

/** A scene's base, from `organicBase`. */
export interface OrganicBase {
  /** The dark bed under the paving's hairlines: the ground's deep tone faced, stone at an angle */
  bed: THREE.MeshStandardMaterial;
  /** Add these to the build's group */
  objects: readonly THREE.Object3D[];
  /** Colours the code (each dark module's tone as it faces you), the two stone tones and the bed */
  paint: (
    look: { bed: number; stone: readonly [number, number] },
    toneOf: (cell: Module) => THREE.Color,
  ) => void;
  paving: THREE.InstancedMesh;
  /** The slab (the stage keeps it whole): what is added to it widens with it */
  slab: THREE.Group;
  stone: PavingStone;
  /** At a turn: the paving's stone, the bed's tone and the slab's width (`margin` modules past the code at an angle) */
  turn: (t: number, curves: TurnCurves, margin: number) => void;
  /** The slab's half width at a turn, as a share of the tile's */
  widthAt: (t: number, margin: number) => number;
}

/**
 * A stone slab with lit and shaded sides and a darker foot, a cream top
 * the size of the faced tile, the dark bed under the dark modules and the
 * paving over them. At an angle the slab is only `margin` modules wider
 * than the code and the paving is stone; as it faces you it widens into
 * the quiet zone and the paving takes the code's tones.
 */
export function organicBase({
  deep = 1.5,
  grid,
  sides = SLAB_SIDES,
  tile,
}: {
  /** How thick the slab is, in modules */
  deep?: number;
  grid: ModuleGrid;
  /** The slab's six faces' colours (`SLAB_SIDES`) */
  sides?: readonly number[];
  /** The faced tile's half width: the code's half, its quiet zone and a margin */
  tile: number;
}): OrganicBase {
  const { darks, half } = grid;
  const slab = new THREE.Group();
  slab.userData.keep = true;
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(tile * 2, tile * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.94 }),
  );
  top.position.y = 0.001;
  top.receiveShadow = true;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(tile * 2, deep, tile * 2),
    sides.map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    ),
  );
  body.position.y = -deep / 2 - 0.002;
  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(tile * 2 + 0.03, deep * 0.42, tile * 2 + 0.03),
    new THREE.MeshStandardMaterial({ color: 0xb2_a6_9f, roughness: 0.9 }),
  );
  foot.position.y = -deep * 0.79 - 0.002;
  for (const side of [body, foot]) {
    side.userData.offCode = true;
    side.userData.upright = true;
  }
  slab.add(top, body, foot);

  const bed = new THREE.MeshStandardMaterial({ roughness: 1 });
  const positions: number[] = [];
  for (const p of darks) {
    const x0 = p.cx - 0.5;
    const z0 = p.cz - 0.5;
    positions.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1);
    positions.push(x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
  }
  const bedGeometry = new THREE.BufferGeometry();
  bedGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  bedGeometry.computeVertexNormals();
  const mask = new THREE.Mesh(bedGeometry, bed);
  mask.position.y = 0.004;

  const stone: PavingStone = {
    uStone: { value: 1 },
    uStoneA: { value: new THREE.Color() },
    uStoneB: { value: new THREE.Color() },
  };
  const paving = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    pavingMaterial(stone),
    darks.length,
  );
  const stones = new Float32Array(darks.length);
  const flat = new THREE.Matrix4();
  // A hair inside its module all round (the dark bed fills the hairline)
  const lay = new THREE.Matrix4()
    .makeTranslation(0, 0, 0.499)
    .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))
    .multiply(new THREE.Matrix4().makeScale(0.998, 0.998, 1));
  for (const [i, p] of darks.entries()) {
    flat.makeTranslation(p.cx, 0.02, p.cz).multiply(lay);
    paving.setMatrixAt(i, flat);
    stones[i] = speck(p.x, p.y, 11) < 0.5 ? 0 : 1;
  }
  paving.geometry.setAttribute(
    "aStone",
    new THREE.InstancedBufferAttribute(stones, 1),
  );
  paving.receiveShadow = true;
  paving.frustumCulled = false;
  paving.userData.keep = true;
  paving.userData.decor = true;
  paving.userData.cardRole = "dark";

  const bedTone = new THREE.Color();
  const widthAt = (t: number, margin: number) => {
    const from = (half + margin) / tile;
    return from + (1 - from) * smoothStep(0.2, 0.86, t);
  };
  return {
    bed,
    objects: [slab, mask, paving],
    paint(look, toneOf) {
      for (const [i, cell] of darks.entries()) {
        paving.setColorAt(i, toneOf(cell));
      }
      if (paving.instanceColor) paving.instanceColor.needsUpdate = true;
      stone.uStoneA.value.setHex(look.stone[0]);
      stone.uStoneB.value.setHex(look.stone[1]);
      deepen(bedTone.setHex(look.bed), TILE_MAX - 0.04);
    },
    paving,
    slab,
    stone,
    turn(t, curves, margin) {
      stone.uStone.value = curves.stone;
      bed.color.copy(bedTone).lerp(stone.uStoneA.value, curves.stone);
      const wide = widthAt(t, margin);
      slab.scale.set(wide, 1, wide);
    },
    widthAt,
  };
}

/** A look's tile families: the tones of the dark modules under the subject, out on the ground, and in the eyes. */
export interface TileFamilies {
  canopy: readonly number[];
  eye: number;
  ground: readonly number[];
}

/** A dark module's tone as the code faces you: one of its family's close tones, held dark (`TILE_MAX`). */
export function tileTone(
  families: TileFamilies,
  cell: Module,
  canopy: boolean,
  seed: number,
  out: THREE.Color,
): THREE.Color {
  if (cell.eye) {
    return deepen(out.setHex(families.eye), TILE_MAX - 0.08).multiplyScalar(
      0.9 + 0.1 * speck(cell.x, cell.y, seed),
    );
  }
  const family = canopy ? families.canopy : families.ground;
  const tone = family[
    Math.floor(speck(cell.x, cell.y, seed + 3) * family.length)
  ] as number;
  return deepen(out.setHex(tone), TILE_MAX).multiplyScalar(
    0.88 + 0.12 * speck(cell.x, cell.y, seed + 7),
  );
}

/**
 * A soft round shade on the paving under a crown, `reach` modules out,
 * set a little towards the sun's far side. `set(shown)` fades it (the
 * turn's `shade` curve).
 */
export function shadeDisc({
  colour = 0x3a_30_28,
  opacity = 0.22,
  reach,
}: {
  colour?: number;
  opacity?: number;
  reach: number;
}): { mesh: THREE.Mesh; set: (shown: number) => void } {
  const map = paintTexture(128, 128, (context) => {
    const soft = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,255,255,1)");
    soft.addColorStop(0.45, "rgba(255,255,255,0.62)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = soft;
    context.fillRect(0, 0, 128, 128);
  });
  const material = new THREE.MeshBasicMaterial({
    color: colour,
    depthWrite: false,
    map,
    opacity,
    transparent: true,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
  );
  mesh.position.set(reach * 0.1, 0.06, -reach * 0.08);
  mesh.scale.setScalar(reach * 2.3);
  mesh.renderOrder = 1;
  mesh.userData.keep = true;
  return {
    mesh,
    set(shown) {
      material.opacity = opacity * shown;
      mesh.visible = material.opacity > 0.005;
    },
  };
}

// ---- Grass and flowers

/**
 * A grass hedge: tufts of `each` blades on the dark modules it is given,
 * thick on the code's outer ring and in the finder eyes (tallest in their
 * middles), thinner inside (`inner` of the modules there). Blades come
 * from `bladeAtlas` through `foliageMaterial(…, "blade")`. Null when there
 * is no grass (no colours).
 */
export function grassHedge({
  blades,
  cells,
  colours,
  each = 5,
  grow,
  inner = 0.34,
  rand,
  skip,
}: {
  blades: ReturnType<typeof foliageMaterial>;
  /** The modules it may stand on (dark ones: it must fold onto them) */
  cells: readonly Module[];
  colours: readonly number[];
  each?: number;
  /** How large against a 29-module code (`(size / 29) ** 0.42`) */
  grow: number;
  inner?: number;
  rand: () => number;
  /** Modules to leave bare (under the crown) */
  skip?: (cell: Module) => boolean;
}): THREE.InstancedMesh | null {
  if (colours.length === 0) return null;
  const spots: { cell: Module; tall: number }[] = [];
  for (const cell of cells) {
    if (skip?.(cell)) continue;
    const border = smoothStep(0.8, 0.93, cell.edge);
    const share = cell.eye ? 1 : inner + (1 - inner) * border;
    if (rand() > share) continue;
    spots.push({
      cell,
      tall: cell.eyeCore ? 3.4 : cell.eye ? 2.7 : 1.7 + 1.5 * border,
    });
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    blades.material,
    Math.max(1, spots.length * each),
  );
  mesh.count = spots.length * each;
  const puff = new Float32Array(mesh.count * 3);
  const variant = new Float32Array(mesh.count * 2);
  const tileTones = new Float32Array(mesh.count * 3);
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const colour = new THREE.Color();
  for (const [s, { cell, tall }] of spots.entries()) {
    const turn = rand() * Math.PI;
    for (let j = 0; j < each; j++) {
      const i = s * each + j;
      const high = tall * grow * (0.7 + rand() * 0.6);
      euler.set(
        (rand() - 0.5) * 0.5,
        turn + (j / each) * Math.PI + (rand() - 0.5) * 0.5,
        0,
        "YXZ",
      );
      matrix.compose(
        new THREE.Vector3(
          cell.cx + (rand() - 0.5) * 0.7,
          0.02,
          cell.cz + (rand() - 0.5) * 0.7,
        ),
        q.setFromEuler(euler),
        new THREE.Vector3(high * 0.62, high, 1),
      );
      mesh.setMatrixAt(i, matrix);
      puff.set([0, 1, 0], i * 3);
      variant.set([Math.floor(rand() * PICTURES), rand()], i * 2);
      colour
        .setHex(pickOne(colours, rand))
        .multiplyScalar(0.86 + 0.24 * rand());
      mesh.setColorAt(i, colour);
    }
  }
  mesh.geometry.setAttribute(
    "aPuff",
    new THREE.InstancedBufferAttribute(puff, 3),
  );
  mesh.geometry.setAttribute(
    "aVar",
    new THREE.InstancedBufferAttribute(variant, 2),
  );
  mesh.geometry.setAttribute(
    "aTile",
    new THREE.InstancedBufferAttribute(tileTones, 3),
  );
  mesh.customDepthMaterial = blades.depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Small flowers standing in the grass, as cards (draw them with
 * `blossomAtlas`): many in the finder eyes' middles, a few along the
 * edges, very few inside. Each stands over its own dark module.
 */
export function grassFlowers({
  cells,
  colours,
  grow,
  rand,
  skip,
  tileOf,
}: {
  cells: readonly Module[];
  colours: readonly number[];
  grow: number;
  rand: () => number;
  skip?: (cell: Module) => boolean;
  tileOf: (cell: Module) => THREE.Color;
}): CardPose[] {
  const blooms: CardPose[] = [];
  for (const cell of cells) {
    if (skip?.(cell)) continue;
    const share = cell.eyeCore ? 0.62 : cell.edge > 0.8 ? 0.14 : 0.03;
    if (rand() > share) continue;
    const tall = grow * (cell.eyeCore ? 2.2 : 1.3) * (0.8 + 0.4 * rand());
    blooms.push({
      home: [cell.cx, cell.cz],
      normal: UP_AXIS.clone(),
      position: new THREE.Vector3(
        cell.cx + (rand() - 0.5) * 0.5,
        tall,
        cell.cz + (rand() - 0.5) * 0.5,
      ),
      quaternion: facing(
        new THREE.Vector3(rand() - 0.2, 1.1, rand() + 0.3),
        new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5),
      ),
      size: grow * (1.25 + 0.5 * rand()),
      tile: tileOf(cell).clone(),
      tone: new THREE.Color(pickOne(colours, rand)),
      variant: 1,
    });
  }
  return blooms;
}

// ---- The accent marks: part of the code's picture from above

/** A mark's shape: a small blossom, a leaf, a round the size of a module, or a small dot. */
export type MarkKind = "blossom" | "dot" | "leaf" | "round";

/** A flat mark inside a module's square, lying on the floor. */
export function markGeometry(kind: MarkKind): THREE.BufferGeometry {
  if (kind === "round" || kind === "dot") {
    return new THREE.CircleGeometry(kind === "round" ? 0.43 : 0.2, 20).rotateX(
      -Math.PI / 2,
    );
  }
  const shape = new THREE.Shape();
  if (kind === "leaf") {
    shape.moveTo(0, -0.42);
    shape.quadraticCurveTo(0.36, -0.05, 0, 0.42);
    shape.quadraticCurveTo(-0.36, -0.05, 0, -0.42);
  } else {
    for (let k = 0; k <= 50; k++) {
      const a = (k / 50) * Math.PI * 2;
      const r = 0.27 + 0.14 * Math.abs(Math.cos(a * 2.5));
      if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  return new THREE.ShapeGeometry(shape, 6).rotateX(-Math.PI / 2);
}

/** One accent mark as placed: its module, its colour's place in the list, its shape. */
export interface PlacedMark {
  cell: Module;
  colour: number;
  kind: MarkKind;
}

/**
 * Brighter marks on a few dark modules (no more than `accentCells`
 * allows: about 5 % of the data modules, never on a finder, timing or
 * alignment pattern), in `colours` held at `FLECK_MAX` so they still read
 * dark. `where` picks the modules (under the crown), `share` thins them,
 * `kind(i)` gives each its shape. A dot always takes the second colour.
 */
export function accentMarks({
  colours,
  dark,
  grid,
  into,
  kind,
  rand,
  share,
  where,
}: {
  colours: readonly number[];
  dark: readonly (readonly boolean[])[];
  grid: ModuleGrid;
  into: THREE.Group;
  kind: (i: number) => MarkKind;
  rand: () => number;
  share: number;
  where: (cell: Module) => boolean;
}): { materials: THREE.MeshStandardMaterial[]; placed: PlacedMark[] } {
  const taken = accentCells(dark, rand, (x, y) => {
    const cell = grid.at(x, y);
    return cell?.dark === true && where(cell) && rand() < share;
  });
  const materials = colours.map((hex) => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    deepen(material.color.setHex(hex), FLECK_MAX);
    material.userData.own = material.color.clone();
    return material;
  });
  const geometries = new Map<MarkKind, THREE.BufferGeometry>();
  const placed: PlacedMark[] = [];
  for (const [i, at] of taken.entries()) {
    const cell = grid.at(at.x, at.y) as Module;
    const shape = kind(i);
    let geometry = geometries.get(shape);
    if (!geometry) {
      geometry = markGeometry(shape);
      geometries.set(shape, geometry);
    }
    const colour = shape === "dot" ? 1 : i % materials.length;
    const mesh = new THREE.Mesh(
      geometry,
      materials[colour % materials.length] as THREE.Material,
    );
    mesh.position.set(cell.cx, 0.045, cell.cz);
    mesh.rotation.y = rand() * Math.PI * 2;
    mesh.receiveShadow = true;
    mesh.userData.accent = true;
    mesh.userData.cell = [cell.cx - 0.5, cell.cz - 0.5];
    into.add(mesh);
    placed.push({ cell, colour, kind: shape });
  }
  return { materials, placed };
}

/** The accent marks at an angle: towards `toward` (pale, like fallen petals) by `at` (the turn's `stone`), their own colour at 0. */
export function paleMarks(
  materials: readonly THREE.MeshStandardMaterial[],
  toward: THREE.Color,
  at: number,
) {
  for (const material of materials) {
    material.color.copy(material.userData.own as THREE.Color).lerp(toward, at);
  }
}

// ---- Wood for a spray crown

/**
 * A broadleaf tree's wood under a `crownSprays` crown: a ringed, flared
 * trunk to a third of the way into the crown and a thick limb into each
 * spray lower than `limbGap` under the crown's top (the top sprays rest on
 * the others). `rings` is ring bands per bark repeat (5 modules of
 * height): cherry 3, plain bark 0 to 2, birch 0.
 */
export function crownWood({
  bark = "bark",
  colour,
  limbGap,
  radius,
  rand,
  rings,
  sprays,
}: {
  bark?: "bark" | "birch" | "cherry";
  colour: number;
  limbGap: number;
  radius: number;
  rand: () => number;
  rings?: number;
  sprays: readonly Spray[];
}): {
  group: THREE.Group;
  height: number;
  material: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const bands = rings ?? (bark === "cherry" ? 3 : 0);
  const texture = barkTexture(bark, bands);
  const crownFoot = Math.min(...sprays.map((s) => s.y - s.down));
  const top = Math.max(...sprays.map((s) => s.y + s.up));
  const height = crownFoot + (top - crownFoot) * 0.3;
  const repeats = Math.max(1, Math.round(height / 5));
  texture.repeat.set(2, repeats);
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    map: texture,
    roughness: 0.9,
  });
  const trunk = new THREE.Mesh(
    trunkGeometry({
      bend: radius * 0.35,
      height,
      radius,
      rings: repeats * bands,
    }),
    material,
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);
  for (const spray of sprays.filter((s) => s.y < top - limbGap)) {
    group.add(
      limb(
        new THREE.Vector3(0, crownFoot * (0.82 + 0.1 * rand()), 0),
        new THREE.Vector3(spray.x * 0.78, spray.y, spray.z * 0.78),
        radius * 0.55,
        radius * 0.2,
        material,
      ),
    );
  }
  return { group, height, material };
}

// ---- The air

/** What drifts in the air at an angle. */
export type AirKind =
  | "fireflies"
  | "leaves"
  | "none"
  | "petals"
  | "rain"
  | "seeds"
  | "snow";

/** The box the air drifts in, in modules. */
export interface AirBox {
  bottom: number;
  height: number;
  width: number;
}

/** The air's box for a scene: across the whole stage (not just the slab), from under the slab to well over the top. */
export const airBox = (half: number, tallest: number): AirBox => ({
  bottom: -half * 1.4,
  height: tallest * 1.5 + half * 1.4,
  width: half * 9,
});

/** Each kind's colours when a scene gives none. */
export const AIR_COLOURS = {
  fireflies: [0xf4_e4_6a, 0xd6_f0_6e, 0xff_d2_5a],
  leaves: [0xf0_8a_1c, 0xe2_5a_1a, 0xf6_b8_2c, 0xc8_3a_1c],
  petals: [0xf8_c0_d4, 0xff_e0_ea, 0xf0_9c_ba],
  rain: [0x7e_92_a8, 0x94_a6_ba],
  seeds: [0xff_ff_ff, 0xf6_f2_e0],
  snow: [0xff_ff_ff, 0xd4_e2_ee, 0xc2_d6_e6],
} as const satisfies Record<Exclude<AirKind, "none">, readonly number[]>;

/**
 * Ready-made air, as many as suit a code of `size` modules (a long link
 * has more): petals tumbling down, dandelion seeds floating, thin rain
 * (add "leaves" for autumn's rain and leaves), leaves tumbling, snow with
 * a few large soft flakes close to the eye, or fireflies blinking as they
 * wander. One draw call each; add each one's `object` to the group and
 * hand them all to `userData.effects`. Build them only with motion on.
 */
export function airPreset(
  kind: AirKind,
  {
    box,
    colours,
    grow,
    size,
  }: {
    box: AirBox;
    colours?: readonly number[];
    grow: number;
    size: number;
  },
): Ambience[] {
  if (kind === "none") return [];
  const tones = colours ?? AIR_COLOURS[kind];
  switch (kind) {
    case "petals":
      return [
        createDrift({
          ...box,
          colours: tones,
          count: Math.round(size * 5),
          fall: [1.6, 3.2],
          shape: "petal",
          size: 0.8 * grow,
          sway: 1.6,
        }),
      ];
    case "seeds":
      return [
        createDrift({
          ...box,
          colours: tones,
          count: Math.round(size * 2.2),
          fall: [0.5, 1.2],
          opacity: 0.8,
          shape: "seed",
          size: 0.85 * grow,
          spin: 0.15,
          sway: 1.6,
        }),
      ];
    case "rain":
      return [
        createDrift({
          ...box,
          colours: tones,
          count: Math.round(size * 9),
          fall: [26, 34],
          opacity: 0.42,
          seed: 43,
          shape: "streak",
          size: 2.6 * grow,
          spin: 0,
          sway: 0,
        }),
      ];
    case "leaves":
      return [
        createDrift({
          ...box,
          colours: tones,
          count: Math.round(size * 3.4),
          fall: [2, 3.8],
          shape: "leaf",
          size: 1.1 * grow,
          sway: 1.7,
        }),
      ];
    case "snow":
      return [
        createDrift({
          ...box,
          colours: tones,
          count: Math.round(size * 16),
          fall: [1.6, 3.4],
          shape: "flake",
          size: 0.5 * grow,
          spin: 0,
          sway: 0.9,
        }),
        createDrift({
          ...box,
          colours: [0xc6_da_e8, 0xd8_e6_f0],
          count: 18,
          fall: [2.2, 3.6],
          front: true,
          opacity: 0.42,
          seed: 47,
          shape: "soft",
          size: 3.4 * grow,
          spin: 0,
          sway: 1.4,
        }),
      ];
    case "fireflies":
      return [
        createDrift({
          ...box,
          blink: 1,
          bottom: 0,
          colours: tones,
          count: Math.round(size * 1.4),
          fall: [-0.35, 0.35],
          height: box.height * 0.45,
          opacity: 0.95,
          seed: 59,
          shape: "glow",
          size: 1.1 * grow,
          spin: 0,
          sway: 2.4,
          width: box.width * 0.4,
        }),
      ];
    default:
      return [];
  }
}

/** Small warm lights at `places` (a tree's string of lights), twinkling; `move` carries them down with the crown. */
export const lightsTwinkle = (
  places: readonly THREE.Vector3[],
  grow: number,
  colours: readonly number[] = [0xff_d0_7a, 0xff_e6_a8, 0xff_b8_5a],
) => createTwinkle(places, colours, 1.7 * grow, true);

/** A large soft warm glow at one point (a star on a tree's tip). */
export const starGlow = (
  at: THREE.Vector3,
  grow: number,
  colour = 0xff_c8_3a,
) => createTwinkle([at], [colour], 12 * grow, "soft");

/** Three butterflies wandering round a crown `reach` out, near `top` high, wings beating; call `frame(time)` each frame. */
export function createButterflies(reach: number, top: number, grow: number) {
  const group = new THREE.Group();
  group.userData.keep = true;
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.2, 0.75, 0.95, 0.85, 0.9, 0.25);
  wing.bezierCurveTo(1, -0.2, 0.6, -0.6, 0.32, -0.42);
  wing.bezierCurveTo(0.15, -0.3, 0.05, -0.1, 0, 0);
  const geometry = new THREE.ShapeGeometry(wing, 6).rotateX(-Math.PI / 2);
  const flyers = [0xff_ff_ff, 0xf8_d8_4a, 0xf2_a2_3a].map((colour, i) => {
    const body = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: colour,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const wings = [1, -1].map((side) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(side * 1.05 * grow, 1, 1.05 * grow);
      mesh.castShadow = true;
      body.add(mesh);
      return { mesh, side };
    });
    group.add(body);
    return { body, i, wings };
  });
  const frame = (time: number) => {
    for (const { body, i, wings } of flyers) {
      const a = time * (0.16 + i * 0.03) + i * 2.1;
      const r = reach * (1.08 + 0.16 * Math.sin(time * 0.31 + i * 1.7));
      body.position.set(
        Math.cos(a) * r,
        top * (0.34 + 0.12 * i) + Math.sin(time * 0.7 + i * 2.4) * 1.1,
        Math.sin(a) * r,
      );
      body.rotation.y = -a;
      const beat = 0.15 + 0.95 * Math.abs(Math.sin(time * 7 + i * 1.3));
      for (const { mesh, side } of wings) mesh.rotation.z = side * beat;
    }
  };
  frame(0);
  return { frame, group };
}

// ---- Props for a fir (or any festive subject)

/** A five-pointed star, upright, a little thick, about 1 in radius. */
export function starGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 1 : 0.44;
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: false,
    depth: 0.24,
  }).translate(0, 0, -0.12);
}

/** Ornaments' shapes, each about 1 in radius: a round, a drop drawn to a point at its cap, and a small star. */
export function ornamentGeometries(): THREE.BufferGeometry[] {
  const profile: THREE.Vector2[] = [];
  for (let k = 0; k <= 9; k++) {
    const a = Math.PI - (k / 9) * Math.PI;
    profile.push(
      new THREE.Vector2(
        1.3 * Math.sin(a) * Math.sin(a / 2),
        -Math.cos(a) * 1.2,
      ),
    );
  }
  return [
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.LatheGeometry(profile, 10),
    starGeometry().scale(1.25, 1.25, 1.6),
  ];
}

/** Wrapping papers and ribbons that go together. */
export const GIFT_PAPERS = [
  [0xc8_2a_30, 0xf2_d0_6a],
  [0x2a_62_b8, 0xf4_f0_e6],
  [0xd8_3a_6a, 0xf2_d0_6a],
  [0xe8_e2_d4, 0xc8_2a_30],
  [0x2a_a8_98, 0xf4_f0_e6],
  [0xd8_9a_20, 0x2a_6e_42],
] as const;

/** A wrapped box with a ribbon round it and a bow, standing on y = 0, in modules. */
export function giftBox(
  width: number,
  height: number,
  paper: number,
  ribbon: number,
): THREE.Group {
  const group = new THREE.Group();
  const wrap = new THREE.MeshStandardMaterial({ color: paper, roughness: 0.6 });
  const band = new THREE.MeshStandardMaterial({
    color: ribbon,
    roughness: 0.45,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), wrap);
  box.position.y = height / 2;
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.07, height * 0.2, width * 1.07),
    wrap,
  );
  lid.position.y = height * 0.92;
  group.add(box, lid);
  for (const turn of [0, Math.PI / 2]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.09, height * 1.045, width * 0.17),
      band,
    );
    strip.position.y = height * 0.515;
    strip.rotation.y = turn;
    group.add(strip);
  }
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(width * 0.17, width * 0.055, 6, 12),
      band,
    );
    loop.position.set(side * width * 0.17, height * 1.05 + width * 0.13, 0);
    loop.rotation.set(0, 0, side * 0.5);
    group.add(loop);
  }
  group.traverse((o) => {
    o.castShadow = true;
  });
  return group;
}

/**
 * A string of lights' path winding `turns` times down a cone from near
 * its tip to its skirt, evenly along its length, lying on the boughs and
 * dipping a little between them.
 */
export function garlandPath(shape: ConeShape, turns: number): THREE.Vector3[] {
  const path: THREE.Vector3[] = [];
  const steps = Math.round(turns * 26);
  for (let i = 0; i <= steps; i++) {
    const f = 0.05 + 0.93 * Math.sqrt(i / steps);
    const a = f * turns * Math.PI * 2;
    const r = shape.reach * f;
    const y = shape.skin(r * 0.94).y + 0.5 + 0.4 * Math.sin(a * 5) * f;
    path.push(
      new THREE.Vector3(Math.cos(a) * r * 0.94, y, Math.sin(a) * r * 0.94),
    );
  }
  return path;
}

/**
 * Wreaths: three low sprays of needle cards lying round each finder eye's
 * ring (draw them with `needleAtlas`, with the crown's cards). Each card
 * stands over its own ring module.
 */
export function eyeWreaths({
  grid,
  grow,
  rand,
  tileOf,
  tones,
}: {
  grid: ModuleGrid;
  grow: number;
  rand: () => number;
  tileOf: (cell: Module) => THREE.Color;
  tones: readonly number[];
}): CardPose[] {
  const cards: CardPose[] = [];
  for (const cell of grid.darks) {
    if (!cell.eye || cell.eyeCore) continue;
    const eye = grid.eyes.find(
      (o) =>
        cell.x >= o.x - 1 &&
        cell.x < o.x + 8 &&
        cell.y >= o.y - 1 &&
        cell.y < o.y + 8,
    );
    if (!eye) continue;
    const mx = eye.x + 3.5 - grid.half;
    const mz = eye.y + 3.5 - grid.half;
    const out = new THREE.Vector3(cell.cx - mx, 0, cell.cz - mz).normalize();
    const along = new THREE.Vector3(-out.z, 0, out.x);
    for (let j = 0; j < 3; j++) {
      const tip = along
        .clone()
        .multiplyScalar(j === 1 ? -1 : 1)
        .addScaledVector(out, (rand() - 0.5) * 0.8)
        .addScaledVector(UP_AXIS, 0.25)
        .normalize();
      cards.push({
        home: [cell.cx, cell.cz],
        normal: UP_AXIS.clone().addScaledVector(out, 0.3),
        position: new THREE.Vector3(
          cell.cx + (rand() - 0.5) * 0.4,
          0.5 + rand() * 0.8,
          cell.cz + (rand() - 0.5) * 0.4,
        ),
        quaternion: facing(
          UP_AXIS.clone().add(new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5)),
          tip,
        ),
        size: grow * (2.5 + rand() * 0.9),
        tile: tileOf(cell).clone(),
        tone: new THREE.Color(pickOne(tones, rand)).multiplyScalar(
          0.8 + 0.3 * rand(),
        ),
        variant: Math.floor(rand() * PICTURES),
      });
    }
  }
  return cards;
}

/**
 * A knitted band round a slab's edge, `width` modules across at an angle
 * (where the slab is `from` of its faced width): add `group` to the base's
 * slab so it rides out with it. `turn(t)` lays a cream veil over it as the
 * scene faces you, so it pales there, clear of the quiet zone.
 */
export function knitBand({
  colours,
  from,
  tile,
  width,
}: {
  colours: readonly [string, string];
  from: number;
  tile: number;
  width: number;
}): { group: THREE.Group; turn: (t: number) => void } {
  const across = width / from;
  const knit = knitTexture(colours[0], colours[1]);
  knit.repeat.set(Math.round((tile * 2) / (across * 2)), 1);
  const band = new THREE.MeshStandardMaterial({ map: knit, roughness: 0.9 });
  const veil = new THREE.MeshBasicMaterial({
    color: CREAM,
    opacity: 0,
    transparent: true,
  });
  const group = new THREE.Group();
  for (let side = 0; side < 4; side++) {
    const arm = new THREE.Group();
    arm.rotation.y = (side * Math.PI) / 2;
    for (const [material, y] of [
      [band, 0.004],
      [veil, 0.007],
    ] as const) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(tile * 2, across).rotateX(-Math.PI / 2),
        material,
      );
      strip.position.set(0, y, tile - across / 2 - 0.1 / from);
      strip.receiveShadow = true;
      arm.add(strip);
    }
    group.add(arm);
  }
  return {
    group,
    turn(t) {
      veil.opacity = 0.5 * smoothStep(0.45, 0.95, t);
      veil.visible = veil.opacity > 0.01;
    },
  };
}
