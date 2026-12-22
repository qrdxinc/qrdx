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
  smoothStep,
  type TileFamilies,
  tileTone,
  turnCurves,
} from "./organic-kit";
import {
  flames,
  foldBody,
  latheBody,
  type PiecePose,
  Pieces,
  type PlacedSet,
  pieceOn,
  smoothLathe,
} from "./organic-solids";
import { paintTexture } from "./parts";
import { QUIET } from "./tile";
import type { BuildContext } from "./types";

/**
 * Festivals in the organic look, on the frozen organic kit, its solids and
 * the food kit's ideas: a scene scaffold (`festiveScene`) with lamps whose
 * flames ride on their pieces, and the festive things more than one scene
 * draws: light flower heads and garlands along any curve, paper and metal
 * lanterns that glow, candles, pumpkins, powder heaps, a raised rangoli,
 * and painted floors (powder splashes, a kolam).
 *
 * The rules are the kit's: from straight above a plain code (the dark
 * modules in the subject's family, the light ones cream); at an angle the
 * tiles pale to stone and the festival stands on them. Bodies fold or
 * shrink away as the code turns to face you; pieces come down onto their
 * own dark modules, never further than the kit's reach. Flames, glows and
 * anything in the air are built only with motion on. Nothing is loaded:
 * every picture is painted when the scene is built.
 */

// ---- The scaffold

/** A festive scene's look: its tile families, accent colours and the paving's stone at an angle. */
export interface FestiveLook extends TileFamilies {
  /** The accent marks' colours on a few tiles under the subject, seen from above */
  flecks: readonly number[];
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
}

/** What a festive scene's builders are handed: the code, its sizes, the eyes and the view. */
export interface FestiveSetting {
  /** The finder eye at the back of the angled view (behind the subject) */
  back: THREE.Vector3;
  /** Bigger pieces on a long link: `(size / 29) ** 0.8` (widths) */
  big: number;
  grid: ModuleGrid;
  /** Heights on a long link: `(size / 29) ** 0.42` */
  grow: number;
  half: number;
  /** Whether a module is in the finder eye whose middle is `eye` */
  inEye: (cell: Module, eye: THREE.Vector3) => boolean;
  motion: boolean;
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

/** A flame's wick: where it is at turn `k` (0 standing, 1 faced), and how big the flame is. */
export interface Wick {
  at: (k: number, out: THREE.Vector3) => THREE.Vector3;
  size: number;
}

/** The bodies every look shares: they stand on y = 0 and fold (or shrink) away. */
export interface FestiveBody<Id extends string> {
  /** Air (petals, puffs, smoke): built only with motion on */
  effects?: Ambience[];
  /** Each frame with motion on */
  frame?: (time: number) => void;
  group: THREE.Group;
  /** Repaints the bodies for a look */
  paint?: (id: Id) => void;
  /** The highest point of the scene, for framing */
  tallest: number;
  /** How the bodies go as the code turns; `foldBody(group, k)` when left out */
  turn?: (k: number, t: number) => void;
  /** Flames that stand on the bodies (every look draws them with its own) */
  wicks?: Wick[];
}

/** What a look's piece builder is handed: its own random stream, its tiles and the ways to add things. */
export interface FestiveKit {
  /** Adds one instanced set of cards (leaves, petals); null when there are none */
  cards: (
    poses: CardPose[],
    material: { depth: THREE.Material; material: THREE.Material },
  ) => Foliage | null;
  /** Adds an effect (glow, air): call it only with `setting.motion` on */
  effect: (ambience: Ambience) => void;
  /** A flame on every piece of a set: its wick at `local` in the piece's own unit size, `size` for each */
  flamesOn: (
    set: Pieces | null,
    local: THREE.Vector3,
    size: (pose: PiecePose) => number,
  ) => void;
  /** Called on each frame with motion on */
  frame: (each: (time: number) => void) => void;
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
  /** Adds one instanced set of pieces; null when there are none */
  solid: (
    poses: PiecePose[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
  ) => Pieces | null;
  /** A dark module's faced tone in this look */
  tileOf: (cell: Module) => THREE.Color;
  /** Called on each turn, after the cards and pieces have moved */
  turn: (each: (k: number, t: number) => void) => void;
}

interface LookParts {
  accents: number;
  effects: Ambience[];
  frame: (time: number) => void;
  group: THREE.Group;
  sets: (Foliage | Pieces)[];
  turn: (k: number, t: number) => void;
}

/** A flame's place on a piece of a set at turn `k`. */
function pieceWick(
  set: Pieces,
  index: number,
  local: THREE.Vector3,
): (k: number, out: THREE.Vector3) => THREE.Vector3 {
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const flat = new THREE.Quaternion();
  return (k, out) => {
    const pose = set.poses[index] as PiecePose;
    set.at(index, k, p);
    q.copy(pose.quaternion).slerp(flat, k);
    s.set(
      pose.scale.x + (0.94 - pose.scale.x) * k,
      pose.scale.y + (0.02 - pose.scale.y) * k,
      pose.scale.z + (0.94 - pose.scale.z) * k,
    );
    return out.copy(local).multiply(s).applyQuaternion(q).add(p);
  };
}

/**
 * A festive scene's build, the way `foodScene` (the food kit) does a
 * dish, with what festivals add: flames that ride on lamps and candles
 * (`kit.flamesOn`) or stand on the bodies (`wicks`), a look's own effects
 * and frame, and bodies that may shrink away rather than fold (`turn`).
 * Every look draws its pieces from the same random stream, so the scene is
 * laid out alike in each. `userData.pieceSets(id)` is for the no-scatter
 * test.
 *
 * - `canopy(setting)` picks the modules under the subject (the canopy
 *   family); the rest are the ground family, the eyes their own.
 * - `body(setting)` builds the shared bodies.
 * - `pieces(setting, look, kit, id)` adds a look's pieces and cards.
 * - `marks` shapes the accents (on canopy modules unless `where` says).
 * - `margin`: how far the slab reaches past the code at an angle.
 * - `flameColours`: the glow round each flame.
 */
export function festiveScene<Id extends string, Look extends FestiveLook>({
  body,
  canopy,
  flameColours,
  ids,
  looks,
  margin = 0.5,
  marks = {},
  pieces,
}: {
  body: (setting: FestiveSetting) => FestiveBody<Id>;
  canopy: (setting: FestiveSetting) => (cell: Module) => boolean;
  flameColours?: readonly number[];
  ids: readonly Id[];
  looks: Record<Id, Look>;
  margin?: number;
  marks?: {
    kind?: (i: number) => MarkKind;
    share?: number;
    where?: (cell: Module) => boolean;
  };
  pieces: (
    setting: FestiveSetting,
    look: Look,
    kit: FestiveKit,
    id: Id,
  ) => void;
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
    const setting: FestiveSetting = {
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

    // ---- A look's pieces, flames and accents
    const lookParts = (id: Id): LookParts => {
      const look = looks[id];
      const random = createRandom(seed + 10);
      const parts = new THREE.Group();
      const sets: (Foliage | Pieces)[] = [];
      const own: Ambience[] = [];
      const turns: ((k: number, t: number) => void)[] = [];
      const frames: ((time: number) => void)[] = [];
      const wicks: Wick[] = [...(bodies.wicks ?? [])];
      const tileOf = (cell: Module) => tones[id][cell.index] as THREE.Color;
      const colour = new THREE.Color();
      const kit: FestiveKit = {
        cards(poses, material) {
          if (poses.length === 0) return null;
          const cards = new Foliage(
            poses,
            material.material,
            material.depth,
            random,
          );
          parts.add(cards.mesh);
          sets.push(cards);
          return cards;
        },
        effect(ambience) {
          own.push(ambience);
          parts.add(ambience.object);
        },
        flamesOn(set, local, sizeOf) {
          if (!set) return;
          for (const [index, pose] of set.poses.entries()) {
            wicks.push({
              at: pieceWick(set, index, local),
              size: sizeOf(pose as PiecePose),
            });
          }
        },
        frame: (each) => frames.push(each),
        group: parts,
        pose: (cell, y, width, tall, tone, options = {}) =>
          pieceOn(
            cell,
            y,
            new THREE.Vector3(width, tall, width),
            colour.setHex(tone),
            tileOf(cell),
            random,
            { jitter: options.jitter ?? 0.28, tip: options.tip ?? 0.08 },
          ),
        random,
        solid(poses, geometry, material) {
          if (poses.length === 0) return null;
          const set = new Pieces(poses, geometry, material);
          parts.add(set.mesh);
          sets.push(set);
          return set;
        },
        tileOf,
        turn: (each) => turns.push(each),
      };
      pieces(setting, look, kit, id);

      // The flames: one instanced set for the look, read from their wicks
      const places = wicks.map(() => new THREE.Vector3());
      const fire =
        wicks.length > 0
          ? flames(
              places,
              wicks.map((wick) => wick.size),
              flameColours,
            )
          : null;
      if (fire) {
        parts.add(fire.mesh);
        frames.push(fire.frame);
        if (motion) {
          fire.glow.setActive(false);
          own.push(fire.glow);
          parts.add(fire.glow.object);
        }
      }
      const placed = accentMarks({
        colours: look.flecks,
        dark,
        grid,
        into: parts,
        kind: marks.kind ?? ((i) => (i % 3 === 0 ? "round" : "dot")),
        rand: random,
        share: marks.share ?? 0.5,
        where: marks.where ?? ((cell) => isCanopy[cell.index] === true),
      });
      const pale = new THREE.Color(look.stone[0]);
      return {
        accents: placed.placed.length,
        effects: own,
        frame(time) {
          for (const each of frames) each(time);
        },
        group: parts,
        sets,
        turn(k, t) {
          for (const set of sets) {
            set.mesh.visible = t < 0.995;
            set.turn(k);
          }
          if (fire) {
            for (const [i, wick] of wicks.entries()) {
              wick.at(k, places[i] as THREE.Vector3);
            }
            fire.shown(1 - smoothStep(0.02, 0.3, k));
          }
          for (const each of turns) each(k, t);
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
      if (bodies.turn) bodies.turn(curves.k, t);
      else foldBody(bodies.group, curves.k);
      lookOf(current).turn(curves.k, t);
    };
    group.userData.onTurn = onTurn;
    group.userData.applyOptions = (options: { colour: string }) => {
      current = (ids as readonly string[]).includes(options.colour)
        ? (options.colour as Id)
        : first;
      for (const id of ids) {
        const parts = id === current ? lookOf(id) : built[id];
        if (parts) {
          parts.group.visible = id === current;
          for (const effect of parts.effects) {
            effect.setActive(motion === true && id === current);
          }
        }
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
        lookOf(current).frame(time);
      };
      // Every look's effects are listed now (the stage takes its list once); only the shown one is on
      group.userData.effects = [
        ...effects,
        ...ids.flatMap((id) => lookOf(id).effects),
      ];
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

/** A body's flame: at `at` on a group that folds with `foldBody` (its y shrinks with the group's scale). */
export function bodyWick(
  group: THREE.Object3D,
  at: THREE.Vector3,
  size: number,
): Wick {
  return {
    at: (_k, out) =>
      out.set(at.x * group.scale.x, at.y * group.scale.y, at.z * group.scale.z),
    size,
  };
}

// ---- Materials

/**
 * A piece's part in its own colour (gold caps, a stem, a wick), whatever
 * the piece's tone, easing to its tile's tone with the kit's `uTidy` as
 * the code faces you, like `pieceMaterial`. `glow` lights it from inside
 * (a lantern's glass) until the code faces you.
 */
export function fixedPieceMaterial(
  state: FoliageState,
  options: THREE.MeshStandardMaterialParameters = {},
  glow = 0,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.5,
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
        "diffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)} * (1.0 - uTidy);`,
      );
  };
  material.customProgramCacheKey = () => `festive-fixed-${glow}`;
  return material;
}

// ---- Joining coloured parts

/** One part of a joined geometry: its shape, where it goes and its colour (per vertex shading kept if it has one). */
export interface ColouredPart {
  colour: THREE.Color;
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
}

/**
 * Parts as one geometry with a colour per vertex (position, normal,
 * colour), so many flowers or beads are one draw call. A part's own
 * `color` attribute (shading) multiplies its colour. The parts'
 * geometries are kept (share one shape between many parts).
 */
export function joinColoured(
  parts: readonly ColouredPart[],
): THREE.BufferGeometry {
  let vertices = 0;
  for (const part of parts) {
    vertices += (part.geometry.attributes.position as THREE.BufferAttribute)
      .count;
  }
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colours = new Float32Array(vertices * 3);
  const index: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let at = 0;
  for (const part of parts) {
    const position = part.geometry.attributes.position as THREE.BufferAttribute;
    const normal = part.geometry.attributes.normal as THREE.BufferAttribute;
    const shade = part.geometry.attributes.color as
      | THREE.BufferAttribute
      | undefined;
    normalMatrix.getNormalMatrix(part.matrix);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(part.matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      const s = shade ? shade.getX(i) : 1;
      positions.set([p.x, p.y, p.z], (at + i) * 3);
      normals.set([n.x, n.y, n.z], (at + i) * 3);
      colours.set(
        [part.colour.r * s, part.colour.g * s, part.colour.b * s],
        (at + i) * 3,
      );
    }
    if (part.geometry.index) {
      for (let i = 0; i < part.geometry.index.count; i++) {
        index.push(at + part.geometry.index.getX(i));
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
  joined.setIndex(index);
  return joined;
}

// ---- Flowers and garlands

/**
 * A marigold head, light enough to use by the hundred: a puffed ball of
 * ruffled petal rings about 1 across and 0.8 tall standing on y = 0,
 * shaded per vertex darker in its folds (give it the petals' tone). About
 * 120 triangles at the default 5 `rings` by 12 `around`; `marigoldHead(4, 8)`
 * (about 64) is enough for heads threaded by the hundred on garlands.
 */
export function marigoldHead(rings = 5, around = 12): THREE.BufferGeometry {
  const profile: [number, number][] = [];
  for (let k = 0; k <= rings; k++) {
    const b = (k / rings) * Math.PI;
    profile.push([Math.max(0, 0.5 * Math.sin(b)), 0.4 - 0.4 * Math.cos(b)]);
  }
  const geometry = latheBody(profile, around);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const a = Math.atan2(z, x);
    const ruffle = 0.5 + 0.5 * Math.sin(a * 6 + y * 19);
    const out = 1 + 0.1 * ruffle;
    position.setXYZ(i, x * out, y, z * out);
    const s = 0.62 + 0.38 * ruffle;
    shade.set([s, s, s], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return smoothLathe(geometry);
}

/** A jasmine bud: a small pointed white bead about 0.5 across and 0.8 tall, standing on y = 0. */
export function jasmineBud(): THREE.BufferGeometry {
  const profile: [number, number][] = [];
  for (let k = 0; k <= 5; k++) {
    const v = k / 5;
    profile.push([
      0.25 * Math.sin(Math.PI * v ** 0.8) * (1 - 0.3 * v),
      v * 0.8,
    ]);
  }
  return latheBody(profile, 8);
}

/** A sagging swag between two points (a garland, a string of lanterns), `sag` lower at its middle. */
export function swag(
  from: THREE.Vector3,
  to: THREE.Vector3,
  sag: number,
): THREE.CatmullRomCurve3 {
  const points = Array.from({ length: 9 }, (_, k) => {
    const f = k / 8;
    return from
      .clone()
      .lerp(to, f)
      .setY(from.y + (to.y - from.y) * f - sag * 4 * f * (1 - f));
  });
  return new THREE.CatmullRomCurve3(points);
}

/**
 * A garland along any curve as one geometry coloured per vertex: flower
 * heads (`marigoldHead`) threaded along it every `step`, `size` across, in
 * `colours` by turns, with a jasmine bud between every `jasmine` heads (0
 * for none). `head` swaps the flower (a lighter `marigoldHead(4, 8)` when
 * there are hundreds). Draw it with `new THREE.MeshStandardMaterial({
 * vertexColors: true })`; it is a body (fold or shrink it with the turn).
 * Example: `garland({ curve: swag(a, b, 2), step: 0.7, size: 0.8, colours: [0xf28a12, 0xffba1c] })`.
 */
export function garland({
  colours,
  curve,
  head: given,
  jasmine = 0,
  size,
  step,
}: {
  colours: readonly number[];
  curve: THREE.Curve<THREE.Vector3>;
  head?: THREE.BufferGeometry;
  jasmine?: number;
  size: number;
  step: number;
}): THREE.BufferGeometry {
  const head = given ?? marigoldHead();
  const bud = jasmineBud();
  const count = Math.max(2, Math.round(curve.getLength() / step));
  const parts: ColouredPart[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const white = new THREE.Color(0xff_fb_f0);
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const at = curve.getPointAt(u);
    const along = curve.getTangentAt(u);
    // Threaded: each head's axis along the string, its middle on it
    const q = new THREE.Quaternion().setFromUnitVectors(up, along);
    const isBud = jasmine > 0 && i % (jasmine + 1) === jasmine;
    const scale = isBud ? size * 0.9 : size;
    const centre = at
      .clone()
      .addScaledVector(along, -(isBud ? 0.4 : 0.4) * scale);
    parts.push({
      colour: isBud
        ? white
        : new THREE.Color(colours[i % colours.length] as number),
      geometry: isBud ? bud : head,
      matrix: new THREE.Matrix4().compose(
        centre,
        q.multiply(
          new THREE.Quaternion().setFromAxisAngle(up, (i * 2.4) % 6.28),
        ),
        new THREE.Vector3(scale, scale, scale),
      ),
    });
  }
  const joined = joinColoured(parts);
  if (!given) {
    head.dispose();
  }
  bud.dispose();
  return joined;
}

// ---- Lanterns, lamps and candles

/**
 * A round paper lantern about 1 across, standing on y = 0: a short red
 * tassel under it (0 to 0.3), a ribbed paper globe (0.3 to 1.3) between a
 * gold foot and cap, and a loop on top. Two groups: 0 the paper (give it
 * the lantern's tone, `pieceMaterial` with a glow), 1 the trim and
 * tassel (`fixedPieceMaterial` in gold). `ribs` grooves round it; `squash`
 * below 1 makes it wider than tall.
 */
export function paperLanternGeometry(
  ribs = 12,
  squash = 0.82,
): THREE.BufferGeometry {
  const rings = 9;
  const globe: [number, number][] = [];
  for (let k = 0; k <= rings; k++) {
    const b = (k / rings) * Math.PI;
    globe.push([
      Math.max(0.17, 0.5 * Math.sin(b)),
      0.3 + 0.5 * squash * (1 - Math.cos(b)),
    ]);
  }
  const top = 0.3 + squash;
  const paper = latheBody(
    [[0, 0.3], ...globe.map(([r, y]) => [r, y] as [number, number]), [0, top]],
    ribs * 3,
  );
  const position = paper.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.18) continue;
    const a = Math.atan2(z, x);
    // Shallow grooves between the ribs
    const groove = 1 - 0.05 * Math.abs(Math.cos((a * ribs) / 2)) ** 6;
    position.setX(i, x * groove);
    position.setZ(i, z * groove);
  }
  smoothLathe(paper);
  const trim = joinPlain([
    // The foot and the cap
    latheBody(
      [
        [0, 0.26],
        [0.2, 0.26],
        [0.21, 0.36],
        [0, 0.38],
      ],
      12,
    ),
    latheBody(
      [
        [0, top - 0.08],
        [0.21, top - 0.06],
        [0.2, top + 0.04],
        [0, top + 0.05],
      ],
      12,
    ),
    // The loop it hangs by
    new THREE.TorusGeometry(0.07, 0.018, 5, 10).translate(0, top + 0.12, 0),
    // The tassel: a knot and a soft fall of threads
    latheBody(
      [
        [0, 0],
        [0.07, 0.02],
        [0.05, 0.2],
        [0.04, 0.22],
        [0.065, 0.26],
        [0, 0.28],
      ],
      8,
    ),
  ]);
  return groupsOf([paper, trim]);
}

/**
 * A metal lantern standing on y = 0 about 1 across and 1.9 tall: a
 * stepped round foot, `sides` glass panels on a frame, a domed cap, a
 * ring to carry it by. Two groups: 0 the metal (`fixedPieceMaterial`,
 * brass), 1 the panels, mapped 0 to 1 across each panel and up it for a
 * cut-out picture (`lanternPanelTexture`).
 */
export function metalLanternGeometry(sides = 6): THREE.BufferGeometry {
  const r = 0.42;
  const y0 = 0.32;
  const y1 = 1.18;
  const metal = joinPlain([
    latheBody(
      [
        [0, 0],
        [0.48, 0],
        [0.5, 0.08],
        [0.42, 0.14],
        [0.44, 0.24],
        [r + 0.04, y0],
        [0, y0 + 0.02],
      ],
      sides,
    ),
    // The posts at the panels' corners
    ...Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return new THREE.CylinderGeometry(0.035, 0.035, y1 - y0, 5).translate(
        Math.cos(a) * (r + 0.01),
        (y0 + y1) / 2,
        Math.sin(a) * (r + 0.01),
      );
    }),
    // The dome, its finial and ring
    latheBody(
      [
        [0, y1 - 0.02],
        [r + 0.08, y1],
        [r + 0.06, y1 + 0.08],
        [0.34, y1 + 0.2],
        [0.2, y1 + 0.42],
        [0.06, y1 + 0.56],
        [0.08, y1 + 0.62],
        [0, y1 + 0.66],
      ],
      sides * 2,
    ),
    new THREE.TorusGeometry(0.1, 0.025, 5, 12).translate(0, y1 + 0.76, 0),
  ]);
  // The panels: one flat quad each, uv across and up
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const base = positions.length / 3;
    for (const [a, u] of [
      [a0, 0],
      [a1, 1],
    ] as const) {
      positions.push(Math.cos(a) * r, y0, Math.sin(a) * r);
      uvs.push(u, 0);
      positions.push(Math.cos(a) * r, y1, Math.sin(a) * r);
      uvs.push(u, 1);
    }
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const glass = new THREE.BufferGeometry();
  glass.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  glass.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  glass.setIndex(index);
  glass.computeVertexNormals();
  return groupsOf([metal, glass]);
}

/**
 * A lantern's panel: a metal lattice (`frame`) with holes cut in it
 * (crescents and stars, or a star alone, as `motif` says) showing warm
 * glass (`glass`), a little brighter at the middle. CSS colours.
 */
export function lanternPanelTexture(
  glass: string,
  frame: string,
  motif: "crescent" | "star" = "crescent",
): THREE.CanvasTexture {
  return paintTexture(128, 256, (context) => {
    context.fillStyle = frame;
    context.fillRect(0, 0, 128, 256);
    const warm = context.createRadialGradient(64, 128, 8, 64, 128, 130);
    warm.addColorStop(0, "#fff6d8");
    warm.addColorStop(0.5, glass);
    warm.addColorStop(1, glass);
    context.fillStyle = warm;
    const star = (x: number, y: number, outer: number, points = 5) => {
      context.beginPath();
      for (let k = 0; k < points * 2; k++) {
        const a = (k / (points * 2)) * Math.PI * 2 - Math.PI / 2;
        const d = k % 2 === 0 ? outer : outer * 0.45;
        context.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      context.closePath();
      context.fill();
    };
    // An arch-topped window, then the motif cut out of a plate over it
    context.beginPath();
    context.moveTo(18, 236);
    context.lineTo(18, 70);
    context.quadraticCurveTo(64, 6, 110, 70);
    context.lineTo(110, 236);
    context.closePath();
    context.fill();
    context.fillStyle = frame;
    context.fillRect(18, 150, 92, 10);
    context.fillRect(59, 70, 10, 166);
    context.fillStyle = warm;
    if (motif === "crescent") {
      context.beginPath();
      context.arc(64, 205, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = frame;
      context.beginPath();
      context.arc(74, 199, 19, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff4cc";
      star(40, 186, 7);
      star(88, 222, 5);
    } else {
      context.fillStyle = frame;
      context.fillRect(18, 176, 92, 60);
      context.fillStyle = "#fff4cc";
      star(64, 206, 20, 8);
    }
    // Small dots pierced round the arch
    context.fillStyle = "#ffe8a8";
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      context.beginPath();
      context.arc(64 + Math.cos(a) * 40, 78 + Math.sin(a) * 34, 3, 0, 7);
      context.fill();
    }
  });
}

/**
 * A pillar candle about 1 across and 1 tall standing on y = 0: a soft
 * melted rim round a hollow top and a short dark wick at 0.98. Coloured
 * per vertex (the wick dark), so its tone is the wax's.
 */
export function candleGeometry(): THREE.BufferGeometry {
  const geometry = latheBody(
    [
      [0, 0],
      [0.48, 0],
      [0.5, 0.04],
      [0.5, 0.86],
      [0.47, 0.94],
      [0.4, 0.92],
      [0.3, 0.88],
      [0.06, 0.88],
      [0.05, 1.02],
      [0, 1.04],
    ],
    20,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    const y = position.getY(i);
    // Drips down the rim
    if (r > 0.45 && y > 0.6) {
      const a = Math.atan2(position.getZ(i), position.getX(i));
      position.setY(i, y - 0.06 * Math.max(0, Math.sin(a * 5)) ** 3);
    }
    const s = r < 0.08 && y > 0.86 ? 0.15 : 1;
    shade.set([s, s, s], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return smoothLathe(geometry);
}

/**
 * A clay oil lamp (a diya), lighter than the solids' `lampGeometry` and
 * deeper: a round bowl drawn out to a pinched spout at +x, oil darker
 * inside (shaded per vertex, so give it the clay's tone), about 1 across
 * and 0.38 tall; its wick is at `DIYA_WICK`. About 250 triangles.
 */
export function diyaGeometry(): THREE.BufferGeometry {
  const geometry = latheBody(
    [
      [0, 0],
      [0.24, 0],
      [0.4, 0.08],
      [0.48, 0.24],
      [0.5, 0.36],
      [0.44, 0.38],
      [0.36, 0.24],
      [0.16, 0.18],
      [0, 0.18],
    ],
    18,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    const a = Math.atan2(z, x);
    const pinch = Math.max(0, Math.cos(a)) ** 6;
    position.setX(i, x * (1 + 0.5 * pinch));
    position.setZ(i, z * (1 - 0.3 * pinch));
    // The lip lifts a little at the spout
    if (y > 0.3) position.setY(i, y + 0.06 * pinch);
    const r = Math.hypot(x, z);
    const s = r < 0.38 && y < 0.3 && y > 0.1 ? 0.45 : 1;
    shade.set([s, s, s], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return smoothLathe(geometry);
}

/** Where a diya's flame stands on it, at its own size 1 */
export const DIYA_WICK = new THREE.Vector3(0.36, 0.34, 0);

/**
 * A round pumpkin about 1 across and 0.72 tall standing on y = 0, ribbed
 * in `ribs` lobes, with a curled stalk. Two groups: 0 the body (give it the
 * pumpkin's tone; the grooves are shaded per vertex), 1 the stalk
 * (`fixedPieceMaterial`). `rings` up and `around` steps a lobe set how
 * smooth it is (about 1,100 triangles at the defaults, 500 at 8 and 3).
 */
export function pumpkinGeometry(
  ribs = 10,
  rings = 12,
  around = 4,
): THREE.BufferGeometry {
  const profile: [number, number][] = [[0, 0.04]];
  for (let k = 1; k < rings; k++) {
    const b = (k / rings) * Math.PI;
    profile.push([0.5 * Math.sin(b), 0.36 - 0.34 * Math.cos(b)]);
  }
  profile.push([0.06, 0.66], [0, 0.62]);
  const body = latheBody(profile, ribs * around);
  const position = body.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    const a = Math.atan2(z, x);
    const lobe = Math.abs(Math.cos((a * ribs) / 2));
    const out = 0.9 + 0.1 * lobe ** 0.5;
    position.setXYZ(i, x * out, y, z * out);
    const s = 0.7 + 0.3 * lobe ** 0.6;
    shade.set([s, s, s], i * 3);
  }
  body.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  smoothLathe(body);
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.55, 0),
    new THREE.Vector3(0.02, 0.78, 0),
    new THREE.Vector3(0.1, 0.9, 0.02),
    new THREE.Vector3(0.2, 0.88, 0.05),
  ]);
  const stalk = new THREE.TubeGeometry(stalkCurve, 6, 0.06, 6, false);
  // The groups share one geometry: the stalk's shading is plain white
  return groupsOf([body, stalk], true);
}

/**
 * A heap of loose powder (colour, flour, sugar) about 1 across and `tall`
 * high standing on y = 0: a soft cone with a rounded top and a skirt that
 * spreads, a little lumpy. About 500 triangles (fewer with fewer
 * `segments` round and `rows` up).
 */
export function powderHeapGeometry(
  tall = 0.55,
  segments = 24,
  rows = 10,
): THREE.BufferGeometry {
  const profile: [number, number][] = [];
  for (let k = rows; k >= 0; k--) {
    const f = k / rows;
    // A skirt that flares at the foot, a cone, a rounded top
    const y = tall * (1 - f) ** 1.25 * (1 - 0.35 * (1 - f) ** 6);
    profile.push([0.5 * f, y]);
  }
  const geometry = latheBody(profile, segments);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const lump = 0.03 * Math.sin(a * 5 + r * 9) * Math.min(1, r * 4);
    position.setY(i, Math.max(0, position.getY(i) + lump * tall));
  }
  return smoothLathe(geometry);
}

/**
 * A long leaf (sugarcane, turmeric, a mango leaf on a string) from its
 * foot at the origin along +x: rising at `rise` radians and bending down
 * to `droop` by its tip, widest in the middle, pointed, its halves folded
 * up a little from the midrib. Shaded per vertex (pale midrib, darker
 * edges) for `joinColoured`; draw it double-sided. 4 triangles a segment.
 */
export function leafBlade({
  droop,
  fold = 0.25,
  length,
  rise,
  segments = 8,
  width,
}: {
  droop: number;
  fold?: number;
  length: number;
  rise: number;
  segments?: number;
  width: number;
}): THREE.BufferGeometry {
  const positions: number[] = [];
  const shades: number[] = [];
  const index: number[] = [];
  const step = length / segments;
  let x = 0;
  let y = 0;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    if (i > 0) {
      const a = rise - (rise + droop) * ((i - 0.5) / segments) ** 1.3;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
    }
    const w = (width / 2) * Math.sin(Math.PI * (0.1 + 0.9 * u)) ** 0.6;
    positions.push(x, y + fold * w, -w, x, y, 0, x, y + fold * w, w);
    shades.push(0.74, 0.74, 0.74, 1, 1, 1, 0.74, 0.74, 0.74);
    if (i > 0) {
      const a = (i - 1) * 3;
      const b = i * 3;
      index.push(a, b, a + 1, a + 1, b, b + 1);
      index.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A small bowl (a katori) heaped with powder, about 1 across and 0.62
 * tall, standing on y = 0. Two groups: 0 the bowl (`fixedPieceMaterial`
 * in brass or clay), 1 the powder (give it the piece's tone).
 */
export function powderBowlGeometry(): THREE.BufferGeometry {
  const bowl = latheBody(
    [
      [0, 0],
      [0.26, 0],
      [0.3, 0.04],
      [0.44, 0.18],
      [0.5, 0.32],
      [0.5, 0.35],
      [0.46, 0.34],
      [0.4, 0.22],
      [0, 0.2],
    ],
    14,
  );
  const heap = powderHeapGeometry(0.62, 14, 6);
  heap.scale(0.88, 0.7, 0.88);
  heap.translate(0, 0.2, 0);
  return groupsOf([bowl, heap]);
}

// ---- Floors

/**
 * A raised rangoli: flat bevelled layers of coloured powder stacked a
 * little higher towards the middle, so it reads as a pattern at card size
 * and has some body at an angle. `layers` from the outside in; each is a
 * ring of `count` petals (or a disc, or dots) between `from` and `to` of
 * `radius`, in `colour`, raised `lift` modules. Returns the group (stand
 * it on the floor, fold it with `foldBody`) and its materials.
 */
export interface RangoliLayer {
  colour: number;
  /** Petals in the ring (0 for a full disc) */
  count: number;
  /** Inner and outer share of the radius */
  from: number;
  to: number;
  /** "petal" pointed, "round" scalloped, "dot" small rounds on a ring, "disc" a ring or disc */
  kind: "disc" | "dot" | "petal" | "round";
  /** How high its top stands */
  lift: number;
  /** Turned by this share of a petal */
  turn?: number;
}

export function raisedRangoli(
  radius: number,
  layers: readonly RangoliLayer[],
): { group: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];
  for (const layer of layers) {
    const inner = layer.from * radius;
    const outer = layer.to * radius;
    const shapes: THREE.Shape[] = [];
    const step = (Math.PI * 2) / Math.max(1, layer.count);
    const turn = (layer.turn ?? 0) * step;
    if (layer.kind === "disc") {
      const shape = new THREE.Shape().absarc(0, 0, outer, 0, Math.PI * 2);
      if (inner > 0.01) {
        shape.holes.push(
          new THREE.Path().absarc(0, 0, inner, 0, Math.PI * 2, true),
        );
      }
      shapes.push(shape);
    } else {
      for (let i = 0; i < layer.count; i++) {
        const a = turn + i * step;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const at = (along: number, across: number) =>
          new THREE.Vector2(c * along - s * across, s * along + c * across);
        const shape = new THREE.Shape();
        if (layer.kind === "dot") {
          const p = at((inner + outer) / 2, 0);
          shape.absarc(p.x, p.y, (outer - inner) / 2, 0, Math.PI * 2);
        } else {
          // A pointed petal (fat near its foot, narrowing to its tip) or a round scallop
          const long = outer - inner;
          const room = step * (inner + outer) * 0.5;
          const round = layer.kind === "round";
          const half = (round ? 0.5 : 0.3) * Math.min(long * 1.2, room);
          const a0 = at(inner, 0);
          const end = at(outer, 0);
          const c1 = at(inner + long * 0.3, half * 1.7);
          const c2 = at(
            outer - long * (round ? 0.02 : 0.25),
            half * (round ? 1.3 : 0.6),
          );
          const c3 = at(
            outer - long * (round ? 0.02 : 0.25),
            -half * (round ? 1.3 : 0.6),
          );
          const c4 = at(inner + long * 0.3, -half * 1.7);
          shape.moveTo(a0.x, a0.y);
          shape.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y);
          shape.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, a0.x, a0.y);
        }
        shapes.push(shape);
      }
    }
    const bevel = Math.min(0.1, layer.lift * 0.4);
    const geometry = new THREE.ExtrudeGeometry(shapes, {
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: layer.kind === "disc" ? 40 : 6,
      depth: Math.max(0.01, layer.lift - bevel * 2),
    });
    // Lying on the floor, its top at `lift`
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, bevel, 0);
    const material = new THREE.MeshStandardMaterial({
      color: layer.colour,
      roughness: 0.95,
    });
    materials.push(material);
    // Flat: it takes shadows and casts none
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, materials };
}

/**
 * Splashes of thrown colour powder on a clear ground (Holi's floor): soft
 * round clouds with a powdery edge and a few specks, in `colours`, for a
 * flat body over the paving (fade it before the code faces you).
 */
export function splashTexture(
  colours: readonly string[],
  seed = 3,
): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (context) => {
    const random = createRandom(seed * 7919 + 17);
    context.clearRect(0, 0, 512, 512);
    for (let k = 0; k < 26; k++) {
      const colour = colours[k % colours.length] as string;
      const x = 40 + random() * 432;
      const y = 40 + random() * 432;
      const r = 26 + random() * 46;
      for (let j = 0; j < 7; j++) {
        const dx = (random() - 0.5) * r;
        const dy = (random() - 0.5) * r;
        const fill = context.createRadialGradient(
          x + dx,
          y + dy,
          0,
          x + dx,
          y + dy,
          r * (0.5 + random() * 0.5),
        );
        fill.addColorStop(0, `${colour}e6`);
        fill.addColorStop(0.6, `${colour}99`);
        fill.addColorStop(1, `${colour}00`);
        context.fillStyle = fill;
        context.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
      context.fillStyle = colour;
      for (let j = 0; j < 30; j++) {
        const a = random() * Math.PI * 2;
        const d = r * (0.8 + random() * 0.9);
        context.globalAlpha = 0.5 + random() * 0.5;
        context.fillRect(
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          1.5 + random() * 3,
          1.5 + random() * 3,
        );
      }
      context.globalAlpha = 1;
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * A kolam: a grid of dots with loops drawn round them in white rice-flour
 * lines, on a round patch of washed earth (`ground`), its edge soft, with
 * `fill` coloured petals in the loops. For a flat disc on the floor (fade
 * it before the code faces you). CSS colours.
 */
export function kolamTexture(
  ground: string,
  line: string,
  fill: readonly string[],
): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (context) => {
    context.clearRect(0, 0, 512, 512);
    const earth = context.createRadialGradient(256, 256, 180, 256, 256, 254);
    earth.addColorStop(0, ground);
    earth.addColorStop(0.85, ground);
    earth.addColorStop(1, `${ground}00`);
    context.fillStyle = earth;
    context.beginPath();
    context.arc(256, 256, 254, 0, Math.PI * 2);
    context.fill();
    context.translate(256, 256);
    // Loops round a diamond of dots: petals in the middle, waves outside
    const gap = 36;
    context.lineWidth = 7;
    context.lineCap = "round";
    context.strokeStyle = line;
    for (let k = 0; k < 8; k++) {
      context.save();
      context.rotate((k / 8) * Math.PI * 2);
      context.fillStyle = fill[k % fill.length] as string;
      context.beginPath();
      context.moveTo(0, -28);
      context.bezierCurveTo(44, -70, 30, -140, 0, -168);
      context.bezierCurveTo(-30, -140, -44, -70, 0, -28);
      context.fill();
      context.stroke();
      context.beginPath();
      context.arc(0, -196, 18, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    context.beginPath();
    context.arc(0, 0, 24, 0, Math.PI * 2);
    context.stroke();
    // A wavy ring and the dots
    context.beginPath();
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      const d = 222 + 10 * Math.sin(a * 16);
      context.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    context.stroke();
    context.fillStyle = line;
    for (let i = -6; i <= 6; i++) {
      for (let j = -6; j <= 6; j++) {
        if (Math.abs(i) + Math.abs(j) > 6 || (i + j) % 2 !== 0) continue;
        const x = (i * gap) / 1.4;
        const y = (j * gap) / 1.4;
        if (Math.hypot(x, y) < 30) continue;
        context.beginPath();
        context.arc(x, y, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// ---- Small helpers

/** Geometries with only position, normal and uv as one (their own are let go). */
function joinPlain(
  parts: readonly THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const part of parts) {
    const geometry = part;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const start = positions.length / 3;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    const uv = geometry.attributes.uv as THREE.BufferAttribute | undefined;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
    }
    if (geometry.index) {
      for (let i = 0; i < geometry.index.count; i++) {
        index.push(start + geometry.index.getX(i));
      }
    } else {
      for (let i = 0; i < position.count; i++) index.push(start + i);
    }
    part.dispose();
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  joined.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  joined.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  joined.setIndex(index);
  return joined;
}

/**
 * Geometries as one with a group each (group i draws with material i), so
 * a piece can have parts in different materials and still be one
 * instanced mesh. With `colour`, every part must have a `color` attribute.
 */
export function groupsOf(
  parts: readonly THREE.BufferGeometry[],
  colour = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const joined = new THREE.BufferGeometry();
  for (const [g, part] of parts.entries()) {
    if (!part.attributes.normal) part.computeVertexNormals();
    const start = positions.length / 3;
    const first = index.length;
    const position = part.attributes.position as THREE.BufferAttribute;
    const normal = part.attributes.normal as THREE.BufferAttribute;
    const uv = part.attributes.uv as THREE.BufferAttribute | undefined;
    const shade = part.attributes.color as THREE.BufferAttribute | undefined;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      if (colour) {
        colours.push(
          shade?.getX(i) ?? 1,
          shade?.getY(i) ?? 1,
          shade?.getZ(i) ?? 1,
        );
      }
    }
    if (part.index) {
      for (let i = 0; i < part.index.count; i++) {
        index.push(start + part.index.getX(i));
      }
    } else {
      for (let i = 0; i < position.count; i++) index.push(start + i);
    }
    joined.addGroup(first, index.length - first, g);
    part.dispose();
  }
  joined.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  joined.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  joined.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  if (colour) {
    joined.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  }
  joined.setIndex(index);
  return joined;
}
