import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { Cards, cardDepth, lushCards } from "./cards";
import { paintTexture } from "./parts";
import { BAND, createTile, quietHalf, SLAB, tileHalf } from "./tile";
import type { BuildContext } from "./types";
import { squareLoop } from "./village-frames";

/**
 * What the scenes built of flying pieces share (samosas, pizza, diwali,
 * bengaluru, backwaters, bonsai). At an angle the hero is free of the code.
 * Every deep-coloured piece on it (a samosa, a slice of pepperoni, a lamp, a
 * cluster of leaves) is a painted card with two poses: where it sits on the
 * hero, and lying flat inside one dark module. As the scene turns to face
 * you the pieces fly to their modules, a dark bed exactly on each dark
 * module fades in under them, the pale pieces and the spare ones shrink away
 * under the beds, the props shrink and the hero sinks into the floor. The
 * light modules are the floor.
 */

/** A scene's colours, as the kit needs them (a scene adds its own). */
export interface KitPalette {
  /** The dark tops and the pieces on them (lightness 0.3 or less) */
  darks: number[];
  /** Glossy accents on light modules (lightness 0.6 or more) */
  lights: number[];
  /** Pale pieces at an angle; never seen from above */
  pales: number[];
}

/** One piece on the hero. */
export interface Spot {
  /** Which of the palette's darks (or pales) tints it */
  colour: number;
  matrix: THREE.Matrix4;
  /** Which picture of the atlas it shows */
  picture: number;
  shade: number;
  /** Which of the kit's card shapes it is (0 by default) */
  shape?: number;
}

export const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

export const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

export const glossy = (
  color: number,
  extra: THREE.MeshPhysicalMaterialParameters = {},
) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.5,
    ...extra,
  });

export const brass = (color = 0xd8_a8_4a) =>
  standard(color, { metalness: 0.85, roughness: 0.28 });

/** The view every piece scene takes at an angle. */
export const ANGLED = { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 };
/** The direction (an azimuth) that faces the angled view. */
export const FRONT = Math.PI / 2 - (ANGLED.yaw * Math.PI) / 180;

const across = new THREE.Vector3();
const upward = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

/** A card `size` across, its middle at `middle`, its face along `normal`, turned by `spin`. */
export function facing(
  middle: THREE.Vector3,
  normal: THREE.Vector3,
  spin: number,
  size: number,
): THREE.Matrix4 {
  across.crossVectors(worldUp, normal);
  if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
  across.normalize();
  upward.crossVectors(normal, across).normalize();
  across.applyAxisAngle(normal, spin);
  upward.applyAxisAngle(normal, spin);
  return new THREE.Matrix4()
    .makeBasis(
      across.clone().multiplyScalar(size),
      upward.clone().multiplyScalar(size),
      normal.clone().multiplyScalar(size),
    )
    .setPosition(middle.clone().addScaledVector(upward, -size / 2));
}

/**
 * A card with relief: a square from (-0.5, 0) to (0.5, 1), each point lifted
 * along z by `height(x, y)` (x and y from -0.5 to 0.5 about its middle), so
 * lying flat it covers the same ground (see Cards).
 */
export function reliefShape(
  height: (x: number, y: number) => number,
  segments = 8,
): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, height(position.getX(i), position.getY(i) - 0.5));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A low dome over a round picture. */
export const domeShape = (height = 0.42, segments = 6) =>
  reliefShape(
    (x, y) => height * Math.sqrt(Math.max(0, 1 - (x * x + y * y) * 4)),
    segments,
  );

/** Greys for painting a piece (the card's colour tints them), and a lit ball. */
export function greys(context: CanvasRenderingContext2D) {
  const grey = (tone: number, alpha = 1) => {
    const v = Math.round(Math.min(255, Math.max(0, tone)));
    return `rgba(${v},${v},${v},${alpha})`;
  };
  /** A ball lit from the upper left */
  const ball = (x: number, y: number, r: number, tone: number) => {
    const shade = context.createRadialGradient(
      x - r * 0.35,
      y - r * 0.4,
      r * 0.1,
      x,
      y,
      r,
    );
    shade.addColorStop(0, grey(tone + 40));
    shade.addColorStop(0.5, grey(tone));
    shade.addColorStop(1, grey(tone - 80));
    context.fillStyle = shade;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  };
  return { ball, grey };
}

/**
 * Pieces painted side by side, each in a square `cell` px across with the
 * origin at its middle. Outlines go in the alpha.
 */
export function atlasTexture(
  pictures: ((
    context: CanvasRenderingContext2D,
    tools: ReturnType<typeof greys>,
  ) => void)[],
  cell = 128,
): THREE.CanvasTexture {
  const texture = paintTexture(cell * pictures.length, cell, (context) => {
    context.clearRect(0, 0, cell * pictures.length, cell);
    const tools = greys(context);
    for (const [i, draw] of pictures.entries()) {
      context.save();
      context.beginPath();
      context.rect(i * cell + 1, 0, cell - 2, cell);
      context.clip();
      context.translate(i * cell + cell / 2, cell / 2);
      context.scale(cell / 128, cell / 128);
      draw(context, tools);
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A soft round glow, for lamps' halos. */
export function haloTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.18, "rgba(255,255,255,0.55)");
    glow.addColorStop(0.5, "rgba(255,255,255,0.14)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** Halos at `spots` (x, y, z triples), `size` across at an angle. */
export function halos(spots: number[], size: number, color: number) {
  const material = new THREE.PointsMaterial({
    map: haloTexture(),
    size: size / Math.tan((ANGLED.fov / 2) * (Math.PI / 180)),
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

/** Px for one module in a tile painting. */
export const TILE_UNIT = 24;

/**
 * The whole tile's floor, painted: `draw` gets the canvas, its width, and
 * `at(v)` from world units (0 at the middle) to px. Light values only inside
 * the quiet zone; the band past it may be as bold as the frame wants.
 */
export function tileTexture(
  size: number,
  draw: (
    context: CanvasRenderingContext2D,
    px: number,
    at: (v: number) => number,
  ) => void,
): THREE.CanvasTexture {
  const tile = tileHalf(size);
  const px = Math.round(tile * 2 * TILE_UNIT);
  const texture = paintTexture(px, px, (context) =>
    draw(context, px, (v) => (v + tile) * TILE_UNIT),
  );
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Paints the frame band of a tile painting, side by side: `side` draws one
 * side in a strip `length` px long and `width` px deep whose top edge is the
 * tile's outer edge; `corner` then draws each corner square (origin at its
 * middle, the tile's corner towards -x, -y).
 */
export function paintBand(
  context: CanvasRenderingContext2D,
  px: number,
  side: (length: number, width: number) => void,
  corner?: (width: number) => void,
) {
  const width = BAND * TILE_UNIT;
  for (let s = 0; s < 4; s++) {
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate((s * Math.PI) / 2);
    context.translate(-px / 2, -px / 2);
    context.save();
    context.beginPath();
    context.rect(0, 0, px, width);
    context.clip();
    side(px, width);
    context.restore();
    context.restore();
  }
  if (!corner) return;
  for (let s = 0; s < 4; s++) {
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate((s * Math.PI) / 2);
    context.translate(-px / 2 + width / 2, -px / 2 + width / 2);
    context.beginPath();
    context.rect(-width / 2, -width / 2, width, width);
    context.clip();
    corner(width);
    context.restore();
  }
}

/** Where the frame band's things go: points round the band, `inset` of the way in from the tile's edge. */
export function bandRing(size: number, step: number, inset = 0.5, offset = 0) {
  const r = tileHalf(size) - BAND * inset;
  return squareLoop(r, step, offset).map((p) => ({
    corner:
      Math.abs(Math.abs(p.x) - r) < step * 0.6 &&
      Math.abs(Math.abs(p.y) - r) < step * 0.6,
    r,
    x: p.x,
    z: p.y,
  }));
}

/** The four corners of the frame band, `inset` of the way in. */
export function bandCorners(size: number, inset = 0.5) {
  const r = tileHalf(size) - BAND * inset;
  return [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ] as const;
}

export interface KitOptions {
  /** The pieces' pictures side by side (atlasTexture) */
  atlas: THREE.Texture;
  /** How far the picture's lights and darks even out facing you (0 to 1) */
  calm?: number;
  /** Facing you, the pieces' own tones are lifted by this and held in `facedRange` (linear) */
  facedLift?: number;
  facedRange?: [number, number];
  /** The floor (the kit flattens it as the scene faces you) */
  floor: THREE.MeshStandardMaterial;
  id: string;
  /** How much brighter the dark pieces are at an angle than facing you */
  lift: number;
  paleLift?: number;
  pictures: number;
  roughness?: number;
  /** The cards' shapes (a low dome by default); a Spot names one */
  shapes?: THREE.BufferGeometry[];
  tips?: number;
  /** The warm fill beside the sun at an angle, by light */
  warmth?: Record<LightId, number>;
}

const SLOTS = 4;
/** How glossy the accents are, by light. */
const GLOSS: Record<LightId, number> = { day: 1, golden: 1, night: 0.15 };

export function createPieceKit<P extends KitPalette>(
  context: BuildContext,
  o: KitOptions,
) {
  const { dark, rand, size, choice } = context;
  const half = size / 2;
  const tile = tileHalf(size);
  // Everything about the hero scales with the tile (1 for a 25-module code)
  const u = (tile * 2) / 35;
  const group = new THREE.Group();
  const flatness = { value: 0 };
  const tidy = { value: 0 };
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(rand() * list.length)] as T;

  // ---- Materials
  const card = () =>
    new THREE.MeshStandardMaterial({
      map: o.atlas,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: o.roughness ?? 0.6,
    });
  const darkPieces = card();
  const palePieces = card();
  const bed = standard(0x22_22_22, {
    roughness: 0.85,
    transparent: true,
    opacity: 0,
  });
  const eyeBed = standard(0x22_22_22, { roughness: 0.85 });
  /** Two dark materials for what stands in the middle of each finder eye */
  const eyeDark = [
    standard(0x22_22_22, { roughness: 0.7 }),
    standard(0x33_22_22, { roughness: 0.7 }),
  ] as const;
  const beadsDark = Array.from({ length: SLOTS }, () => glossy(0x80_20_20));
  const beadsLight = Array.from({ length: SLOTS }, () => glossy(0xf2_c1_4e));
  const glossies = [...beadsDark, ...beadsLight];
  flattenAsItFaces(
    [darkPieces, bed, eyeBed, ...eyeDark, o.floor, ...glossies],
    flatness,
  );
  const lift = { value: o.lift };
  lushCards(darkPieces, tidy, {
    atlas: o.pictures,
    lift,
    faced: o.facedLift ?? 1.3,
    facedRange: o.facedRange ?? [0.03, 0.085],
    calm: o.calm ?? 0.25,
    puff: 0.3,
    tips: o.tips ?? 0.2,
    up: 0.6,
  });
  lushCards(palePieces, tidy, {
    atlas: o.pictures,
    lift: { value: o.paleLift ?? 1.15 },
    puff: 0.3,
    up: 0.6,
  });
  const pieceShadow = cardDepth(o.atlas, tidy, o.pictures);
  const shapes = o.shapes ?? [domeShape()];

  // ---- The hero (sinks as it faces you), the props (shrink), the frame
  const body = new THREE.Group();
  body.userData.layer = "body";
  group.add(body);
  const frame = new THREE.Group();
  group.add(frame);
  const props: { at: THREE.Vector3; base: number; one: THREE.Group }[] = [];
  /** A prop standing `distance` (in u) from the middle, `angle` round from the front */
  const prop = (angle: number, distance: number, turn = 0, scale = 1) => {
    const one = new THREE.Group();
    one.position.set(
      Math.cos(FRONT + angle) * distance * u,
      0.03,
      Math.sin(FRONT + angle) * distance * u,
    );
    // Side on to the view, then its own turn
    one.rotation.y = -(FRONT + angle + Math.PI / 2) + turn;
    one.scale.setScalar(u * scale);
    one.userData.layer = `prop-${props.length}`;
    props.push({ at: one.position.clone(), base: u * scale, one });
    group.add(one);
    return one;
  };
  /** A mesh added to a group, casting and receiving shadows */
  const part = (
    to: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const warm = new THREE.DirectionalLight(0xff_c8_90, 0);
  warm.position.set(-60, 52, 78);
  group.add(warm);

  // ---- The code's modules
  const eyes = finderOrigins(size);
  const inEye = (x: number, y: number) =>
    eyes.some((e) => x >= e.x && x < e.x + 7 && y >= e.y && y < e.y + 7);
  const inEyeMiddle = (x: number, y: number) =>
    eyes.some(
      (e) => x >= e.x + 2 && x <= e.x + 4 && y >= e.y + 2 && y <= e.y + 4,
    );
  const cells: { x: number; y: number }[] = [];
  const borderCells: { x: number; y: number }[] = [];
  const bedGeometry = new THREE.PlaneGeometry(1, 1);
  bedGeometry.rotateX(-Math.PI / 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark[y]?.[x]) continue;
      const eye = inEye(x, y);
      const plate = new THREE.Mesh(bedGeometry, eye ? eyeBed : bed);
      plate.position.set(x - half + 0.5, 0.02, y - half + 0.5);
      plate.receiveShadow = true;
      group.add(plate);
      if (!eye) cells.push({ x, y });
      else if (!inEyeMiddle(x, y)) borderCells.push({ x, y });
    }
  }

  // ---- The pieces
  const darkSpots: Spot[] = [];
  const paleSpots: Spot[] = [];
  /** A piece on the hero: `deep` ones fly to dark modules, pale ones shrink away */
  const put = (
    deep: boolean,
    middle: THREE.Vector3,
    normal: THREE.Vector3,
    pieceSize: number,
    picture: number,
    colour: number,
    extra: { shade?: number; shape?: number; spin?: number } = {},
  ) => {
    (deep ? darkSpots : paleSpots).push({
      matrix: facing(
        middle,
        normal.clone().normalize(),
        extra.spin ?? rand() * 6,
        pieceSize,
      ),
      picture,
      colour,
      shade: extra.shade ?? 0.8 + 0.2 * rand(),
      shape: extra.shape,
    });
  };

  // ---- Glossy accents on the hero; some settle on single modules
  const accents = accentCells(
    dark,
    createRandom(seedFrom(`${o.id}-accents:${size}`)),
    (x, y) => !inEye(x, y),
  );
  group.userData.accentCount = accents.length;
  interface Bead {
    at: THREE.Vector3;
    home?: THREE.Vector3;
    object: THREE.Mesh;
    radius: number;
  }
  const beads: Bead[] = [];
  /** Hangs the accents: `at(i, radius, isDark)` is where each sits on the hero */
  const hang = (
    at: (i: number, radius: number, isDark: boolean) => THREE.Vector3,
    least = 22,
    shape: THREE.BufferGeometry = new THREE.SphereGeometry(1, 14, 10),
  ) => {
    const hung = Math.max(accents.length, least);
    for (let i = 0; i < hung; i++) {
      const accent = accents[i];
      const isDark = accent ? accent.dark : rand() < 0.5;
      const radius = (hung > 40 ? 0.34 : 0.42) * u * (0.85 + rand() * 0.3);
      const object = new THREE.Mesh(
        shape,
        (isDark ? beadsDark : beadsLight)[i % SLOTS],
      );
      object.castShadow = true;
      object.userData.keep = true;
      if (accent) object.userData.accent = true;
      group.add(object);
      beads.push({
        at: at(i, radius, isDark),
        object,
        radius,
        home: accent
          ? new THREE.Vector3(accent.x - half + 0.5, 0.5, accent.y - half + 0.5)
          : undefined,
      });
    }
  };

  /**
   * Strews about `count` things over the floor, out to the frame: outside
   * `inner` (world units from the middle), clear of the finder eyes and of
   * the props (`spots`: angle from the front, distance and radius in u).
   * `place(x, z, across)` puts one; `across` is its room, at most `most`.
   */
  /** Is a floor point free: inside the quiet zone's edge, outside `inner`, clear of the eyes and the props? */
  const clearOf =
    (inner: number, spots: readonly (readonly [number, number, number])[]) =>
    (x: number, z: number) =>
      Math.max(Math.abs(x), Math.abs(z)) < quietHalf(size) - 0.7 &&
      Math.hypot(x, z) > inner &&
      !spots.some(
        ([angle, far, radius]) =>
          Math.hypot(
            x - Math.cos(FRONT + angle) * far * u,
            z - Math.sin(FRONT + angle) * far * u,
          ) <
          radius * u,
      ) &&
      !eyes.some(
        (e) =>
          x > e.x - half - 0.7 &&
          x < e.x - half + 7.7 &&
          z > e.y - half - 0.7 &&
          z < e.y - half + 7.7,
      );
  /** The floor's free area for `clearOf(inner, spots)`, roughly (world units, squared). */
  const clearArea = (
    inner: number,
    spots: readonly (readonly [number, number, number])[],
  ) =>
    Math.max(
      40,
      ((quietHalf(size) - 0.7) * 2) ** 2 -
        Math.PI * inner * inner -
        3 * 8.4 * 8.4 -
        spots.reduce((sum, spot) => sum + Math.PI * (spot[2] * u) ** 2, 0),
    );
  const strew = (
    count: number,
    inner: number,
    spots: readonly (readonly [number, number, number])[],
    most: number,
    place: (x: number, z: number, across: number) => void,
  ) => {
    const reach = quietHalf(size) - 0.7;
    const free = clearOf(inner, spots);
    const area = clearArea(inner, spots);
    const across = Math.min(most, Math.sqrt((area * 0.8) / Math.max(1, count)));
    for (let x = -reach; x < reach; x += across) {
      for (let z = -reach; z < reach; z += across) {
        const px = x + (0.5 + (rand() - 0.5) * 0.5) * across;
        const pz = z + (0.5 + (rand() - 0.5) * 0.5) * across;
        if (free(px, pz)) place(px, pz, across);
      }
    }
  };

  /**
   * Lays the pieces, builds the tile and wires the turn. Call once, after
   * every `put`, `prop` and `hang`.
   */
  const finish = (f: {
    /** What a piece on an eye's border shows */
    eyePiece: (cell: { x: number; y: number }) => {
      colour: number;
      picture: number;
      shape?: number;
    };
    /** Light and glow, each frame: `left` is how much of the hero is still up (1 to 0) */
    onLight?: (light: LightId, time: number, left: number) => void;
    onTurn?: (t: number, settle: number) => void;
    palettes: Record<string, P>;
    recolour: (palette: P) => void;
    /** The tile's sides and its trim line */
    side: THREE.Material;
    /** The hero's top, to keep in frame at an angle */
    top: number;
    trim: THREE.Material;
  }) => {
    // Shuffled, so neighbouring modules' pieces come from all over the hero
    for (let i = darkSpots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [darkSpots[i], darkSpots[j]] = [
        darkSpots[j] as Spot,
        darkSpots[i] as Spot,
      ];
    }
    type From = "darks" | "pales";
    const tints = new Map<
      Cards,
      { colour: number; from: From; shade: number }[]
    >();
    const sets = (
      material: THREE.Material,
      capacity: number,
      role: "dark" | "under",
    ) =>
      shapes.map((shape) => {
        const cards = new Cards(
          material,
          capacity + 8,
          role,
          pieceShadow,
          1,
          shape.clone(),
        );
        tints.set(cards, []);
        return cards;
      });
    const laid = Math.min(cells.length, darkSpots.length) + borderCells.length;
    const modulePieces = sets(darkPieces, laid, "dark");
    const sparePieces = sets(
      darkPieces,
      Math.max(0, darkSpots.length - cells.length),
      "under",
    );
    const paleCards = sets(palePieces, paleSpots.length, "under");
    const flat = new THREE.Vector3();
    /** A piece lying flat in a module, filling it */
    const layFlat = (cell: { x: number; y: number }, spot: Spot) => {
      const a = (Math.floor(rand() * 4) * Math.PI) / 2;
      flat.set(
        cell.x - half + 0.5 + Math.sin(a) * 0.49,
        0.04,
        cell.y - half + 0.5 + Math.cos(a) * 0.49,
      );
      const cards = modulePieces[spot.shape ?? 0] as Cards;
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        flat,
        new THREE.Euler(-Math.PI / 2, a, 0, "YXZ"),
        0.98,
        0x22_22_22,
        spot.shade,
        Number.POSITIVE_INFINITY,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (cards.count > before) {
        tints
          .get(cards)
          ?.push({ from: "darks", colour: spot.colour, shade: spot.shade });
      }
    };
    /** A piece that shrinks to nothing under a dark module's square */
    const tuckAway = (list: Cards[], spot: Spot, from: From) => {
      const cell = pick(cells);
      const cards = list[spot.shape ?? 0];
      if (!(cell && cards)) return;
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0x22_22_22,
        spot.shade,
        0.019,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (cards.count > before) {
        tints
          .get(cards)
          ?.push({ from, colour: spot.colour, shade: spot.shade });
      }
    };
    for (const [i, cell] of cells.entries()) {
      const spot = darkSpots[i];
      if (spot) layFlat(cell, spot);
    }
    for (let i = cells.length; i < darkSpots.length; i++) {
      tuckAway(sparePieces, darkSpots[i] as Spot, "darks");
    }
    for (const spot of paleSpots) {
      tuckAway(
        paleCards,
        { ...spot, shade: 0.92 + 0.08 * spot.shade },
        "pales",
      );
    }
    // The finder eyes' borders: pieces in a square, a little raised at an angle
    for (const cell of borderCells) {
      const piece = f.eyePiece(cell);
      layFlat(cell, {
        ...piece,
        matrix: facing(
          new THREE.Vector3(cell.x - half + 0.5, 0.1, cell.y - half + 0.5),
          new THREE.Vector3(
            (rand() - 0.5) * 0.2,
            1,
            (rand() - 0.5) * 0.2,
          ).normalize(),
          rand() * 6,
          1.28,
        ),
        shade: 0.85 + 0.15 * rand(),
      });
    }
    const cardSets = [...modulePieces, ...sparePieces, ...paleCards];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (total, cards) => total + cards.dropped,
      0,
    );

    // ---- The tile
    group.add(
      createTile({ floor: o.floor, half: tile, side: f.side, trim: f.trim }),
    );
    const framePoints: THREE.Vector3[] = [new THREE.Vector3(0, f.top, 0)];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      framePoints.push(
        new THREE.Vector3(sx * tile, 0.6, sz * tile),
        new THREE.Vector3(sx * tile, -SLAB, sz * tile),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = tile * Math.SQRT2;
    group.userData.faceRadius = tile;

    // ---- Light, colour and the turn
    let light: LightId = (choice?.light as LightId) ?? "day";
    let settle = 0;
    let merged: Record<string, THREE.Object3D> | undefined;
    const apply = (time: number) => {
      warm.intensity =
        (o.warmth?.[light] ?? 0) * (1 - smooth(0.1, 0.7, settle));
      f.onLight?.(light, time, 1 - smooth(0, 0.5, settle));
    };
    const place = () => {
      const e = settle;
      for (const bead of beads) {
        const { object, at, home, radius } = bead;
        if (home) {
          object.position.lerpVectors(at, home, e);
          object.position.y += Math.sin(Math.PI * e) * 2.5 * u;
          object.scale.setScalar(radius + (0.42 - radius) * e);
          if (e > 0.999) object.position.y = 0.05 + 0.42;
        } else {
          object.position.copy(at);
          object.scale.setScalar(Math.max(0.0001, radius * (1 - e)));
          object.visible = e < 0.99;
        }
      }
      // The props shrink where they stand (a merged prop is in the world's frame)
      for (const { at, base, one } of props) {
        const s = Math.max(0.0001, 1 - e);
        one.scale.setScalar(base * s);
        one.visible = e < 0.99;
        const flatProp = merged?.[one.userData.layer as string];
        if (flatProp) {
          flatProp.scale.setScalar(s);
          flatProp.position.copy(at).multiplyScalar(1 - s);
          flatProp.visible = e < 0.99;
        }
      }
      // The hero sinks into the floor as its pieces leave it
      const left = 1 - smooth(0.05, 0.62, e);
      for (const hero of [body, merged?.body]) {
        if (!hero) continue;
        hero.scale.set(1, Math.max(0.0001, left), 1);
        hero.visible = left > 0.01;
      }
    };
    const colour = new THREE.Color();
    const recolour = (p: P) => {
      for (const [cards, list] of tints) {
        for (const [i, tint] of list.entries()) {
          const from = p[tint.from];
          colour
            .setHex(from[tint.colour % from.length] as number)
            .multiplyScalar(tint.shade);
          cards.mesh.setColorAt(i, colour);
        }
        if (cards.mesh.instanceColor) {
          cards.mesh.instanceColor.needsUpdate = true;
        }
      }
      const first = p.darks[0] as number;
      bed.color.setHex(first);
      eyeBed.color.setHex(first);
      eyeDark[0].color.setHex(first);
      eyeDark[1].color.setHex(p.darks[1 % p.darks.length] as number);
      for (let i = 0; i < SLOTS; i++) {
        beadsDark[i]?.color.setHex(p.darks[(i + 1) % p.darks.length] as number);
        beadsLight[i]?.color.setHex(p.lights[i % p.lights.length] as number);
      }
      f.recolour(p);
    };
    const first = Object.keys(f.palettes)[0] as string;
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(f.palettes[options.colour] ?? (f.palettes[first] as P));
      light = options.light;
      apply(0);
    };
    group.userData.onTurn = (
      t: number,
      layers?: Record<string, THREE.Object3D>,
    ) => {
      merged = layers ?? merged;
      flatness.value = smooth(0.5, 0.92, t);
      // The pieces leave the hero for their modules over the middle of the turn
      tidy.value = smooth(0.1, 0.9, t);
      settle = smooth(0.12, 0.9, t);
      bed.opacity = smooth(0.5, 0.86, t);
      // Facing you, the accents go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module
      for (const material of glossies) {
        material.clearcoat = (GLOSS[light] ?? 1) * (1 - flatness.value);
        material.roughness = 0.22 + 0.78 * flatness.value;
        material.envMapIntensity = 1.5 * (1 - flatness.value);
      }
      // The pieces lose their sheen too: a dark module stays dark under the top light
      darkPieces.roughness =
        (o.roughness ?? 0.6) + (0.95 - (o.roughness ?? 0.6)) * flatness.value;
      darkPieces.envMapIntensity = 1 - flatness.value;
      place();
      f.onTurn?.(t, settle);
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    group.userData.applyOptions({
      colour: choice?.colour ?? first,
      light: (choice?.light as LightId) ?? "day",
    });
    group.userData.onTurn(0);
    return group;
  };

  return {
    body,
    borderCells,
    cells,
    clearArea,
    clearOf,
    darkSpots,
    eyeDark,
    eyes,
    finish,
    flatness,
    frame,
    group,
    half,
    hang,
    inEye,
    paleSpots,
    part,
    pick,
    prop,
    put,
    quiet: quietHalf(size),
    rand,
    size,
    strew,
    tile,
    u,
  };
}

export type PieceKit = ReturnType<typeof createPieceKit>;
