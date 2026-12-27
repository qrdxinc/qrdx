import * as THREE from "three";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
  leafBlade,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  type CardPose,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  smoothStep,
} from "./organic-kit";
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  canopyGeometry,
  flyers,
  joinedMaterial,
  joinedMesh,
  palmGeometry,
  part,
  placed,
  shellGeometry,
  shoreColour,
  starfishGeometry,
  stripeTexture,
  type WaterTones,
  waterSheet,
} from "./organic-showpiece-kit";
import {
  foldBody,
  latheBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import type { SceneDefinition } from "./types";

/**
 * A summer beach in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the sand in the look's deep colour,
 * the sea's in deep blues, the finder eyes in a third colour. At an angle
 * soft sand covers it, rising to grassy dunes at two edges and running
 * down to a gentle sea along the third: a striped parasol leans over a
 * striped towel, a sandcastle with four bucket towers and a keep stands in
 * its little moat with a bucket and spade beside it, a surfboard is stuck
 * upright in the sand, a beach ball lies by the towel and a palm leans out
 * from the dunes. Shells and starfish dot the sand, a beach ball sits in
 * the eye on the dunes and a swim ring floats in each eye in the sea. With
 * motion on the waves roll, the foam slides up the sand and back, the palm
 * sways and gulls circle over the water. As the code turns to face you
 * the sea fades, the beach folds down into the slab and every shell,
 * starfish, ball and ring comes down onto its own module. The colour
 * choice is the parasol's, the towel's and the bucket's.
 */

export const BEACH_IDS = ["lagoon", "coral", "deep"] as const;
type BeachId = (typeof BEACH_IDS)[number];

interface BeachLook extends FestiveLook {
  /** The bucket's plastic */
  bucket: number;
  /** The parasol's gores by turns */
  parasol: readonly [string, string];
  sea: WaterTones;
  /** The towel's stripes by turns */
  towel: readonly [string, string, string];
}

const LOOKS: Record<BeachId, BeachLook> = {
  // Teal under the sand, a red and white parasol, a yellow towel
  lagoon: {
    canopy: [0x0e_44_56, 0x12_4a_5c, 0x0c_40_52, 0x14_4e_60],
    ground: [0x10_2e_5a, 0x14_34_62, 0x0e_2a_54, 0x18_38_68],
    eye: 0x0c_26_30,
    flecks: [0xc8_24_24, 0xf0_c0_1e],
    stone: [0xd8_d4_c8, 0xca_c6_ba],
    bucket: 0x2a_7a_d8,
    parasol: ["#d02a2a", "#f8f2e6"],
    sea: { deep: 0x1c_86_96, foam: 0xf6_fb_f8, shallow: 0x6e_dc_cc },
    towel: ["#f2c42a", "#f8f2e6", "#2a8ab8"],
  },
  // Coral red under the sand, a blue and white parasol, a coral towel
  coral: {
    canopy: [0x6a_20_20, 0x72_24_24, 0x64_1e_1e, 0x78_28_28],
    ground: [0x14_2c_5a, 0x18_32_62, 0x12_28_54, 0x1c_36_68],
    eye: 0x3a_12_12,
    flecks: [0x1a_5a_8a, 0xf0_c0_1e],
    stone: [0xda_d4_cc, 0xcc_c6_be],
    bucket: 0xf0_b8_2a,
    parasol: ["#1e64a0", "#f8f2e6"],
    sea: { deep: 0x2a_7a_b0, foam: 0xf6_fa_fc, shallow: 0x7a_d4_e0 },
    towel: ["#ee6a52", "#f8f2e6", "#f2c42a"],
  },
  // Deep blue under the sand, a yellow and white parasol, a blue towel
  deep: {
    canopy: [0x14_26_62, 0x18_2c_6a, 0x12_22_5a, 0x1c_30_70],
    ground: [0x0e_3a_44, 0x12_40_4a, 0x0c_36_40, 0x14_44_4e],
    eye: 0x10_18_3a,
    flecks: [0xf0_c0_1e, 0xc8_24_24],
    stone: [0xd6_d4_ce, 0xc8_c6_c0],
    bucket: 0xd8_34_34,
    parasol: ["#f2bc1e", "#f8f2e6"],
    sea: { deep: 0x22_5e_b4, foam: 0xf6_fa_fc, shallow: 0x5e_c6_e8 },
    towel: ["#2a6ac8", "#f8f2e6", "#ee6a52"],
  },
};

const DRY = 0xf2_de_a6;
const WET = 0xd2_b2_78;
const DUNE = 0xf6_e8_bc;
const CASTLE = 0xe2_c4_8a;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  /** Where the water meets the sand along x: the sea lies at smaller z */
  const shore = (x: number) =>
    -half + 7 * s + 1.1 * s * Math.sin(x / (3.4 * s) + 0.8);
  /** How far a floor point is up the beach from the water's edge */
  const inland = (x: number, z: number) => z - shore(x);
  const dune = (x: number, z: number) =>
    1.3 *
      s *
      smoothStep(half - 8 * s, half - 1.5 * s, z) *
      (0.75 + 0.25 * Math.sin(x / (2.3 * s))) +
    1.1 *
      s *
      (1 - smoothStep(-half + 1.5 * s, -half + 7.5 * s, x)) *
      smoothStep(1.5 * s, 7 * s, inland(x, z));
  /** The sand's height: under the water at the shore, rising gently inland and up the dunes */
  const sand = (x: number, z: number) =>
    0.02 +
    (0.6 * s * smoothStep(-1.5 * s, 6 * s, inland(x, z)) + dune(x, z)) *
      (1 -
        smoothStep(
          half - 1.6 * s,
          half + 0.3,
          Math.max(Math.abs(x), Math.abs(z)),
        ));
  const at = (x: number, z: number) => new THREE.Vector3(x * s, 0, z * s);
  const props = {
    ball: at(6.6, 7.0),
    board: at(2.6, -3.0),
    bucket: at(11.0, 3.6),
    castle: at(7.2, 1.6),
    palm: at(-7.6, 4.2),
    palm2: at(-10.6, -4.2),
    chair: at(-2.4, 6.2),
    parasol: at(0.2, 2.6),
    towel: at(2.8, 4.8),
  };
  return {
    dune,
    inland,
    props,
    s,
    sand,
    shore,
    spread: (big / grow) ** 0.8,
    tallest: 9.5 * s,
  };
}

/** Whether a floor point is clear of the props (with `gap` round each). */
function clearOfProps(
  setting: FestiveSetting,
  x: number,
  z: number,
  gap: number,
): boolean {
  const { props, s } = sizes(setting);
  const room: [THREE.Vector3, number][] = [
    [props.parasol, 1.4 * s],
    [props.towel, 3 * s],
    [props.castle, 4.4 * s],
    [props.chair, 2 * s],
    [props.palm2, 1.4 * s],
    [props.bucket, 1.6 * s],
    [props.board, 1.6 * s],
    [props.ball, 1.2 * s],
    [props.palm, 1.6 * s],
  ];
  return room.every(([p, r]) => Math.hypot(x - p.x, z - p.z) > r + gap);
}

// ---- Things on the sand

/** A beach ball `r` round standing on y = 0: six gores by turns and white caps. */
function beachBall(r: number, x = 0, y = 0, z = 0): ColouredPart[] {
  const gores = [
    0xe8_3a_3a, 0xf6_f2_ea, 0x2a_7a_d8, 0xf6_f2_ea, 0xf6_c4_2a, 0xf6_f2_ea,
  ];
  const parts: ColouredPart[] = gores.map((colour, i) =>
    part(
      new THREE.SphereGeometry(
        r,
        4,
        12,
        (i / 6) * Math.PI * 2,
        Math.PI / 3,
        0.25,
        Math.PI - 0.5,
      ),
      colour,
      placed(x, y + r, z),
    ),
  );
  for (const [from, length] of [
    [0, 0.26],
    [Math.PI - 0.26, 0.26],
  ] as const) {
    parts.push(
      part(
        new THREE.SphereGeometry(r, 18, 3, 0, Math.PI * 2, from, length),
        0xf6_f2_ea,
        placed(x, y + r, z),
      ),
    );
  }
  return parts;
}

/** A swim ring about 1 across lying on y = 0: eight segments red and white by turns. */
function swimRingGeometry(): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  for (let i = 0; i < 8; i++) {
    parts.push(
      part(
        new THREE.TorusGeometry(0.36, 0.14, 8, 6, Math.PI / 4)
          .rotateZ((i * Math.PI) / 4)
          .rotateX(Math.PI / 2),
        i % 2 === 0 ? 0xe8_3a_3a : 0xf8_f4_ec,
        placed(0, 0.14, 0),
      ),
    );
  }
  return joinColoured(parts);
}

/** A beach ball about 1 across standing on y = 0, for a piece. */
function ballGeometry(): THREE.BufferGeometry {
  return joinColoured(beachBall(0.5));
}

/** A sandcastle for `c` (its unit) standing on y = 0, square to the view after `rotation.y = PI / 4`: a low base, four bucket towers, walls, a keep, a shell on top, a little moat. */
function sandcastle(c: number): THREE.Mesh {
  const parts: ColouredPart[] = [];
  const bucketTower = (r: number, tall: number) =>
    latheBody(
      [
        [r, 0],
        [r * 0.97, tall * 0.3],
        [r * 1.0, tall * 0.33],
        [r * 0.93, tall * 0.62],
        [r * 0.96, tall * 0.65],
        [r * 0.88, tall],
        [r * 0.6, tall],
        [r * 0.6, tall * 0.92],
        [0, tall * 0.92],
      ],
      20,
    );
  // The base and the moat round it
  parts.push(
    part(
      latheBody(
        [
          [2.3 * c, 0],
          [2.1 * c, 0.3 * c],
          [1.95 * c, 0.4 * c],
          [0, 0.4 * c],
        ],
        32,
      ),
      CASTLE,
    ),
    part(
      new THREE.RingGeometry(2.35 * c, 2.75 * c, 36).rotateX(-Math.PI / 2),
      0x6e_c6_d4,
      placed(0, 0.16 * c, 0),
    ),
  );
  const corner = 1.25 * c;
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    parts.push(
      part(
        bucketTower(0.55 * c, 1.35 * c),
        CASTLE,
        placed(x * corner, 0.36 * c, z * corner),
      ),
    );
  }
  // Walls between the towers, notched along their tops
  for (const [x, z, turn] of [
    [0, corner, 0],
    [0, -corner, 0],
    [corner, 0, Math.PI / 2],
    [-corner, 0, Math.PI / 2],
  ] as const) {
    parts.push(
      part(
        new THREE.BoxGeometry(2 * corner, 0.7 * c, 0.38 * c),
        0xdc_bc_82,
        placed(x, 0.71 * c, z, 1, turn),
      ),
    );
    for (let i = -1; i <= 1; i++) {
      parts.push(
        part(
          new THREE.BoxGeometry(0.3 * c, 0.22 * c, 0.4 * c),
          0xdc_bc_82,
          placed(
            x + (turn === 0 ? i * 0.6 * c : 0),
            1.16 * c,
            z + (turn === 0 ? 0 : i * 0.6 * c),
            1,
            turn,
          ),
        ),
      );
    }
  }
  // The keep, its notched top and a shell on it
  parts.push(
    part(bucketTower(0.8 * c, 2.1 * c), CASTLE, placed(0, 0.36 * c, 0)),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(
      part(
        new THREE.BoxGeometry(0.26 * c, 0.24 * c, 0.2 * c),
        CASTLE,
        placed(Math.cos(a) * 0.68 * c, 2.56 * c, Math.sin(a) * 0.68 * c, 1, -a),
      ),
    );
  }
  parts.push(
    part(shellGeometry(), 0xf8_c8_c0, placed(0, 2.3 * c, 0, 0.7 * c, 0.6)),
  );
  return shadowed(
    new THREE.Mesh(joinColoured(parts), joinedMaterial({ roughness: 0.92 })),
  );
}

/** A bucket for `c` standing on y = 0: a tapered pail with a rolled rim, sand inside and a handle. Two meshes: its plastic and the sand. */
function sandBucket(c: number, colour: number) {
  const plastic = new THREE.MeshStandardMaterial({
    color: colour,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const pail = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.5 * c, 0),
      new THREE.Vector2(0.64 * c, 1.1 * c),
      new THREE.Vector2(0.7 * c, 1.12 * c),
      new THREE.Vector2(0.7 * c, 1.2 * c),
      new THREE.Vector2(0.62 * c, 1.2 * c),
    ],
    24,
  );
  const handle = new THREE.TorusGeometry(0.68 * c, 0.035 * c, 4, 18, Math.PI);
  handle.rotateX(-0.5).translate(0, 1.15 * c, 0);
  const group = new THREE.Group();
  group.add(
    shadowed(new THREE.Mesh(pail, plastic)),
    shadowed(new THREE.Mesh(handle, plastic)),
  );
  return { group, paint: (next: number) => plastic.color.setHex(next) };
}

/** A deckchair for `c` standing on y = 0, facing +z: a wooden frame and a sagging sling in `cloth` (its stripes run along the sling). */
function deckchair(c: number, cloth: THREE.Material): THREE.Group {
  const sling = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.5 * c, -0.62 * c),
    new THREE.Vector3(0, 0.95 * c, -0.32 * c),
    new THREE.Vector3(0, 0.42 * c, 0.12 * c),
    new THREE.Vector3(0, 0.56 * c, 0.66 * c),
  ]);
  const points = sling.getPoints(16);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const half = 0.5 * c;
  for (const [i, p] of points.entries()) {
    positions.push(-half, p.y, p.z, half, p.y, p.z);
    uvs.push(0, i / 16, 1, i / 16);
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  sheet.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  const rail = (from: THREE.Vector3, to: THREE.Vector3) => {
    const length = from.distanceTo(to);
    const geometry = new THREE.CylinderGeometry(
      0.045 * c,
      0.045 * c,
      length,
      6,
    );
    geometry.translate(0, length / 2, 0);
    return part(
      geometry,
      0xb0_80_4c,
      new THREE.Matrix4().compose(
        from,
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          to.clone().sub(from).normalize(),
        ),
        new THREE.Vector3(1, 1, 1),
      ),
    );
  };
  const parts: ColouredPart[] = [];
  for (const x of [-half - 0.04 * c, half + 0.04 * c]) {
    parts.push(
      rail(
        new THREE.Vector3(x, 0, -1.05 * c),
        new THREE.Vector3(x, 1.56 * c, -0.6 * c),
      ),
      rail(
        new THREE.Vector3(x, 0, 0.82 * c),
        new THREE.Vector3(x, 0.62 * c, 0.66 * c),
      ),
      rail(
        new THREE.Vector3(x, 0, -0.2 * c),
        new THREE.Vector3(x, 0.62 * c, 0.66 * c),
      ),
    );
  }
  for (const [y, z] of [
    [1.52 * c, -0.62 * c],
    [0.58 * c, 0.66 * c],
  ] as const) {
    parts.push(
      part(
        new THREE.CylinderGeometry(
          0.045 * c,
          0.045 * c,
          2 * half + 0.16 * c,
          6,
        ).rotateZ(Math.PI / 2),
        0xb0_80_4c,
        placed(0, y, z),
      ),
    );
  }
  const group = new THREE.Group();
  group.add(
    shadowed(new THREE.Mesh(sheet, cloth)),
    joinedMesh(parts, { roughness: 0.7 }),
  );
  return group;
}

// ---- The body

function beachBody(setting: FestiveSetting) {
  const { grow, half, motion, side } = setting;
  const size = sizes(setting);
  const { inland, props, s, sand, shore } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const width = 2 * half + 1.2;

  // ---- The sand: wet at the water, dry up the beach, pale on the dunes
  const ground = new THREE.PlaneGeometry(width, width, 56, 56).rotateX(
    -Math.PI / 2,
  );
  {
    const p = ground.attributes.position as THREE.BufferAttribute;
    const colour = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const dry = new THREE.Color(DRY);
    const wet = new THREE.Color(WET);
    const dune = new THREE.Color(DUNE);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setY(i, sand(x, z));
      c.copy(wet).lerp(dry, smoothStep(0.4 * s, 2.6 * s, inland(x, z)));
      c.lerp(dune, smoothStep(0.3 * s, 1.1 * s, size.dune(x, z)));
      c.multiplyScalar(
        0.95 + 0.05 * Math.sin(x * 2.1 + z * 0.9) * Math.sin(z * 1.7 - x * 0.6),
      );
      colour.set([c.r, c.g, c.b], i * 3);
    }
    ground.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    ground.computeVertexNormals();
  }
  const beach = new THREE.Mesh(
    ground,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  beach.receiveShadow = true;
  folding.add(beach);

  // ---- The sea along the back edge: gentle waves, foam at the sand
  const from = -half - 0.6;
  const to = -half + 7 * s + 1.1 * s + 2.4 * s;
  const middle = (from + to) / 2;
  const colourAt =
    (look: BeachLook) => (x: number, z: number, out: THREE.Color) =>
      shoreColour(look.sea, -inland(x, z + middle) - 0.4 * s, out, {
        fade: 5 * s,
        foam: 0.9 * s,
      });
  const sea = waterSheet({
    colourAt: colourAt(LOOKS.lagoon),
    depth: to - from,
    motion,
    segments: 48,
    wave: 0.07 * s,
    width,
  });
  sea.mesh.position.z = middle;
  group.add(sea.mesh);

  // ---- With motion on: a line of foam sliding up the sand and back
  let foam: THREE.Mesh | null = null;
  const foamAt = (time: number) => {
    if (!foam) return;
    const p = foam.geometry.attributes.position as THREE.BufferAttribute;
    const reach = 0.9 * s * (0.5 + 0.5 * Math.sin(time * 0.8));
    for (let i = 0; i < p.count / 2; i++) {
      const x = p.getX(i * 2);
      for (const k of [0, 1]) {
        const z = shore(x) + 0.2 * s + reach + k * 0.55 * s;
        p.setZ(i * 2 + k, z);
        p.setY(i * 2 + k, Math.max(0.13, sand(x, z) + 0.03 * s));
      }
    }
    p.needsUpdate = true;
  };
  if (motion) {
    const positions: number[] = [];
    const alpha: number[] = [];
    const index: number[] = [];
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const x = -width / 2 + (i / n) * width;
      positions.push(x, 0, 0, x, 0, 0);
      alpha.push(1, 1, 1, 1, 1, 1);
      if (i > 0) {
        const a = (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(index);
    foam = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: 0xff_ff_ff,
        depthWrite: false,
        opacity: 0.7,
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    foamAt(0);
    group.add(foam);
  }

  // ---- The parasol leaning over the towel
  const lean = new THREE.Euler(-0.12, 0, 0.14);
  const pole = 6.2 * s;
  const parasol = new THREE.Group();
  parasol.position.set(
    props.parasol.x,
    sand(props.parasol.x, props.parasol.z) - 0.4 * s,
    props.parasol.z,
  );
  parasol.rotation.copy(lean);
  const parasolMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const paintParasol = (look: BeachLook) => {
    parasolMaterial.map?.dispose();
    parasolMaterial.map = stripeTexture({
      band: { colour: look.parasol[0], from: 0, to: 0.24 },
      colours: look.parasol,
      count: 12,
    });
    parasolMaterial.needsUpdate = true;
  };
  paintParasol(LOOKS.lagoon);
  const cloth = shadowed(
    new THREE.Mesh(
      canopyGeometry({
        drop: 0.55 * s,
        radius: 3.1 * s,
        rise: 1.7 * s,
        scallops: 12,
        segments: 48,
      }),
      parasolMaterial,
    ),
  );
  cloth.position.y = pole - 0.9 * s;
  parasol.add(
    cloth,
    joinedMesh([
      part(
        new THREE.CylinderGeometry(0.08 * s, 0.08 * s, pole, 8),
        0xf6_f2_ea,
        placed(0, pole / 2, 0),
      ),
      part(
        new THREE.SphereGeometry(0.2 * s, 10, 8),
        0xf6_f2_ea,
        placed(0, pole + 0.32 * s, 0),
      ),
      part(
        new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.3 * s, 8),
        0x9a_9a_a0,
        placed(0, pole * 0.45, 0),
      ),
    ]),
  );
  folding.add(parasol);

  // ---- The towel in the parasol's shade, draped over the sand
  const towelMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const paintTowel = (look: BeachLook) => {
    towelMaterial.map?.dispose();
    towelMaterial.map = stripeTexture({ colours: look.towel, count: 9 });
    towelMaterial.needsUpdate = true;
  };
  paintTowel(LOOKS.lagoon);
  const towelGeometry = new THREE.PlaneGeometry(
    2.6 * s,
    4.8 * s,
    8,
    16,
  ).rotateX(-Math.PI / 2);
  {
    const p = towelGeometry.attributes.position as THREE.BufferAttribute;
    const turn = -Math.PI / 4 + 0.25;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i);
      const v = p.getZ(i);
      const x = props.towel.x + u * cos + v * sin;
      const z = props.towel.z - u * sin + v * cos;
      p.setXYZ(i, x, sand(x, z) + 0.05 * s, z);
    }
    towelGeometry.computeVertexNormals();
  }
  const towel = new THREE.Mesh(towelGeometry, towelMaterial);
  towel.receiveShadow = true;
  folding.add(towel);

  // ---- The sandcastle, the bucket and spade beside it
  const castle = sandcastle(1.35 * s);
  castle.position.set(
    props.castle.x,
    sand(props.castle.x, props.castle.z) - 0.1 * s,
    props.castle.z,
  );
  castle.rotation.y = Math.PI / 4;
  folding.add(castle);
  const bucket = sandBucket(1.45 * s, LOOKS.lagoon.bucket);
  bucket.group.position.set(
    props.bucket.x,
    sand(props.bucket.x, props.bucket.z) - 0.05 * s,
    props.bucket.z,
  );
  bucket.group.rotation.y = 0.5;
  folding.add(bucket.group);

  // ---- The other gear: a spade, a surfboard stuck in the sand, a beach ball, sand in the bucket
  const spadeAt = props.bucket
    .clone()
    .add(new THREE.Vector3(-1.8 * s, 0, 1.5 * s));
  const spade = placed(
    spadeAt.x,
    sand(spadeAt.x, spadeAt.z) + 0.2 * s,
    spadeAt.z,
    1,
    Math.PI / 4,
    new THREE.Euler(0, 0, 0.45),
  );
  const boardAt = props.board;
  const board = placed(
    boardAt.x,
    sand(boardAt.x, boardAt.z) + 1.3 * s,
    boardAt.z,
    1,
    Math.PI / 4,
    new THREE.Euler(0, 0, -0.2),
  );
  const onBoard = (m: THREE.Matrix4) => board.clone().multiply(m);
  const onSpade = (m: THREE.Matrix4) => spade.clone().multiply(m);
  folding.add(
    joinedMesh(
      [
        part(
          new THREE.CapsuleGeometry(0.72 * s, 2.8 * s, 6, 16).scale(1, 1, 0.16),
          0xf2_8a_2a,
          board,
        ),
        part(
          new THREE.BoxGeometry(0.24 * s, 3.9 * s, 0.05 * s),
          0xf8_f4_ea,
          onBoard(placed(0, 0, 0.09 * s)),
        ),
        part(
          new THREE.BoxGeometry(0.24 * s, 3.9 * s, 0.05 * s),
          0xf8_f4_ea,
          onBoard(placed(0, 0, -0.09 * s)),
        ),
        part(
          new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 2 * s, 6),
          0xf2_c4_2a,
          onSpade(placed(0, 1.2 * s, 0)),
        ),
        part(
          new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
            .scale(0.56 * s, 0.8 * s, 0.1 * s)
            .rotateZ(Math.PI),
          0xf2_c4_2a,
          onSpade(placed(0, 0.25 * s, 0)),
        ),
        part(
          new THREE.CircleGeometry(0.62 * s, 18).rotateX(-Math.PI / 2),
          0xd8_bc_86,
          placed(
            props.bucket.x,
            sand(props.bucket.x, props.bucket.z) + 1.0 * s,
            props.bucket.z,
          ),
        ),
        ...beachBall(
          0.65 * s,
          props.ball.x,
          sand(props.ball.x, props.ball.z) - 0.08 * s,
          props.ball.z,
        ),
      ],
      { roughness: 0.5 },
    ),
  );

  // ---- A palm leaning out from the dunes, and spiky beach plants
  const palmFoot = props.palm;
  const { geometry: palmShape } = palmGeometry({
    fronds: 10,
    height: 9 * s,
    lean: 0.42,
    leaf: [0x5e_a8_3a, 0x4a_92_30, 0x72_b8_44],
    seed: 23,
    toward: 0.35,
    trunk: 0xa0_7a_4e,
  });
  const palm = shadowed(
    new THREE.Mesh(
      palmShape,
      joinedMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
    ),
  );
  palm.position.set(
    palmFoot.x,
    sand(palmFoot.x, palmFoot.z) - 0.2 * s,
    palmFoot.z,
  );
  folding.add(palm);
  const { geometry: palmShape2 } = palmGeometry({
    fronds: 9,
    height: 7 * s,
    lean: 0.36,
    leaf: [0x5e_a8_3a, 0x4a_92_30, 0x72_b8_44],
    seed: 31,
    toward: 0.9,
    trunk: 0xa0_7a_4e,
  });
  const palm2 = shadowed(
    new THREE.Mesh(
      palmShape2,
      joinedMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
    ),
  );
  palm2.position.set(
    props.palm2.x,
    sand(props.palm2.x, props.palm2.z) - 0.2 * s,
    props.palm2.z,
  );
  folding.add(palm2);

  // ---- A deckchair beside the parasol, its sling in the parasol's stripes
  const chair = deckchair(1.4 * s, parasolMaterial);
  chair.position.set(
    props.chair.x,
    sand(props.chair.x, props.chair.z) - 0.05 * s,
    props.chair.z,
  );
  chair.rotation.y = Math.PI / 4 + 0.3;
  folding.add(chair);

  // ---- Footprints from the water to the towel
  const prints: ColouredPart[] = [];
  const stepFrom = new THREE.Vector3(3.4 * s, 0, shore(3.4 * s) + 0.6 * s);
  const stepTo = props.towel
    .clone()
    .add(new THREE.Vector3(1.2 * s, 0, -1.6 * s));
  const steps = 9;
  const heading = Math.atan2(stepTo.x - stepFrom.x, stepTo.z - stepFrom.z);
  for (let i = 0; i < steps; i++) {
    const f = i / (steps - 1);
    const x0 = stepFrom.x + (stepTo.x - stepFrom.x) * f;
    const z0 =
      stepFrom.z +
      (stepTo.z - stepFrom.z) * f +
      0.5 * s * Math.sin(f * Math.PI);
    const side = i % 2 === 0 ? 1 : -1;
    const x = x0 + Math.cos(heading) * 0.22 * s * side;
    const z = z0 - Math.sin(heading) * 0.22 * s * side;
    prints.push(
      part(
        new THREE.CircleGeometry(1, 10)
          .rotateX(-Math.PI / 2)
          .scale(0.15 * s, 1, 0.28 * s),
        0xd4_b47c,
        placed(x, sand(x, z) + 0.035 * s, z, 1, heading),
      ),
    );
  }
  folding.add(
    joinedMesh(prints, {
      polygonOffset: true,
      polygonOffsetFactor: -2,
      roughness: 0.95,
    }),
  );
  const plants: ColouredPart[] = [];
  for (const [u, v, k] of [
    [-10.4, 0.4, 1],
    [-9.0, 8.2, 0.9],
    [-1.6, 11.0, 0.85],
    [6.4, 10.8, 0.8],
    [-12.0, -1.4, 0.8],
    [-7.6, -4.4, 0.8],
    [-4.6, 9.8, 0.9],
    [3.6, 10.4, 0.8],
    [-11.2, 5.2, 0.75],
  ] as const) {
    const x = u * s;
    const z = v * s;
    const y = sand(x, z) - 0.05 * s;
    for (let i = 0; i < 8; i++) {
      plants.push(
        part(
          leafBlade({
            droop: 0.5 + 0.3 * Math.sin(i * 2.3),
            fold: 0.4,
            length: (1.9 + 0.4 * Math.sin(i * 1.7)) * s * k,
            rise: 1.2,
            segments: 5,
            width: 0.5 * s * k,
          }),
          [0x6a_a8_44, 0x58_96_3a, 0x80_b8_50][i % 3] as number,
          placed(x, y, z, 1, (i / 8) * Math.PI * 2 + u),
        ),
      );
    }
  }
  folding.add(
    shadowed(
      new THREE.Mesh(
        joinColoured(plants),
        joinedMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
      ),
    ),
  );

  // ---- With motion on: gulls over the water
  const gulls = motion
    ? flyers({
        centre: new THREE.Vector3(1 * s, 0, -half + 4 * s),
        count: 3,
        high: 8.5 * s,
        kind: "gull",
        low: 6 * s,
        reach: 6 * s,
        size: 1.2 * grow,
      })
    : null;
  // The gulls show from the first frame on, so the close framing is the same with motion on or off
  let flying = true;
  if (gulls) {
    gulls.group.visible = false;
    group.add(gulls.group);
  }

  // The parasol's cloth faces the sun's side a little
  parasol.rotation.y = side.front * 0.1;

  return {
    frame(time: number) {
      sea.frame(time);
      foamAt(time);
      if (gulls) {
        gulls.frame(time);
        gulls.group.visible = flying;
      }
      palm.rotation.z = 0.018 * Math.sin(time * 0.9);
      palm.rotation.x = 0.014 * Math.sin(time * 0.7 + 1.3);
      palm2.rotation.z = 0.02 * Math.sin(time * 0.8 + 2);
      palm2.rotation.x = 0.015 * Math.sin(time * 0.6 + 0.4);
      cloth.rotation.y = 0.02 * Math.sin(time * 1.3);
    },
    group,
    paint(id: BeachId) {
      const look = LOOKS[id];
      sea.paint(colourAt(look));
      paintParasol(look);
      paintTowel(look);
      bucket.paint(look.bucket);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      sea.fade(t);
      if (foam) foam.visible = t < 0.3;
      if (gulls) {
        flying = t < 0.5;
        gulls.group.visible = flying;
        gulls.group.scale.setScalar(Math.max(0.001, 1 - t));
      }
    },
  };
}

const build = festiveScene<BeachId, BeachLook>({
  body: beachBody,
  canopy: (setting) => {
    const { inland, s } = sizes(setting);
    return (cell) => inland(cell.cx, cell.cz) > 0.3 * s;
  },
  ids: BEACH_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, inEye, sides, back, state } = setting;
    const { dune, inland, s, sand, spread } = sizes(setting);
    const { random } = kit;
    const onDune = (cell: Module) =>
      !cell.eye &&
      dune(cell.cx, cell.cz) > 0.45 * s &&
      clearOfProps(setting, cell.cx, cell.cz, 0);
    const onSand = (cell: Module) =>
      !cell.eye &&
      inland(cell.cx, cell.cz) > 1.2 * s &&
      dune(cell.cx, cell.cz) < 0.3 * s &&
      clearOfProps(setting, cell.cx, cell.cz, 0.4 * s);

    // ---- Dune grass and flowers
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter(onDune),
      colours: [0x9c_c0_5a, 0x84_ac_4a, 0xb4_c8_6a],
      grow: grow * 0.75,
      inner: 0.5,
      rand: random,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + sand(p.x, p.z) - 0.08, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter(onDune),
      colours: [0xf2_8a_b8, 0xf8_d0_4a, 0xff_ff_ff],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers)
      pose.position.y += sand(pose.position.x, pose.position.z) - 0.1;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Low round shrubs on the dunes
    const shrubs: CardPose[] = [];
    for (const [u, v, r] of [
      [-12, 1.8, 1.5],
      [-7.4, 11.6, 1.4],
      [-1.2, 12.2, 1.2],
      [-11.6, -5.6, 1.3],
    ] as const) {
      const x = u * s;
      const z = v * s;
      const r1 = r * s;
      shrubs.push(
        ...roundCards({
          centre: new THREE.Vector3(x, sand(x, z) + r1 * 0.3, z),
          count: Math.round(34 * r * r * spread),
          grid,
          high: r1 * 0.8,
          leaf: 1.7 * big,
          pull: true,
          radius: r1,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0xa0_c8_5c, 0x84_b4_4a, 0x66_9a_40, 0x3a_64_44],
        }),
      );
    }
    kit.cards(
      shrubs,
      foliageMaterial(
        leafCardAtlas({
          heart: "#5e8a3a",
          shape: "oval",
          tip: "#c8e08a",
          vein: "#4a6e2e",
        }),
        state,
        "card",
      ),
    );

    // ---- Shells and starfish on the sand
    const spots = spacedDarks(
      grid.darks.filter(onSand),
      2.4 * big,
      random,
      Math.round(16 * big),
    );
    const shellTones = [0xf8_c8_c0, 0xfa_ee_e0, 0xf0_b4_8e];
    kit.solid(
      spots
        .filter((_, i) => i % 3 !== 2)
        .map((cell, i) =>
          kit.pose(
            cell,
            sand(cell.cx, cell.cz) - 0.04,
            0.95 * big,
            0.95 * big,
            shellTones[i % 3] as number,
            {
              jitter: 0.3,
              tip: 0.08,
            },
          ),
        ),
      shellGeometry(),
      pieceMaterial(state, { roughness: 0.5, vertexColors: true }),
    );
    const starTones = [0xf0_7a_3a, 0xe8_4e_4a, 0xf4_a2_3a];
    kit.solid(
      spots
        .filter((_, i) => i % 3 === 2)
        .map((cell, i) =>
          kit.pose(
            cell,
            sand(cell.cx, cell.cz) - 0.04,
            1.05 * big,
            1.05 * big,
            starTones[i % 3] as number,
            {
              jitter: 0.3,
              tip: 0.05,
            },
          ),
        ),
      starfishGeometry(),
      pieceMaterial(state, { roughness: 0.65, vertexColors: true }),
    );

    // ---- A beach ball in the eye on the sand, a swim ring in each eye in the sea
    const balls = [];
    const rings = [];
    for (const eye of [back, ...sides]) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (!middle) continue;
      if (inland(eye.x, eye.z) > 0) {
        balls.push(
          kit.pose(
            middle,
            sand(middle.cx, middle.cz) - 0.05,
            1.7 * big,
            1.7 * big,
            0xff_ff_ff,
            {
              jitter: 0,
              tip: 0.05,
            },
          ),
        );
      } else {
        rings.push(
          kit.pose(middle, 0.04, 1.9 * big, 1.9 * big, 0xff_ff_ff, {
            jitter: 0,
            tip: 0.06,
          }),
        );
      }
    }
    kit.solid(
      balls,
      ballGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.solid(
      rings,
      swimRingGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
  },
});

/** The scene: calm light, a gentle sea with foam sliding up the sand, a swaying palm and gulls with motion on, a quick soft turn, seen closer (organic-view.ts). */
export const beach: SceneDefinition = framedClose(
  {
    id: "beach",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
