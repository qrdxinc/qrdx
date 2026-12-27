import * as THREE from "three";
import { createRandom } from "../random";
import {
  accentMarks,
  type CardPose,
  deepen,
  Foliage,
  facing,
  foliageMaterial,
  grassHedge,
  leafCardAtlas,
  type Module,
  paleMarks,
  smoothStep,
  speck,
  TILE_MAX,
  tileTone,
} from "./organic-kit";
import {
  type BananaStem,
  bananaClump,
  type CarpetRing,
  carpetHeight,
  carpetMound,
  carpetPlace,
  carpetTexture,
  flowerAtlas,
  fold,
  type PlantLook,
  plantScene,
  shrinkAway,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";
import { flames, foldBody, latheBody, smoothLathe } from "./organic-solids";

/**
 * Onam: a pookalam, a carpet of flowers laid on the floor for the festival.
 * From straight above it is a plain code: inside the carpet each dark
 * module takes the deep tone of the ring of flowers it lies in, the rest
 * the ground's; the light modules cream. At an angle the tiles pale to
 * stone and the carpet is a low mound of flower heads, ring over ring
 * (marigold, a star of white, red, purple and a scalloped edge of leaves),
 * a tall brass lamp with five small flames in its middle, strings and
 * heaps of marigolds in two finder eyes, banana plants in the third, loose
 * flowers on the paving and grass along the edges. With motion on, petals
 * drift down and the flames flicker. No figures, no writing.
 */

/** A ring of the carpet: its flowers' picture in `flowerAtlas` (0 daisy, 1 small five-petalled, 2 marigold, 3 florets) and its modules' faced tone, and the same for its star. */
interface FlowerRing extends CarpetRing {
  picture: number;
  starPicture?: number;
  starTile?: number;
  tile: number;
}

interface CarpetLook extends PlantLook {
  /** The leaf edge at an angle, and its modules as the code faces you */
  edge: number;
  edgeTile: number;
  /** The marigolds strung round two finder eyes and heaped in their middles */
  garland: readonly number[];
  /** Loose flowers on the paving */
  loose: readonly number[];
  rings: readonly FlowerRing[];
}

const WHITE = 0xff_f4_e2;
const GREEN = 0x3a_8a_2e;
const GREEN_TILE = 0x1e_5a_28;

const common = {
  canopy: [0x96_4a_10],
  edge: GREEN,
  edgeTile: GREEN_TILE,
  grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
  pale: 0xf0_d8_a8,
  stone: [0xd8_cc_b4, 0xc8_bc_a2] as const,
  tip: 0xd8_e0_7a,
  tipMix: 0.4,
};

const LOOKS: Record<string, CarpetLook> = {
  marigold: {
    ...common,
    air: ["petals"],
    airColours: { petals: [0xff_9a_1a, 0xff_c8_2a, WHITE] },
    eye: 0x5a_30_10,
    flecks: [0xf2_c8_2a, 0xd4_2a_22],
    garland: [0xff_8a_10, 0xff_b2_1a, 0xff_c8_2a],
    ground: [0x6e_3c_14, 0x76_42_1a, 0x68_38_12, 0x72_40_18],
    loose: [0xff_8a_10, WHITE, 0xd4_2a_22, 0xff_c2_1a],
    rings: [
      { colour: 0xff_c2_1a, picture: 2, tile: 0x9a_6a_0c, to: 0.2 },
      {
        colour: 0xff_7f_12,
        picture: 2,
        points: 8,
        star: WHITE,
        starPicture: 0,
        starTile: 0x6e_4a_2e,
        tile: 0x96_4a_10,
        to: 0.42,
      },
      { colour: 0xd4_2a_22, picture: 1, tile: 0x9a_1e_22, to: 0.6 },
      { colour: 0x8c_3c_c0, picture: 3, tile: 0x5e_26_80, to: 0.76 },
      { colour: 0xff_b2_1a, picture: 2, tile: 0x9a_5a_0c, to: 0.88 },
    ],
  },
  chethi: {
    ...common,
    air: ["petals"],
    airColours: { petals: [0xe0_2a_2a, 0xff_9a_1a, WHITE] },
    eye: 0x5a_1a_1a,
    flecks: [0xf2_c8_2a, 0xff_f4_e2],
    garland: [0xd4_2a_22, 0xff_8a_10, 0xe8_3a_2a],
    ground: [0x7a_2a_24, 0x82_30_2a, 0x72_26_20, 0x7e_2c_26],
    loose: [0xd4_2a_22, WHITE, 0xff_8a_10],
    rings: [
      { colour: 0xff_c2_1a, picture: 2, tile: 0x9a_6a_0c, to: 0.18 },
      {
        colour: 0xd4_2a_22,
        picture: 1,
        points: 8,
        star: WHITE,
        starPicture: 0,
        starTile: 0x6e_3a_2e,
        tile: 0x9a_1e_26,
        to: 0.42,
      },
      { colour: 0xff_7f_12, picture: 2, tile: 0x96_4a_10, to: 0.56 },
      { colour: 0xc0_1e_2e, picture: 1, tile: 0x8a_1a_2a, to: 0.76 },
      { colour: 0xff_b2_1a, picture: 2, tile: 0x9a_5a_0c, to: 0.88 },
    ],
  },
  vadamalli: {
    ...common,
    air: ["petals"],
    airColours: { petals: [0xb0_6a_e0, 0xf0_8a_c0, WHITE] },
    eye: 0x3a_1a_4a,
    flecks: [0xf2_c8_2a, 0xe0_56_9a],
    garland: [0xff_8a_10, 0xff_b2_1a, 0xff_c8_2a],
    ground: [0x4e_26_60, 0x56_2a_68, 0x48_22_5a, 0x52_28_64],
    loose: [0x8c_3c_c0, WHITE, 0xe0_56_9a],
    rings: [
      { colour: 0xff_c2_1a, picture: 2, tile: 0x9a_6a_0c, to: 0.18 },
      {
        colour: 0x8c_3c_c0,
        picture: 3,
        points: 8,
        star: WHITE,
        starPicture: 0,
        starTile: 0x5a_3a_5e,
        tile: 0x5e_26_80,
        to: 0.42,
      },
      { colour: 0xe0_56_9a, picture: 1, tile: 0x8a_2a_5a, to: 0.58 },
      { colour: 0x6a_2a_a0, picture: 3, tile: 0x4e_1e_6e, to: 0.76 },
      { colour: WHITE, picture: 0, tile: 0x5a_3a_5e, to: 0.88 },
    ],
  },
};

/** The tall brass lamp, at height 1: a round stepped foot, a slim ringed stem, a wide dish drawn out to five spouts, a pointed finial. */
const LAMP: readonly [number, number][] = [
  [0, 0],
  [0.17, 0],
  [0.18, 0.015],
  [0.165, 0.035],
  [0.12, 0.055],
  [0.08, 0.085],
  [0.05, 0.12],
  [0.036, 0.16],
  [0.03, 0.3],
  [0.056, 0.31],
  [0.056, 0.33],
  [0.03, 0.34],
  [0.027, 0.55],
  [0.05, 0.56],
  [0.05, 0.58],
  [0.027, 0.59],
  [0.025, 0.7],
  [0.07, 0.712],
  [0.15, 0.738],
  [0.17, 0.752],
  [0.166, 0.766],
  [0.13, 0.758],
  [0.05, 0.752],
  [0.03, 0.762],
  [0.026, 0.86],
  [0.046, 0.88],
  [0.03, 0.91],
  [0.042, 0.945],
  [0.02, 0.98],
  [0, 1],
];
const SPOUTS = 5;
/** Where each spout's wick is, at height 1 */
const WICK = { r: 0.24, y: 0.772 };

function lampGeometry(tall: number, turn: number): THREE.BufferGeometry {
  const geometry = latheBody(
    LAMP.map(([r, y]) => [r * tall * 1.2, y * tall] as [number, number]),
    60,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / tall;
    const x = position.getX(i);
    const z = position.getZ(i);
    if (y < 0.7 || y > 0.8 || Math.hypot(x, z) < 0.07 * tall) continue;
    const lobe = Math.max(0, Math.cos(SPOUTS * (Math.atan2(z, x) - turn))) ** 6;
    const out = 1 + 0.25 * lobe * smoothStep(0.71, 0.75, y);
    position.setX(i, x * out);
    position.setZ(i, z * out);
  }
  return smoothLathe(geometry);
}

const UP = new THREE.Vector3(0, 1, 0);

export const onam = plantScene<CarpetLook>({
  id: "onam",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed, side, state }) => {
    // The carpet: its radius and its mound's height in the middle
    const reach = half * 0.68;
    const height = 1.25 * grow;
    const inCarpet = (cell: Module) => !cell.eye && cell.r < reach;
    const heightAt = (x: number, z: number) =>
      carpetHeight(Math.hypot(x, z) / reach, height);
    const normalAt = (x: number, z: number) => {
      const d = Math.hypot(x, z);
      const e = 0.05;
      const slope =
        (heightAt(d + e, 0) - heightAt(Math.max(0, d - e), 0)) / (2 * e);
      const away = d > 0.001 ? 1 / d : 0;
      return new THREE.Vector3(
        -slope * x * away,
        1,
        -slope * z * away,
      ).normalize();
    };

    // The eyes: banana plants in the one at the back, marigolds in the others
    const middles = grid.eyes.map(
      (eye) => new THREE.Vector3(eye.x + 3.5 - half, 0, eye.y + 3.5 - half),
    );
    const back = middles.reduce((a, b) => (b.x + b.z < a.x + a.z ? b : a));
    const sideEyes = middles.filter((eye) => eye !== back);
    const inEye = (cell: Module, eye: THREE.Vector3) =>
      cell.eye &&
      Math.abs(cell.cx - eye.x) < 3.6 &&
      Math.abs(cell.cz - eye.z) < 3.6;
    const inSideEye = (cell: Module) =>
      sideEyes.some((eye) => inEye(cell, eye));
    const plants: BananaStem[] = [
      { tall: half * 0.86, turn: 0.9, x: back.x - 0.4, z: back.z - 0.4 },
      { tall: half * 0.56, turn: 2.3, x: back.x - 1.4, z: back.z + 2.8 },
      { tall: half * 0.4, turn: 4.1, x: back.x + 2.8, z: back.z - 1.4 },
    ];
    const clump = bananaClump({
      dry: 0xb0_9a_5a,
      leaf: 0x5a_a8_3a,
      plants,
      rand: createRandom(seed + 3),
      stem: 0x8a_a8_4a,
    });

    // The lamp, a spout either side of the view
    const lampTall = half * 0.56;
    const spoutTurn =
      Math.atan2(side.toward.z, side.toward.x) + Math.PI / SPOUTS;
    const lampShape = lampGeometry(lampTall, spoutTurn);
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd8_a8_4a,
      metalness: 0.55,
      roughness: 0.3,
    });
    const spouts = Array.from({ length: SPOUTS }, (_, i) => {
      const a = spoutTurn + (i / SPOUTS) * Math.PI * 2;
      return new THREE.Vector3(
        Math.cos(a) * WICK.r * lampTall,
        WICK.y * lampTall,
        Math.sin(a) * WICK.r * lampTall,
      );
    });

    const blooms = foliageMaterial(flowerAtlas(), state, "card");
    const leafy = foliageMaterial(
      leafCardAtlas({
        heart: "#7ea064",
        shape: "oval",
        tip: "#f2fadc",
        vein: "#ecf6d4",
      }),
      state,
      "card",
    );

    return {
      canopy: inCarpet,
      tallest: Math.max(clump.top, height + lampTall),
      tone: (look, cell, canopy, s, out) => {
        if (!canopy) return tileTone(look, cell, canopy, s, out);
        const place = carpetPlace(
          look.rings,
          cell.r / reach,
          Math.atan2(cell.cz, cell.cx),
        );
        const ring = look.rings[place.ring];
        const hex = ring
          ? place.star
            ? (ring.starTile ?? ring.tile)
            : ring.tile
          : look.edgeTile;
        return deepen(out.setHex(hex), TILE_MAX).multiplyScalar(
          0.88 + 0.12 * speck(cell.x, cell.y, s + 7),
        );
      },
      make: (look, kit) => {
        const { blades, base, random, tileOf } = kit;
        const parts = new THREE.Group();
        const view = kit.side.toward;
        const tone = (hex: number, from = 0.84, spread = 0.26) =>
          new THREE.Color(hex).multiplyScalar(from + spread * random());
        const tipAny = () => {
          const a = random() * Math.PI * 2;
          return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        };

        // The carpet's body, its picture on top
        const mound = carpetMound({
          height,
          map: carpetTexture(look.rings, look.edge, seed % 997),
          radius: reach,
        });
        parts.add(mound);

        // Flower heads over the carpet, a few to each dark module, each its ring's
        const flowers: CardPose[] = [];
        const leaves: CardPose[] = [];
        const flower = 1.15;
        for (const cell of grid.darks) {
          if (!inCarpet(cell)) continue;
          for (let j = 0; j < 6; j++) {
            const x = cell.cx + (random() - 0.5) * 1.1;
            const z = cell.cz + (random() - 0.5) * 1.1;
            const share = Math.hypot(x, z) / reach;
            if (share > 0.99) continue;
            const place = carpetPlace(look.rings, share, Math.atan2(z, x));
            const ring = look.rings[place.ring];
            const up = normalAt(x, z);
            if (!ring) {
              // The leaf edge: leaves lying with their tips out
              const out = new THREE.Vector3(x, 0, z).normalize();
              leaves.push({
                home: [cell.cx, cell.cz],
                normal: up.clone(),
                position: new THREE.Vector3(
                  x,
                  heightAt(x, z) + 0.04 + random() * 0.06,
                  z,
                ),
                quaternion: facing(
                  up.clone().addScaledVector(view, 0.2).normalize(),
                  out.addScaledVector(UP, 0.15).normalize(),
                ),
                size: 1.5 * (0.85 + 0.3 * random()),
                tile: tileOf(cell).clone(),
                tone: tone(look.edge, 0.8, 0.4),
                variant: Math.floor(random() * 4),
              });
              continue;
            }
            const star = place.star && ring.star !== undefined;
            flowers.push({
              home: [cell.cx, cell.cz],
              normal: up.clone(),
              position: new THREE.Vector3(
                x,
                heightAt(x, z) + 0.05 + random() * 0.14,
                z,
              ),
              quaternion: facing(
                up
                  .clone()
                  .addScaledVector(view, 0.25)
                  .add(
                    new THREE.Vector3(
                      random() - 0.5,
                      0,
                      random() - 0.5,
                    ).multiplyScalar(0.3),
                  )
                  .normalize(),
                tipAny(),
              ),
              size: flower * (0.8 + 0.4 * random()),
              tile: tileOf(cell).clone(),
              tone: tone(star ? (ring.star as number) : ring.colour),
              variant: star ? (ring.starPicture ?? ring.picture) : ring.picture,
            });
          }
        }

        // Marigolds strung round two finder eyes, heaped in their middles
        for (const cell of grid.darks) {
          const eye = sideEyes.find((o) => inEye(cell, o));
          if (!eye) continue;
          const core = cell.eyeCore;
          const out = new THREE.Vector3(cell.cx - eye.x, 0, cell.cz - eye.z);
          const centre = out.length();
          for (let j = 0; j < (core ? 5 : 3); j++) {
            const y = core
              ? (0.4 + (1 - Math.min(1, centre / 1.6)) * 0.9) * grow +
                random() * 0.3
              : 0.3 + random() * 0.25;
            const face = UP.clone()
              .addScaledVector(view, 0.3)
              .addScaledVector(out.clone().normalize(), core ? 0.3 : 0.15)
              .normalize();
            flowers.push({
              home: [cell.cx, cell.cz],
              normal: face.clone(),
              position: new THREE.Vector3(
                cell.cx + (random() - 0.5) * 0.6,
                y,
                cell.cz + (random() - 0.5) * 0.6,
              ),
              quaternion: facing(face, tipAny()),
              size: (core ? 1.25 : 1.05) * (0.85 + 0.3 * random()),
              tile: tileOf(cell).clone(),
              tone: tone(
                look.garland[
                  Math.floor(random() * look.garland.length)
                ] as number,
              ),
              variant: 2,
            });
          }
        }

        // Loose flowers on the paving round the carpet
        for (const cell of grid.darks) {
          if (cell.eye || cell.r < reach + 0.6 || random() > 0.14) continue;
          const face = UP.clone().addScaledVector(view, 0.15).normalize();
          flowers.push({
            home: [cell.cx, cell.cz],
            normal: UP.clone(),
            position: new THREE.Vector3(
              cell.cx + (random() - 0.5) * 0.5,
              0.05 + random() * 0.04,
              cell.cz + (random() - 0.5) * 0.5,
            ),
            quaternion: facing(face, tipAny()),
            size: 0.95 * (0.8 + 0.3 * random()),
            tile: tileOf(cell).clone(),
            tone: tone(
              look.loose[Math.floor(random() * look.loose.length)] as number,
            ),
            variant: Math.floor(random() * 3),
          });
        }
        const bloomSet = new Foliage(
          flowers,
          blooms.material,
          blooms.depth,
          random,
        );
        const leafSet = new Foliage(
          leaves,
          leafy.material,
          leafy.depth,
          random,
        );
        parts.add(bloomSet.mesh, leafSet.mesh);

        // The lamp on the carpet's top, its flames
        const lamp = new THREE.Mesh(lampShape, brass);
        lamp.castShadow = true;
        lamp.receiveShadow = true;
        lamp.position.y = height;
        parts.add(lamp);
        const places = spouts.map((spout) =>
          spout.clone().setY(spout.y + height),
        );
        const fire = flames(places, 0.065 * lampTall);
        parts.add(fire.mesh);

        // Banana plants in the eye at the back
        const bananas = clump.group.clone();
        parts.add(bananas);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.7,
          inner: 0.1,
          rand: random,
          skip: (cell) => inCarpet(cell) || inSideEye(cell),
        });
        if (tufts) parts.add(tufts);

        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: (i) => (i % 2 === 0 ? "round" : "blossom"),
          rand: random,
          share: 0.5,
          where: (cell) => !(kit.under(cell) || cell.eye),
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [bloomSet, leafSet],
          frame: (time) => fire.frame(time),
          group: parts,
          turn(curves, t) {
            const k = curves.k;
            turnSets([bloomSet, leafSet], k, t);
            foldBody(mound, k, 0, 0.85);
            mound.material.opacity = 1 - smoothStep(0.3, 0.7, t);
            mound.visible = mound.visible && mound.material.opacity > 0.01;
            const left = mound.visible ? mound.scale.y : 0;
            fold(lamp, k, 0.6);
            lamp.position.y = height * left;
            for (const [i, spout] of spouts.entries()) {
              (places[i] as THREE.Vector3).set(
                spout.x,
                height * left + spout.y * lamp.scale.y,
                spout.z,
              );
            }
            fire.shown(1 - smoothStep(0.02, 0.3, k));
            shrinkAway(bananas, k, 0.55);
            turnGrass(tufts, k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
