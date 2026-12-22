import * as THREE from "three";
import {
  accentMarks,
  type CardPose,
  deepen,
  Foliage,
  facing,
  foliageMaterial,
  grassHedge,
  type Module,
  paleMarks,
  speck,
  TILE_MAX,
  tileTone,
} from "./organic-kit";
import {
  flowerAtlas,
  fold,
  glazeMaterial,
  joinGeometries,
  type PlantLook,
  padAtlas,
  pebbles,
  plantScene,
  ribbedBody,
  ribTexture,
  turnGrass,
  turnSets,
  vessel,
} from "./organic-plants-kit";

/**
 * Cactus: a wide terracotta bowl of cacti on sandy paving. From straight
 * above it is a plain code: the dark modules inside the bowl in the cacti's
 * deep green, those under its rim in the bowl's colour, the rest in the
 * sand's deep brown; the light modules cream. At an angle the tiles pale
 * to sand-coloured stone and the bowl stands on them: a tall ribbed column
 * with two arms, a shorter one beside it, a round barrel cactus crowned
 * with flowers, a few small barrels, and a prickly pear of flat pads with
 * flowers on its top pads, pebbles on the bowl's gravel; small rosettes and
 * dry grass on the paving round it.
 */

interface CactusLook extends PlantLook {
  barrel: number;
  /** The barrel's flowers, and the prickly pear's */
  blooms: readonly [readonly number[], readonly number[]];
  body: number;
  bowl: number;
  bowlRim: number;
  /** The dark modules under the bowl's rim from above */
  bowlTile: readonly number[];
  pads: readonly number[];
  pebble: number;
  rosettes: readonly number[];
  sand: number;
}

const LOOKS: Record<string, CactusLook> = {
  desert: {
    air: ["seeds"],
    barrel: 0x86_a8_4a,
    blooms: [
      [0xff_5a_8a, 0xff_7a_a2, 0xf8_4a_7a],
      [0xff_d8_4a, 0xff_c8_32, 0xff_e4_6a],
    ],
    body: 0x5a_92_4a,
    bowl: 0xc0_66_3a,
    bowlRim: 0xe8_a8_80,
    bowlTile: [0x7a_3c_18, 0x82_40_1a, 0x72_38_14],
    canopy: [0x2e_5a_2a, 0x28_52_26, 0x34_62_2e],
    eye: 0x3e_2e_16,
    flecks: [0xff_6a_9a, 0xff_d8_4a],
    grass: [0xc8_b0_6a, 0xb8_a0_58, 0xd8_c0_7a],
    grassHeight: 0.4,
    ground: [0x5a_44_20, 0x52_3e_1c, 0x62_4a_24, 0x4e_3a_1a],
    pads: [0x9a_c0_5a, 0x86_b0_4e, 0xa8_c8_66],
    pale: 0xf0_dc_c0,
    pebble: 0xd0_c0_a4,
    rosettes: [0x9a_c4_aa, 0x8a_b8_9c, 0xaa_cc_b0],
    sand: 0xe0_c8_96,
    stone: [0xea_de_c2, 0xde_d0_b0],
    tip: 0xe8_d8_a0,
    tipMix: 0.5,
  },
  sage: {
    air: ["seeds"],
    barrel: 0x8a_b4_96,
    blooms: [
      [0xff_7a_b0, 0xff_9a_c4, 0xf8_62_a0],
      [0xff_9a_c4, 0xff_b4_d4, 0xff_7a_b0],
    ],
    body: 0x6a_9e_8a,
    bowl: 0x52_6e_82,
    bowlRim: 0x9a_b4_c4,
    bowlTile: [0x34_44_4e, 0x30_40_4a, 0x38_4a_54],
    canopy: [0x2c_52_36, 0x28_4c_32, 0x30_58_3a],
    eye: 0x26_2e_2a,
    flecks: [0xff_7a_b0, 0xff_d0_e0],
    grass: [0xb4_b8_8a, 0xa4_aa_7a, 0xc4_c8_9a],
    grassHeight: 0.4,
    ground: [0x3e_44_36, 0x38_3e_30, 0x44_4a_3a, 0x34_3a_2e],
    pads: [0xa4_c8_b0, 0x94_bc_a2, 0xb4_d2_bc],
    pale: 0xe8_e0_e4,
    pebble: 0xc4_c0_b8,
    rosettes: [0xb4_c8_d4, 0xa4_bc_c8, 0xc4_d4_dc],
    sand: 0xcc_c6_b4,
    stone: [0xe2_de_d4, 0xd6_d2_c6],
    tip: 0xe0_e0_c0,
    tipMix: 0.4,
  },
  sunset: {
    air: ["seeds"],
    barrel: 0x8a_a8_44,
    blooms: [
      [0xff_8a_2a, 0xff_a4_3a, 0xf8_74_22],
      [0xff_5a_3a, 0xff_74_4a, 0xf0_4a_2e],
    ],
    body: 0x5a_92_4a,
    bowl: 0xa8_44_2a,
    bowlRim: 0xe0_94_72,
    bowlTile: [0x84_22_30, 0x7a_1e_2c, 0x8c_26_34],
    canopy: [0x2e_5a_2a, 0x28_52_26, 0x34_62_2e],
    eye: 0x40_1e_16,
    flecks: [0xff_a4_3a, 0xff_5a_3a],
    grass: [0xd0_a8_6a, 0xc0_98_58, 0xdc_b8_7a],
    grassHeight: 0.4,
    ground: [0x5a_2a_1e, 0x52_26_1a, 0x62_30_22, 0x4e_24_18],
    pads: [0x9a_c0_5a, 0x86_b0_4e, 0xa8_c8_66],
    pale: 0xf4_d8_c4,
    pebble: 0xd4_b8_a4,
    rosettes: [0x9a_c4_aa, 0x8a_b8_9c, 0xaa_cc_b0],
    sand: 0xe6_c0_a0,
    stone: [0xec_d8_c4, 0xe0_ca_b2],
    tip: 0xe8_c8_a0,
    tipMix: 0.5,
  },
};

/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;
const CA = Math.cos(AXIS);
const SA = Math.sin(AXIS);
/** A place on the floor from the view's left to right (`a`) and towards the viewer (`c`). */
const floorAt = (a: number, c: number) =>
  new THREE.Vector3(a * CA - c * SA, 0, a * SA + c * CA);

/** A column's profile: straight, swelling a little, its top a round dome. */
const column = (thick: number, length: number) => (u: number) => {
  const dome = 1 - Math.min(0.45, (thick * 1.1) / length);
  const swell = 1 + 0.06 * Math.sin(u * Math.PI);
  if (u < dome) return thick * swell;
  const d = (u - dome) / (1 - dome);
  return thick * Math.max(0.12, Math.sqrt(1 - d * d));
};

export const cactus = plantScene<CactusLook>({
  id: "cactus",
  looks: LOOKS,
  setup: ({ grid, grow, half }) => {
    const s = half / 14.5;
    const bowlR = half * 0.6;
    const bowlHigh = 1.3 * s;
    const soil = bowlHigh * 0.78;
    const tall = half * 1.0;
    const inBowl = (cell: Module) => Math.hypot(cell.cx, cell.cz) / bowlR;
    return {
      canopy: (cell) => inBowl(cell) < 1.06,
      margin: 0.14,
      shade: { opacity: 0.26, reach: bowlR * 1.05 },
      tallest: soil + tall,
      tone: (look, cell, canopy, seed, out) => {
        if (cell.eye || !canopy) return tileTone(look, cell, canopy, seed, out);
        const family = inBowl(cell) < 0.92 ? look.canopy : look.bowlTile;
        const hex = family[
          Math.floor(speck(cell.x, cell.y, seed + 3) * family.length)
        ] as number;
        return deepen(out.setHex(hex), TILE_MAX).multiplyScalar(
          0.88 + 0.12 * speck(cell.x, cell.y, seed + 7),
        );
      },
      make: (look, kit) => {
        const { blades, base, random, size, tileOf } = kit;
        const parts = new THREE.Group();
        const solids = new THREE.Group();
        const toward = kit.side.toward;
        const up = new THREE.Vector3(0, 1, 0);
        const leafSize = 1.25 * (size / 29) ** 0.85;
        const skin = ribTexture();

        // The bowl, its gravel
        const profile: [number, number][] = [
          [0, 0.02],
          [0.8, 0.02],
          [0.86, 0.12 * bowlHigh],
          [0.95, 0.45 * bowlHigh],
          [1.0, 0.85 * bowlHigh],
          [1.04, bowlHigh],
          [1.04, bowlHigh + 0.12 * s],
          [0.99, bowlHigh + 0.14 * s],
          [0.97, bowlHigh * 0.92],
          [0.96, soil],
          [0, soil],
        ].map(([r, y]) => [(r as number) * bowlR, y as number]);
        const bowlMaterial = glazeMaterial(
          look.bowl,
          look.bowlRim,
          bowlHigh + 0.14 * s,
        );
        bowlMaterial.roughness = 0.82;
        const bowl = new THREE.Mesh(vessel({ profile }), bowlMaterial);
        bowl.castShadow = true;
        bowl.receiveShadow = true;
        const gravel = new THREE.Mesh(
          new THREE.CircleGeometry(bowlR * 0.97, 48).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: look.sand, roughness: 1 }),
        );
        gravel.position.y = soil + 0.02;
        gravel.receiveShadow = true;
        solids.add(bowl, gravel);

        // The columns: a tall one with two arms, a shorter one, a short pair
        const columns: THREE.BufferGeometry[] = [];
        const upright = (
          at: THREE.Vector3,
          length: number,
          thick: number,
          lean: THREE.Vector3,
        ) => {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(at.x, soil - 0.2, at.z),
            new THREE.Vector3(at.x, soil + length * 0.5, at.z).addScaledVector(
              lean,
              length * 0.03,
            ),
            new THREE.Vector3(at.x, soil + length, at.z).addScaledVector(
              lean,
              length * 0.08,
            ),
          ]);
          columns.push(
            ribbedBody({
              curve,
              length,
              radius: column(thick, length),
              ribs: 10,
              segments: 30,
              spacing: 0.6 * s,
            }),
          );
          return curve;
        };
        const arm = (
          trunk: THREE.Curve<THREE.Vector3>,
          from: number,
          out: THREE.Vector3,
          reach: number,
          rise: number,
          thick: number,
        ) => {
          const start = trunk.getPointAt(from);
          const bend = start.clone().addScaledVector(out, reach);
          const points = [
            start.clone(),
            start
              .clone()
              .addScaledVector(out, reach * 0.7)
              .setY(start.y - thick * 0.2),
            bend.clone().setY(start.y + thick * 1.2),
            bend.clone().setY(start.y + rise * 0.6),
            bend.clone().setY(start.y + rise),
          ];
          const curve = new THREE.CatmullRomCurve3(points);
          const length = curve.getLength();
          columns.push(
            ribbedBody({
              curve,
              length,
              radius: (u) => column(thick, length)(u) * (u < 0.1 ? 0.9 : 1),
              ribs: 8,
              segments: 26,
              spacing: 0.6 * s,
            }),
          );
        };
        const tallAt = floorAt(-half * 0.1, -half * 0.2);
        const trunk = upright(
          tallAt,
          tall,
          half * 0.085,
          floorAt(0.2, -0.3).normalize(),
        );
        arm(
          trunk,
          0.4,
          floorAt(-1, 0.25).normalize(),
          half * 0.2,
          half * 0.36,
          half * 0.058,
        );
        arm(
          trunk,
          0.52,
          floorAt(1, -0.2).normalize(),
          half * 0.17,
          half * 0.3,
          half * 0.052,
        );
        upright(
          floorAt(half * 0.27, -half * 0.12),
          tall * 0.58,
          half * 0.072,
          floorAt(0.4, 0.2).normalize(),
        );
        upright(
          floorAt(half * 0.34, half * 0.18),
          tall * 0.3,
          half * 0.058,
          floorAt(0.6, 0.6).normalize(),
        );
        upright(
          floorAt(half * 0.24, half * 0.26),
          tall * 0.2,
          half * 0.05,
          floorAt(-0.4, 0.7).normalize(),
        );
        const bodyMaterial = new THREE.MeshStandardMaterial({
          color: look.body,
          map: skin,
          roughness: 0.72,
        });
        const columnMesh = new THREE.Mesh(
          joinGeometries(columns),
          bodyMaterial,
        );
        columnMesh.castShadow = true;
        columnMesh.receiveShadow = true;
        solids.add(columnMesh);

        // The barrels: one large, in flower, and two small
        const barrels: THREE.BufferGeometry[] = [];
        const barrelAt = (at: THREE.Vector3, round: number) => {
          const high = round * 1.6;
          const curve = new THREE.LineCurve3(
            new THREE.Vector3(at.x, soil - 0.15, at.z),
            new THREE.Vector3(at.x, soil + high, at.z),
          );
          barrels.push(
            ribbedBody({
              curve,
              length: high * 1.4,
              radius: (u) =>
                round *
                Math.max(0.1, Math.sin(Math.PI * (0.14 + 0.86 * u))) ** 0.7,
              ribs: 16,
              segments: 14,
              spacing: 0.5 * s,
            }),
          );
          return new THREE.Vector3(at.x, soil + high, at.z);
        };
        const big = half * 0.14;
        const crownAt = barrelAt(floorAt(-half * 0.02, half * 0.26), big);
        barrelAt(floorAt(-half * 0.26, half * 0.34), half * 0.075);
        barrelAt(floorAt(half * 0.08, half * 0.46), half * 0.062);
        const barrelMesh = new THREE.Mesh(
          joinGeometries(barrels),
          new THREE.MeshStandardMaterial({
            color: look.barrel,
            map: skin,
            roughness: 0.72,
          }),
        );
        barrelMesh.castShadow = true;
        barrelMesh.receiveShadow = true;
        solids.add(barrelMesh);

        // Pebbles on the gravel, a few stones on the paving
        const stones = new THREE.Mesh(
          joinGeometries([
            pebbles({
              at: () => {
                const a = random() * Math.PI * 2;
                const d = bowlR * (0.25 + 0.65 * Math.sqrt(random()));
                return [Math.cos(a) * d, Math.sin(a) * d, soil];
              },
              count: 18,
              rand: random,
              size: 0.75 * grow,
            }),
            pebbles({
              at: () => {
                const a = random() * Math.PI * 2;
                const d = bowlR * (1.12 + 0.2 * random());
                return [Math.cos(a) * d, Math.sin(a) * d, 0];
              },
              count: 9,
              rand: random,
              size: 1.2 * grow,
            }),
          ]),
          new THREE.MeshStandardMaterial({
            color: look.pebble,
            roughness: 0.9,
          }),
        );
        stones.castShadow = true;
        stones.receiveShadow = true;
        solids.add(stones);
        parts.add(solids);

        // Cards: the prickly pear's pads, flowers, rosettes on the paving
        const pads: CardPose[] = [];
        const blooms: CardPose[] = [];
        const card = (
          position: THREE.Vector3,
          normal: THREE.Vector3,
          upward: THREE.Vector3,
          cardSize: number,
          tone: number,
          variant: number,
          into: CardPose[],
          reach = 2,
        ) => {
          const home = grid.nearestDark(position.x, position.z, reach);
          if (!home) return;
          into.push({
            home: [home.cx, home.cz],
            normal: normal.clone(),
            position,
            quaternion: facing(normal, upward),
            size: cardSize,
            tile: tileOf(home).clone(),
            tone: new THREE.Color(tone).multiplyScalar(0.88 + 0.18 * random()),
            variant,
          });
        };
        const padLong = half * 0.2;
        const pearAt = floorAt(-half * 0.36, -half * 0.02);
        const padOn = (
          foot: THREE.Vector3,
          direction: THREE.Vector3,
          yaw: number,
          depth: number,
        ) => {
          const long = padLong * (1 - depth * 0.12) * (0.9 + 0.2 * random());
          const middle = foot.clone().addScaledVector(direction, long * 0.45);
          const face = toward
            .clone()
            .setY(0)
            .applyAxisAngle(up, yaw)
            .normalize();
          const pick = Math.floor(random() * look.pads.length);
          card(
            middle,
            face,
            direction,
            long / 0.8,
            look.pads[pick] as number,
            Math.floor(random() * 4),
            pads,
          );
          const top = foot.clone().addScaledVector(direction, long * 0.85);
          if (depth >= 2) {
            // Flowers on the top pads' rims
            if (random() < 0.8) {
              card(
                top.clone().add(new THREE.Vector3(0, padLong * 0.04, 0)),
                face.clone().add(up).normalize(),
                up,
                leafSize * 1.6,
                look.blooms[1][Math.floor(random() * 3)] as number,
                0,
                blooms,
              );
            }
            return;
          }
          const children = depth === 0 ? 3 : 2;
          for (let k = 0; k < children; k++) {
            const side =
              (k - (children - 1) / 2) * 0.75 + (random() - 0.5) * 0.3;
            const across = new THREE.Vector3()
              .crossVectors(face, direction)
              .normalize();
            const next = direction
              .clone()
              .multiplyScalar(Math.cos(side))
              .addScaledVector(across, Math.sin(side))
              .add(new THREE.Vector3(0, 0.25, 0))
              .normalize();
            padOn(
              top.clone().addScaledVector(across, Math.sin(side) * long * 0.2),
              next,
              yaw + (random() - 0.5) * 1.1,
              depth + 1,
            );
          }
        };
        padOn(new THREE.Vector3(pearAt.x, soil, pearAt.z), up.clone(), 0.3, 0);

        // The big barrel's crown of flowers
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + random() * 0.3;
          const ring = k === 6 ? 0 : big * 0.42;
          const at = crownAt
            .clone()
            .add(
              new THREE.Vector3(
                Math.cos(a) * ring,
                -big * 0.08,
                Math.sin(a) * ring,
              ),
            );
          const face = new THREE.Vector3(
            Math.cos(a) * 0.5,
            1,
            Math.sin(a) * 0.5,
          )
            .addScaledVector(toward, 0.3)
            .normalize();
          card(
            at,
            face,
            new THREE.Vector3(Math.cos(a), 0.2, Math.sin(a)),
            leafSize * (k === 6 ? 1.7 : 1.45),
            look.blooms[0][Math.floor(random() * 3)] as number,
            0,
            blooms,
          );
        }
        // Rosettes on the paving round the bowl
        const rosettes: CardPose[] = [];
        for (const cell of grid.darks) {
          const r = Math.hypot(cell.cx, cell.cz) / bowlR;
          if (cell.eye || r < 1.12 || random() > 0.08) continue;
          card(
            new THREE.Vector3(
              cell.cx + (random() - 0.5) * 0.4,
              0.16 * grow,
              cell.cz + (random() - 0.5) * 0.4,
            ),
            up.clone().addScaledVector(toward, 0.7).normalize(),
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5),
            leafSize * (0.9 + 0.4 * random()),
            look.rosettes[
              Math.floor(random() * look.rosettes.length)
            ] as number,
            2,
            rosettes,
            1.3,
          );
        }
        const padCards = foliageMaterial(padAtlas(), kit.state, "card");
        const flowerCards = foliageMaterial(flowerAtlas(), kit.state, "card");
        const pear = new Foliage(
          pads,
          padCards.material,
          padCards.depth,
          random,
        );
        const flowers = new Foliage(
          [...blooms, ...rosettes],
          flowerCards.material,
          flowerCards.depth,
          random,
        );
        parts.add(pear.mesh, flowers.mesh);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * (look.grassHeight ?? 1),
          inner: 0.03,
          rand: random,
          skip: (cell) => inBowl(cell) < 1.12,
        });
        if (tufts) parts.add(tufts);
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: () => "blossom",
          rand: random,
          share: 0.5,
          where: (cell) => inBowl(cell) < 0.9,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [pear, flowers],
          group: parts,
          turn(curves, t) {
            turnSets([pear, flowers], curves.k, t);
            fold(solids, curves.k, 0.7);
            turnGrass(tufts, curves.k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
