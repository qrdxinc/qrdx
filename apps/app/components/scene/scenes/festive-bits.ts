import * as THREE from "three";
import { type greys, type PieceKit, TILE_UNIT } from "./piece-kit";
import { BAND } from "./tile";

/**
 * Small things the festival scenes share (holi, eid, pongal, onam, lunar,
 * halloween, wedding, balloons): turned shapes, rails for a frame, the
 * pieces' pictures that more than one of them paints, and the floor's fill.
 */

type Tools = ReturnType<typeof greys>;
/** What these helpers use of a kit, whatever its palette. */
type Kit = Pick<
  PieceKit,
  "cells" | "darkSpots" | "frame" | "part" | "strew" | "tile" | "u"
>;
export type Picture = (context: CanvasRenderingContext2D, tools: Tools) => void;

/** A shape turned on a lathe from (radius, height) pairs in u, standing at `y`. */
export function turned(
  kit: Kit,
  to: THREE.Object3D,
  material: THREE.Material,
  points: readonly (readonly [number, number])[],
  y = 0,
  segments = 32,
  scale = kit.u,
) {
  return kit.part(
    to,
    new THREE.LatheGeometry(
      points.map(([r, h]) => new THREE.Vector2(r * scale, (h + y) * scale)),
      segments,
    ),
    material,
  );
}

/** A rail each side of the frame's band (`insets` of the way in from the tile's edge). */
export function bandRails(
  kit: Kit,
  material: THREE.Material,
  insets: readonly number[] = [0.05, 0.95],
  thick = 0.16,
) {
  for (const inset of insets) {
    const r = kit.tile - BAND * inset;
    for (let s = 0; s < 4; s++) {
      const rail = kit.part(
        kit.frame,
        new THREE.BoxGeometry(r * 2 + thick, thick, thick),
        material,
      );
      rail.position.set(
        s % 2 ? (s === 1 ? r : -r) : 0,
        thick / 2,
        s % 2 ? 0 : s === 0 ? r : -r,
      );
      rail.rotation.y = s % 2 ? Math.PI / 2 : 0;
    }
  }
}

/** The thin line just outside the quiet zone, on a tile painting. */
export function innerLine(
  context: CanvasRenderingContext2D,
  px: number,
  at: (v: number) => number,
  size: number,
  colour: string,
  alpha = 0.5,
) {
  context.strokeStyle = colour;
  context.globalAlpha = alpha;
  context.lineWidth = 2;
  const inner = at(-(size / 2 + 2)) - 3;
  context.strokeRect(inner, inner, px - inner * 2, px - inner * 2);
  context.globalAlpha = 1;
}

/** Px for one module in a tile painting, and the middle of a `px` wide painting. */
export const UNIT = TILE_UNIT;

/**
 * Strews pieces over the floor until the code has what it needs: `place`
 * puts one at (x, z) with `across` room. `inner` is the hero's footprint
 * (world units), `props` the props' spots.
 */
export function fillFloor(
  kit: Kit,
  props: readonly (readonly [number, number, number])[],
  inner: number,
  most: number,
  place: (x: number, z: number, across: number) => void,
  least = 50,
) {
  const wanted = kit.cells.length + 40;
  kit.strew(
    Math.max(least, wanted - kit.darkSpots.length),
    inner,
    props,
    most,
    place,
  );
}

// ---- Pictures (greys; the card's colour tints them). Each is drawn in a
// square 128 across with the origin at its middle.

/** A flower from above with `petals` round petals in `rings` rings, a ruffled ball. */
export const pomPicture =
  (
    rings: readonly (readonly [number, number, number])[],
    ground = 96,
  ): Picture =>
  (context, { ball, grey }) => {
    context.fillStyle = grey(ground);
    context.beginPath();
    context.arc(0, 0, 58, 0, 7);
    context.fill();
    for (const [ring, count, r] of rings) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + ring;
        ball(Math.cos(a) * ring, Math.sin(a) * ring, r, 204);
      }
    }
  };

/** A marigold's rings. */
export const MARIGOLD_RINGS = [
  [47, 15, 13],
  [33, 11, 12],
  [19, 7, 11],
  [6, 3, 9],
] as const;

/** A blossom from above: `count` separate petals round a small middle. */
export const blossomPicture =
  (count = 5, long = 38, wide = 22, middle = 12): Picture =>
  (context, { ball, grey }) => {
    for (let k = 0; k < count; k++) {
      context.save();
      context.rotate((k / count) * Math.PI * 2);
      const shade = context.createLinearGradient(0, -8, 0, -62);
      shade.addColorStop(0, grey(150));
      shade.addColorStop(0.6, grey(236));
      shade.addColorStop(1, grey(206));
      context.fillStyle = shade;
      context.beginPath();
      context.ellipse(0, -8 - long * 0.7, wide, long * 0.72, 0, 0, 7);
      context.fill();
      context.strokeStyle = grey(120, 0.5);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, -10);
      context.lineTo(0, -long);
      context.stroke();
      context.restore();
    }
    ball(0, 0, middle, 250);
  };

/** A rose from above: petals wound round its middle. */
export const rosePicture: Picture = (context, { grey }) => {
  context.fillStyle = grey(120);
  context.beginPath();
  context.arc(0, 0, 59, 0, 7);
  context.fill();
  for (let k = 0; k < 16; k++) {
    const r = 52 - k * 3.2;
    const a = k * 2.2;
    const shade = context.createRadialGradient(
      Math.cos(a) * r * 0.3,
      Math.sin(a) * r * 0.3,
      2,
      0,
      0,
      r + 8,
    );
    shade.addColorStop(0, grey(250 - k * 3));
    shade.addColorStop(1, grey(150 - k * 3));
    context.fillStyle = shade;
    context.beginPath();
    context.ellipse(
      Math.cos(a) * r * 0.24,
      Math.sin(a) * r * 0.24,
      r,
      r * 0.8,
      a,
      0,
      7,
    );
    context.fill();
    context.strokeStyle = grey(90, 0.55);
    context.lineWidth = 2;
    context.stroke();
  }
};

/** A star with `points` points; `deep` is how far in its notches go (0 to 1). */
export const starPicture =
  (points = 8, deep = 0.5, dot = true): Picture =>
  (context, { ball, grey }) => {
    const shade = context.createRadialGradient(-12, -14, 4, 0, 0, 62);
    shade.addColorStop(0, grey(244));
    shade.addColorStop(1, grey(176));
    context.fillStyle = shade;
    context.beginPath();
    for (let k = 0; k <= points * 2; k++) {
      const a = (k / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 === 0 ? 60 : 60 * deep;
      context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    context.fill();
    if (dot) {
      context.fillStyle = grey(120);
      context.beginPath();
      context.arc(0, 0, 60 * deep * 0.55, 0, 7);
      context.fill();
      ball(0, 0, 60 * deep * 0.32, 250);
    }
  };

/** A leaf: a pointed oval with a midrib and veins. */
export const leafPicture =
  (wide = 46): Picture =>
  (context, { grey }) => {
    const shade = context.createLinearGradient(-30, -40, 30, 40);
    shade.addColorStop(0, grey(250));
    shade.addColorStop(1, grey(150));
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(0, 61);
    context.bezierCurveTo(-wide * 1.15, 30, -wide * 0.85, -36, 0, -61);
    context.bezierCurveTo(wide * 0.85, -36, wide * 1.15, 30, 0, 61);
    context.fill();
    context.strokeStyle = grey(110, 0.8);
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 58);
    context.lineTo(0, -54);
    context.stroke();
    context.lineWidth = 1.6;
    for (let k = 0; k < 5; k++) {
      const y = 40 - k * 20;
      for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(0, y);
        context.quadraticCurveTo(
          side * wide * 0.35,
          y - 8,
          side * wide * 0.62,
          y - 20,
        );
        context.stroke();
      }
    }
  };

/** A flat round with a darker edge and a lighter ring inside it. */
export const discPicture =
  (face = 206, edge = 120): Picture =>
  (context, { grey }) => {
    context.fillStyle = grey(edge);
    context.beginPath();
    context.arc(0, 0, 59, 0, 7);
    context.fill();
    context.fillStyle = grey(face);
    context.beginPath();
    context.arc(0, 0, 51, 0, 7);
    context.fill();
    context.strokeStyle = grey(255, 0.5);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, 44, 3.4, 5.2);
    context.stroke();
  };

/** A glossy ball. */
export const ballPicture =
  (tone = 204): Picture =>
  (context, { ball, grey }) => {
    ball(0, 0, 58, tone);
    context.fillStyle = grey(255, 0.6);
    context.beginPath();
    context.ellipse(-22, -26, 13, 8, -0.7, 0, 7);
    context.fill();
  };

/** A small seeded random for paintings that must come out the same every time. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** A flame's shape (a stretched ball), in u. */
export const flameShape = (size: number) => {
  const geometry = new THREE.SphereGeometry(size, 8, 8);
  geometry.scale(1, 1.9, 1);
  return geometry;
};

/** A lit flame's material. */
export const flameMaterial = () =>
  new THREE.MeshStandardMaterial({
    color: 0xff_e6_b0,
    emissive: 0xff_a8_40,
    emissiveIntensity: 6,
  });

/** A soft round, for steam, dust and haze. */
export function softTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,0.85)");
    glow.addColorStop(0.4, "rgba(255,255,255,0.5)");
    glow.addColorStop(0.75, "rgba(255,255,255,0.14)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft rounds at `spots` (x, y, z triples), `size` across at an angle (`fov` is the angled view's). */
export function softPoints(
  spots: number[],
  size: number,
  color: number,
  fov: number,
) {
  const material = new THREE.PointsMaterial({
    map: softTexture(),
    size: size / Math.tan((fov / 2) * (Math.PI / 180)),
    color,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(spots, 3),
    ),
    material,
  );
  points.frustumCulled = false;
  return { material, points };
}
