import * as THREE from "three";
import type { LightId } from "../catalog";
import { paintTexture } from "./parts";
import {
  ANGLED,
  bandCorners,
  bandRing,
  type greys,
  halos,
  type PieceKit,
  TILE_UNIT,
} from "./piece-kit";

/** The kit as the helpers here use it: everything but `finish`, whose palette type differs from scene to scene. */
export type FoodKit = Omit<PieceKit, "finish">;

import { BAND } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * What the food scenes share (biryani, dosa, chai stall, burger, ramen,
 * sweets): pictures for the flying pieces, turned shapes, bowls, steam,
 * the floor's cloth and the things that stand on the frame's band. The
 * pieces themselves, the beds and the turn are piece-kit.ts.
 */

export type Painter = (
  context: CanvasRenderingContext2D,
  tools: ReturnType<typeof greys>,
) => void;

/** A random source that repeats, for speckles inside a picture. */
export function speckle(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16_807) % 2_147_483_647;
    return value / 2_147_483_647;
  };
}

// ---- Pictures for pieces (128 px cells, the origin at the middle, greys the card's colour tints)

/** A pointed leaf: a midrib and veins. */
export const leafPicture =
  (width = 1): Painter =>
  (context, { grey }) => {
    const w = 42 * width;
    const shade = context.createLinearGradient(-40, -40, 40, 40);
    shade.addColorStop(0, grey(250));
    shade.addColorStop(1, grey(165));
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(0, -58);
    context.bezierCurveTo(w, -34, w, 30, 0, 58);
    context.bezierCurveTo(-w, 30, -w, -34, 0, -58);
    context.fill();
    context.strokeStyle = grey(110, 0.75);
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(0, 56);
    context.stroke();
    context.lineWidth = 2;
    for (let k = -3; k <= 3; k++) {
      const y = k * 13;
      const reach = (w * 0.62 * (4 - Math.abs(k))) / 4 + 6;
      for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(0, y + 6);
        context.quadraticCurveTo(side * reach * 0.5, y, side * reach, y - 10);
        context.stroke();
      }
    }
  };

/** A round slice: a rim, a face, and seeds, spokes, a swirl or a hole in it. */
export const slicePicture =
  (
    o: {
      face?: number;
      hole?: number;
      rim?: number;
      seeds?: number;
      spokes?: number;
      swirl?: boolean;
    } = {},
  ): Painter =>
  (context, { grey }) => {
    const random = speckle(11 + (o.seeds ?? 0) + (o.spokes ?? 0));
    context.fillStyle = grey(o.rim ?? 130);
    context.beginPath();
    context.arc(0, 0, 58, 0, Math.PI * 2);
    context.fill();
    const face = context.createRadialGradient(-14, -16, 6, 0, 0, 50);
    face.addColorStop(0, grey((o.face ?? 215) + 35));
    face.addColorStop(1, grey((o.face ?? 215) - 25));
    context.fillStyle = face;
    context.beginPath();
    context.arc(0, 0, 48, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = grey(120, 0.7);
    context.lineWidth = 3;
    for (let k = 0; k < (o.spokes ?? 0); k++) {
      const a = (k / (o.spokes ?? 1)) * Math.PI * 2;
      context.beginPath();
      context.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      context.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
      context.stroke();
    }
    for (let k = 0; k < (o.seeds ?? 0); k++) {
      const a = random() * Math.PI * 2;
      const r = 8 + random() * 34;
      context.fillStyle = k % 2 ? grey(255, 0.8) : grey(105, 0.7);
      context.beginPath();
      context.ellipse(
        Math.cos(a) * r,
        Math.sin(a) * r,
        4.5,
        2.6,
        a,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    if (o.swirl) {
      context.strokeStyle = grey(110, 0.8);
      context.lineWidth = 6;
      context.beginPath();
      for (let k = 0; k <= 60; k++) {
        const a = (k / 60) * Math.PI * 4.5;
        const r = 4 + (k / 60) * 36;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.stroke();
    }
    if (o.hole) {
      context.globalCompositeOperation = "destination-out";
      context.beginPath();
      context.arc(0, 0, o.hole, 0, Math.PI * 2);
      context.fill();
      context.globalCompositeOperation = "source-over";
      context.strokeStyle = grey(120);
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, o.hole + 1, 0, Math.PI * 2);
      context.stroke();
    }
  };

/** A ball lit from one side, speckled. */
export const ballPicture =
  (dots = 0, tone = 205): Painter =>
  (context, { ball, grey }) => {
    const random = speckle(5 + dots);
    ball(0, 0, 57, tone);
    for (let k = 0; k < dots; k++) {
      const a = random() * Math.PI * 2;
      const r = random() ** 0.6 * 50;
      context.fillStyle = k % 2 ? grey(255, 0.55) : grey(90, 0.4);
      context.beginPath();
      context.arc(
        Math.cos(a) * r,
        Math.sin(a) * r,
        2 + random() * 3,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  };

/** Curls, one over another (fried onions, noodles, shavings). */
export const curlPicture: Painter = (context, { grey }) => {
  context.lineCap = "round";
  for (const [r, from, to, width, tone, x, y] of [
    [42, 0.3, 2.7, 15, 150, 0, 6],
    [44, 3.5, 5.4, 12, 175, -4, 8],
    [24, 3.2, 6.6, 13, 205, 6, -2],
  ] as const) {
    context.strokeStyle = grey(tone - 70);
    context.lineWidth = width + 6;
    context.beginPath();
    context.arc(x, y, r, from, to);
    context.stroke();
    context.strokeStyle = grey(tone + 30);
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, r, from, to);
    context.stroke();
    context.strokeStyle = grey(255, 0.55);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, r + width * 0.2, from + 0.25, to - 0.25);
    context.stroke();
  }
};

/** A star of `points` pods, a seed in each (star anise, a flower). */
export const starPicture =
  (points = 8): Painter =>
  (context, { ball, grey }) => {
    for (let k = 0; k < points; k++) {
      context.save();
      context.rotate((k / points) * Math.PI * 2);
      context.fillStyle = grey(k % 2 ? 170 : 205);
      context.beginPath();
      context.moveTo(0, -4);
      context.quadraticCurveTo(17, -30, 0, -58);
      context.quadraticCurveTo(-17, -30, 0, -4);
      context.fill();
      context.fillStyle = grey(250, 0.85);
      context.beginPath();
      context.ellipse(0, -30, 4, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    ball(0, 0, 10, 190);
  };

/** A coil of piped batter (a jalebi). */
export const spiralPicture: Painter = (context, { grey }) => {
  const coil = () => {
    context.beginPath();
    for (let k = 0; k <= 90; k++) {
      const a = (k / 90) * Math.PI * 5.4;
      const r = 5 + (k / 90) * 42;
      context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    context.stroke();
  };
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = grey(120);
  context.lineWidth = 17;
  coil();
  context.strokeStyle = grey(215);
  context.lineWidth = 12;
  coil();
  context.strokeStyle = grey(255, 0.7);
  context.lineWidth = 3.5;
  coil();
};

/** A cut diamond with a bevel and a square of leaf on it (barfi). */
export const diamondPicture: Painter = (context, { grey }) => {
  const rhombus = (r: number) => {
    context.beginPath();
    context.moveTo(0, -r);
    context.lineTo(r * 0.72, 0);
    context.lineTo(0, r);
    context.lineTo(-r * 0.72, 0);
    context.closePath();
  };
  context.fillStyle = grey(125);
  rhombus(60);
  context.fill();
  const face = context.createLinearGradient(-30, -40, 30, 40);
  face.addColorStop(0, grey(245));
  face.addColorStop(1, grey(180));
  context.fillStyle = face;
  rhombus(50);
  context.fill();
  context.fillStyle = grey(255, 0.9);
  rhombus(24);
  context.fill();
  context.fillStyle = grey(140, 0.8);
  context.beginPath();
  context.ellipse(0, 0, 5, 9, 0.5, 0, Math.PI * 2);
  context.fill();
};

/** A few sticks side by side (fries, bamboo shoots, cinnamon). */
export const sticksPicture: Painter = (context, { grey }) => {
  for (const [x, turn, tone] of [
    [-30, -0.12, 190],
    [0, 0.06, 225],
    [30, -0.04, 170],
  ] as const) {
    context.save();
    context.translate(x, 0);
    context.rotate(turn);
    context.fillStyle = grey(tone - 80);
    context.fillRect(-13, -58, 26, 116);
    context.fillStyle = grey(tone);
    context.fillRect(-10, -55, 20, 110);
    context.fillStyle = grey(255, 0.6);
    context.fillRect(-7, -52, 5, 104);
    context.restore();
  }
};

/** A rough chunk, lit from the upper left. */
export const chunkPicture: Painter = (context, { grey }) => {
  const random = speckle(23);
  const path = (scale: number) => {
    context.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const r = (46 + ((k * 37) % 13)) * scale;
      context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    context.closePath();
  };
  context.fillStyle = grey(110);
  path(1);
  context.fill();
  const face = context.createRadialGradient(-16, -18, 4, 0, 0, 52);
  face.addColorStop(0, grey(250));
  face.addColorStop(1, grey(150));
  context.fillStyle = face;
  path(0.86);
  context.fill();
  for (let k = 0; k < 26; k++) {
    context.fillStyle = k % 2 ? grey(255, 0.5) : grey(90, 0.45);
    context.beginPath();
    context.arc(
      (random() - 0.5) * 70,
      (random() - 0.5) * 70,
      2 + random() * 4,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
};

/** A petal: a teardrop with a crease. */
export const petalPicture: Painter = (context, { grey }) => {
  const shade = context.createLinearGradient(0, -56, 0, 56);
  shade.addColorStop(0, grey(255));
  shade.addColorStop(1, grey(160));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, 58);
  context.bezierCurveTo(-58, 14, -40, -58, 0, -56);
  context.bezierCurveTo(40, -58, 58, 14, 0, 58);
  context.fill();
  context.strokeStyle = grey(130, 0.55);
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 52);
  context.quadraticCurveTo(6, 0, 0, -40);
  context.stroke();
};

/** The leaf-like curl most flat pieces take on the hero. */
export const CURL = (x: number, y: number) => 0.1 - 0.5 * x * x + 0.12 * y * y;

// ---- Textures

/** Grains scattered on a ground (rice, crumbs, sesame). */
export function grainsTexture(
  rand: () => number,
  base: string,
  colours: string[],
  count: number,
  length = 9,
): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 512, 512);
    context.lineCap = "round";
    for (let k = 0; k < count; k++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const a = rand() * Math.PI;
      context.strokeStyle = colours[k % colours.length] as string;
      context.lineWidth = length * 0.34;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
      context.stroke();
    }
  });
}

/** The cloth's ground: a near-white with a fine weave. */
export function paintCloth(
  context: CanvasRenderingContext2D,
  px: number,
  base = "#fffdf8",
  weave = "rgba(150,120,90,0.045)",
) {
  context.fillStyle = base;
  context.fillRect(0, 0, px, px);
  context.fillStyle = weave;
  for (let i = 0; i < px; i += 3) {
    context.fillRect(i, 0, 1, px);
    context.fillRect(0, i, px, 1);
  }
}

/** A motif every `modules` modules over the whole cloth; `draw` gets the row and column, the origin at the motif. */
export function repeatMotif(
  context: CanvasRenderingContext2D,
  px: number,
  modules: number,
  draw: (row: number, col: number, unit: number) => void,
) {
  const period = modules * TILE_UNIT;
  for (let row = 0; row * period < px + period; row++) {
    for (let col = 0; col * period < px + period; col++) {
      context.save();
      context.translate(col * period, row * period);
      draw(row, col, TILE_UNIT);
      context.restore();
    }
  }
}

/** Pale rings left on the cloth at the middle, where the hero stood (radii for a 25-module code). */
export function paintRings(
  context: CanvasRenderingContext2D,
  px: number,
  size: number,
  rings: readonly (readonly [number, number])[],
  colour = "rgba(214,168,74,0.26)",
) {
  context.strokeStyle = colour;
  for (const [r, width] of rings) {
    context.lineWidth = width;
    context.beginPath();
    context.arc(px / 2, px / 2, r * TILE_UNIT * (size / 25), 0, 7);
    context.stroke();
  }
}

/** A thin line at the quiet zone's edge, so the picture reads as framed. */
export function paintQuietEdge(
  context: CanvasRenderingContext2D,
  px: number,
  colour: string,
) {
  context.strokeStyle = colour;
  context.globalAlpha = 0.5;
  context.lineWidth = 2;
  const inner = BAND * TILE_UNIT - 3;
  context.strokeRect(inner, inner, px - inner * 2, px - inner * 2);
  context.globalAlpha = 1;
}

/** Stripes across a band's side, `step` px apart, leaning by `lean` px over the band's width. */
export function paintStripes(
  context: CanvasRenderingContext2D,
  length: number,
  width: number,
  colours: string[],
  step: number,
  lean = 0,
) {
  let k = 0;
  for (let x = -Math.abs(lean) - step; x < length + step; x += step) {
    context.fillStyle = colours[k++ % colours.length] as string;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + step + 0.5, 0);
    context.lineTo(x + step + 0.5 + lean, width);
    context.lineTo(x + lean, width);
    context.closePath();
    context.fill();
  }
}

/** Two rows of dots, one at each edge of a band's side. */
export function paintDotRows(
  context: CanvasRenderingContext2D,
  length: number,
  width: number,
  colour: string,
  step = TILE_UNIT * 0.5,
  radius = TILE_UNIT * 0.09,
) {
  context.fillStyle = colour;
  for (let x = step / 2; x < length; x += step) {
    for (const y of [width * 0.1, width * 0.9]) {
      context.beginPath();
      context.arc(x, y, radius, 0, 7);
      context.fill();
    }
  }
}

// ---- Shapes

/** A turned shape (radius, height pairs), in `scale` units. */
export function lathe(
  kit: FoodKit,
  to: THREE.Object3D,
  points: readonly (readonly [number, number])[],
  material: THREE.Material,
  scale = 1,
  segments = 40,
) {
  return kit.part(
    to,
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r * scale, y * scale)),
      segments,
    ),
    material,
  );
}

/** A small bowl with something in it, its rim `radius` across at `height`. */
export function bowl(
  kit: FoodKit,
  to: THREE.Object3D,
  x: number,
  z: number,
  shell: THREE.Material,
  fill: THREE.Material,
  radius = 1.25,
  height = 1,
) {
  const one = new THREE.Group();
  one.position.set(x, 0, z);
  to.add(one);
  shell.side = THREE.DoubleSide;
  lathe(
    kit,
    one,
    [
      [0, 0.06],
      [radius * 0.6, 0.06],
      [radius * 0.66, 0.16],
      [radius * 0.9, height * 0.6],
      [radius, height],
      [radius * 0.94, height],
      [radius * 0.84, height * 0.6],
      [0, height * 0.3],
    ],
    shell,
    1,
    28,
  );
  kit.part(
    one,
    new THREE.CylinderGeometry(radius * 0.9, radius * 0.86, 0.06, 28),
    fill,
    0,
    height * 0.86,
    0,
  );
  return one;
}

/** The steam's strength, by light. */
export const STEAM: Record<LightId, number> = {
  day: 0.3,
  golden: 0.36,
  night: 0.2,
};

/** Puffs of steam rising from (x, y, z) in `to`; returns the material to fade. */
export function steamOver(
  to: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  size: number,
  count = 6,
  rise = 0.62,
) {
  const spots: number[] = [];
  for (let k = 0; k < count; k++) {
    spots.push(
      x + Math.sin(k * 1.9) * 0.35 * (1 + k * 0.15),
      y + k * rise,
      z + Math.cos(k * 2.3) * 0.3 * (1 + k * 0.15),
    );
  }
  const puffs = halos(spots, size, 0xff_ff_ff);
  to.add(puffs.points);
  return puffs.material;
}

/** One thing after another round the frame's band. */
export function alongBand(
  kit: FoodKit,
  geometry: THREE.BufferGeometry,
  materials: THREE.Material[],
  o: {
    inset?: number;
    offset?: number;
    scale?: readonly [number, number, number];
    step: number;
    y: number;
  },
) {
  for (const [i, p] of bandRing(
    kit.size,
    o.step,
    o.inset ?? 0.5,
    o.offset ?? 0,
  ).entries()) {
    const one = kit.part(
      kit.frame,
      geometry,
      materials[i % materials.length] as THREE.Material,
      p.x,
      o.y,
      p.z,
    );
    if (o.scale) one.scale.set(...o.scale);
    one.rotation.y = i * 1.3;
  }
}

/** Thin rails along the band's two edges. */
export function bandRails(
  kit: FoodKit,
  material: THREE.Material,
  insets: readonly number[] = [0.06, 0.94],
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

/** Something at each of the band's four corners; `make` builds it at the origin. */
export function atCorners(
  kit: FoodKit,
  make: (to: THREE.Group, index: number) => void,
) {
  for (const [k, [x, z]] of bandCorners(kit.size).entries()) {
    const one = new THREE.Group();
    one.position.set(x, 0, z);
    kit.frame.add(one);
    make(one, k);
  }
}

/** Something dark in the middle of each finder eye (its top no wider than 3 modules). */
export function atEyes(kit: FoodKit, make: (to: THREE.Group) => void) {
  for (const eye of kit.eyes) {
    const one = new THREE.Group();
    one.position.set(eye.x + 3.5 - kit.half, 0.02, eye.y + 3.5 - kit.half);
    kit.group.add(one);
    make(one);
  }
}

/**
 * Strews pieces over the floor out to the frame, as many as the code's dark
 * modules still need after the hero's own. `piece()` says what each one is.
 */
export function strewToFill(
  kit: FoodKit,
  inner: number,
  props: readonly (readonly [number, number, number])[],
  most: number,
  piece: () => {
    colour: number;
    lift?: number;
    picture: number;
    shape?: number;
    size?: number;
  },
  least = 60,
) {
  const wanted = kit.cells.length + 40;
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  kit.strew(
    Math.max(least, wanted - kit.darkSpots.length),
    inner,
    props,
    most,
    (x, z, across) => {
      const one = piece();
      point.set(x, (one.lift ?? 0.2) * across, z);
      normal.set((kit.rand() - 0.5) * 0.4, 1, (kit.rand() - 0.5) * 0.4);
      kit.put(
        true,
        point,
        normal,
        across * (one.size ?? 1) * (1 + kit.rand() * 0.25),
        one.picture,
        one.colour,
        { shape: one.shape },
      );
    },
  );
}

/** What every food scene's definition shares; `build` and the ground differ. */
export function foodScene(
  id: string,
  ground: number,
  build: SceneDefinition["build"],
  sun = 0xff_f0_dc,
): SceneDefinition {
  return {
    id,
    limits: { maxW: 1, maxH: 1 },
    angled: ANGLED,
    sun: { azimuth: -50, elevation: 40, color: sun, intensity: 2.2 },
    hemisphere: { sky: 0xe0_e6_f2, bounce: 0xff_ee_d8, intensity: 0.5 },
    ground,
    snow: 0,
    hero: {
      ao: { intensity: 0.8, radius: 0.6 },
      environment: 0.46,
      exposure: 1,
      light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
      bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
      snowfall: 0,
    },
    build,
  };
}

/** Half a boiled egg, its cut face up, about 2 across and 1.6 long. */
export function eggHalf(
  kit: FoodKit,
  to: THREE.Object3D,
  white: THREE.Material,
  yolk: THREE.Material,
) {
  const egg = new THREE.Group();
  to.add(egg);
  white.side = THREE.DoubleSide;
  const under = kit.part(
    egg,
    new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    white,
  );
  under.scale.set(0.8, -0.55, 1.1);
  const face = kit.part(
    egg,
    new THREE.CircleGeometry(1, 24),
    white,
    0,
    0.01,
    0,
  );
  face.rotation.x = -Math.PI / 2;
  face.scale.set(0.8, 1.1, 1);
  kit.part(
    egg,
    new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    yolk,
    0,
    0.01,
    0.1,
  ).scale.y = 0.35;
  return egg;
}

/**
 * A group in the view's own frame: x to the view's right, z towards the
 * viewer, in u. `at(x, y, z)` and `facing(x, y, z)` give world points and
 * directions for pieces placed in it.
 */
export function viewFrame(kit: FoodKit, front: number) {
  const group = new THREE.Group();
  group.rotation.y = Math.PI / 2 - front;
  group.scale.setScalar(kit.u);
  kit.body.add(group);
  group.updateMatrix();
  return {
    group,
    at: (x: number, y: number, z: number) =>
      new THREE.Vector3(x, y, z).applyMatrix4(group.matrix),
    facing: (x: number, y: number, z: number) =>
      new THREE.Vector3(x, y, z).transformDirection(group.matrix),
  };
}
