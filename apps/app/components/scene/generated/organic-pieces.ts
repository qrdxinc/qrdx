import * as THREE from "three";
import { cupcake } from "../scenes/cake";
import {
  ballGeometry,
  fillDisc,
  liquidTexture,
  macaronGeometry,
  rosetteGeometry,
  strawberryGeometry,
  vesselProfile,
} from "../scenes/organic-food-kit";
import {
  blossomAtlas,
  type CardPose,
  eyeWreaths,
  Foliage,
  type FoliageState,
  facing,
  foliageMaterial,
  giftBox,
  leafAtlas,
  leafCardAtlas,
  type Module,
  type ModuleGrid,
  needleAtlas,
  ornamentGeometries,
  PICTURES,
  starGeometry,
} from "../scenes/organic-kit";
import {
  bentTube,
  flowerAtlas,
  paperBoat,
  pebbles,
  ribTexture,
  roundCards,
} from "../scenes/organic-plants-kit";
import {
  bodyMaterial,
  clayTexture,
  darksWithin,
  latheBody,
  type PiecePose,
  Pieces,
  pieceMaterial,
  pieceOn,
  ruffleGeometry,
  shadowed,
  smoothLathe,
  wholeTomatoGeometry,
} from "../scenes/organic-solids";
import { type GeneratedLook, lifted, outlineOf } from "./organic-look";
import type { SpecEyePiece, SpecThing, SpecTopper } from "./spec";

// The small things, finder-eye pieces and toppers of a generated scene in
// the organic look (./organic-adapter.ts). Each id is drawn by a maker the
// organic scenes already use (the winter fir's ornaments and gifts, the
// cake's berries, rosettes, macarons and cupcakes, the pizza's tomatoes,
// the marigolds, the monsoon's paper boat, the flower beds' flowers, the
// tea's cups) or by a small piece made here in the same way (an apple, a
// mushroom, a light, a pumpkin, a topiary, a potted cactus). Pieces come
// down onto their own dark modules as the code turns to face you; bodies
// fold down into the slab.

const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;
const UP = new THREE.Vector3(0, 1, 0);

/** What every maker here is handed. */
export interface PieceKit {
  /** Widths on a long link: `(size / 29) ** 0.8` */
  big: number;
  grid: ModuleGrid;
  /** Heights on a long link: `(size / 29) ** 0.42` */
  grow: number;
  random: () => number;
  size: number;
  state: FoliageState;
  tileOf: (cell: Module) => THREE.Color;
  /** Towards the angled view's camera */
  toward: THREE.Vector3;
}

// ---- New pieces, about 1 across and standing on y = 0

/** An apple: a round body dimpled at both ends and a short stalk, coloured per vertex (the stalk dark). */
function appleGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [];
  const steps = 16;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI;
    const r = 0.5 * Math.sin(a) * (1 + 0.08 * Math.sin(a * 2));
    const dimple = 0.07 * Math.exp(-((Math.sin(a) / 0.25) ** 2));
    const y = 0.45 - 0.45 * Math.cos(a);
    profile.push([r, k === 0 ? y + dimple : k === steps ? y - dimple : y]);
  }
  const body = latheBody(profile, 28);
  const stalk = new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6).translate(
    0.02,
    0.92,
    0,
  );
  const parts = [body, stalk].map((part, i) => {
    const plain = part.index ? part.toNonIndexed() : part;
    const count = (plain.attributes.position as THREE.BufferAttribute).count;
    const colour = new Float32Array(count * 3).fill(i === 0 ? 1 : 0.22);
    plain.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    plain.deleteAttribute("uv");
    return plain;
  });
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  for (const part of parts) {
    if (!part.attributes.normal) part.computeVertexNormals();
    positions.push(
      ...(part.attributes.position as THREE.BufferAttribute).array,
    );
    normals.push(...(part.attributes.normal as THREE.BufferAttribute).array);
    colours.push(...(part.attributes.color as THREE.BufferAttribute).array);
  }
  merged.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return merged;
}

/** A mushroom's cap: a soft dome over y 0.42 to 0.95. */
function mushroomCapGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [[0, 0.42]];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * (Math.PI / 2);
    profile.push([0.5 * Math.cos(a) + 0.02, 0.48 + 0.47 * Math.sin(a)]);
  }
  profile.push([0, 0.95]);
  profile.splice(1, 0, [0.46, 0.44]);
  return smoothLathe(latheBody(profile, 24));
}

/** A mushroom's stem: a short pale stalk under the cap. */
function mushroomStemGeometry(): THREE.BufferGeometry {
  return latheBody(
    [
      [0, 0],
      [0.15, 0],
      [0.13, 0.25],
      [0.12, 0.47],
      [0, 0.47],
    ],
    14,
  );
}

/** A small light: a round bead. */
const beadGeometry = () =>
  new THREE.IcosahedronGeometry(0.5, 2).translate(0, 0.5, 0);

/** An ornament standing on y = 0 (the kit's are 1 in radius round their middle). */
const ornamentGeometry = (shape: number) =>
  (ornamentGeometries()[shape] as THREE.BufferGeometry)
    .translate(0, 1, 0)
    .scale(0.5, 0.5, 0.5);

/** A stalk under a risen thing: 1 tall, standing on y = 0. */
const stalkGeometry = () =>
  new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1).translate(0, 0.5, 0);

// ---- Things

/** How a thing is drawn: a card (leaf, flower) or a piece (a solid), its width in modules on a 29-module code. */
interface ThingDraw {
  card?: "flower" | "leaf" | "petal" | "wide-leaf";
  /** True when its colour is its own (per vertex): its tone is white */
  ownColour?: boolean;
  width: number;
}

export const THING_DRAW: Record<SpecThing, ThingDraw> = {
  apple: { width: 1.35 },
  berry: { width: 0.95 },
  bloom: { width: 1.3 },
  boat: { width: 2.2 },
  flower: { card: "flower", width: 1.5 },
  leaf: { card: "leaf", width: 1.9 },
  "light-dot": { width: 0.5 },
  macaron: { width: 1.6 },
  mushroom: { width: 1.4 },
  ornament: { width: 0.95 },
  petal: { card: "petal", width: 1.2 },
  rosette: { width: 1.3 },
  strawberry: { ownColour: true, width: 1.5 },
  tomato: { ownColour: true, width: 1.25 },
  "wide-leaf": { card: "wide-leaf", width: 2.8 },
};

/**
 * The things that may stand on a green stalk (a counted thing's rise):
 * flowers and leaves growing. A fruit, a sweet or a mushroom sits where it
 * is, and on a dish or a cake nothing grows a stalk (./organic-adapter.ts).
 */
export const STEMMED_THINGS: ReadonlySet<SpecThing> = new Set([
  "bloom",
  "flower",
  "leaf",
  "petal",
  "wide-leaf",
]);

/** One thing where the layout put it: standing at `at`, belonging to the dark module `cell`. */
export interface ThingPlace {
  at: THREE.Vector3;
  cell: Module;
  /** Its colour, resolved for the look by the adapter */
  colour: (look: GeneratedLook) => number;
  /** Its stalk's height (0: none) */
  stalk: number;
  thing: SpecThing;
  /** Its width against the thing's own (a span of 2 is larger) */
  wide: number;
}

/** Neutral paint for leaf cards: the card's tone colours it. */
const NEUTRAL_LEAF = {
  heart: "#cfcfcf",
  shape: "oval",
  tip: "#ffffff",
  vein: "#f6f6f6",
} as const;

/** Every placed thing of a look, as instanced cards and pieces. */
export function thingSets(
  places: readonly ThingPlace[],
  look: GeneratedLook,
  kit: PieceKit,
): { foliage: Foliage[]; group: THREE.Group; pieces: Pieces[] } {
  const group = new THREE.Group();
  const foliage: Foliage[] = [];
  const pieces: Pieces[] = [];
  const { big, random, state, tileOf, toward } = kit;
  const byThing = new Map<SpecThing, ThingPlace[]>();
  for (const place of places) {
    const list = byThing.get(place.thing) ?? [];
    list.push(place);
    byThing.set(place.thing, list);
  }
  const pose = (
    place: ThingPlace,
    width: number,
    tall: number,
    tone: number,
    tip = 0.12,
  ): PiecePose => {
    const p = pieceOn(
      place.cell,
      place.at.y + place.stalk,
      new THREE.Vector3(width, tall, width),
      new THREE.Color(tone),
      tileOf(place.cell),
      random,
      { jitter: 0, tip },
    );
    p.position.x = place.at.x;
    p.position.z = place.at.z;
    return p;
  };
  const solid = (
    poses: PiecePose[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ) => {
    if (poses.length === 0) return;
    const set = new Pieces(poses, geometry, material);
    group.add(set.mesh);
    pieces.push(set);
  };
  const stalks: PiecePose[] = [];
  for (const [thing, list] of byThing) {
    const draw = THING_DRAW[thing];
    for (const place of list) {
      if (place.stalk <= 0) continue;
      const stalk = pieceOn(
        place.cell,
        place.at.y,
        new THREE.Vector3(0.12 * big, place.stalk, 0.12 * big),
        new THREE.Color(0x4a_8a_3a),
        tileOf(place.cell),
        random,
        { jitter: 0, tip: 0 },
      );
      stalk.position.x = place.at.x;
      stalk.position.z = place.at.z;
      stalks.push(stalk);
    }
    if (draw.card) {
      const atlas =
        draw.card === "flower"
          ? flowerAtlas()
          : draw.card === "petal"
            ? blossomAtlas()
            : draw.card === "wide-leaf"
              ? leafAtlas(true)
              : leafCardAtlas(NEUTRAL_LEAF);
      const cards: CardPose[] = list.map((place) => {
        const lying = draw.card === "petal" || draw.card === "wide-leaf";
        const face = UP.clone()
          .addScaledVector(toward, lying ? 0.2 : 0.45)
          .add(
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5).multiplyScalar(
              lying ? 0.3 : 0.6,
            ),
          )
          .normalize();
        return {
          home: [place.cell.cx, place.cell.cz],
          normal: UP.clone(),
          position: place.at
            .clone()
            .setY(place.at.y + place.stalk + (lying ? 0.08 : 0.35) * big),
          quaternion: facing(
            face,
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5),
          ),
          size: draw.width * big * place.wide * (0.85 + 0.3 * random()),
          tile: tileOf(place.cell).clone(),
          tone: new THREE.Color(place.colour(look)).multiplyScalar(
            0.9 + 0.15 * random(),
          ),
          variant: Math.floor(random() * PICTURES),
        };
      });
      const material = foliageMaterial(atlas, state, "card", 0.5);
      const set = new Foliage(cards, material.material, material.depth, random);
      group.add(set.mesh);
      foliage.push(set);
      continue;
    }
    const width = (place: ThingPlace) => draw.width * big * place.wide;
    const toneOf = (place: ThingPlace) =>
      draw.ownColour ? 0xff_ff_ff : place.colour(look);
    if (thing === "ornament") {
      for (let shape = 0; shape < 3; shape++) {
        const own = list.filter((_, i) => i % 3 === shape);
        solid(
          own.map((place) =>
            pose(place, width(place), width(place), toneOf(place)),
          ),
          ornamentGeometry(shape),
          pieceMaterial(state, { metalness: 0.45, roughness: 0.18 }),
        );
      }
      continue;
    }
    if (thing === "mushroom") {
      const caps = list.map((place) =>
        pose(place, width(place), width(place), toneOf(place), 0.1),
      );
      const stems = caps.map((cap) => ({
        ...cap,
        tone: new THREE.Color(0xf4_ec_dc),
      }));
      solid(caps, mushroomCapGeometry(), pieceMaterial(state));
      solid(stems, mushroomStemGeometry(), pieceMaterial(state));
      continue;
    }
    const geometry =
      thing === "apple"
        ? appleGeometry()
        : thing === "berry"
          ? ballGeometry("berry")
          : thing === "bloom"
            ? ruffleGeometry()
            : thing === "boat"
              ? paperBoat(1).geometry
              : thing === "light-dot"
                ? beadGeometry()
                : thing === "macaron"
                  ? macaronGeometry()
                  : thing === "rosette"
                    ? rosetteGeometry(8)
                    : thing === "strawberry"
                      ? strawberryGeometry()
                      : wholeTomatoGeometry();
    const perVertex =
      thing === "apple" ||
      thing === "macaron" ||
      thing === "strawberry" ||
      thing === "tomato";
    const material =
      thing === "light-dot"
        ? pieceMaterial(state, { roughness: 0.3 }, 0.9)
        : thing === "boat"
          ? pieceMaterial(state, {
              flatShading: true,
              roughness: 0.8,
              side: THREE.DoubleSide,
            })
          : pieceMaterial(state, {
              roughness: thing === "bloom" || thing === "rosette" ? 0.65 : 0.42,
              vertexColors: perVertex,
            });
    solid(
      list.map((place) =>
        pose(
          place,
          width(place),
          width(place),
          thing === "light-dot"
            ? lifted(toneOf(place), 0.72, 0.5, 1)
            : toneOf(place),
          thing === "boat" ? 0.05 : 0.2,
        ),
      ),
      geometry,
      material,
    );
  }
  solid(stalks, stalkGeometry(), pieceMaterial(state, { roughness: 0.7 }));
  return { foliage, group, pieces };
}

// ---- Finder-eye pieces

const TOPIARY = [0x86_c4_4a, 0x64_ac_40, 0x4a_94_38, 0x2e_62_58] as const;
const NEEDLES = [0x3c_86_4e, 0x2a_6e_42, 0x24_62_52, 0x1f_5a_38] as const;
const PUMPKIN = 0xe0_7a_1e;

/** A clay pot standing on y = 0, `radius` across its lip, `height` tall (the pizza's basil pot). */
function clayPot(radius: number, height: number): THREE.Group {
  const group = new THREE.Group();
  const r = radius;
  const h = height;
  group.add(
    new THREE.Mesh(
      latheBody(
        [
          [0, 0],
          [r * 0.72, 0],
          [r * 0.8, 0.08 * h],
          [r * 0.92, 0.78 * h],
          [r * 1.04, 0.8 * h],
          [r * 1.06, h],
          [r * 0.94, h],
          [r * 0.9, 0.9 * h],
          [0, 0.88 * h],
        ],
        36,
      ),
      bodyMaterial(0xff_ff_ff, clayTexture("#c46a40"), 0.88),
    ),
  );
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.9, 28).rotateX(-Math.PI / 2),
    bodyMaterial(0x4a_32_22, undefined, 1),
  );
  soil.position.y = 0.9 * h;
  group.add(soil);
  return group;
}

/** A cup or bowl (`vesselProfile`) with its liquid's flat top. */
function cupOf(
  shape: Parameters<typeof vesselProfile>[0],
  body: THREE.Material,
  liquid: { base: string; deep: string; drops?: string },
  fill = 0.82,
): THREE.Group {
  const group = new THREE.Group();
  const vessel = vesselProfile(shape);
  group.add(new THREE.Mesh(latheBody(vessel.profile, 40), body));
  const level = vessel.inside(fill);
  group.add(
    fillDisc(
      level.r,
      level.y,
      bodyMaterial(0xff_ff_ff, liquidTexture(liquid), 0.22),
    ),
  );
  return group;
}

/** A pumpkin: a squat ribbed round with a stalk, `radius` across. */
function pumpkin(radius: number): THREE.Group {
  const group = new THREE.Group();
  const profile: [number, number][] = [];
  const steps = 14;
  const tall = radius * 1.2;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI;
    profile.push([radius * Math.sin(a), tall * 0.5 * (1 - Math.cos(a))]);
  }
  profile[0] = [0, tall * 0.06];
  profile[steps] = [0, tall * 0.9];
  const body = latheBody(profile, 64);
  const position = body.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const rib = 1 + 0.07 * Math.cos(Math.atan2(z, x) * 9);
    position.setXYZ(i, x * rib, position.getY(i), z * rib);
  }
  group.add(
    new THREE.Mesh(smoothLathe(body), bodyMaterial(PUMPKIN, undefined, 0.55)),
  );
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.08, radius * 0.12, tall * 0.3, 8),
    bodyMaterial(0x6a_5a_2a, undefined, 0.8),
  );
  stalk.position.y = tall * 0.98;
  stalk.rotation.z = 0.2;
  group.add(stalk);
  return group;
}

/** A cactus column in a pot (the cactus scene's ribbed body). */
function pottedCactus(grow: number): THREE.Group {
  const group = clayPot(1.5 * grow, 1.7 * grow);
  const top = 1.55 * grow;
  const length = 3.4 * grow;
  const thick = 0.75 * grow;
  const column = (u: number) => {
    const dome = 1 - Math.min(0.45, (thick * 1.1) / length);
    if (u < dome) return thick * (1 + 0.06 * Math.sin(u * Math.PI));
    const d = (u - dome) / (1 - dome);
    return thick * Math.max(0.12, Math.sqrt(1 - d * d));
  };
  const skin = ribTexture();
  const material = bodyMaterial(0x5a_9a_4a, skin, 0.7);
  const body = bentTube(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, top, 0),
      new THREE.Vector3(0.1 * grow, top + length * 0.5, 0),
      new THREE.Vector3(0.05 * grow, top + length, 0),
    ]),
    (u, a) => column(u) * (0.86 + 0.14 * Math.abs(Math.cos(5 * a)) ** 0.7),
    16,
    40,
  );
  group.add(new THREE.Mesh(body, material));
  return group;
}

/** A finder-eye piece in each of `eyes` (their middles, at the floor's height). */
export function eyePieces(
  kind: SpecEyePiece,
  eyes: readonly THREE.Vector3[],
  look: GeneratedLook,
  kit: PieceKit,
): { bodies: THREE.Group; foliage: Foliage[]; pieces: Pieces[] } {
  const bodies = new THREE.Group();
  const foliage: Foliage[] = [];
  const pieces: Pieces[] = [];
  const { big, grid, grow, random, size, state, tileOf } = kit;
  const accent = (i: number) =>
    look.accentList[i % look.accentList.length] as number;
  const pale = (i: number) => look.paleList[i % look.paleList.length] as number;
  const inEye = (eye: THREE.Vector3) => (cell: Module) =>
    Math.abs(cell.cx - eye.x) < 3.5 && Math.abs(cell.cz - eye.z) < 3.5;
  const cards = (poses: CardPose[], atlas: THREE.Texture, puff = 0.82) => {
    if (poses.length === 0) return;
    const material = foliageMaterial(atlas, state, "card", puff);
    foliage.push(new Foliage(poses, material.material, material.depth, random));
  };
  const heap = (
    geometry: () => THREE.BufferGeometry,
    material: THREE.Material,
    tone: (i: number) => number,
    width: number,
  ) => {
    const poses: PiecePose[] = [];
    for (const eye of eyes) {
      const cells = darksWithin(grid, eye.x, eye.z, 2.2).filter(inEye(eye));
      for (const [i, cell] of cells.entries()) {
        const d = Math.hypot(cell.cx - eye.x, cell.cz - eye.z);
        const p = pieceOn(
          cell,
          eye.y + Math.max(0, 1.1 - d * 0.45) * width,
          new THREE.Vector3(width, width, width),
          new THREE.Color(tone(i)),
          tileOf(cell),
          random,
          { jitter: 0.25, tip: 0.35 },
        );
        poses.push(p);
      }
    }
    if (poses.length > 0) pieces.push(new Pieces(poses, geometry(), material));
  };

  if (kind === "wreath") {
    // The winter fir's wreaths: needles round each eye's ring
    const poses = eyeWreaths({
      grid,
      grow,
      rand: random,
      tileOf,
      tones: NEEDLES,
    });
    if (poses.length > 0) {
      const material = foliageMaterial(needleAtlas(), state, "card");
      foliage.push(
        new Foliage(poses, material.material, material.depth, random),
      );
    }
    return { bodies, foliage, pieces };
  }
  if (kind === "bloom") {
    heap(
      ruffleGeometry,
      pieceMaterial(state, { roughness: 0.7 }),
      (i) => (i % 3 === 2 ? pale(i) : accent(i)),
      1.35 * big,
    );
    return { bodies, foliage, pieces };
  }
  if (kind === "tomato") {
    heap(
      wholeTomatoGeometry,
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
      () => 0xff_ff_ff,
      1.3 * big,
    );
    return { bodies, foliage, pieces };
  }

  const boxScale = (size / 29) ** 0.8;
  for (const [i, eye] of eyes.entries()) {
    let piece: THREE.Object3D;
    if (kind === "gift") {
      piece = giftBox(3.3 * boxScale, 2.7 * boxScale, accent(i), pale(i));
      piece.rotation.y = 0.2 + i * 0.5;
    } else if (kind === "topiary") {
      const pot = clayPot(1.4 * grow, 1.7 * grow);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12 * grow, 0.15 * grow, 1.6 * grow, 8),
        bodyMaterial(0x7a_5a_3a, undefined, 0.85),
      );
      stem.position.y = 1.6 * grow + 0.8 * grow;
      pot.add(stem);
      piece = pot;
      const head = 1.7 * grow;
      const poses = roundCards({
        // Its leaves belong to the eye's dark middle, so the head stays over the pot
        accept: (cell) => cell.eyeCore && inEye(eye)(cell),
        centre: new THREE.Vector3(eye.x, eye.y + 3.2 * grow + head, eye.z),
        count: Math.round(60 * grow ** 1.4),
        grid,
        high: head,
        leaf: 1.35 * (size / 29) ** 0.85,
        pull: true,
        radius: head,
        rand: random,
        tileOf,
        tones: TOPIARY,
      });
      cards(
        poses,
        leafCardAtlas({
          heart: "#a8c49a",
          shape: "oval",
          tip: "#f6ffe4",
          vein: "#f2ffd8",
        }),
      );
    } else if (kind === "potted-cactus") {
      piece = pottedCactus(grow);
    } else if (kind === "cupcake") {
      piece = cupcake(
        3.2 * grow,
        bodyMaterial(accent(i), undefined, 0.7),
        bodyMaterial(pale(i), undefined, 0.6),
        bodyMaterial(0xc8_1c_30, undefined, 0.35),
      );
    } else if (kind === "tea-cup") {
      piece = cupOf(
        {
          depth: 1.9 * grow,
          foot: 1.1 * grow,
          radius: 1.75 * grow,
          ring: 0.1,
          round: 0.4,
          wall: 0.16,
        },
        bodyMaterial(0xf2_ee_e6, undefined, 0.3),
        { base: "#b07a48", deep: "#7a4a26" },
      );
    } else if (kind === "clay-cup") {
      const s = 1.45 * grow;
      piece = cupOf(
        {
          depth: 2.3 * s,
          foot: 0.82 * s,
          radius: 1.22 * s,
          ring: 0.1 * s,
          round: 0.35,
          wall: 0.16 * s,
        },
        bodyMaterial(0xff_ff_ff, clayTexture("#b4552c"), 0.85),
        { base: "#b07a48", deep: "#7a4a26", drops: "#e8c89a" },
        0.86,
      );
    } else if (kind === "bowl") {
      piece = cupOf(
        {
          depth: 1.3 * grow,
          foot: 1.3 * grow,
          radius: 2.4 * grow,
          ring: 0.1,
          round: 0.9,
          wall: 0.16,
        },
        bodyMaterial(0xf2_ee_e6, undefined, 0.3),
        {
          base: css(lifted(accent(i), 0.5, 0.4, 0.9)),
          deep: css(lifted(accent(i), 0.34, 0.4, 0.9)),
        },
        0.78,
      );
    } else if (kind === "pumpkin") {
      piece = pumpkin(1.7 * grow);
    } else {
      // stones: a few river pebbles
      const spread = 2.2 * grow;
      piece = new THREE.Mesh(
        pebbles({
          at: () => [
            (random() - 0.5) * spread * 2,
            (random() - 0.5) * spread * 2,
            0,
          ],
          count: 7,
          rand: random,
          size: 1.7 * grow,
        }),
        bodyMaterial(0xb8_b0_a4, undefined, 0.9),
      );
    }
    piece.position.set(eye.x, eye.y, eye.z);
    bodies.add(shadowed(piece));
  }
  return { bodies, foliage, pieces };
}

// ---- The topper

/** A topper standing upright at `at`, facing the view: the fir's star, or a soft bevelled outline. */
export function topperMesh(
  shape: Exclude<SpecTopper, "none">,
  colour: number,
  grow: number,
  yaw: number,
): THREE.Mesh {
  let geometry: THREE.BufferGeometry;
  if (shape === "star") {
    geometry = starGeometry();
  } else {
    const outline = outlineOf(shape, 6);
    const path = new THREE.Shape(outline.outer);
    geometry = new THREE.ExtrudeGeometry(path, {
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      curveSegments: 6,
      depth: 0.16,
    }).translate(0, 0, -0.08);
  }
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: colour,
      emissive: new THREE.Color(colour).multiplyScalar(0.35),
      roughness: 0.35,
    }),
  );
  mesh.rotation.y = yaw;
  mesh.scale.setScalar(grow * 2.2);
  mesh.castShadow = true;
  return mesh;
}
