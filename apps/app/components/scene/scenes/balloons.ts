import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { flowerAtlas, shrinkAway, turnGrass } from "./organic-plants-kit";
import {
  joinedMaterial,
  moundBody,
  part,
  partyBalloonGeometry,
  placed,
} from "./organic-showpiece-kit";
import {
  foldBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * Party balloons in the organic look. Seen from straight above it is a
 * plain code: the dark modules round the gifts in the look's deep colour,
 * the lawn's in deep greens, the finder eyes in a third colour. At an
 * angle the tiles pale to stone under a soft lawn edged with tall grass,
 * and a stack of wrapped gifts with ribbons and bows stands in the middle
 * with a big bunch of glossy balloons tied to it on ribbons; two small
 * bunches are tied to gifts in the side finder eyes, more gifts stand in
 * the back one, and confetti and flowers lie on the grass. With motion
 * on the balloons bob gently on their ribbons. As the code turns to face
 * you the balloons sink into the gifts, the lawn and the gifts fold down
 * into the slab and every piece of confetti comes down onto its module.
 * No figures, no writing. The colour choice is the balloons' and the
 * gifts'.
 */

export const BALLOONS_IDS = ["candy", "ocean", "citrus"] as const;
type BalloonsId = (typeof BALLOONS_IDS)[number];

interface BalloonsLook extends FestiveLook {
  /** The balloons' colours by turns */
  balloons: readonly number[];
  /** Gift papers and ribbons, by turns */
  gifts: readonly (readonly [number, number])[];
}

const LOOKS: Record<BalloonsId, BalloonsLook> = {
  // Pinks, reds, yellow and sky blue
  candy: {
    canopy: [0x5a_14_30, 0x62_16_36, 0x52_12_2c, 0x68_1a_3a],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x3a_12_3e,
    flecks: [0xf0_7a_aa, 0xff_c8_3a],
    stone: [0xda_d4_cc, 0xcc_c6_be],
    balloons: [
      0xf2_4a_7a, 0xff_c8_2e, 0x4a_9a_f0, 0xf8_8a_b4, 0xe8_2e_3a, 0xff_f2_e6,
    ],
    gifts: [
      [0xf2_6a_9a, 0xff_f0_e0],
      [0x4a_9a_e0, 0xff_d2_3a],
      [0xff_d8_4a, 0xe8_3a_5a],
    ],
  },
  // Blues, teals and white
  ocean: {
    canopy: [0x12_2e_5a, 0x14_34_62, 0x10_2a_52, 0x18_38_6a],
    ground: [0x1c_3a_26, 0x20_40_2a, 0x18_34_22, 0x24_46_2e],
    eye: 0x0e_3a_44,
    flecks: [0x4a_b8_e8, 0xff_ff_ff],
    stone: [0xd4_d6_d4, 0xc6_c8_c6],
    balloons: [
      0x2a_7a_e0, 0x3a_c8_c4, 0xff_ff_ff, 0x7a_b4_f4, 0x1e_4a_b0, 0x9a_e2_d8,
    ],
    gifts: [
      [0x2a_6a_c8, 0xff_ff_ff],
      [0x3a_b8_b0, 0xff_d2_4a],
      [0xf4_f0_e8, 0x2a_6a_c8],
    ],
  },
  // Yellow, orange, lime and coral
  citrus: {
    canopy: [0x5a_30_08, 0x62_36_0a, 0x52_2c_06, 0x6a_3a_0c],
    ground: [0x22_3e_16, 0x26_44_18, 0x1e_38_14, 0x2a_48_1a],
    eye: 0x4a_1a_10,
    flecks: [0xff_b8_2a, 0xa8_e0_3a],
    stone: [0xdc_d6_c8, 0xce_c8_ba],
    balloons: [
      0xff_c8_1e, 0xff_8a_1e, 0x9a_d8_3a, 0xff_6a_5a, 0xff_e8_7a, 0xf2_5a_2a,
    ],
    gifts: [
      [0xff_9a_2a, 0xff_f4_d8],
      [0x8a_c8_3a, 0xff_6a_3a],
      [0xff_e2_5a, 0x2a_8a_5a],
    ],
  },
};

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const spread = (big / grow) ** 0.8;
  return {
    /** The bunch's middle, over the gifts */
    bunch: new THREE.Vector3(0, 15.5 * s, 0),
    gifts: 4.6 * s,
    lawn: half * 0.96,
    s,
    spread,
    tallest: 21.5 * s,
  };
}

/** A wrapped gift `width` wide and `height` tall standing on y = 0: soft box, two ribbon bands, a bow. */
function giftParts(
  width: number,
  depth: number,
  height: number,
  paper: number,
  ribbon: number,
  matrix: THREE.Matrix4,
): ReturnType<typeof part>[] {
  const r = Math.min(width, depth, height) * 0.08;
  const t = Math.min(width, depth) * 0.13;
  const local = [
    part(
      new RoundedBoxGeometry(width, height, depth, 2, r),
      paper,
      placed(0, height / 2, 0),
    ),
    part(
      new THREE.BoxGeometry(t, height * 1.004, depth * 1.01),
      ribbon,
      placed(0, height / 2, 0),
    ),
    part(
      new THREE.BoxGeometry(width * 1.01, height * 1.004, t),
      ribbon,
      placed(0, height / 2, 0),
    ),
  ];
  // The bow: two loops and a knot
  const loop = new THREE.TorusGeometry(t * 1.35, t * 0.42, 6, 14).scale(
    1,
    1,
    0.45,
  );
  for (const side of [-1, 1]) {
    local.push(
      part(
        loop,
        ribbon,
        placed(
          side * t * 1.2,
          height + t * 1.1,
          0,
          1,
          0,
          new THREE.Euler(0, 0, side * 0.5),
        ),
      ),
    );
  }
  local.push(
    part(
      new THREE.SphereGeometry(t * 0.55, 8, 6),
      ribbon,
      placed(0, height + t * 0.4, 0),
    ),
  );
  for (const p of local) p.matrix.premultiply(matrix);
  return local;
}

/** One gift in a stack: where it stands and its size. */
interface Gift {
  depth: number;
  height: number;
  turn: number;
  width: number;
  x: number;
  y: number;
  z: number;
}

/** One balloon: where its knot is at rest, where it is tied, its size and colour index. */
interface Balloon {
  at: THREE.Vector3;
  phase: number;
  size: number;
  tie: THREE.Vector3;
  tone: number;
}

function balloonsBody(setting: FestiveSetting) {
  const { back, motion, sides } = setting;
  const size = sizes(setting);
  const { s, spread } = size;
  const random = createRandom(29);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- A soft lawn over the code
  const lawn = moundBody({
    bands: [
      { at: 0, colour: 0x7a_ac_42 },
      { at: 0.5, colour: 0x8c_c0_4c },
    ],
    flat: 0.85,
    height: 0.8 * s,
    radius: size.lawn,
    seed: 5,
  });
  folding.add(lawn.mesh);

  // ---- The gifts: a stack in the middle, one in each side eye, two in the back eye
  const g = size.gifts;
  const stack: Gift[] = [
    {
      depth: g * 1.6,
      height: g * 0.95,
      turn: 0.1,
      width: g * 1.6,
      x: 0,
      y: 0.7 * s,
      z: 0,
    },
    {
      depth: g * 1.05,
      height: g * 0.85,
      turn: 0.55,
      width: g * 1.15,
      x: 0.1 * s,
      y: 0.7 * s + g * 0.95,
      z: -0.1 * s,
    },
    {
      depth: g * 0.7,
      height: g * 0.6,
      turn: 0.2,
      width: g * 0.7,
      x: 0,
      y: 0.7 * s + g * 1.8,
      z: 0,
    },
    {
      depth: g * 0.8,
      height: g * 0.7,
      turn: -0.3,
      width: g * 0.8,
      x: g * 1.45,
      y: 0.7 * s,
      z: g * 0.55,
    },
    {
      depth: g * 0.6,
      height: g * 0.5,
      turn: 0.6,
      width: g * 0.65,
      x: -g * 0.6,
      y: 0.7 * s,
      z: g * 1.35,
    },
  ];
  const eyeGifts: Gift[] = [
    ...sides.map((eye, i) => ({
      depth: 2.4 * spread * s,
      height: 2 * spread * s,
      turn: 0.3 + i,
      width: 2.4 * spread * s,
      x: eye.x,
      y: 0,
      z: eye.z,
    })),
    {
      depth: 2.6 * spread * s,
      height: 2.2 * spread * s,
      turn: 0.2,
      width: 2.6 * spread * s,
      x: back.x - 0.6 * s,
      y: 0,
      z: back.z,
    },
    {
      depth: 1.8 * spread * s,
      height: 1.5 * spread * s,
      turn: 0.9,
      width: 1.8 * spread * s,
      x: back.x + 1.4 * s,
      y: 0,
      z: back.z + 1.2 * s,
    },
  ];
  const gifts = [...stack, ...eyeGifts];
  const giftMesh = shadowed(
    new THREE.Mesh(
      new THREE.BufferGeometry(),
      joinedMaterial({ roughness: 0.55 }),
    ),
  );
  folding.add(giftMesh);
  const paintGifts = (look: BalloonsLook) => {
    const parts = gifts.flatMap((gift, i) => {
      const [paper, ribbon] = look.gifts[i % look.gifts.length] as readonly [
        number,
        number,
      ];
      return giftParts(
        gift.width,
        gift.depth,
        gift.height,
        paper,
        ribbon,
        placed(gift.x, gift.y, gift.z, 1, gift.turn),
      );
    });
    giftMesh.geometry.dispose();
    giftMesh.geometry = joinColoured(parts);
  };

  // ---- The balloons: a big bunch over the stack, a small one over each side eye's gift
  const top = stack[2] as Gift;
  const mainTie = new THREE.Vector3(top.x, top.y + top.height + 0.4 * s, top.z);
  const balloons: Balloon[] = [];
  const bunch = (
    centre: THREE.Vector3,
    tie: THREE.Vector3,
    count: number,
    reach: number,
    scale: number,
  ) => {
    for (let i = 0; i < count; i++) {
      // Spread over a squashed ball, more round its upper half
      const a = i * 2.399 + random() * 0.3;
      const v = 1 - (2 * (i + 0.5)) / count;
      const ring = Math.sqrt(1 - v * v);
      balloons.push({
        at: new THREE.Vector3(
          centre.x + Math.cos(a) * ring * reach,
          centre.y + v * reach * 0.62,
          centre.z + Math.sin(a) * ring * reach,
        ),
        phase: random() * Math.PI * 2,
        size: scale * (0.85 + 0.3 * random()),
        tie,
        tone: balloons.length,
      });
    }
  };
  bunch(size.bunch, mainTie, 15, 5.2 * s, 3.1 * s);
  for (const i of sides.keys()) {
    const gift = eyeGifts[i] as Gift;
    const tie = new THREE.Vector3(gift.x, gift.height + 0.3 * s, gift.z);
    bunch(
      new THREE.Vector3(gift.x, (gift.height + 5.2 * s) * spread, gift.z),
      tie,
      4,
      1.7 * s * spread,
      2.2 * s * spread,
    );
  }
  const lift = new THREE.Group();
  group.add(lift);
  const balloonMesh = new THREE.InstancedMesh(
    partyBalloonGeometry(20),
    new THREE.MeshStandardMaterial({ metalness: 0.05, roughness: 0.16 }),
    balloons.length,
  );
  balloonMesh.castShadow = true;
  balloonMesh.receiveShadow = true;
  balloonMesh.frustumCulled = false;
  lift.add(balloonMesh);
  // The ribbons: each from its balloon's knot down to its tie, a little curved, as thin tubes
  const steps = 7;
  const ribbons = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0xe8_dc_c4, roughness: 0.5 }),
    balloons.length * steps,
  );
  ribbons.frustumCulled = false;
  lift.add(ribbons);
  const thick = 0.07 * s;
  const along = new THREE.Vector3();
  const side = new THREE.Vector3(1, 0, -1).normalize();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const knot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const place = (time: number) => {
    for (const [i, b] of balloons.entries()) {
      const bob = motion ? 0.35 * s * Math.sin(time * 0.9 + b.phase) : 0;
      const sway = motion ? 0.25 * s * Math.sin(time * 0.6 + b.phase * 1.3) : 0;
      knot.set(b.at.x + sway, b.at.y + bob, b.at.z - sway * 0.5);
      dir.copy(knot).sub(b.tie).normalize();
      q.setFromUnitVectors(up, dir.lerp(up, 0.55).normalize());
      m.compose(knot, q, new THREE.Vector3(b.size, b.size, b.size));
      balloonMesh.setMatrixAt(i, m);
      for (let k = 0; k < steps; k++) {
        const f0 = k / steps;
        const f1 = (k + 1) / steps;
        const bend = (f: number) =>
          Math.sin(f * Math.PI) * 0.4 * s * Math.sin(b.phase);
        p0.copy(b.tie).lerp(knot, f0).addScaledVector(side, bend(f0));
        p1.copy(b.tie).lerp(knot, f1).addScaledVector(side, bend(f1));
        along.copy(p1).sub(p0);
        const length = along.length();
        q.setFromUnitVectors(up, along.normalize());
        m.compose(p0, q, new THREE.Vector3(thick, length, thick));
        ribbons.setMatrixAt(i * steps + k, m);
      }
    }
    balloonMesh.instanceMatrix.needsUpdate = true;
    ribbons.instanceMatrix.needsUpdate = true;
  };
  place(0);
  const paintBalloons = (look: BalloonsLook) => {
    const c = new THREE.Color();
    for (const [i, b] of balloons.entries()) {
      balloonMesh.setColorAt(
        i,
        c.setHex(look.balloons[b.tone % look.balloons.length] as number),
      );
    }
    if (balloonMesh.instanceColor) balloonMesh.instanceColor.needsUpdate = true;
  };
  paintGifts(LOOKS.candy);
  paintBalloons(LOOKS.candy);

  return {
    frame: (time: number) => place(time),
    group,
    paint(id: BalloonsId) {
      paintGifts(LOOKS[id]);
      paintBalloons(LOOKS[id]);
    },
    tallest: size.tallest,
    turn(k: number) {
      foldBody(folding, k);
      shrinkAway(lift, k, 0.6);
    },
  };
}

/** A piece of confetti about 1 across lying on y = 0: a thin soft round or a short strip. */
function confettiGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.5, 0.5, 0.06, 10).translate(0, 0.03, 0);
}

const build = festiveScene<BalloonsId, BalloonsLook>({
  body: balloonsBody,
  canopy: (setting) => {
    const { gifts } = sizes(setting);
    return (cell) => Math.hypot(cell.cx, cell.cz) < gifts * 2.3;
  },
  ids: BALLOONS_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, look, kit) {
    const { big, grid, grow, state } = setting;
    const { gifts, s } = sizes(setting);
    const { random } = kit;
    const lawnTop = 0.8 * s;
    const underGifts = (cell: Module) =>
      Math.hypot(cell.cx, cell.cz) < gifts * 1.6;

    // ---- Tall grass round the edge and in the eyes
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter((cell) => !underGifts(cell)),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.75,
      inner: 0.12,
      rand: random,
      skip: (cell) => cell.eyeCore,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + lawnTop * 0.9, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }

    // ---- Flowers in the grass
    const flowers = grassFlowers({
      cells: grid.darks.filter((cell) => !underGifts(cell) && !cell.eye),
      colours: [0xff_ff_ff, 0xff_d0_e0, 0xff_e0_6a],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers) pose.position.y += lawnTop;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Confetti on the lawn, the most round the gifts
    const free = grid.darks.filter(
      (cell) => !cell.eye && !underGifts(cell) && cell.edge < 0.9,
    );
    const confetti = spacedDarks(
      free,
      1.25 * big,
      random,
      Math.round(70 * big),
    ).map((cell, i) => {
      const pose = kit.pose(
        cell,
        lawnTop + 0.02,
        0.62 * big,
        1,
        look.balloons[i % look.balloons.length] as number,
        {
          jitter: 0.3,
          tip: 0.25,
        },
      );
      return pose;
    });
    kit.solid(
      confetti,
      confettiGeometry(),
      pieceMaterial(state, { roughness: 0.5 }),
    );
  },
});

/** The scene: calm light, a lawn, gifts and a bunch of balloons that bob with motion on, a quick soft turn. */
export const balloons: SceneDefinition = {
  id: "balloons",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
