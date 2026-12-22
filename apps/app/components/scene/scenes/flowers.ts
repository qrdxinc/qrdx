import * as THREE from "three";
import {
  accentMarks,
  type CardPose,
  createButterflies,
  deepen,
  Foliage,
  facing,
  foliageMaterial,
  grassHedge,
  leafAtlas,
  type Module,
  paleMarks,
  smoothStep,
  speck,
  TILE_MAX,
  tileTone,
} from "./organic-kit";
import {
  bentTube,
  flowerAtlas,
  fold,
  hedgeCards,
  joinGeometries,
  type PlantLook,
  plantScene,
  roundCards,
  spireAtlas,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";
import { spacedDarks } from "./organic-solids";

/**
 * Flowers: a flower garden. From straight above it is a plain code: the
 * dark modules of each bed in its flowers' deep colour, the hedges and
 * lawn in deep greens; the light modules cream. At an angle the tiles pale
 * to stone and the garden stands on them: a deep border curving round the
 * back of the view, full of tall spires of flowers (the tallest at the
 * back), a round bed in the middle round a standard rose, two smaller
 * standards either side of the open paving in front, low clipped hedges
 * edging the beds, grass along the edges and in the finder eyes, and
 * butterflies.
 */

interface FlowerBed {
  /** The flowers' colours at an angle, lightest first */
  flowers: readonly number[];
  /** The flower pictures it grows (`flowerAtlas`'s order) */
  kinds: readonly number[];
  /** The bed's dark modules' tones from above (deepened) */
  tile: readonly number[];
}

/** A kind of tall flower spire in the back border. */
interface Spire {
  /** Its flowers' colours */
  flowers: readonly number[];
  /** How tall it stands against the tallest (1) */
  high: number;
  /** Open cups up a straight stem (a hollyhock), florets crowding a cone (a delphinium), or hanging bells (a foxglove) */
  shape: keyof typeof SHAPES;
}

/** How each kind of spire carries its flowers: where they start up the stem, how far apart, how wide round it and how large (by `f`, 0 at the lowest flower to 1 at the tip), and its picture in `spireAtlas` (3 is the buds at the tip). */
const SHAPES = {
  bells: {
    bud: 0.85,
    from: 0.4,
    picture: 2,
    size: (f: number) => 1.05 - 0.4 * f,
    step: 0.2,
    wide: (f: number, grow: number) => 0.1 + 0.3 * grow * (1 - 0.5 * f),
  },
  cone: {
    bud: 0.9,
    from: 0.42,
    picture: 1,
    size: (f: number) => 1 - 0.45 * f,
    step: 0.16,
    wide: (f: number, grow: number) => 0.12 + 0.55 * grow * (1 - f) ** 0.85,
  },
  cups: {
    bud: 0.88,
    from: 0.34,
    picture: 0,
    size: (f: number) => 1.15 - 0.4 * f,
    step: 0.26,
    wide: (f: number, grow: number) => 0.42 * grow * (1 - 0.35 * f * f),
  },
} as const;
const BUDS = 3;

interface FlowerLook extends PlantLook {
  /** The middle bed, the back border's low flowers, the two side beds */
  beds: readonly [FlowerBed, FlowerBed, FlowerBed];
  /** The hedges' and standards' leaves, lightest first; the last is their shade */
  hedge: readonly number[];
  /** The leaves under the flowers and up the spires' feet */
  leaves: readonly number[];
  /** The border's spires: the tallest, the middling, the shortest */
  spires: readonly [Spire, Spire, Spire];
}

const GREENS = {
  canopy: [0x24_56_26, 0x20_4e_22, 0x2a_5e_2a],
  eye: 0x1c_3c_1c,
  ground: [0x2e_5a_22, 0x28_52_1e, 0x34_62_26, 0x26_4c_1c],
  grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
  hedge: [0x86_bc_54, 0x6c_a8_44, 0x56_92_3a, 0x2c_56_28],
  leaves: [0x6a_a8_44, 0x5a_96_3c, 0x7a_b4_4c, 0x4a_84_34],
  stone: [0xd6_ce_bc, 0xc8_c0_ac] as const,
  tip: 0xd8_e0_7a,
  tipMix: 0.4,
};

const LOOKS: Record<string, FlowerLook> = {
  rose: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xf8_b0_c8, 0xff_f0_f4, 0xf0_8a_aa] },
    beds: [
      {
        flowers: [0xff_8a_b0, 0xf2_6a_96, 0xe8_50_80],
        kinds: [1, 0],
        tile: [0x8a_1c_46, 0x7e_18_40, 0x96_22_4e],
      },
      {
        flowers: [0xff_fc_f6, 0xfa_f0_ee, 0xff_f4_f8],
        kinds: [0, 3],
        tile: [0x6a_2a_4a, 0x60_26_44, 0x72_2e_50],
      },
      {
        flowers: [0xc8_8a_f0, 0xb4_74_e6, 0xd8_a2_f8],
        kinds: [3, 1],
        tile: [0x4e_2a_7a, 0x46_26_70, 0x56_30_82],
      },
    ],
    flecks: [0xff_d0_e0, 0xff_f4_c8],
    pale: 0xf0_d8_e0,
    spires: [
      {
        flowers: [0xff_a8_c8, 0xf8_86_b0, 0xff_c4_d8],
        high: 1,
        shape: "cups",
      },
      {
        flowers: [0xb8_8c_f4, 0xa0_78_ea, 0xcc_a4_fa],
        high: 0.84,
        shape: "cone",
      },
      {
        flowers: [0xff_fc_f8, 0xf8_f0_f4, 0xff_f0_f6],
        high: 0.66,
        shape: "bells",
      },
    ],
  },
  lilac: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xe0_cc_ff, 0xff_ff_ff, 0xc8_b0_f8] },
    beds: [
      {
        flowers: [0xd0_aa_ff, 0xbc_92_f6, 0xa8_7c_ea],
        kinds: [3, 1],
        tile: [0x52_32_8a, 0x4a_2c_80, 0x5a_38_94],
      },
      {
        flowers: [0xff_ff_fc, 0xf4_f4_ff, 0xfa_f8_ff],
        kinds: [0, 1],
        tile: [0x3c_3a_6e, 0x36_34_66, 0x42_40_76],
      },
      {
        flowers: [0x9a_c0_ff, 0x84_ac_f6, 0xb0_d0_ff],
        kinds: [1, 3],
        tile: [0x26_3e_7a, 0x22_38_72, 0x2a_44_84],
      },
    ],
    flecks: [0xe8_dc_ff, 0xff_f4_c8],
    pale: 0xe4_dc_f4,
    spires: [
      {
        flowers: [0xf4_ee_ff, 0xff_ff_ff, 0xe4_dc_fa],
        high: 1,
        shape: "cups",
      },
      {
        flowers: [0x7c_a4_ff, 0x6a_90_f4, 0x94_b8_ff],
        high: 0.88,
        shape: "cone",
      },
      {
        flowers: [0xc4_a0_ff, 0xb0_8a_f6, 0xd4_b8_ff],
        high: 0.68,
        shape: "bells",
      },
    ],
  },
  sunset: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xff_c0_5a, 0xff_e0_8a, 0xf8_8a_3a] },
    beds: [
      {
        flowers: [0xff_a8_2a, 0xf8_90_1e, 0xff_bc_3a],
        kinds: [2, 2, 1],
        tile: [0x9a_42_0c, 0x8e_3c_0a, 0xa4_48_10],
      },
      {
        flowers: [0xff_e0_4a, 0xff_d0_32, 0xff_ec_6a],
        kinds: [0, 2],
        tile: [0x72_5a_0c, 0x6a_52_0a, 0x7a_60_10],
      },
      {
        flowers: [0xf0_4a_32, 0xe0_3a_2a, 0xff_6a_44],
        kinds: [1, 3],
        tile: [0x8a_1e_16, 0x80_1a_12, 0x94_24_1a],
      },
    ],
    flecks: [0xff_e8_9a, 0xff_c8_6a],
    pale: 0xf4_e0_c0,
    spires: [
      {
        flowers: [0xf8_5a_36, 0xe8_44_2a, 0xff_7a_4a],
        high: 1,
        shape: "cups",
      },
      {
        flowers: [0xff_d8_3a, 0xff_c8_2a, 0xff_e6_6a],
        high: 0.86,
        shape: "cone",
      },
      {
        flowers: [0xff_a0_3a, 0xf8_8c_2a, 0xff_b8_5a],
        high: 0.66,
        shape: "bells",
      },
    ],
  },
};

/** Where each module is: the lawn, a hedge, or a bed (its place in the look's beds). */
const LAWN = -2;
const HEDGE = -1;
const MIDDLE = 0;
const BORDER = 1;
const SIDE = 2;

/** The border's ends and its back, in degrees round the middle (atan2 of z over x; 225 is the view's back). */
const BORDER_FROM = 148;
const BORDER_TO = 302;
const BACK = 225;
const DEGREE = Math.PI / 180;

/** A floor point's angle round the middle, 0 to 360 degrees. */
const angleOf = (x: number, z: number) => {
  const a = Math.atan2(z, x) / DEGREE;
  return a < 0 ? a + 360 : a;
};

export const flowers = plantScene<FlowerLook>({
  id: "flowers",
  looks: LOOKS,
  setup: ({ grid, grow, half }) => {
    // As large against the beds on a long link as on a short one
    const big = (half / 14.5) ** 0.8;
    const middle = { r: half * 0.22, x: 0, z: 0 };
    const sides = [
      { r: half * 0.14, x: half * 0.6, z: 0 },
      { r: half * 0.14, x: 0, z: half * 0.6 },
    ];
    const border = { inner: half * 0.47, outer: half * 0.82 };
    const gap = 0.75 * grow;
    const hedgeWide = 0.95 * grow;
    const inArc = (x: number, z: number) => {
      const a = angleOf(x, z);
      return a >= BORDER_FROM && a <= BORDER_TO;
    };
    // How high each bed's low flowers mound over a module (0 at its edge)
    const rise = grid.cells.map(() => 0);
    const zone = grid.cells.map((cell) => {
      if (cell.eye) return LAWN;
      const { cx, cz, r } = cell;
      if (r < middle.r) {
        rise[cell.index] = 0.55 * (1 - (r / middle.r) ** 2);
        return MIDDLE;
      }
      for (const bed of sides) {
        const d = Math.hypot(cx - bed.x, cz - bed.z);
        if (d < bed.r) {
          rise[cell.index] = 0.5 * (1 - (d / bed.r) ** 2);
          return SIDE;
        }
      }
      if (inArc(cx, cz) && r >= border.inner && r <= border.outer) {
        rise[cell.index] = 0.55;
        return BORDER;
      }
      if (Math.abs(r - (middle.r + gap)) < hedgeWide * 0.6) return HEDGE;
      if (
        inArc(cx, cz) &&
        Math.abs(r - (border.inner - gap)) < hedgeWide * 0.6
      ) {
        return HEDGE;
      }
      return LAWN;
    });
    const zoneOf = (cell: Module) => zone[cell.index] as number;
    // The tallest spire, at the back of the border
    const spireTop = 10.2 * big;
    return {
      canopy: (cell) => zoneOf(cell) !== LAWN,
      tallest: spireTop * 1.12,
      tone: (look, cell, canopy, seed, out) => {
        const at = zoneOf(cell);
        if (cell.eye || !canopy) return tileTone(look, cell, canopy, seed, out);
        const family =
          at >= 0 ? (look.beds[at] as FlowerBed).tile : look.canopy;
        const hex = family[
          Math.floor(speck(cell.x, cell.y, seed + 3) * family.length)
        ] as number;
        return deepen(out.setHex(hex), TILE_MAX).multiplyScalar(
          0.88 + 0.12 * speck(cell.x, cell.y, seed + 7),
        );
      },
      make: (look, kit) => {
        const { blades, base, random, size, tileOf, under } = kit;
        const parts = new THREE.Group();
        const s = half / 14.5;
        const leafSize = 1.25 * (size / 29) ** 0.85;
        const toward = kit.side.toward;
        const up = new THREE.Vector3(0, 1, 0);
        const notEye = (cell: Module) => !cell.eye;
        const flowerPoses: CardPose[] = [];
        const leafPoses: CardPose[] = [];
        const jitter = () =>
          new THREE.Vector3(random() - 0.5, 0, random() - 0.5);
        const colourOf = (list: readonly number[]) =>
          list[Math.floor(random() * list.length)] as number;

        // The beds' low planting: leaves over every module, flowers above
        // them, each card belonging to the dark module it stands over or
        // the nearest
        const leafOver = (home: Module, x: number, z: number, y: number) => {
          const face = up
            .clone()
            .addScaledVector(toward, 0.3)
            .add(jitter().multiplyScalar(1.1))
            .normalize();
          leafPoses.push({
            home: [home.cx, home.cz],
            normal: face.clone(),
            position: new THREE.Vector3(
              x + (random() - 0.5) * 1.1,
              y + grow * (0.15 + 0.35 * random()),
              z + (random() - 0.5) * 1.1,
            ),
            quaternion: facing(face, jitter()),
            size: leafSize * (1.5 + 0.6 * random()),
            tile: tileOf(home).clone(),
            tone: new THREE.Color(colourOf(look.leaves)).multiplyScalar(
              0.62 + 0.3 * random(),
            ),
            variant: Math.floor(random() * 4),
          });
        };
        const flowerOver = (
          home: Module,
          bed: FlowerBed,
          x: number,
          z: number,
          y: number,
        ) => {
          const face = up
            .clone()
            .addScaledVector(toward, 0.45)
            .add(jitter().multiplyScalar(0.6))
            .normalize();
          const kind = bed.kinds[
            Math.floor(random() * bed.kinds.length)
          ] as number;
          flowerPoses.push({
            home: [home.cx, home.cz],
            normal: up.clone(),
            position: new THREE.Vector3(
              x + (random() - 0.5) * 0.9,
              y + grow * (0.55 + 0.5 * random()),
              z + (random() - 0.5) * 0.9,
            ),
            quaternion: facing(face, jitter()),
            size:
              leafSize *
              (kind === 1 || kind === 3 ? 1.3 : 0.95) *
              (0.8 + 0.4 * random()),
            tile: tileOf(home).clone(),
            tone: new THREE.Color(colourOf(bed.flowers)).multiplyScalar(
              0.9 + 0.14 * random(),
            ),
            variant: kind,
          });
        };
        // As many to a bed on a long link as on a short one; the border's
        // low flowers are sparse (its spires carry its colour)
        const each = 2.7 / s ** 1.25;
        for (const cell of grid.cells) {
          const at = zoneOf(cell);
          if (at < 0) continue;
          const bed = look.beds[at] as FlowerBed;
          const mound = (rise[cell.index] as number) * grow * 0.95;
          const many = at === BORDER ? 0.35 : 1;
          const inBed = (other: Module) => zoneOf(other) === at;
          if (cell.dark) {
            leafOver(cell, cell.cx, cell.cz, mound);
            for (let j = 0; j < 2; j++) {
              if (random() < 0.75 / s) leafOver(cell, cell.cx, cell.cz, mound);
            }
            const count = Math.floor(each * many + random());
            for (let j = 0; j < count; j++) {
              flowerOver(cell, bed, cell.cx, cell.cz, mound);
            }
            continue;
          }
          // A light module in a bed: its neighbours' leaves and flowers
          // lean over it, so the bed has no holes at an angle
          const home = grid.nearestDark(cell.cx, cell.cz, 1.3, inBed);
          if (!home) continue;
          if (random() < 0.9 / s) leafOver(home, cell.cx, cell.cz, mound);
          if (random() < (0.85 * many) / s ** 1.25) {
            flowerOver(home, bed, cell.cx, cell.cz, mound);
          }
        }

        // The border's spires: tallest at the back, shorter towards its
        // ends and its front edge, in drifts of one kind
        const stems: THREE.BufferGeometry[] = [];
        const spirePoses: CardPose[] = [];
        const feet = spacedDarks(
          grid.darks.filter((cell) => zoneOf(cell) === BORDER),
          1.35 * grow,
          random,
        ).sort(
          (a, b) => angleOf(a.cx, a.cz) - angleOf(b.cx, b.cz) || a.r - b.r,
        );
        const flowerSize = leafSize * 1.05;
        const bud = new THREE.Color(0x7a_a8_44);
        let tallestSpire = 0;
        for (const foot of feet) {
          const a = angleOf(foot.cx, foot.cz);
          const back = Math.max(0, Math.cos((a - BACK) * DEGREE));
          const row = Math.min(
            1,
            Math.max(
              0,
              (foot.r - border.inner) / (border.outer - border.inner),
            ),
          );
          // Five drifts round the border: the shortest kind at the ends,
          // the tallest round the back
          const drift = Math.min(
            4,
            Math.floor(((a - BORDER_FROM) / (BORDER_TO - BORDER_FROM)) * 5),
          );
          let which = [2, 1, 0, 1, 2][drift] as number;
          if (random() < 0.18) which = Math.max(0, Math.min(2, which - 1));
          const spire = look.spires[which] as Spire;
          const high =
            spireTop *
            spire.high *
            (0.62 + 0.38 * back) *
            (0.74 + 0.26 * row) *
            (0.9 + 0.2 * random());
          tallestSpire = Math.max(tallestSpire, high);
          // A slight lean, the stem bending more towards its tip
          const lean = new THREE.Vector3(
            (random() - 0.5) * 0.5 * grow,
            0,
            (random() - 0.5) * 0.5 * grow,
          );
          const stemAt = (y: number) =>
            new THREE.Vector3(
              foot.cx + lean.x * (y / high) ** 2,
              y,
              foot.cz + lean.z * (y / high) ** 2,
            );
          stems.push(
            bentTube(
              new THREE.CatmullRomCurve3([
                stemAt(0),
                stemAt(high * 0.5),
                stemAt(high * 0.98),
              ]),
              (u) => 0.1 * grow * (1 - 0.55 * u),
              6,
              5,
            ),
          );
          // Its leaves round the foot
          const leaves = 4 + Math.floor(random() * 3);
          for (let k = 0; k < leaves; k++) {
            const turn = (k / leaves) * Math.PI * 2 + random() * 0.6;
            const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
            const p = new THREE.Vector3(
              foot.cx + out.x * 0.5 * grow,
              grow * (0.45 + 0.5 * random()) + high * 0.08 * (k % 2),
              foot.cz + out.z * 0.5 * grow,
            );
            const home = grid.nearestDark(p.x, p.z, 1.3, notEye);
            if (!home) continue;
            const face = out.clone().addScaledVector(up, 0.9).normalize();
            leafPoses.push({
              home: [home.cx, home.cz],
              normal: face.clone(),
              position: p,
              quaternion: facing(face, out.clone().addScaledVector(up, 0.6)),
              size: leafSize * (1.4 + 0.5 * random()),
              tile: tileOf(home).clone(),
              tone: new THREE.Color(colourOf(look.leaves)).multiplyScalar(
                0.7 + 0.25 * random(),
              ),
              variant: Math.floor(random() * 4),
            });
          }
          // Its flowers up the top part, round and round the stem, the
          // tip still in bud
          const shape = SHAPES[spire.shape];
          const from = high * shape.from;
          const count = Math.max(
            8,
            Math.round((high - from) / (flowerSize * shape.step)),
          );
          const start = random() * Math.PI * 2;
          for (let i = 0; i < count; i++) {
            const f = i / (count - 1);
            const y = from + f * (high - from) + (random() - 0.5) * 0.2;
            const turn = start + i * 2.39996;
            const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
            const p = stemAt(y).addScaledVector(out, shape.wide(f, grow));
            const home = grid.nearestDark(p.x, p.z, 1.3, notEye);
            if (!home) continue;
            const face = out
              .clone()
              .multiplyScalar(0.8)
              .addScaledVector(up, 0.25)
              .addScaledVector(toward, 0.55)
              .add(jitter().multiplyScalar(0.35))
              .normalize();
            const budding = f > shape.bud;
            const tone = new THREE.Color(colourOf(spire.flowers));
            if (budding) tone.lerp(bud, 0.55);
            tone.multiplyScalar(0.86 + 0.18 * random());
            spirePoses.push({
              home: [home.cx, home.cz],
              normal: out.clone().addScaledVector(up, 0.5).normalize(),
              position: p,
              quaternion: facing(
                face,
                up.clone().add(jitter().multiplyScalar(0.5)),
              ),
              size:
                flowerSize *
                shape.size(f) *
                (budding ? 0.7 : 1) *
                (0.85 + 0.3 * random()),
              tile: tileOf(home).clone(),
              tone,
              variant: budding ? BUDS : shape.picture,
            });
          }
        }

        // Low clipped hedges: a ring round the middle bed, an arc along the
        // border's front edge
        const hedgePoses: CardPose[] = [];
        const ring = (radius: number, from: number, to: number) => {
          const steps = Math.max(
            10,
            Math.round(((to - from) * DEGREE * radius) / (0.6 * grow)),
          );
          return Array.from({ length: steps + 1 }, (_, k) => {
            const a = (from + ((to - from) * k) / steps) * DEGREE;
            return new THREE.Vector3(
              Math.cos(a) * radius,
              0,
              Math.sin(a) * radius,
            );
          });
        };
        for (const path of [
          ring(middle.r + gap, 0, 360),
          ring(border.inner - gap, BORDER_FROM + 4, BORDER_TO - 4),
        ]) {
          hedgePoses.push(
            ...hedgeCards({
              grid,
              high: 1.05 * grow,
              leaf: leafSize * 0.9,
              path,
              rand: random,
              step: 0.34 * grow,
              tileOf,
              tones: look.hedge,
              wide: hedgeWide,
            }),
          );
        }

        // Standard roses: a ball of leaves and flowers on a stem, a tall one
        // in the middle and a smaller one in each side bed
        const deeper = look.hedge.map((hex) =>
          new THREE.Color(hex).multiplyScalar(0.72).getHex(),
        );
        const standards = [
          {
            bed: look.beds[MIDDLE],
            head: 1.75 * big,
            stem: 4.6 * big,
            ...middle,
          },
          ...sides.map((side) => ({
            bed: look.beds[SIDE],
            head: 1.3 * big,
            stem: 3.1 * big,
            ...side,
          })),
        ];
        for (const standard of standards) {
          const crown = new THREE.Vector3(
            standard.x,
            standard.stem + standard.head * 0.7,
            standard.z,
          );
          const scale = (standard.head / (1.75 * big)) ** 2;
          for (const shell of [0.62, 0.95]) {
            leafPoses.push(
              ...roundCards({
                accept: notEye,
                centre: crown,
                count: Math.round(70 * shell * grow ** 1.4 * scale),
                grid,
                high: standard.head * shell * 0.92,
                leaf: leafSize * 1.15,
                pull: true,
                radius: standard.head * shell,
                rand: random,
                tileOf,
                tones: deeper,
              }),
            );
          }
          for (const pose of roundCards({
            accept: notEye,
            centre: crown,
            count: Math.round(72 * grow ** 1.4 * scale),
            grid,
            high: standard.head,
            leaf: leafSize * 1.15,
            pull: true,
            radius: standard.head * 1.06,
            rand: random,
            tileOf,
            tones: standard.bed.flowers,
          })) {
            pose.variant = standard.bed.kinds[
              Math.floor(random() * standard.bed.kinds.length)
            ] as number;
            flowerPoses.push(pose);
          }
          stems.push(
            bentTube(
              new THREE.LineCurve3(
                new THREE.Vector3(standard.x, 0, standard.z),
                new THREE.Vector3(
                  standard.x,
                  standard.stem + standard.head * 0.4,
                  standard.z,
                ),
              ),
              (u) => (0.22 - 0.08 * u) * big,
              4,
              7,
            ),
          );
        }

        const leafCards = foliageMaterial(leafAtlas(true), kit.state, "card");
        const flowerCards = foliageMaterial(flowerAtlas(), kit.state, "card");
        const leaves = new Foliage(
          [...leafPoses, ...hedgePoses],
          leafCards.material,
          leafCards.depth,
          random,
        );
        const blooms = new Foliage(
          flowerPoses,
          flowerCards.material,
          flowerCards.depth,
          random,
        );
        const spireCards = foliageMaterial(spireAtlas(), kit.state, "card");
        const spires = new Foliage(
          spirePoses,
          spireCards.material,
          spireCards.depth,
          random,
        );
        parts.add(leaves.mesh, blooms.mesh, spires.mesh);

        // Every stem as one mesh
        const stemMesh = new THREE.Mesh(
          joinGeometries(stems),
          new THREE.MeshStandardMaterial({
            color: 0x5e_7a_3a,
            roughness: 0.85,
          }),
        );
        stemMesh.castShadow = true;
        const stalks = new THREE.Group();
        stalks.add(stemMesh);
        parts.add(stalks);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.42,
          inner: 0.16,
          rand: random,
          skip: (cell) => zoneOf(cell) !== LAWN,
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
          where: (cell) => under(cell) && zoneOf(cell) >= 0,
        });
        const flyers = kit.motion
          ? createButterflies(
              half * 0.62,
              Math.max(4.2 * grow, tallestSpire * 0.7),
              grow,
            )
          : null;
        if (flyers) parts.add(flyers.group);
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [leaves, blooms, spires],
          frame: flyers ? (time) => flyers.frame(time) : undefined,
          group: parts,
          turn(curves, t) {
            turnSets([leaves, blooms, spires], curves.k, t);
            fold(stalks, curves.k, 0.55);
            turnGrass(tufts, curves.k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
            if (flyers) {
              flyers.group.visible = t < 0.5;
              flyers.group.scale.setScalar(
                Math.max(0.001, 1 - smoothStep(0.05, 0.45, t)),
              );
            }
          },
        };
      },
    };
  },
});
