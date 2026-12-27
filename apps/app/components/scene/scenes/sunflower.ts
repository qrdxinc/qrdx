import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRandom } from "../random";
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
import {
  bentTube,
  flowerAtlas,
  roundCards,
  turnGrass,
} from "./organic-plants-kit";
import {
  flyers,
  joinedMaterial,
  joinedMesh,
  part,
  placed,
} from "./organic-showpiece-kit";
import { foldBody, latheBody, pieceMaterial, shadowed } from "./organic-solids";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * A sunflower field in the organic look. Seen from straight above it is a
 * plain code: its dark modules in the look's deep colour, the finder eyes
 * in a third. At an angle a field rises over it: rows of tall sunflowers
 * on green stems with broad drooping leaves, their big heads (a ring of
 * petals round a brown disc of seeds in spirals) turned toward you, the
 * taller ones at the back, over dark soil in rows and green grass between
 * them, a rustic fence along the two near edges and wildflowers in the
 * grass. A straw beehive stands in the left eye and leafy bushes in the
 * other two. With motion on the heads turn a little and bees bumble over
 * the field. As the code turns to face you the field folds down into the
 * slab and every leaf, flower and the hive come down onto their own
 * modules. The colour choice is the code's colour and the petals'.
 */

export const SUNFLOWER_IDS = ["meadow", "gold", "sky"] as const;
type SunflowerId = (typeof SUNFLOWER_IDS)[number];

interface SunflowerLook extends FestiveLook {
  /** The petals' colour (the petal picture is painted in greys) */
  petal: number;
}

const LOOKS: Record<SunflowerId, SunflowerLook> = {
  // Deep green, warm yellow petals
  meadow: {
    canopy: [0x1a_4a_1e, 0x1e_52_22, 0x18_44_1c, 0x22_56_26],
    ground: [0x1a_4a_1e, 0x1e_52_22, 0x18_44_1c, 0x22_56_26],
    eye: 0x12_2a_14,
    flecks: [0xff_c8_1a, 0xe0_5a_4a],
    stone: [0xd8_d4_c8, 0xca_c6_ba],
    petal: 0xff_c4_1c,
  },
  // Deep brown, orange-gold petals
  gold: {
    canopy: [0x5a_36_0e, 0x62_3c_10, 0x54_32_0c, 0x68_40_14],
    ground: [0x5a_36_0e, 0x62_3c_10, 0x54_32_0c, 0x68_40_14],
    eye: 0x34_1e_08,
    flecks: [0xf2_9a_1a, 0xe0_5a_4a],
    stone: [0xda_d4_cc, 0xcc_c6_be],
    petal: 0xf6_9e_1e,
  },
  // Deep blue, pale lemon petals
  sky: {
    canopy: [0x14_3c_66, 0x18_42_6e, 0x12_38_60, 0x1c_46_74],
    ground: [0x14_3c_66, 0x18_42_6e, 0x12_38_60, 0x1c_46_74],
    eye: 0x0e_22_3e,
    flecks: [0xff_e0_4a, 0xe0_5a_4a],
    stone: [0xd6_d4_ce, 0xc8_c6_c0],
    petal: 0xff_de_4a,
  },
};

const SOIL = 0x7e_5e_3c;
const GRASS = 0x8c_b4_4c;
/** The field's rows: how far apart (modules) */
const ROW = 3.3;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  /** The field's floor: a low plateau easing down at the edges */
  const floor = (x: number, z: number) =>
    0.02 +
    0.5 *
      s *
      (1 -
        smoothStep(
          half - 3 * s,
          half + 0.3,
          Math.max(Math.abs(x), Math.abs(z)),
        ));
  return {
    floor,
    s,
    spread: (big / grow) ** 0.8,
    tallest: 10.5 * s,
  };
}

/** One sunflower: where it stands, how tall, where its head looks. */
interface Plant {
  /** How far its head turns from facing the view, and how far it nods */
  nod: number;
  phase: number;
  tall: number;
  turn: number;
  x: number;
  z: number;
}

/** The field's plants in rows across the view, clear of the eyes and the fence, taller at the back. */
function plantsOf(setting: FestiveSetting): Plant[] {
  const { back, half, sides } = setting;
  const { s } = sizes(setting);
  const rand = createRandom(17);
  const plants: Plant[] = [];
  const eyes = [back, ...sides];
  for (let w = -20; w <= 18; w += ROW) {
    const row = Math.round(w / ROW);
    for (let u = -20; u <= 20; u += 2.9) {
      const along = u + (row % 2 === 0 ? 0 : 1.45) + (rand() - 0.5) * 0.7;
      const deep = w + (rand() - 0.5) * 0.6;
      const x = (along + deep) * Math.SQRT1_2 * s;
      const z = (deep - along) * Math.SQRT1_2 * s;
      if (Math.max(Math.abs(x), Math.abs(z)) > half - 1.6 * s) continue;
      if (eyes.some((eye) => Math.hypot(x - eye.x, z - eye.z) < 5.2 * s))
        continue;
      // Taller toward the back of the view so every row shows
      const back1 = 1 - smoothStep(-18, 16, deep);
      plants.push({
        nod: 0.22 + 0.22 * rand(),
        phase: rand() * Math.PI * 2,
        tall: (5.6 + 3 * back1 + (rand() - 0.5) * 1.1) * s,
        turn: (rand() - 0.5) * 0.7,
        x,
        z,
      });
    }
  }
  return plants;
}

// ---- The heads

/** Petals in greys for the material's colour: two rings of long petals round a clear middle, clear outside them. */
function petalTexture(): THREE.CanvasTexture {
  const size = 512;
  const texture = paintTexture(size, size, (context) => {
    context.clearRect(0, 0, size, size);
    context.translate(size / 2, size / 2);
    const rand = createRandom(9);
    for (const [count, length, width, grey, offset] of [
      [21, 250, 44, 196, 0],
      [21, 232, 40, 236, Math.PI / 21],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + offset + (rand() - 0.5) * 0.06;
        context.save();
        context.rotate(a);
        const reach = length * (0.9 + 0.1 * rand());
        const shade = context.createLinearGradient(0, 0, reach, 0);
        shade.addColorStop(
          0,
          `rgb(${grey * 0.62},${grey * 0.62},${grey * 0.62})`,
        );
        shade.addColorStop(0.45, `rgb(${grey},${grey},${grey})`);
        shade.addColorStop(
          1,
          `rgb(${Math.min(255, grey + 14)},${Math.min(255, grey + 14)},${Math.min(255, grey + 14)})`,
        );
        context.fillStyle = shade;
        context.beginPath();
        context.moveTo(60, 0);
        context.bezierCurveTo(
          reach * 0.45,
          -width * 0.62,
          reach * 0.85,
          -width * 0.42,
          reach,
          0,
        );
        context.bezierCurveTo(
          reach * 0.85,
          width * 0.42,
          reach * 0.45,
          width * 0.62,
          60,
          0,
        );
        context.fill();
        // A crease down the middle
        context.strokeStyle = `rgba(0,0,0,0.12)`;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(80, 0);
        context.lineTo(reach * 0.9, 0);
        context.stroke();
        context.restore();
      }
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** The disc of seeds: dark brown seeds in golden-angle spirals, a ring of small yellow florets at its edge. */
function seedTexture(): THREE.CanvasTexture {
  const size = 512;
  const texture = paintTexture(size, size, (context) => {
    context.fillStyle = "#3a2412";
    context.fillRect(0, 0, size, size);
    context.translate(size / 2, size / 2);
    const middle = context.createRadialGradient(0, 0, 0, 0, 0, 250);
    middle.addColorStop(0, "#4a5a22");
    middle.addColorStop(0.18, "#3e2a12");
    middle.addColorStop(0.8, "#4a2c14");
    middle.addColorStop(0.92, "#7a4a1a");
    middle.addColorStop(1, "#b8781e");
    context.fillStyle = middle;
    context.beginPath();
    context.arc(0, 0, 256, 0, Math.PI * 2);
    context.fill();
    const seeds = 900;
    for (let i = 0; i < seeds; i++) {
      const r = 246 * Math.sqrt(i / seeds);
      const a = i * 2.399_96;
      const dot = 2.2 + 5.2 * (r / 246);
      const edge = r / 246;
      context.fillStyle =
        edge > 0.86
          ? "#e0a020"
          : edge > 0.7
            ? "#24160a"
            : i % 3 === 0
              ? "#5a3a1a"
              : "#2a1a0c";
      context.beginPath();
      context.ellipse(
        Math.cos(a) * r,
        Math.sin(a) * r,
        dot,
        dot * 0.8,
        a,
        0,
        Math.PI * 2,
      );
      context.fill();
      if (edge <= 0.86 && i % 2 === 0) {
        context.fillStyle = "rgba(255,230,180,0.16)";
        context.beginPath();
        context.arc(
          Math.cos(a) * r - dot * 0.3,
          Math.sin(a) * r - dot * 0.3,
          dot * 0.4,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A head's petal ring: a disc 2 across facing +z, its petals bending back from a cupped middle. */
function petalGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CircleGeometry(1, 32, 0, Math.PI * 2);
  const p = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i));
    p.setZ(i, -0.2 * r * r + 0.05);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A head's middle: a domed disc of seeds (group 0) and the green cup behind it (group 1), facing +z. */
function seedGeometry(): THREE.BufferGeometry {
  const disc = new THREE.CircleGeometry(0.46, 28);
  const p = disc.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i)) / 0.46;
    p.setZ(i, 0.12 + 0.1 * (1 - r * r));
  }
  disc.computeVertexNormals();
  const cup = latheBody(
    [
      [0.08, -0.34],
      [0.3, -0.24],
      [0.5, -0.06],
      [0.48, 0.12],
    ],
    14,
  ).rotateX(Math.PI / 2);
  cup.deleteAttribute("uv");
  cup.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      new Float32Array(cup.attributes.position.count * 2),
      2,
    ),
  );
  return mergeGeometries([disc, cup], true);
}

// ---- The field

/** A wooden fence along `from` to `to` (floor points), posts every `step`, two rails. */
function fenceParts(
  from: THREE.Vector3,
  to: THREE.Vector3,
  step: number,
  s: number,
  floor: (x: number, z: number) => number,
): ColouredPart[] {
  const parts: ColouredPart[] = [];
  const length = from.distanceTo(to);
  const posts = Math.max(2, Math.round(length / step) + 1);
  const turn = -Math.atan2(to.z - from.z, to.x - from.x);
  for (let i = 0; i < posts; i++) {
    const f = i / (posts - 1);
    const x = from.x + (to.x - from.x) * f;
    const z = from.z + (to.z - from.z) * f;
    parts.push(
      part(
        new THREE.CylinderGeometry(0.15 * s, 0.17 * s, 2.1 * s, 6),
        i % 2 === 0 ? 0x8a_66_40 : 0x7e_5c_38,
        placed(x, floor(x, z) + 0.9 * s, z, 1, turn),
      ),
    );
  }
  for (const y of [0.75, 1.5]) {
    const mid = from.clone().lerp(to, 0.5);
    parts.push(
      part(
        new THREE.BoxGeometry(length, 0.16 * s, 0.12 * s),
        0x9a_74_4a,
        placed(mid.x, floor(mid.x, mid.z) + y * s, mid.z, 1, turn),
      ),
    );
  }
  return parts;
}

function sunflowerBody(setting: FestiveSetting) {
  const { grow, half, motion } = setting;
  const size = sizes(setting);
  const { floor, s } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const width = 2 * half + 1.2;

  // ---- The floor: dark soil in rows under the plants, grass between them and round the edge
  const ground = new THREE.PlaneGeometry(width, width, 48, 48).rotateX(
    -Math.PI / 2,
  );
  {
    const p = ground.attributes.position as THREE.BufferAttribute;
    const colour = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const soil = new THREE.Color(SOIL);
    const grass = new THREE.Color(GRASS);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setY(i, floor(x, z));
      const deep = ((x + z) * Math.SQRT1_2) / s;
      const inRow = 0.5 + 0.5 * Math.cos((deep / ROW) * Math.PI * 2);
      const edge = smoothStep(
        half - 3 * s,
        half - 1.2 * s,
        Math.max(Math.abs(x), Math.abs(z)),
      );
      c.copy(grass).lerp(soil, smoothStep(0.45, 0.85, inRow) * (1 - edge));
      c.multiplyScalar(
        0.93 + 0.07 * Math.sin(x * 2.3 + z * 1.1) * Math.sin(z * 1.9 - x * 0.7),
      );
      colour.set([c.r, c.g, c.b], i * 3);
    }
    ground.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    ground.computeVertexNormals();
  }
  const field = new THREE.Mesh(
    ground,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  field.receiveShadow = true;
  folding.add(field);

  // ---- The plants: stems and leaves joined, heads instanced so they can turn
  const plants = plantsOf(setting);
  const stems: THREE.BufferGeometry[] = [];
  const leaves: ColouredPart[] = [];
  const leafTones = [0x5e_9a_36, 0x4e_88_2e, 0x6e_a8_40, 0x48_7e_2a];
  const tops: THREE.Vector3[] = [];
  for (const [n, plant] of plants.entries()) {
    const foot = new THREE.Vector3(
      plant.x,
      floor(plant.x, plant.z) - 0.1 * s,
      plant.z,
    );
    const sway = new THREE.Vector3(
      Math.cos(plant.phase),
      0,
      Math.sin(plant.phase),
    ).multiplyScalar(0.35 * s);
    const top = foot
      .clone()
      .add(new THREE.Vector3(0, plant.tall, 0))
      .add(sway);
    const curve = new THREE.CatmullRomCurve3([
      foot,
      foot.clone().lerp(top, 0.5).add(sway.clone().multiplyScalar(-0.6)),
      top,
    ]);
    stems.push(
      bentTube(curve, (u) => (0.17 - 0.06 * u) * s, 6, 5).deleteAttribute(
        "uv",
      ) as THREE.BufferGeometry,
    );
    tops.push(top);
    for (let i = 0; i < 5; i++) {
      const f = 0.18 + i * 0.14;
      const at = curve.getPointAt(f);
      const k = (1.25 - i * 0.12) * s;
      leaves.push(
        part(
          leafBlade({
            droop: 1.0 + 0.2 * Math.sin(n + i),
            fold: 0.3,
            length: 1.9 * k,
            rise: 0.55,
            segments: 5,
            width: 1.35 * k,
          }),
          leafTones[(n + i) % leafTones.length] as number,
          placed(at.x, at.y, at.z, 1, plant.phase + i * 2.4),
        ),
      );
    }
  }
  folding.add(
    shadowed(
      new THREE.Mesh(
        mergeGeometries(stems),
        new THREE.MeshStandardMaterial({ color: 0x6a_9a_3a, roughness: 0.75 }),
      ),
    ),
    shadowed(
      new THREE.Mesh(
        joinColoured(leaves),
        joinedMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
      ),
    ),
  );
  const headScale = 1.55 * s;
  const petalMaterial = new THREE.MeshStandardMaterial({
    alphaTest: 0.5,
    color: LOOKS.meadow.petal,
    map: petalTexture(),
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const petals = new THREE.InstancedMesh(
    petalGeometry(),
    petalMaterial,
    plants.length,
  );
  const seeds = new THREE.InstancedMesh(
    seedGeometry(),
    [
      new THREE.MeshStandardMaterial({ map: seedTexture(), roughness: 0.85 }),
      new THREE.MeshStandardMaterial({
        color: 0x5a_8a_34,
        roughness: 0.8,
        side: THREE.DoubleSide,
      }),
    ],
    plants.length,
  );
  shadowed(petals);
  shadowed(seeds);
  folding.add(petals, seeds);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, "YXZ");
  const scale = new THREE.Vector3(headScale, headScale, headScale);
  const placeHeads = (time: number) => {
    for (const [i, plant] of plants.entries()) {
      const look = motion ? 0.14 * Math.sin(time * 0.45 + plant.phase) : 0;
      e.set(
        plant.nod + (motion ? 0.04 * Math.sin(time * 0.7 + plant.phase) : 0),
        Math.PI / 4 + plant.turn + look,
        0,
      );
      q.setFromEuler(e);
      m.compose(tops[i] as THREE.Vector3, q, scale);
      petals.setMatrixAt(i, m);
      seeds.setMatrixAt(i, m);
    }
    petals.instanceMatrix.needsUpdate = true;
    seeds.instanceMatrix.needsUpdate = true;
    petals.computeBoundingSphere();
    seeds.computeBoundingSphere();
  };
  placeHeads(0);

  // ---- A rustic fence along the two near edges
  const edge = half - 0.9 * s;
  folding.add(
    joinedMesh(
      [
        ...fenceParts(
          new THREE.Vector3(edge, 0, -edge + 7 * s),
          new THREE.Vector3(edge, 0, edge),
          2.2 * s,
          s,
          floor,
        ),
        ...fenceParts(
          new THREE.Vector3(-edge + 7 * s, 0, edge),
          new THREE.Vector3(edge, 0, edge),
          2.2 * s,
          s,
          floor,
        ),
      ],
      { roughness: 0.85 },
    ),
  );

  // ---- With motion on: bees over the field
  const bees = motion
    ? flyers({
        centre: new THREE.Vector3(0, 0, 0),
        count: 6,
        high: 9 * s,
        kind: "bee",
        low: 5.5 * s,
        reach: 9 * s,
        size: 1.1 * grow,
      })
    : null;
  let flying = true;
  if (bees) {
    bees.group.visible = false;
    group.add(bees.group);
  }

  return {
    frame(time: number) {
      placeHeads(time);
      if (bees) {
        bees.frame(time);
        bees.group.visible = flying;
      }
    },
    group,
    paint(id: SunflowerId) {
      petalMaterial.color.setHex(LOOKS[id].petal);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      if (bees) {
        flying = t < 0.5;
        bees.group.visible = flying;
        bees.group.scale.setScalar(Math.max(0.001, 1 - t));
      }
    },
  };
}

/** A straw beehive (a skep) about 1 across and 1.1 tall on y = 0: coiled bands, a dark doorway, a little board. */
function skepGeometry(): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  const bands = 7;
  for (let i = 0; i < bands; i++) {
    const f0 = i / bands;
    const r = 0.48 * Math.cos(f0 * Math.PI * 0.5) ** 0.7 + 0.02;
    parts.push(
      part(
        new THREE.TorusGeometry(Math.max(0.06, r - 0.06), 0.075, 6, 22).rotateX(
          Math.PI / 2,
        ),
        i % 2 === 0 ? 0xd8_b0_5a : 0xc8_9e_4a,
        placed(0, 0.12 + f0 * 0.86, 0),
      ),
    );
  }
  parts.push(
    part(
      new THREE.SphereGeometry(
        0.46,
        18,
        10,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      ).scale(1, 1.9, 1),
      0xc8_a050,
      placed(0, 0.08, 0),
    ),
    part(
      new THREE.SphereGeometry(0.12, 10, 6).scale(1, 0.8, 0.5),
      0x2a_1c_10,
      placed(0, 0.16, 0.45),
    ),
    part(
      new THREE.CylinderGeometry(0.62, 0.62, 0.08, 20),
      0x8a_66_40,
      placed(0, 0.04, 0),
    ),
  );
  return joinColoured(parts);
}

const build = festiveScene<SunflowerId, SunflowerLook>({
  body: sunflowerBody,
  canopy: () => () => true,
  ids: SUNFLOWER_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, half, inEye, sides, state } = setting;
    const { floor, s, spread } = sizes(setting);
    const { random } = kit;
    const near = (cell: Module) =>
      Math.max(Math.abs(cell.cx), Math.abs(cell.cz)) > half - 1.4 * s;

    // ---- Short grass and wildflowers round the field's edges
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter(
        (cell) => !cell.eye && (near(cell) || cell.edge > 0.62),
      ),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.55,
      inner: 0.5,
      rand: random,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + floor(p.x, p.z) - 0.08, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter(
        (cell) => !cell.eye && (near(cell) || cell.edge > 0.7),
      ),
      colours: [0x5a_8a_e8, 0xe8_3a_3a, 0xff_ff_ff],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers)
      pose.position.y += floor(pose.position.x, pose.position.z) - 0.1;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- The straw beehive in the left eye, leafy bushes in the other two
    const hive = sides.find((eye) => eye.x - eye.z < 0) ?? back;
    const bushes: CardPose[] = [];
    const radius = 2.2 * s * spread;
    for (const eye of [back, ...sides].filter((one) => one !== hive)) {
      bushes.push(
        ...roundCards({
          accept: (cell) => inEye(cell, eye),
          centre: new THREE.Vector3(
            eye.x,
            floor(eye.x, eye.z) + radius * 0.85,
            eye.z,
          ),
          count: Math.round(150 * spread * spread),
          grid,
          high: radius * 0.9,
          leaf: 2 * big,
          pull: true,
          radius,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0x9a_cc_5a, 0x7a_b4_48, 0x5e_98_3e, 0x2e_5a_3e],
        }),
      );
    }
    kit.cards(
      bushes,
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

    const middle = grid.darks.find(
      (cell) =>
        cell.eyeCore &&
        inEye(cell, hive) &&
        Math.hypot(cell.cx - hive.x, cell.cz - hive.z) < 0.8,
    );
    kit.solid(
      middle
        ? [
            kit.pose(
              middle,
              floor(middle.cx, middle.cz) - 0.02,
              2.5 * big,
              2.8 * big,
              0xff_ff_ff,
              {
                jitter: 0,
                tip: 0.03,
              },
            ),
          ]
        : [],
      skepGeometry(),
      pieceMaterial(state, { roughness: 0.85, vertexColors: true }),
    );
  },
});

/** The scene: calm light, heads that turn a little and bees with motion on, a quick soft turn. */
export const sunflower: SceneDefinition = {
  id: "sunflower",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
