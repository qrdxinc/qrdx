import * as THREE from "three";
import { createRandom } from "../random";
import {
  type Ambience,
  accentMarks,
  type CardPose,
  Foliage,
  type FoliageState,
  foliageState,
  frameHero,
  type MarkKind,
  type Module,
  type ModuleGrid,
  moduleGrid,
  type OrganicSide,
  organicBase,
  organicSide,
  paleMarks,
  setFoliageTurn,
  type TileFamilies,
  tileTone,
  turnCurves,
} from "./organic-kit";
import {
  foldBody,
  latheBody,
  type PiecePose,
  Pieces,
  type PlacedSet,
  pieceOn,
} from "./organic-solids";
import { paintTexture } from "./parts";
import { QUIET } from "./tile";
import type { BuildContext } from "./types";

/**
 * Food in the organic look, on the frozen organic kit and its solids: a
 * scene scaffold (`foodScene`) that every food scene shares, general
 * vessels and bodies (a bowl, a cup, a pot, a tray, a stand, a leaf plate,
 * a bun, a heap), painted surfaces (metal, liquid, rice, pastry, a leaf,
 * frosting, a cloth) and small food pieces (piped cream, berries, sweets,
 * a soft egg, chillies, rings, fries).
 *
 * The rules are the kit's: from straight above a plain code (the dark
 * modules in the dish's family, the light ones cream); at an angle the
 * tiles pale to stone and the food stands on them. Bodies fold down into
 * the slab as the code turns to face you; pieces come down onto their own
 * dark modules, never further than the kit's reach. Nothing is loaded:
 * every picture is painted when the scene is built.
 */

// ---- The scaffold

/** A food scene's look: its tile families, accent colours and the paving's stone at an angle. */
export interface FoodLook extends TileFamilies {
  /** The accent marks' colours on a few tiles under the dish, seen from above */
  flecks: readonly number[];
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
}

/** What a food scene's builders are handed: the code, its sizes, the eyes and the view. */
export interface FoodSetting {
  /** Bigger pieces on a long link: `(size / 29) ** 0.8` (widths) */
  big: number;
  grid: ModuleGrid;
  /** Heights on a long link: `(size / 29) ** 0.42` */
  grow: number;
  half: number;
  /** Whether a module is in the finder eye whose middle is `eye` */
  inEye: (cell: Module, eye: THREE.Vector3) => boolean;
  motion: boolean;
  /** The finder eye at the back of the angled view (behind the dish) */
  back: THREE.Vector3;
  seed: number;
  /** The view's side: what faces the camera and where the sun is */
  side: OrganicSide;
  /** The two finder eyes at the sides of the angled view */
  sides: THREE.Vector3[];
  size: number;
  /** The shaders' shared state (the pieces' and cards' turn) */
  state: FoliageState;
  /** The faced tile's half width */
  tile: number;
}

/** The bodies every look shares: they stand on y = 0 and fold down into the slab. */
export interface FoodBody<Id extends string> {
  /** Air (steam): built only with motion on */
  effects?: Ambience[];
  /** Each frame with motion on */
  frame?: (time: number) => void;
  group: THREE.Group;
  /** Repaints the bodies for a look (a glaze, a sauce, a cloth) */
  paint?: (id: Id) => void;
  /** The highest point of the dish, for framing */
  tallest: number;
}

/** What a look's piece builder is handed: its own random stream, its tiles and two ways to add pieces. */
export interface PieceKit {
  /** Adds one instanced set of cards (leaves) */
  cards: (
    poses: CardPose[],
    material: { depth: THREE.Material; material: THREE.Material },
  ) => void;
  /** The parts' group (for anything else the look adds) */
  group: THREE.Group;
  /** A pose on a dark module: standing at `y`, `width` across and `tall` high, in `tone` */
  pose: (
    cell: Module,
    y: number,
    width: number,
    tall: number,
    tone: number,
    options?: { jitter?: number; tip?: number },
  ) => PiecePose;
  random: () => number;
  /** Adds one instanced set of pieces (none if `poses` is empty) */
  solid: (
    poses: PiecePose[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
  ) => void;
  /** A dark module's faced tone in this look */
  tileOf: (cell: Module) => THREE.Color;
}

interface LookParts {
  accents: number;
  group: THREE.Group;
  sets: (Foliage | Pieces)[];
  turn: (k: number, t: number) => void;
}

/**
 * A food scene's build, the way `pizza.ts` is made: the kit's stone slab
 * and paving, every look's tile tones, the bodies (built once, folding
 * with the turn), each look's pieces and accent marks (built when the look
 * is first shown, then kept), the framing, and `userData.pieceSets(id)`
 * for the no-scatter test. Every look draws its pieces from the same
 * random stream, so the dish is laid out alike in each.
 *
 * - `canopy(setting)` picks the modules under the dish (the canopy
 *   family); the rest are the ground family, the eyes their own.
 * - `body(setting)` builds the shared bodies.
 * - `pieces(setting, look, kit, id)` adds a look's pieces with `kit.solid`
 *   and `kit.cards`.
 * - `marks` shapes the accents (on canopy modules unless `where` says).
 * - `margin`: how far the slab reaches past the code at an angle.
 */
export function foodScene<Id extends string, Look extends FoodLook>({
  body,
  canopy,
  ids,
  looks,
  margin = 0.75,
  marks = {},
  pieces,
}: {
  body: (setting: FoodSetting) => FoodBody<Id>;
  canopy: (setting: FoodSetting) => (cell: Module) => boolean;
  ids: readonly Id[];
  looks: Record<Id, Look>;
  margin?: number;
  marks?: {
    kind?: (i: number) => MarkKind;
    share?: number;
    where?: (cell: Module) => boolean;
  };
  pieces: (setting: FoodSetting, look: Look, kit: PieceKit, id: Id) => void;
}): (context: BuildContext) => THREE.Group {
  return ({ choice, dark, motion, rand, size }) => {
    const half = size / 2;
    const tile = half + QUIET + 2;
    const group = new THREE.Group();
    const grid = moduleGrid(dark);
    const seed = Math.floor(rand() * 1_000_000);
    const eyeMiddles = grid.eyes.map(
      (eye) => new THREE.Vector3(eye.x + 3.5 - half, 0, eye.y + 3.5 - half),
    );
    const back = eyeMiddles.reduce((a, b) => (b.x + b.z < a.x + a.z ? b : a));
    const setting: FoodSetting = {
      back,
      big: (size / 29) ** 0.8,
      grid,
      grow: (size / 29) ** 0.42,
      half,
      inEye: (cell, eye) =>
        Math.abs(cell.cx - eye.x) < 3.5 && Math.abs(cell.cz - eye.z) < 3.5,
      motion: motion === true,
      seed,
      side: organicSide(false),
      sides: eyeMiddles.filter((eye) => eye !== back),
      size,
      state: foliageState(),
      tile,
    };
    const under = canopy(setting);
    const isCanopy = grid.cells.map((cell) => !cell.eye && under(cell));

    // ---- The base, and each look's tiles as the code faces you
    const base = organicBase({ grid, tile });
    group.add(...base.objects);
    const tones = {} as Record<Id, THREE.Color[]>;
    for (const id of ids) {
      tones[id] = grid.cells.map((cell) =>
        tileTone(
          looks[id],
          cell,
          isCanopy[cell.index] === true,
          seed % 97,
          new THREE.Color(),
        ),
      );
    }

    // ---- The bodies every look shares
    const bodies = body(setting);
    bodies.group.userData.keep = true;
    group.add(bodies.group);
    const effects: Ambience[] = [];
    if (motion) {
      for (const effect of bodies.effects ?? []) {
        effects.push(effect);
        group.add(effect.object);
      }
    }

    // ---- A look's pieces and accents
    const lookParts = (id: Id): LookParts => {
      const look = looks[id];
      const random = createRandom(seed + 10);
      const parts = new THREE.Group();
      const sets: (Foliage | Pieces)[] = [];
      const tileOf = (cell: Module) => tones[id][cell.index] as THREE.Color;
      const own = new THREE.Color();
      const kit: PieceKit = {
        cards(poses, material) {
          if (poses.length === 0) return;
          const cards = new Foliage(
            poses,
            material.material,
            material.depth,
            random,
          );
          parts.add(cards.mesh);
          sets.push(cards);
        },
        group: parts,
        pose: (cell, y, width, tall, tone, options = {}) =>
          pieceOn(
            cell,
            y,
            new THREE.Vector3(width, tall, width),
            own.setHex(tone),
            tileOf(cell),
            random,
            { jitter: options.jitter ?? 0.28, tip: options.tip ?? 0.08 },
          ),
        random,
        solid(poses, geometry, material) {
          if (poses.length === 0) return;
          const set = new Pieces(poses, geometry, material);
          parts.add(set.mesh);
          sets.push(set);
        },
        tileOf,
      };
      pieces(setting, look, kit, id);
      const placed = accentMarks({
        colours: look.flecks,
        dark,
        grid,
        into: parts,
        kind: marks.kind ?? ((i) => (i % 3 === 0 ? "leaf" : "dot")),
        rand: random,
        share: marks.share ?? 0.5,
        where: marks.where ?? ((cell) => isCanopy[cell.index] === true),
      });
      const pale = new THREE.Color(look.stone[0]);
      return {
        accents: placed.placed.length,
        group: parts,
        sets,
        turn(k, t) {
          for (const set of sets) {
            set.mesh.visible = t < 0.995;
            set.turn(k);
          }
          paleMarks(placed.materials, pale, base.stone.uStone.value);
        },
      };
    };

    const living = new THREE.Group();
    living.userData.keep = true;
    group.add(living);
    const built: Partial<Record<Id, LookParts>> = {};
    const lookOf = (id: Id): LookParts => {
      let parts = built[id];
      if (!parts) {
        parts = lookParts(id);
        living.add(parts.group);
        built[id] = parts;
      }
      return parts;
    };

    const first = ids[0] as Id;
    let current: Id = first;
    let turned = 0;
    const onTurn = (t: number) => {
      turned = t;
      const curves = turnCurves(t, motion === true);
      base.turn(t, curves, margin);
      setFoliageTurn(setting.state, curves);
      lookOf(current).turn(curves.k, t);
      foldBody(bodies.group, curves.k);
    };
    group.userData.onTurn = onTurn;
    group.userData.applyOptions = (options: { colour: string }) => {
      current = (ids as readonly string[]).includes(options.colour)
        ? (options.colour as Id)
        : first;
      for (const id of ids) {
        const parts = id === current ? lookOf(id) : built[id];
        if (parts) parts.group.visible = id === current;
      }
      bodies.paint?.(current);
      const look = looks[current];
      base.paint(
        { bed: look.ground[1] as number, stone: look.stone },
        (cell) => tones[current][cell.index] as THREE.Color,
      );
      group.userData.accentCount = lookOf(current).accents;
      onTurn(turned);
    };
    if (motion) {
      group.userData.onFrame = (time: number) => {
        setting.state.uTime.value = time;
        bodies.frame?.(time);
      };
      group.userData.effects = effects;
    }
    frameHero(group, {
      footprint: (t) => tile * base.widthAt(t, margin),
      half,
      tallest: bodies.tallest,
      tile,
    });
    /** For checks: each look's cards and pieces, built on demand */
    group.userData.pieceSets = (id: Id): PlacedSet[] => lookOf(id).sets;
    group.userData.applyOptions({ colour: choice?.colour ?? first });
    return group;
  };
}

/** The dark modules round a ring (a tier's rim, a plate's edge): each point's nearest free dark module within 1.3, the piece standing on the point itself. */
export function ringHomes(
  grid: ModuleGrid,
  points: readonly THREE.Vector3[],
  accept: (cell: Module) => boolean = () => true,
): { at: THREE.Vector3; cell: Module }[] {
  const taken = new Set<number>();
  const out: { at: THREE.Vector3; cell: Module }[] = [];
  for (const at of points) {
    const cell = grid.nearestDark(
      at.x,
      at.z,
      1.3,
      (c) => !taken.has(c.index) && accept(c),
    );
    if (!cell) continue;
    taken.add(cell.index);
    out.push({ at, cell });
  }
  return out;
}

/** Points round a circle on the floor (`count` of them, from angle `from`), at height `y`. */
export const circlePoints = (
  radius: number,
  count: number,
  y = 0,
  from = 0,
  x = 0,
  z = 0,
) =>
  Array.from({ length: count }, (_, i) => {
    const a = from + (i / count) * Math.PI * 2;
    return new THREE.Vector3(
      x + Math.cos(a) * radius,
      y,
      z + Math.sin(a) * radius,
    );
  });

// ---- Painting

const painter = (seed: number) => createRandom(seed * 7919 + 211);

/** A soft round spot, its edge fading out. */
function spot(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
  alpha = 1,
) {
  const fill = context.createRadialGradient(x, y, 0, x, y, radius);
  fill.addColorStop(0, colour);
  fill.addColorStop(1, `${colour}00`);
  context.globalAlpha = alpha;
  context.fillStyle = fill;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  context.globalAlpha = 1;
}

/**
 * Turned metal (steel, brass, copper) for a lathe body or a tray: fine
 * brushing round the turn and a few soft bands of light and shade along
 * the profile. `base`, `light`, `deep` are CSS colours.
 * Example: `metalTexture("#c8ccd2", "#f4f6f8", "#7a8088")` for steel.
 */
export function metalTexture(
  base: string,
  light: string,
  deep: string,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(23);
    const bands = context.createLinearGradient(0, 0, 0, 256);
    bands.addColorStop(0, deep);
    bands.addColorStop(0.18, base);
    bands.addColorStop(0.34, light);
    bands.addColorStop(0.5, base);
    bands.addColorStop(0.72, deep);
    bands.addColorStop(0.86, base);
    bands.addColorStop(1, light);
    context.fillStyle = bands;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 160; k++) {
      context.strokeStyle = random() < 0.5 ? light : deep;
      context.globalAlpha = 0.06 + random() * 0.1;
      context.lineWidth = 0.6 + random();
      const y = random() * 256;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(256, y + (random() - 0.5) * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  });
}

/**
 * A flat metal top seen from above (a tray, a thali, a plate's well):
 * fine circles of brushing round its middle and a soft sheen, deeper at
 * the edges. Map it with `offset` 0.5 and `repeat` 1 / its width when its
 * UVs are in modules (`trayBody`), or as is on a disc.
 */
export function metalTopTexture(
  base: string,
  light: string,
  deep: string,
): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    const random = painter(59);
    const fall = context.createRadialGradient(200, 190, 20, 256, 256, 380);
    fall.addColorStop(0, light);
    fall.addColorStop(0.45, base);
    fall.addColorStop(1, deep);
    context.fillStyle = fall;
    context.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 140; k++) {
      context.strokeStyle = random() < 0.5 ? light : deep;
      context.globalAlpha = 0.05 + random() * 0.08;
      context.lineWidth = 0.8 + random() * 1.4;
      context.beginPath();
      context.arc(256, 256, 6 + random() * 360, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
    spot(context, 330, 300, 120, light, 0.18);
  });
}

/** A liquid's top seen from above (chai, broth, a chutney): deeper towards its rim, a few oil drops and a soft sheen. Map it on a flat disc. */
export function liquidTexture({
  base,
  deep,
  drops,
  sheen = "#ffffff",
  specks,
}: {
  base: string;
  deep: string;
  /** Small round drops of oil or cream (none if left out) */
  drops?: string;
  sheen?: string;
  /** Fine specks of spice or herb (none if left out) */
  specks?: string;
}): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(29);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    const rim = context.createRadialGradient(128, 128, 60, 128, 128, 128);
    rim.addColorStop(0, `${deep}00`);
    rim.addColorStop(1, `${deep}cc`);
    context.fillStyle = rim;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 12; k++) {
      spot(
        context,
        40 + random() * 176,
        40 + random() * 176,
        14 + random() * 26,
        deep,
        0.25,
      );
    }
    if (drops) {
      for (let k = 0; k < 26; k++) {
        const x = 30 + random() * 196;
        const y = 30 + random() * 196;
        const r = 2 + random() * 6;
        context.globalAlpha = 0.55;
        context.strokeStyle = drops;
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.stroke();
        context.globalAlpha = 1;
      }
    }
    if (specks) {
      context.fillStyle = specks;
      for (let k = 0; k < 90; k++) {
        context.fillRect(
          30 + random() * 196,
          30 + random() * 196,
          1.5 + random() * 2,
          1.2 + random() * 1.6,
        );
      }
    }
    spot(context, 92, 84, 46, sheen, 0.22);
  });
}

/**
 * Cooked rice: a pale ground crowded with small grains at all angles, a
 * few patches of coloured grains (saffron, `streak`) and specks
 * (`specks`, whole spice). `curls` lays thin crescents over it (fried
 * onion) and `herb` small leaves (mint, coriander). Repeats both ways.
 */
export function riceTexture({
  base = "#f4ecd8",
  curls,
  grain = "#fffaf0",
  herb,
  specks,
  streak,
}: {
  base?: string;
  curls?: string;
  grain?: string;
  herb?: string;
  specks?: string;
  streak?: readonly string[];
}): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(31);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    const patches: [number, number, number, string][] = [];
    for (const colour of streak ?? []) {
      for (let k = 0; k < 4; k++) {
        patches.push([
          random() * 256,
          random() * 256,
          26 + random() * 30,
          colour,
        ]);
      }
    }
    const tint = (x: number, y: number) => {
      for (const [px, py, r, colour] of patches) {
        for (const ox of [-256, 0, 256]) {
          for (const oy of [-256, 0, 256]) {
            if (
              Math.hypot(x - px - ox, y - py - oy) <
              r * (0.6 + random() * 0.5)
            ) {
              return colour;
            }
          }
        }
      }
      return grain;
    };
    for (let k = 0; k < 1400; k++) {
      const x = random() * 256;
      const y = random() * 256;
      context.save();
      context.translate(x, y);
      context.rotate(random() * Math.PI);
      context.fillStyle = "rgba(120,90,50,0.22)";
      context.beginPath();
      context.ellipse(0.8, 1, 5.2, 1.9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = tint(x, y);
      context.beginPath();
      context.ellipse(0, 0, 5, 1.8, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (specks) {
      context.fillStyle = specks;
      for (let k = 0; k < 60; k++) {
        context.save();
        context.translate(random() * 256, random() * 256);
        context.rotate(random() * Math.PI);
        context.fillRect(-3, -1, 6 + random() * 4, 2);
        context.restore();
      }
    }
    if (curls) {
      context.strokeStyle = curls;
      context.lineCap = "round";
      for (let k = 0; k < 90; k++) {
        const x = random() * 256;
        const y = random() * 256;
        const from = random() * Math.PI * 2;
        context.lineWidth = 1.6 + random() * 1.4;
        context.beginPath();
        context.arc(
          x,
          y,
          3.5 + random() * 4,
          from,
          from + 1.4 + random() * 1.4,
        );
        context.stroke();
      }
    }
    if (herb) {
      context.fillStyle = herb;
      for (let k = 0; k < 36; k++) {
        context.save();
        context.translate(random() * 256, random() * 256);
        context.rotate(random() * Math.PI);
        context.beginPath();
        context.ellipse(0, 0, 3.4, 1.7, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }
  });
}

/**
 * Fried pastry: golden, paler where it puffed, small blisters (light
 * bubbles with a deeper ring) and a few browner spots. `base` the
 * pastry's golden tone (CSS).
 */
export function pastryTexture(base = "#e0a64e"): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(37);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 40; k++) {
      spot(
        context,
        random() * 256,
        random() * 256,
        14 + random() * 26,
        "#f6cf86",
        0.5,
      );
    }
    for (let k = 0; k < 24; k++) {
      spot(
        context,
        random() * 256,
        random() * 256,
        8 + random() * 16,
        "#b86e26",
        0.45,
      );
    }
    for (let k = 0; k < 90; k++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = 2 + random() * 5;
      context.fillStyle = "rgba(140,70,16,0.28)";
      context.beginPath();
      context.arc(x + 0.8, y + 1, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(246,196,112,0.55)";
      context.beginPath();
      context.arc(x, y, r * 0.8, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/** A banana leaf along its length (u): a paler midrib in the middle (v 0.5), fine parallel veins across it, a deeper green towards the edges. */
export function bananaLeafTexture(
  light = "#7cbf4a",
  deep = "#3e8a2c",
): THREE.CanvasTexture {
  return paintTexture(512, 256, (context) => {
    const random = painter(41);
    const across = context.createLinearGradient(0, 0, 0, 256);
    across.addColorStop(0, deep);
    across.addColorStop(0.42, light);
    across.addColorStop(0.58, light);
    across.addColorStop(1, deep);
    context.fillStyle = across;
    context.fillRect(0, 0, 512, 256);
    // Veins run from the midrib out to the edges, slanting along the leaf
    for (let x = -60; x < 560; x += 5) {
      context.strokeStyle = random() < 0.3 ? "#2e6a22" : "#a6d878";
      context.globalAlpha = 0.18 + random() * 0.14;
      context.lineWidth = 1;
      for (const sign of [-1, 1]) {
        context.beginPath();
        context.moveTo(x, 128);
        context.lineTo(x + 34, 128 + sign * 128);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    const rib = context.createLinearGradient(0, 116, 0, 140);
    rib.addColorStop(0, "#b8e090");
    rib.addColorStop(0.5, "#e2f4c4");
    rib.addColorStop(1, "#a8d07e");
    context.fillStyle = rib;
    context.fillRect(0, 120, 512, 16);
  });
}

/** Frosting or icing: a soft colour with paler swirls left by a palette knife, round the turn. */
export function frostingTexture(
  base: string,
  light: string,
): THREE.CanvasTexture {
  return paintTexture(256, 128, (context) => {
    const random = painter(43);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 26; k++) {
      context.strokeStyle = light;
      context.globalAlpha = 0.18 + random() * 0.2;
      context.lineWidth = 3 + random() * 6;
      const y = random() * 128;
      context.beginPath();
      context.moveTo(random() * 256, y);
      context.quadraticCurveTo(
        random() * 256,
        y + (random() - 0.5) * 30,
        random() * 256,
        y + (random() - 0.5) * 20,
      );
      context.stroke();
    }
    context.globalAlpha = 1;
  });
}

/**
 * A cake tier's icing, laid out for `latheBody(roundedDiscProfile(...))`:
 * that lathe runs its v from the foot's middle (0) up the side (about
 * 0.125 at the foot's edge to 0.875 at the top edge, most of the height in
 * the middle) and over the top to its middle (1). `base` and `light` paint
 * the icing with soft palette-knife sweeps round the turn; `drip` glazes
 * the top and runs down the upper side in rounded drips of mixed length.
 * Example: `tierTexture({ base: "#f2b0c2", light: "#fcdbe4", drip: "#a8183a" })`.
 */
export function tierTexture({
  base,
  drip,
  light,
}: {
  base: string;
  drip?: string;
  light: string;
}): THREE.CanvasTexture {
  return paintTexture(512, 256, (context) => {
    const random = painter(61);
    context.fillStyle = base;
    context.fillRect(0, 0, 512, 256);
    for (let k = 0; k < 44; k++) {
      context.strokeStyle = light;
      context.globalAlpha = 0.14 + random() * 0.22;
      context.lineWidth = 4 + random() * 9;
      const y = 36 + random() * 210;
      const x = random() * 512;
      context.beginPath();
      context.moveTo(x - 90, y);
      context.quadraticCurveTo(
        x,
        y + (random() - 0.5) * 10,
        x + 90 + random() * 80,
        y + (random() - 0.5) * 6,
      );
      context.stroke();
    }
    context.globalAlpha = 1;
    if (!drip) return;
    // The glaze over the top and the rim, then drips down the side (canvas
    // y 32 is the top edge; y 96 about three quarters of the way up)
    context.fillStyle = drip;
    context.fillRect(0, 0, 512, 42);
    let x = -6;
    while (x < 512) {
      const width = 9 + random() * 15;
      const length = 30 + random() * 66;
      context.beginPath();
      context.moveTo(x, 38);
      context.lineTo(x + width, 38);
      context.lineTo(x + width, 38 + length - width / 2);
      context.arc(
        x + width / 2,
        38 + length - width / 2,
        width / 2,
        0,
        Math.PI,
      );
      context.closePath();
      context.fill();
      x += width * (0.75 + random() * 0.7);
    }
    // A wet sheen along the glaze
    context.fillStyle = "#ffffff";
    context.globalAlpha = 0.14;
    context.fillRect(0, 44, 512, 3);
    context.globalAlpha = 1;
  });
}

/** A woven cloth or mat in two colours: soft checks with a fine weave (a table mat, a napkin). */
export function clothTexture(
  a: string,
  b: string,
  checks = 6,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = a;
    context.fillRect(0, 0, 256, 256);
    const w = 256 / checks;
    context.fillStyle = b;
    context.globalAlpha = 0.45;
    for (let i = 0; i < checks; i += 2) {
      context.fillRect(i * w, 0, w * 0.55, 256);
      context.fillRect(0, i * w, 256, w * 0.55);
    }
    context.globalAlpha = 0.12;
    context.fillStyle = "#000000";
    for (let y = 0; y < 256; y += 3) context.fillRect(0, y, 256, 1);
    for (let x = 0; x < 256; x += 3) context.fillRect(x, 0, 1, 256);
    context.globalAlpha = 1;
  });
}

/**
 * A woven mat (palm, cane, straw): `strands` strands each way going over
 * and under, every strand lit across its width with fine fibres along it.
 * Repeat it so a strand is under a module wide.
 */
export function weaveTexture(
  light: string,
  deep: string,
  strands = 8,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const w = 256 / strands;
    context.fillStyle = deep;
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < strands; i++) {
      for (let j = 0; j < strands; j++) {
        const x = i * w;
        const y = j * w;
        // Along x where i + j is even, along y where it's odd
        const along = (i + j) % 2 === 0;
        const across = along
          ? context.createLinearGradient(x, y, x, y + w)
          : context.createLinearGradient(x, y, x + w, y);
        across.addColorStop(0, deep);
        across.addColorStop(0.2, light);
        across.addColorStop(0.75, light);
        across.addColorStop(1, deep);
        context.fillStyle = across;
        context.fillRect(x + 1, y + 1, w - 2, w - 2);
        context.globalAlpha = 0.1;
        context.fillStyle = "#000000";
        for (let k = 4; k < w - 3; k += 4) {
          if (along) context.fillRect(x + 2, y + k, w - 4, 1);
          else context.fillRect(x + k, y + 2, 1, w - 4);
        }
        context.globalAlpha = 1;
      }
    }
  });
}

/**
 * A block-printed cloth: a plain `ground` with small rosettes of `motif`
 * set `rows` to a side, every other row shifted half a step, over a fine
 * weave. Repeats both ways.
 */
export function printTexture(
  ground: string,
  motif: string,
  rows = 6,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = ground;
    context.fillRect(0, 0, 256, 256);
    const step = 256 / rows;
    const rosette = (x: number, y: number) => {
      context.fillStyle = motif;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        context.beginPath();
        context.ellipse(
          x + Math.cos(a) * step * 0.13,
          y + Math.sin(a) * step * 0.13,
          step * 0.09,
          step * 0.05,
          a,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      context.beginPath();
      context.arc(x, y, step * 0.05, 0, Math.PI * 2);
      context.fill();
    };
    context.globalAlpha = 0.85;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < rows; i++) {
        const x = (i + 0.5 + (j % 2) * 0.5) * step;
        const y = (j + 0.5) * step;
        rosette(x, y);
        if (x > 256 - step * 0.3) rosette(x - 256, y);
      }
    }
    context.globalAlpha = 0.07;
    context.fillStyle = "#000000";
    for (let y = 0; y < 256; y += 2) context.fillRect(0, y, 256, 1);
    for (let x = 0; x < 256; x += 3) context.fillRect(x, 0, 1, 256);
    context.globalAlpha = 1;
  });
}

/**
 * A thin crisp crepe (a dosa, a pancake): golden with a lacy net of
 * browner holes and paler patches. Repeats both ways.
 */
export function crepeTexture(
  base = "#dca048",
  lace = "#9a5a1c",
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(67);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 30; k++) {
      spot(
        context,
        random() * 256,
        random() * 256,
        16 + random() * 30,
        "#f2cc84",
        0.45,
      );
    }
    for (let k = 0; k < 16; k++) {
      spot(
        context,
        random() * 256,
        random() * 256,
        12 + random() * 24,
        "#b8701e",
        0.4,
      );
    }
    // The lace: small brown rings, crowded, some open
    for (let k = 0; k < 260; k++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = 1.5 + random() * 4;
      context.strokeStyle = lace;
      context.globalAlpha = 0.25 + random() * 0.3;
      context.lineWidth = 0.8 + random() * 1.2;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  });
}

/**
 * A seared surface (a patty, a steak, a slab of paneer): `base` brown with
 * small darker `char` flecks crowded over it and a few slightly lighter
 * glints. Repeats both ways.
 */
export function searTexture(base: string, char: string): THREE.CanvasTexture {
  return paintTexture(256, 128, (context) => {
    const random = painter(73);
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 128);
    context.fillStyle = char;
    for (let k = 0; k < 420; k++) {
      context.globalAlpha = 0.25 + random() * 0.45;
      context.beginPath();
      context.arc(
        random() * 256,
        random() * 128,
        0.8 + random() * 2.6,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.fillStyle = "#ffffff";
    for (let k = 0; k < 50; k++) {
      context.globalAlpha = 0.06 + random() * 0.08;
      context.beginPath();
      context.ellipse(
        random() * 256,
        random() * 128,
        3 + random() * 5,
        1 + random() * 1.5,
        random() * Math.PI,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.globalAlpha = 1;
  });
}

/** A baked top for a lathe dome (a bun, a biscuit): `base` at the profile's end (the crown) fading to `deep` at its foot, a few paler patches, sesame seeds if `seeds`. */
export function bakedTexture(
  base: string,
  deep: string,
  seeds = 0,
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(47);
    const fall = context.createLinearGradient(0, 0, 0, 256);
    fall.addColorStop(0, base);
    fall.addColorStop(1, deep);
    context.fillStyle = fall;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 30; k++) {
      spot(
        context,
        random() * 256,
        random() * 256,
        10 + random() * 20,
        "#f2c88a",
        0.3,
      );
    }
    for (let k = 0; k < seeds; k++) {
      const x = random() * 256;
      const y = 40 + random() * 200;
      context.save();
      context.translate(x, y);
      context.rotate(random() * Math.PI);
      context.fillStyle = "rgba(120,70,20,0.35)";
      context.beginPath();
      context.ellipse(0.6, 0.8, 3.6, 2, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff6dc";
      context.beginPath();
      context.ellipse(0, 0, 3.4, 1.8, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  });
}

/**
 * A round cut face for a slice's cap (`cutSliceGeometry` from the solids):
 * `rim` round the outside, `flesh` inside, and `swirl` drawn as soft
 * rings (cured meat's fat, a fish cake's spiral).
 */
export function sliceFaceTexture(
  rim: string,
  flesh: string,
  swirl?: string,
): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = rim;
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = flesh;
    context.beginPath();
    context.arc(64, 64, 54, 0, Math.PI * 2);
    context.fill();
    if (swirl) {
      context.strokeStyle = swirl;
      context.lineWidth = 5;
      context.globalAlpha = 0.7;
      context.beginPath();
      for (let k = 0; k < 120; k++) {
        const a = (k / 120) * Math.PI * 5;
        const r = 6 + k * 0.36;
        const x = 64 + Math.cos(a) * r;
        const y = 64 + Math.sin(a) * r;
        if (k === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      context.globalAlpha = 1;
    }
  });
}

/** Noodles seen from above in their broth: soft wavy strands crossing, paler on top. Repeats both ways. */
export function noodleTexture(
  noodle = "#f4dc9a",
  shade = "#c89a4a",
): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(53);
    context.fillStyle = shade;
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 70; k++) {
      const y0 = random() * 256;
      const turn = random() * Math.PI;
      context.save();
      context.translate(128, 128);
      context.rotate(turn);
      context.translate(-128, -128);
      for (const [colour, width] of [
        ["rgba(120,80,20,0.35)", 7],
        [noodle, 4.5],
      ] as const) {
        context.strokeStyle = colour;
        context.lineWidth = width;
        context.beginPath();
        for (let x = -60; x <= 316; x += 6) {
          const y =
            y0 + Math.sin(x * 0.09 + k) * 6 + Math.sin(x * 0.23 + k * 2) * 2;
          if (x === -60) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.restore();
    }
  });
}

// ---- Bodies

/**
 * A smooth profile for `latheBody` through control points (`[radius,
 * height]` pairs from the foot's middle round the outside and back in over
 * the top), so a pot, a cup, a kettle or a stand is a few numbers.
 * Example: `latheBody(smoothProfile([[0, 0], [3, 0], [5, 3], [3, 6], [3.4, 6.4], [0, 6]]))`.
 */
export function smoothProfile(
  points: readonly (readonly [number, number])[],
  samples = 48,
): [number, number][] {
  const curve = new THREE.SplineCurve(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
  );
  return curve
    .getPoints(samples)
    .map((p) => [Math.max(0, p.x), p.y] as [number, number]);
}

/** An open vessel's shape: from a narrow foot to a rounded lip, with a wall. */
export interface Vessel {
  /** Radius and height at the lip (outside) */
  radius: number;
  depth: number;
  /** Radius at the foot */
  foot: number;
  /** The wall's thickness */
  wall: number;
  /** 0 a straight taper (a cup, a tumbler), 1 a round bowl */
  round?: number;
  /** A low ring foot under it, this tall (0 for none) */
  ring?: number;
}

/**
 * An open vessel for `latheBody` (a bowl, a cup, a tumbler, a katori, a
 * plate with a deep well): its outside from the foot to a rounded lip and
 * its inside back down to a floor. `inside(f)` is the inside's radius and
 * height at fill `f` (0 the floor, 1 the lip), where a liquid's top
 * (`fillDisc`) goes.
 * Example: `const bowl = vesselProfile({ radius: 6, depth: 4, foot: 2.6, wall: 0.3, round: 1 })`.
 */
export function vesselProfile({
  depth,
  foot,
  radius,
  ring = 0,
  round = 0.6,
  wall,
}: Vessel): {
  inside: (f: number) => { r: number; y: number };
  profile: [number, number][];
} {
  const outer = (v: number) => {
    const s = Math.sin((v * Math.PI) / 2);
    return foot + (radius - foot) * (v + (s - v) * round);
  };
  const steps = 14;
  const profile: [number, number][] = [[0, 0]];
  if (ring > 0) {
    profile.push(
      [foot * 0.92, 0],
      [foot * 0.96, ring * 0.6],
      [foot * 0.9, ring],
    );
  } else {
    profile.push([foot - 0.08, 0], [foot, 0.06]);
  }
  for (let k = 1; k <= steps; k++) {
    const v = k / steps;
    profile.push([outer(v), ring + (depth - ring) * v * 0.98]);
  }
  // The lip, rounded
  const lip = wall * 0.5;
  profile.push([radius - lip * 0.2, depth + lip * 0.4]);
  profile.push([radius - wall * 0.5, depth + lip * 0.6]);
  profile.push([radius - wall, depth]);
  const floor = Math.max(ring, 0) + wall;
  const inside = (f: number) => {
    const v = Math.min(1, Math.max(0, f));
    return {
      r: Math.max(0, outer(v) - wall),
      y: floor + (depth - floor) * v,
    };
  };
  for (let k = steps - 1; k >= 0; k--) {
    const { r, y } = inside(k / steps);
    profile.push([r, y]);
  }
  profile.push([0, floor]);
  return { inside, profile };
}

/** A liquid or food's flat top inside a vessel (`vesselProfile`'s `inside`): a disc `radius` wide at `y`, painted by `map`. */
export function fillDisc(
  radius: number,
  y: number,
  material: THREE.Material,
  segments = 48,
): THREE.Mesh {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, segments).rotateX(-Math.PI / 2),
    material,
  );
  disc.position.y = y;
  disc.receiveShadow = true;
  return disc;
}

/** A rounded square's outline, `halfX` by `halfZ` (in the shape's x and y), its corners rounded by `corner`. */
export function roundedRect(
  halfX: number,
  halfZ: number,
  corner: number,
): THREE.Shape {
  const c = Math.min(corner, halfX, halfZ);
  const shape = new THREE.Shape();
  shape.moveTo(-halfX + c, -halfZ);
  shape.lineTo(halfX - c, -halfZ);
  shape.quadraticCurveTo(halfX, -halfZ, halfX, -halfZ + c);
  shape.lineTo(halfX, halfZ - c);
  shape.quadraticCurveTo(halfX, halfZ, halfX - c, halfZ);
  shape.lineTo(-halfX + c, halfZ);
  shape.quadraticCurveTo(-halfX, halfZ, -halfX, halfZ - c);
  shape.lineTo(-halfX, -halfZ + c);
  shape.quadraticCurveTo(-halfX, -halfZ, -halfX + c, -halfZ);
  return shape;
}

/**
 * A tray or board standing on y = 0: a rounded square `half` wide each
 * way, `height` thick with bevelled edges, and (with `rim`) a raised lip
 * round its edge `rim.width` wide and `rim.height` tall (a steel or brass
 * tray). Its caps' UVs are in modules: give a map `repeat` of about
 * `1 / (2 * half)`. Returns the group and the height of the floor on it.
 * Example: `trayBody({ half: 15, height: 0.6, corner: 2.4, material, rim: { width: 0.6, height: 0.5 } })`.
 */
export function trayBody({
  corner,
  half,
  height,
  material,
  rim,
  rimMaterial,
}: {
  corner: number;
  half: number;
  height: number;
  material: THREE.Material;
  rim?: { height: number; width: number };
  rimMaterial?: THREE.Material;
}): { group: THREE.Group; top: number } {
  const group = new THREE.Group();
  const bevel = Math.min(0.18, height * 0.3);
  const slab = new THREE.ExtrudeGeometry(roundedRect(half, half, corner), {
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 8,
    depth: Math.max(0.01, height - bevel * 2),
  });
  slab.rotateX(-Math.PI / 2).translate(0, bevel, 0);
  const floor = new THREE.Mesh(slab, material);
  floor.castShadow = true;
  floor.receiveShadow = true;
  group.add(floor);
  if (rim) {
    const outline = roundedRect(half, half, corner);
    outline.holes.push(
      roundedRect(
        half - rim.width,
        half - rim.width,
        Math.max(0.1, corner - rim.width),
      ),
    );
    const lipBevel = Math.min(rim.width * 0.4, 0.2);
    const lip = new THREE.ExtrudeGeometry(outline, {
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: lipBevel,
      bevelThickness: lipBevel,
      curveSegments: 8,
      depth: Math.max(0.01, rim.height - lipBevel * 2),
    });
    lip.rotateX(-Math.PI / 2).translate(0, height + lipBevel, 0);
    const edge = new THREE.Mesh(lip, rimMaterial ?? material);
    edge.castShadow = true;
    edge.receiveShadow = true;
    group.add(edge);
  }
  return { group, top: height };
}

/**
 * A raised stand (a cake stand, a fruit stand): a round foot, a waisted
 * stem and a flat plate with a rounded rim, `radius` wide and `height`
 * tall to the plate's top. Returns the geometry; its plate's top is at
 * `height`.
 */
export function standGeometry(
  radius: number,
  height: number,
  foot = radius * 0.5,
): THREE.LatheGeometry {
  const stem = Math.max(0.3, radius * 0.12);
  const plate = Math.max(0.35, height * 0.12);
  return latheBody(
    smoothProfile([
      [0, 0],
      [foot, 0],
      [foot * 0.98, height * 0.06],
      [foot * 0.6, height * 0.14],
      [stem * 1.3, height * 0.3],
      [stem, height * 0.55],
      [stem * 1.6, height - plate * 1.2],
      [radius * 0.7, height - plate],
      [radius, height - plate * 0.6],
      [radius * 1.01, height - plate * 0.1],
      [radius * 0.96, height],
      [0, height],
    ]),
    72,
  );
}

/**
 * A cake tier's profile for `latheBody`: a straight side `height` tall,
 * its top edge rounded by `round` and its foot just eased, so a stack of
 * them reads as iced tiers (the solids' `roundedDiscProfile` bulges its
 * whole side in a half ellipse, which on a tall tier reads as a cushion).
 * It has the same nine points as `roundedDiscProfile`, so `tierTexture`
 * lies on it the same way: v 0.125 at the foot's edge, 0.625 where the
 * top edge starts to round, 0.875 at the top edge, 1 at the top's middle.
 */
export function tierProfile(
  radius: number,
  height: number,
  round: number,
): [number, number][] {
  const r = Math.min(round, height / 3, radius / 3);
  return [
    [0, 0],
    [radius - r * 0.25, 0],
    [radius, r * 0.3],
    [radius, height * 0.35],
    [radius, height * 0.62],
    [radius, height - r],
    [radius - r * 0.3, height - r * 0.3],
    [radius - r, height],
    [0, height],
  ];
}

/**
 * A ring of piped beads lying flat (the shell border round a cake tier's
 * foot or top edge, a pie's crimp): `count` soft beads round a circle
 * `radius` across, each `bead` thick, nestling a little into what it
 * stands on (y = 0).
 * Example: `new THREE.Mesh(beadRingGeometry({ radius: 7, bead: 0.36, count: 58 }), cream)`.
 */
export function beadRingGeometry({
  bead,
  count,
  radius,
}: {
  bead: number;
  count: number;
  radius: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.TorusGeometry(radius, bead, 10, count * 8);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    const cx = Math.cos(a) * radius;
    const cz = Math.sin(a) * radius;
    // Fullest in each bead's middle, pinched between beads
    const f = 0.6 + 0.4 * Math.abs(Math.cos((a * count) / 2)) ** 0.7;
    position.setXYZ(
      i,
      cx + (x - cx) * f,
      y * f + bead * 0.75,
      cz + (z - cz) * f,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A heap (rice in a pot, a mound of sweets, a dome of frosting): a smooth
 * round dome `radius` wide and `height` tall, lumpy by `lumps` (a share of
 * its height), its UVs running round it (u) and from its foot to its top
 * (v) for a repeating texture.
 */
export function moundGeometry({
  height,
  lumps = 0.06,
  radius,
  seed = 1,
}: {
  height: number;
  lumps?: number;
  radius: number;
  seed?: number;
}): THREE.BufferGeometry {
  const steps = 16;
  const profile: [number, number][] = [];
  for (let k = steps; k >= 0; k--) {
    const f = k / steps;
    profile.push([radius * f, height * (1 - f ** 2.2) ** 0.75]);
  }
  const geometry = latheBody(profile, 64);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const a = Math.atan2(v.z, v.x);
    const r = Math.hypot(v.x, v.z);
    const bump =
      Math.sin(a * 7 + seed) * Math.sin(r * 1.3 + seed * 2) +
      0.6 * Math.sin(a * 13 - seed) * Math.cos(r * 2.1);
    // Lumps fade out at the foot, so it sits on what it is in
    const fade = Math.min(1, (radius - r) / (radius * 0.25));
    position.setY(i, v.y + bump * lumps * height * fade);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A leaf laid as a plate (a banana leaf): `length` along x and `width`
 * across, its ends rounded, its edges curling up by `curl`, a little
 * wavy. UVs run along it (u) and across (v) for `bananaLeafTexture`.
 */
export function leafPlateGeometry({
  curl = 0.5,
  length,
  width,
}: {
  curl?: number;
  length: number;
  width: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(length, width, 48, 14);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const u = (2 * x) / length;
    const w = (2 * z) / width;
    // Its ends rounded: narrower towards each end
    const outline = Math.max(0, 1 - Math.min(1, Math.abs(u)) ** 5) ** 0.5;
    const zz = z * Math.max(0.04, outline);
    const lift =
      curl * w * w + 0.06 * Math.sin(u * 9 + w * 2) * Math.abs(w) + 0.08;
    position.setXYZ(i, x, lift, zz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A thin sheet rolled up (a dosa, a crepe, a wrap): `length` along x,
 * about `radius` round, the sheet wound `turns` times in a spiral so its
 * open ends show the roll, a little narrower towards the end at +x by
 * `taper`, its middle at height `radius` (it lies on y = 0). Draw it
 * double-sided. UVs: u along it, v round the spiral.
 */
export function rollGeometry({
  length,
  radius,
  taper = 0.12,
  turns = 1.6,
}: {
  length: number;
  radius: number;
  taper?: number;
  turns?: number;
}): THREE.BufferGeometry {
  const along = 48;
  const round = Math.round(56 * turns);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i++) {
    const u = i / along;
    const x = (u - 0.5) * length;
    const scale = 1 - taper * u;
    for (let j = 0; j <= round; j++) {
      const v = j / round;
      // From the inside out, the sheet's outer edge ending along the bottom
      const a = -Math.PI / 2 - (1 - v) * turns * Math.PI * 2;
      const r =
        radius *
        scale *
        (0.55 + 0.45 * v) *
        (1 + 0.025 * Math.sin(u * 23 + v * 9));
      const y = radius * scale + Math.sin(a) * r;
      const z = Math.cos(a) * r;
      positions.push(x, y, z);
      uvs.push(u * 3, v * turns);
    }
  }
  const per = round + 1;
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < round; j++) {
      const a = i * per + j;
      const b = a + per;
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

/**
 * A square sheet laid over a round top (a slice of cheese over a patty, a
 * cloth over a small table): `size` across, flat over the middle out to
 * `over` from it, its corners falling softly by `fall` past that and
 * drawn in a little. Its middle lies on y = 0. Draw it double-sided.
 */
export function drapeGeometry({
  fall,
  over,
  size,
}: {
  fall: number;
  over: number;
  size: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(size, size, 20, 20).rotateX(
    -Math.PI / 2,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const reach = Math.max(0.01, size * Math.SQRT1_2 - over);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const past = Math.max(0, Math.hypot(x, z) - over) / reach;
    const pull = 1 - 0.14 * past;
    position.setXYZ(
      i,
      x * pull,
      -fall * past ** 1.6 + 0.02 * Math.sin(x * 3 + z * 2),
      z * pull,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A frilled ring (a lettuce leaf under a bun, a ruffled hem): from `inner`
 * out to `radius`, rising and falling in `waves` waves `lift` high and
 * drooping a little at its edge, coloured per vertex from `heart` to a
 * paler `edge` (give it a white material). Lies on y = 0. Draw it
 * double-sided.
 */
export function frillGeometry({
  edge,
  heart,
  inner,
  lift,
  radius,
  waves,
}: {
  edge: number;
  heart: number;
  inner: number;
  lift: number;
  radius: number;
  waves: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.RingGeometry(inner, radius, 120, 5).rotateX(
    -Math.PI / 2,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const from = new THREE.Color(heart);
  const to = new THREE.Color(edge);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    const f = (Math.hypot(x, z) - inner) / (radius - inner);
    const wave = Math.sin(a * waves) + 0.45 * Math.sin(a * waves * 2.3 + 1);
    position.setY(i, lift * f * wave * 0.6 - lift * 0.5 * f * f);
    c.copy(from).lerp(to, f ** 1.5);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Sticks standing in a bundle (fries in a cup, breadsticks in a jar):
 * `count` square sticks `thick` across within `radius` of the middle,
 * their feet on y = 0, `height` tall give or take a fifth, leaning out a
 * little. One geometry (positions and normals).
 */
export function bundleGeometry({
  count,
  height,
  radius,
  seed = 1,
  thick,
}: {
  count: number;
  height: number;
  radius: number;
  seed?: number;
  thick: number;
}): THREE.BufferGeometry {
  const random = painter(seed + 90);
  const sticks: THREE.BufferGeometry[] = [];
  const turn = new THREE.Euler();
  for (let k = 0; k < count; k++) {
    const a = random() * Math.PI * 2;
    const r = radius * Math.sqrt(random());
    const tall = height * (0.8 + random() * 0.4);
    const stick = new THREE.BoxGeometry(thick, tall, thick).translate(
      0,
      tall / 2,
      0,
    );
    // Spun about its own length first, then leant outwards
    stick.rotateY(random() * Math.PI);
    const lean = 0.08 + (r / Math.max(radius, 0.01)) * 0.22;
    turn.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    stick.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn));
    stick.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
    sticks.push(stick);
  }
  return mergeParts(...sticks);
}

/** A tube along a smooth path (a kettle's spout or handle, chopsticks, a coil): `radius` one for all or tapering from the first to the second. */
export function tubeAlong(
  points: readonly THREE.Vector3[],
  radius: number | readonly [number, number],
  segments = 48,
  radial = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone()));
  const geometry = new THREE.TubeGeometry(
    curve,
    segments,
    typeof radius === "number" ? radius : radius[0],
    radial,
    false,
  );
  if (typeof radius !== "number") {
    // Taper: scale each ring about its centre
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const rings = segments + 1;
    const per = radial + 1;
    const centre = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let ring = 0; ring < rings; ring++) {
      const f = ring / segments;
      curve.getPointAt(f, centre);
      const scale = (radius[0] + (radius[1] - radius[0]) * f) / radius[0];
      for (let j = 0; j < per; j++) {
        const i = ring * per + j;
        v.fromBufferAttribute(position, i)
          .sub(centre)
          .multiplyScalar(scale)
          .add(centre);
        position.setXYZ(i, v.x, v.y, v.z);
      }
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

/**
 * A kettle or teapot on y = 0, its spout towards +x: a round body turned
 * from a few points, a domed lid with a knob, a curved spout and a looped
 * handle opposite it. `radius` its widest, `height` to the lid's top.
 * Returns the group and where the spout's mouth is (for steam).
 */
export function kettle({
  height,
  material,
  radius,
  trim,
}: {
  height: number;
  material: THREE.Material;
  radius: number;
  /** The lid's knob and the handle (the body's material if left out) */
  trim?: THREE.Material;
}): { group: THREE.Group; spout: THREE.Vector3 } {
  const group = new THREE.Group();
  const r = radius;
  const h = height;
  const body = new THREE.Mesh(
    latheBody(
      smoothProfile([
        [0, 0],
        [r * 0.62, 0],
        [r * 0.9, h * 0.12],
        [r, h * 0.34],
        [r * 0.9, h * 0.56],
        [r * 0.62, h * 0.68],
        [r * 0.58, h * 0.72],
        [r * 0.66, h * 0.76],
        [r * 0.52, h * 0.88],
        [r * 0.2, h * 0.95],
        [r * 0.14, h * 0.97],
        [r * 0.16, h],
        [0, h],
      ]),
      56,
    ),
    material,
  );
  group.add(body);
  const spoutFoot = new THREE.Vector3(r * 0.86, h * 0.3, 0);
  const mouth = new THREE.Vector3(r * 1.62, h * 0.78, 0);
  group.add(
    new THREE.Mesh(
      tubeAlong(
        [
          spoutFoot,
          new THREE.Vector3(r * 1.2, h * 0.36, 0),
          new THREE.Vector3(r * 1.42, h * 0.56, 0),
          mouth,
        ],
        [r * 0.17, r * 0.08],
        24,
        12,
      ),
      material,
    ),
  );
  group.add(
    new THREE.Mesh(
      tubeAlong(
        [
          new THREE.Vector3(-r * 0.62, h * 0.66, 0),
          new THREE.Vector3(-r * 1.25, h * 0.66, 0),
          new THREE.Vector3(-r * 1.32, h * 0.4, 0),
          new THREE.Vector3(-r * 0.96, h * 0.2, 0),
        ],
        r * 0.08,
        24,
        10,
      ),
      trim ?? material,
    ),
  );
  for (const child of group.children) {
    child.castShadow = true;
    child.receiveShadow = true;
  }
  return { group, spout: mouth };
}

// ---- Pieces (each about 1 across, standing on y = 0)

/** A piped rosette of cream: a star-ridged cone twisted to a soft point, about 1 across and 0.9 tall. */
export function rosetteGeometry(ridges = 8): THREE.BufferGeometry {
  const rows = 14;
  const around = ridges * 6;
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const r = 0.5 * (1 - v) ** 0.75 * (1 - 0.15 * Math.sin(v * Math.PI));
    const twist = v * 1.6;
    const y = 0.9 * (1 - (1 - v) ** 1.6);
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const ridge = 1 + 0.16 * Math.cos(ridges * (a + twist)) * (1 - v * 0.6);
      positions.push(Math.cos(a) * r * ridge, y, Math.sin(a) * r * ridge);
    }
  }
  const per = around + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * per + i;
      const b = a + per;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A round fruit or sweet, about 1 across standing on y = 0: `"berry"` a
 * smooth ball with a little crown (a blueberry), `"drupe"` a ball of small
 * bumps (a raspberry), `"laddoo"` a ball of tiny fried pearls.
 */
export function ballGeometry(
  kind: "berry" | "drupe" | "laddoo",
): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(
    0.5,
    kind === "laddoo" ? 5 : 3,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    let r = 0.5;
    if (kind === "drupe") {
      r *=
        1 +
        0.07 *
          Math.abs(
            Math.sin(v.x * 11) * Math.sin(v.y * 11) * Math.sin(v.z * 11),
          ) **
            0.5;
      r *= 1 + 0.12 * v.y;
    } else if (kind === "laddoo") {
      r *=
        1 +
        0.035 *
          (Math.sin(v.x * 31) +
            Math.sin(v.y * 29 + 1) +
            Math.sin(v.z * 33 + 2));
    } else if (v.y > 0.86) {
      r *= 0.94;
    }
    position.setXYZ(i, v.x * r, v.y * r * 0.94 + 0.47, v.z * r);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A strawberry lying on its side, about 1 long: a plump cone with pale
 * seeds and a green leafy cap, coloured per vertex (give it a white tone).
 */
export function strawberryGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.5, 28, 20);
  const position = body.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    // Narrow to a soft tip below, broad shoulders under the cap
    const f = 0.42 + 0.58 * ((y + 0.5) / 1) ** 0.55;
    position.setXYZ(i, x * f * 0.95, y * 1.05, z * f * 0.95);
  }
  body.computeVertexNormals();
  const cap = new THREE.CircleGeometry(0.34, 10);
  const rim = cap.attributes.position as THREE.BufferAttribute;
  for (let i = 1; i < rim.count; i++) {
    const a = Math.atan2(rim.getY(i), rim.getX(i));
    const r = 0.34 * (0.55 + 0.45 * Math.abs(Math.cos(a * 2.5)));
    rim.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  cap.rotateX(-Math.PI / 2).translate(0, 0.53, 0);
  cap.computeVertexNormals();
  const merged = mergeParts(body, cap);
  const at = merged.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(at.count * 3);
  const red = new THREE.Color(0xd8_1e_2c);
  const deep = new THREE.Color(0x9a_10_1c);
  const seed = new THREE.Color(0xf6_d8_7a);
  const leaf = new THREE.Color(0x3e_7a_24);
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const y = at.getY(i);
    const z = at.getZ(i);
    const speck = Math.sin(x * 61 + y * 37) * Math.sin(z * 53 - y * 29);
    if (y > 0.5) c.copy(leaf);
    else if (speck > 0.82) c.copy(seed);
    else c.copy(red).lerp(deep, Math.max(0, -y) * 0.8);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  merged.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  // On its side, its tip towards +x
  merged.rotateZ(Math.PI / 2 - 0.2).translate(0, 0.42, 0);
  return merged;
}

/**
 * A macaron, about 1 across and 0.6 tall: two domed shells and a paler
 * filling, coloured per vertex (shells 0.8 grey, filling white), so its
 * tone is the filling and the shells a shade deeper.
 */
export function macaronGeometry(): THREE.BufferGeometry {
  // Each shell's profile runs from its foot's middle round its outside to its top's middle
  const lower = latheBody(
    [
      [0, 0],
      [0.28, 0.01],
      [0.44, 0.06],
      [0.5, 0.14],
      [0.48, 0.2],
      [0.4, 0.24],
      [0, 0.24],
    ],
    28,
  );
  const filling = new THREE.CylinderGeometry(0.43, 0.43, 0.1, 28).translate(
    0,
    0.29,
    0,
  );
  const upper = latheBody(
    [
      [0, 0],
      [0.4, 0],
      [0.48, 0.04],
      [0.5, 0.1],
      [0.44, 0.18],
      [0.28, 0.23],
      [0, 0.24],
    ],
    28,
  ).translate(0, 0.34, 0);
  const merged = mergeParts(lower, filling, upper);
  const at = merged.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i);
    const v = y > 0.235 && y < 0.345 ? 1 : 0.8;
    colour.set([v, v, v], i * 3);
  }
  merged.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return merged;
}

/** A coil of fried batter (a jalebi): a thick lumpy tube in a flat spiral of two and a half turns, about 1 across. */
export function coilGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  const turns = 2.5;
  for (let k = 0; k <= 60; k++) {
    const f = k / 60;
    const a = f * turns * Math.PI * 2;
    const r = 0.06 + 0.36 * f;
    points.push(
      new THREE.Vector3(
        Math.cos(a) * r,
        0.09 + 0.02 * Math.sin(a * 3),
        Math.sin(a) * r,
      ),
    );
  }
  const geometry = tubeAlong(points, 0.085, 120, 8);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, position.getY(i) * (1 + 0.15 * Math.sin(x * 23 + z * 19)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A dumpling (a gyoza): a half moon lying on a flat, fried base, its top
 * pinched to a pleated ridge, coloured per vertex (pale skin, the base
 * browned; give it a white tone). About 1 long.
 */
export function dumplingGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 40, 18);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const skin = new THREE.Color(0xee_c8_8c);
  const fried = new THREE.Color(0xa0_52_14);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    // An ellipsoid 1 long, its base flattened on y = 0
    const y = Math.max(position.getY(i), -0.32) * 0.56 + 0.18;
    const t = y / 0.46;
    // Pinched to a ridge along the top, pleated, and bent to a half moon
    const z =
      position.getZ(i) * 0.46 * (1 - 0.7 * t ** 3) + 0.12 * (1 - (2 * x) ** 2);
    position.setXYZ(i, x, y + 0.035 * Math.sin(x * 38) * t ** 4, z);
    c.copy(fried).lerp(skin, Math.min(1, t / 0.55) ** 0.6);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A soft-boiled egg cut in half, lying cut face up: white, and a deep orange yolk, coloured per vertex (give it a white tone). About 1 long. */
export function eggHalfGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(
    0.5,
    24,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  geometry.rotateX(Math.PI).scale(0.66, 0.5, 0.5).translate(0, 0.25, 0);
  const cap = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);
  cap.scale(0.66, 1, 0.5).translate(0, 0.25, 0);
  const merged = mergeParts(geometry, cap);
  const position = merged.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const white = new THREE.Color(0xff_fb_f2);
  const yolk = new THREE.Color(0xf2_8a_14);
  const jam = new THREE.Color(0xe0_6a_0a);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / 0.66;
    const z = position.getZ(i) / 0.5;
    const y = position.getY(i);
    const d = Math.hypot(x + 0.06, z);
    if (y > 0.249 && d < 0.27) c.copy(jam).lerp(yolk, d / 0.27);
    else c.copy(white);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  merged.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return merged;
}

/** Geometries (indexed or not) as one, positions and normals only (no other attributes); each keeps its smooth normals. */
function mergeParts(...parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  for (const one of parts) {
    if (!one.attributes.normal) one.computeVertexNormals();
    const part = one.toNonIndexed();
    positions.push(
      ...(part.attributes.position as THREE.BufferAttribute).array,
    );
    normals.push(...(part.attributes.normal as THREE.BufferAttribute).array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return out;
}

/** A chilli: a curved tapering pod lying along x with a short green stalk, coloured per vertex (pod white, so its tone is its colour; the stalk green). About 1 long. */
export function chilliGeometry(): THREE.BufferGeometry {
  const pod = tubeAlong(
    [
      new THREE.Vector3(-0.5, 0.1, 0),
      new THREE.Vector3(-0.15, 0.11, 0.06),
      new THREE.Vector3(0.2, 0.09, 0.04),
      new THREE.Vector3(0.48, 0.05, -0.08),
    ],
    [0.1, 0.02],
    24,
    10,
  );
  const stalk = tubeAlong(
    [
      new THREE.Vector3(-0.5, 0.1, 0),
      new THREE.Vector3(-0.6, 0.13, 0),
      new THREE.Vector3(-0.66, 0.18, 0.02),
    ],
    0.035,
    6,
    6,
  );
  const merged = mergeParts(pod, stalk);
  const position = merged.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const green = new THREE.Color(0x3a_6a_1e);
  for (let i = 0; i < position.count; i++) {
    const c = position.getX(i) < -0.52 ? green : new THREE.Color(1, 1, 1);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  merged.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return merged;
}

/** A thin ring lying flat (a slice of onion, a ring of spring onion): about 1 across, `thick` the ring's share. */
export function ringGeometry(thick = 0.12): THREE.BufferGeometry {
  return new THREE.TorusGeometry(0.5 - thick / 2, thick / 2, 8, 28)
    .rotateX(-Math.PI / 2)
    .translate(0, thick / 2, 0);
}

/** A stick lying along x with rounded ends (a fry, a stick of cinnamon, a wafer): 1 long, `thick` square. */
export function stickGeometry(thick = 0.16): THREE.BufferGeometry {
  return new THREE.CapsuleGeometry(thick / 2, 1 - thick, 3, 6)
    .rotateZ(Math.PI / 2)
    .scale(1, 0.9, 1)
    .translate(0, thick * 0.45, 0);
}

/** An irregular lump (a piece of meat, a potato, a crumb): a ball pushed about, flatter than tall, about 1 across. `seed` varies it. */
export function lumpGeometry(seed = 1): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(0.5, 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n =
      1 +
      0.16 * Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 - seed) +
      0.1 * Math.sin(v.y * 9 + seed * 2);
    position.setXYZ(i, v.x * n * 1.08, v.y * n * 0.62 + 0.28, v.z * n * 0.92);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A round flat bake with a soft edge (a biscuit, a cookie, a patty), about 1 across and `tall` high, standing on y = 0. */
export function biscuitGeometry(tall = 0.2): THREE.LatheGeometry {
  return latheBody(
    [
      [0, 0],
      [0.44, 0],
      [0.5, tall * 0.35],
      [0.48, tall * 0.85],
      [0.4, tall],
      [0, tall * 1.02],
    ],
    28,
  );
}

/** A small round sweet pressed with a thumb (a peda): a soft thick disc with a dimple in its top, about 1 across, standing on y = 0. */
export function pedaGeometry(): THREE.LatheGeometry {
  return latheBody(
    [
      [0, 0],
      [0.42, 0],
      [0.5, 0.12],
      [0.49, 0.26],
      [0.42, 0.34],
      [0.24, 0.36],
      [0.12, 0.31],
      [0, 0.3],
    ],
    32,
  );
}

/**
 * A flower head of many frilled petals (a marigold): a low dome in rings
 * of ruffles, about 1 across and 0.4 high, standing on y = 0, coloured
 * per vertex darker in its folds (give it the petals' tone).
 */
export function marigoldGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(0.5, 5);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i).normalize();
    const a = Math.atan2(n.z, n.x);
    const b = Math.acos(Math.max(-1, Math.min(1, n.y)));
    const ring = Math.abs(Math.sin(b * 9));
    const frill = 0.5 + 0.5 * Math.sin(a * 23 + b * 31);
    const r = 0.5 * (0.84 + 0.1 * ring + 0.08 * frill);
    const y = Math.max(0, (n.y + 0.25) * r * 0.62);
    position.setXYZ(i, n.x * r, y, n.z * r);
    const shade = 0.6 + 0.4 * (0.5 * ring + 0.5 * frill);
    colour.set([shade, shade, shade], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A thin flat sheet (silver leaf on a sweet, a slice of cheese), lying on y = 0 with its edges a little wavy: 1 across. */
export function sheetGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, 0.02 + 0.02 * Math.sin(x * 9 + z * 7));
  }
  geometry.computeVertexNormals();
  return geometry;
}
