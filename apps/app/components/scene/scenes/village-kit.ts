import * as THREE from "three";
import { paintTexture } from "./parts";

/**
 * The Hill village's materials and parts (scenes/village.ts). Every part
 * keeps to one rule: seen from straight above, the top of anything on a dark
 * module is dark (slate, dark stone, pine needles) and the top of anything
 * on a light module is white (snow, a snow cap). Walls, windows, shutters,
 * doors and lamps are upright, so they turn edge-on and vanish when the
 * scene faces you. Roof snow and the glow fade as it turns (village.ts).
 */

const rgb = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

/**
 * Slate shingles: rows of tiles tinted by the material, each tile a little
 * darker than the material's colour with a lighter lower edge (where the
 * light catches the tile's lip) and a dark gap under it. Never lighter than
 * the material's own colour, so a roof stays a dark module.
 */
function shingleTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#4a4a4a";
    context.fillRect(0, 0, 256, 256);
    const rows = 8;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : 16;
      for (let x = -32 + offset; x < 256; x += 32) {
        const w = 28 + Math.round(rand() * 3);
        const shade = 150 + Math.round(rand() * 45);
        context.fillStyle = `rgb(${shade},${shade},${shade})`;
        context.fillRect(x + 1.5, r * rowH + 1, w, rowH - 3);
        // The tile's lip, lighter (the texture's top is the roof's eave side)
        context.fillStyle = "rgba(255,255,255,0.85)";
        context.fillRect(x + 1.5, r * rowH + 1, w, 4);
        // A worn corner now and then
        if (rand() < 0.2) {
          context.fillStyle = "rgba(0,0,0,0.25)";
          context.fillRect(x + w - 6, r * rowH + rowH - 9, 6, 7);
        }
      }
    }
  });
}

/**
 * Snow on the ground: soft wind drifts (bluish hollows, bright crests) and
 * sparkle, all light values. Seamless, `period` world units across.
 */
function snowGroundTexture(rand: () => number): THREE.CanvasTexture {
  const px = 768;
  return paintTexture(px, px, (context) => {
    context.fillStyle = "#eceff6";
    context.fillRect(0, 0, px, px);
    // Paint a shape at every wrap, so the texture tiles without a seam
    const wrapped = (draw: (ox: number, oy: number) => void) => {
      for (const ox of [-px, 0, px]) {
        for (const oy of [-px, 0, px]) {
          draw(ox, oy);
        }
      }
    };
    for (let i = 0; i < 26; i++) {
      const x = rand() * px;
      const y = rand() * px;
      const rx = 60 + rand() * 130;
      const ry = 14 + rand() * 26;
      const a = -0.5 + rand() * 0.35;
      wrapped((ox, oy) => {
        context.save();
        context.translate(x + ox, y + oy);
        context.rotate(a);
        // The hollow on the lee side, then the crest
        const hollow = context.createRadialGradient(
          0,
          ry * 0.5,
          2,
          0,
          ry * 0.5,
          rx,
        );
        hollow.addColorStop(0, "rgba(150,166,200,0.16)");
        hollow.addColorStop(1, "rgba(150,166,200,0)");
        context.fillStyle = hollow;
        context.beginPath();
        context.ellipse(0, ry * 0.5, rx, ry, 0, 0, Math.PI * 2);
        context.fill();
        const crest = context.createRadialGradient(
          0,
          -ry * 0.3,
          2,
          0,
          -ry * 0.3,
          rx * 0.8,
        );
        crest.addColorStop(0, "rgba(255,255,255,0.75)");
        crest.addColorStop(1, "rgba(255,255,255,0)");
        context.fillStyle = crest;
        context.beginPath();
        context.ellipse(0, -ry * 0.3, rx * 0.8, ry * 0.55, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    }
    // Sparkle: fine white points, some with a tiny cross, a few tinted
    for (let i = 0; i < 1400; i++) {
      const x = rand() * px;
      const y = rand() * px;
      const tint = rand();
      context.fillStyle =
        tint < 0.08
          ? "rgba(255,236,190,1)"
          : tint < 0.16
            ? "rgba(214,232,255,1)"
            : "rgba(255,255,255,1)";
      const r = rand() < 0.85 ? 1 : 2;
      context.fillRect(x, y, r, r);
      if (r === 2 && rand() < 0.5) {
        context.fillRect(x - 2, y + 0.5, 6, 1);
        context.fillRect(x + 0.5, y - 2, 1, 6);
      }
    }
  });
}

/** Rough plaster for the house walls (tinted by the material). */
function plasterTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#f2f2f2";
    context.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const v = 215 + Math.round(rand() * 40);
      context.fillStyle = `rgba(${v},${v},${v},0.55)`;
      context.fillRect(
        rand() * 128,
        rand() * 128,
        1 + rand() * 3,
        1 + rand() * 2,
      );
    }
  });
}

/** Dry-stone courses in warm greys (terrace walls, house footings). */
function stoneTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#8d857c";
    context.fillRect(0, 0, 256, 256);
    let y = 0;
    while (y < 256) {
      const h = 18 + Math.round(rand() * 16);
      let x = -Math.round(rand() * 30);
      while (x < 256) {
        const w = 26 + Math.round(rand() * 34);
        const tone = 170 + Math.round(rand() * 45);
        const warm = Math.round(rand() * 10);
        context.fillStyle = `rgb(${tone + warm},${tone + Math.round(warm / 2)},${tone - 6})`;
        const r = 5;
        context.beginPath();
        context.roundRect(x + 2, y + 2, w - 4, h - 4, r);
        context.fill();
        x += w;
      }
      y += h;
    }
  });
}

/**
 * Dressed stone: regular courses of squared blocks with fine joints, for the
 * farmsteads' platforms (tiles in world units).
 */
function ashlarTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#6f6860";
    context.fillRect(0, 0, 256, 256);
    const course = 32;
    for (let row = 0; row < 256 / course; row++) {
      const y = row * course;
      let x = row % 2 === 0 ? 0 : -28;
      while (x < 256) {
        const w = 44 + Math.round(rand() * 26);
        const tone = 178 + Math.round(rand() * 34);
        const warm = 4 + Math.round(rand() * 8);
        context.fillStyle = `rgb(${tone + warm},${tone + Math.round(warm / 2)},${tone - 6})`;
        context.fillRect(x + 1.5, y + 1.5, w - 3, course - 3);
        // A lighter top edge and a soft shadow at the foot of each block
        context.fillStyle = "rgba(255,255,255,0.16)";
        context.fillRect(x + 1.5, y + 1.5, w - 3, 2);
        context.fillStyle = "rgba(0,0,0,0.1)";
        context.fillRect(x + 1.5, y + course - 5, w - 3, 3);
        x += w;
      }
    }
  });
}

/** Layers of earth and stone, for the cut side of the base. */
function strataTexture(rand: () => number): THREE.CanvasTexture {
  const texture = paintTexture(512, 256, (context) => {
    const bands: [number, string][] = [
      [0.1, "#f4f5f8"],
      [0.05, "#e4e5ea"],
      [0.14, "#6b5646"],
      [0.12, "#8a6f58"],
      [0.08, "#a4876b"],
      [0.16, "#7c6655"],
      [0.12, "#957c66"],
      [0.23, "#6f5b4b"],
    ];
    let y = 0;
    for (const [share, colour] of bands) {
      const h = share * 256;
      context.fillStyle = colour;
      // Gently wavy layer tops
      context.beginPath();
      context.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        context.lineTo(x, y + Math.sin(x / 40 + y) * 2.5);
      }
      context.lineTo(512, 256);
      context.lineTo(0, 256);
      context.fill();
      y += h;
    }
    // Pebbles in the lower layers
    for (let i = 0; i < 170; i++) {
      const px = rand() * 512;
      const py = 50 + rand() * 200;
      const tone = 120 + Math.round(rand() * 70);
      context.fillStyle = `rgb(${tone},${tone - 8},${tone - 18})`;
      context.beginPath();
      context.ellipse(
        px,
        py,
        2 + rand() * 5,
        1.5 + rand() * 3,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A dark top's colour at an angle and when the scene faces you. */
export interface DarkTop {
  angled: THREE.Color;
  faced: THREE.Color;
  material: THREE.MeshStandardMaterial;
}

export interface VillageKit {
  /** Dressed stone (the farmsteads' platforms) */
  ashlar: THREE.Material;
  bed: THREE.MeshStandardMaterial;
  bell: THREE.MeshStandardMaterial;
  /** The belfry's warm inside, the summit's glow */
  belfry: THREE.MeshStandardMaterial;
  /**
   * Every material that is the top of a dark module, with the one deep
   * slate family it turns to as the scene faces you (village.ts)
   */
  darkTops: DarkTop[];
  doors: THREE.Material[];
  footing: THREE.Material[];
  frame: THREE.Material;
  glass: THREE.Material;
  hedge: THREE.MeshStandardMaterial;
  ink: THREE.MeshStandardMaterial;
  iron: THREE.Material;
  /** Saturated accents for dark modules (deep) and light ones (bright), in tone with their module */
  glintsDark: THREE.MeshPhysicalMaterial[];
  glintsLight: THREE.MeshPhysicalMaterial[];
  /** Coloured string lights (red, gold, green, blue); they glow and twinkle */
  bulbs: THREE.MeshStandardMaterial[];
  /** Bows and the tile's trim line: a satin sheen */
  ribbon: THREE.MeshPhysicalMaterial;
  /** Snow on the ground: drifts and sparkle; one for the tile (uv 0–1), one in world units (the terraces) */
  snowTile: (half: number) => THREE.MeshStandardMaterial;
  snowGround: THREE.MeshStandardMaterial;
  /** Banked snow on upright sides (platforms, footings) */
  snowSide: THREE.Material;
  /**
   * The ground under the pines and the houses: snow at an angle, turning to
   * a mat of dark needles as the scene faces you (village.ts eases it), so
   * from straight above every such module is dark
   */
  ground: THREE.MeshStandardMaterial;
  /** Pale enamel lamp caps (the colourful dots on light modules from above) */
  caps: THREE.MeshStandardMaterial[];
  /** Lamp glass: bright enough to bloom; a few, so they twinkle out of step */
  lamps: THREE.MeshStandardMaterial[];
  /** Lit windows: warm, below the bloom (hundreds of halos would haze the roofs) */
  lights: THREE.MeshStandardMaterial[];
  needles: THREE.MeshStandardMaterial;
  plasters: THREE.MeshStandardMaterial[];
  rock: THREE.Material;
  shutters: THREE.Material[];
  slates: THREE.MeshStandardMaterial[];
  snow: THREE.Material;
  /** Snow that melts as the scene faces you (village.ts fades it) */
  snowFade: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  strata: THREE.Material;
  timber: THREE.Material;
  trim: THREE.Material;
  trunk: THREE.Material;
}

export function createVillageKit(rand: () => number): VillageKit {
  const shingles = shingleTexture(rand);
  const stoneMap = stoneTexture(rand);
  const standard = (
    color: number,
    extra: THREE.MeshStandardMaterialParameters = {},
  ) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const slate = (color: number) =>
    standard(color, { map: shingles, roughness: 0.72 });
  const stone = standard(0xff_ff_ff, { map: stoneMap, roughness: 0.95 });
  const snowMap = snowGroundTexture(rand);
  /** World units the snow texture spans. */
  const SNOW_PERIOD = 12;
  snowMap.repeat.set(1 / SNOW_PERIOD, 1 / SNOW_PERIOD);
  const plasterMap = plasterTexture(rand);
  const bed = standard(0x26_28_2d, { roughness: 1 });
  const snowSide = standard(0xf4_f5_f9, { roughness: 0.95 });
  // Glossy baubles: a soft clear coat, so the top light leaves a gentle sheen
  const glint = (color: number) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.32,
      clearcoat: 0.6,
      clearcoatRoughness: 0.38,
    });
  const ashlarMap = ashlarTexture(rand);
  // Slate roofs in cool blue-greys; from above, as the scene faces you,
  // they and every other dark top settle into one deep slate family
  const slates = [
    0x3a_48_5e, 0x42_50_66, 0x34_42_57, 0x48_55_6a, 0x31_3e_54, 0x3d_4b_62,
  ].map(slate);
  const facedSlates = [
    0x2a_30_3a, 0x2c_32_3c, 0x28_2e_38, 0x2d_33_3d, 0x29_2f_39, 0x2b_31_3b,
  ];
  const hedge = standard(0x1d_36_29, { flatShading: true });
  const needles = standard(0x1c_38_2a, { flatShading: true, roughness: 0.85 });
  const ink = standard(0x1b_1d_22, { roughness: 0.55 });
  const plainFaced = 0x23_27_2f;
  const darkTops: DarkTop[] = [
    ...slates.map((material, i) => ({
      material,
      angled: material.color.clone(),
      faced: new THREE.Color(facedSlates[i]),
    })),
    ...[hedge, needles, ink, bed].map((material) => ({
      material,
      angled: material.color.clone(),
      faced: new THREE.Color(plainFaced),
    })),
  ];
  return {
    ashlar: standard(0xff_ff_ff, { map: ashlarMap, roughness: 0.92 }),
    bed,
    darkTops,
    bell: new THREE.MeshStandardMaterial({
      color: 0xd9_a6_4e,
      metalness: 0.7,
      roughness: 0.32,
      emissive: 0xff_a8_48,
      emissiveIntensity: 1.4,
    }),
    belfry: new THREE.MeshStandardMaterial({
      color: 0xff_e2_ae,
      emissive: 0xff_b8_5e,
      emissiveIntensity: 1.6,
      roughness: 0.6,
    }),
    doors: [standard(0x5a_3a_28), standard(0x2f_45_5c), standard(0x6b_2a_26)],
    // A footing's top is dark (it shows in the seams from above); its sides
    // are banked snow, so houses and pines sit in snow, not on stone plinths
    footing: [snowSide, snowSide, bed, bed, snowSide, snowSide],
    glintsDark: [0xb3_20_2c, 0x2a_4f_b0, 0x6a_2a_9a, 0x14_6a_3a].map(glint),
    glintsLight: [
      0xf2_c1_4e, 0xf4_a6_c6, 0x9e_e0_c4, 0x9c_cd_f4, 0xc8_b4_f0,
    ].map(glint),
    frame: standard(0xf3_ef_e8),
    glass: standard(0x2c_35_42, { roughness: 0.22 }),
    hedge,
    ink,
    iron: standard(0x23_25_29, { roughness: 0.5, metalness: 0.4 }),
    caps: [0, 1, 2, 3].map(() => standard(0xf6_e7_c8, { roughness: 0.5 })),
    bulbs: [0xff_3a_3a, 0xff_c8_40, 0x40_e0_80, 0x4a_8c_ff].map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color: 0xff_ff_ff,
          emissive: color,
          emissiveIntensity: 6,
          roughness: 0.4,
        }),
    ),
    ribbon: new THREE.MeshPhysicalMaterial({
      color: 0xb0_2a_30,
      roughness: 0.42,
      sheen: 1,
      sheenColor: new THREE.Color(0xff_c8_c8),
      sheenRoughness: 0.35,
    }),
    snowGround: standard(0xff_ff_ff, { map: snowMap, roughness: 0.88 }),
    snowSide,
    ground: standard(0xff_ff_ff, { map: snowMap, roughness: 0.88 }),
    snowTile: (half: number) => {
      const map = snowMap.clone();
      map.repeat.set((half * 2) / SNOW_PERIOD, (half * 2) / SNOW_PERIOD);
      // In step with the mound's snow (world units from the middle)
      map.offset.set(-half / SNOW_PERIOD, -half / SNOW_PERIOD);
      return standard(0xff_ff_ff, { map, roughness: 0.88 });
    },
    lamps: [0, 1, 2].map(
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xff_e8_c0,
          emissive: 0xff_b2_58,
          emissiveIntensity: 9,
          roughness: 0.5,
        }),
    ),
    lights: [0, 1, 2, 3].map(
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xff_e4_b5,
          emissive: 0xff_ae_4f,
          emissiveIntensity: 2.6,
          roughness: 0.5,
        }),
    ),
    needles,
    plasters: [
      0xf3_ef_e7, 0xef_e3_cc, 0xee_d6_a0, 0xe6_b9_a4, 0xcf_d9_c3, 0xc8_d5_e0,
      0xe9_e2_d6, 0xf1_c9_8a,
    ].map((color) => standard(color, { map: plasterMap, roughness: 0.95 })),
    rock: standard(0x8e_8a_86, { flatShading: true }),
    shutters: [
      standard(0x2e_4b_3b),
      standard(0x7c_2f_2b),
      standard(0x2c_4a_6e),
    ],
    slates,
    snow: standard(0xf6_f7_fa, { roughness: 0.92 }),
    snowFade: standard(0xf6_f7_fa, { roughness: 0.92, transparent: true }),
    stone,
    strata: standard(0xff_ff_ff, { map: strataTexture(rand), roughness: 1 }),
    timber: standard(0x5c_46_36),
    trim: standard(0xe7_e1_d6),
    trunk: standard(0x4b_37_29),
  };
}

export const hex = rgb;

/** A box mesh centred at (x, y, z). */
export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

const rounded = new Map<string, THREE.BufferGeometry>();

/**
 * A wall block with softly rounded upright corners, so its edges catch the
 * light at an angle. Its top is flat and square-edged like a plain box's:
 * a sloped edge band reads from straight above (a raster sliver along the
 * wall, measured on the faced page), so only the upright corners round.
 */
export function bevelBox(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radius = 0.035,
): THREE.Mesh {
  const r = Math.min(radius, w / 2 - 0.001, d / 2 - 0.001);
  const key = [w, h, d, r].map((n) => n.toFixed(3)).join(":");
  let geometry = rounded.get(key);
  if (!geometry) {
    const shape = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false);
    shape.lineTo(hw, hd - r);
    shape.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-hw + r, hd);
    shape.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
    shape.lineTo(-hw, -hd + r);
    shape.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false);
    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: false,
      curveSegments: 3,
    });
    // Shape in x/z, extruded up: from y = -h/2 to h/2
    extruded.rotateX(-Math.PI / 2);
    extruded.translate(0, -h / 2, 0);
    extruded.computeVertexNormals();
    geometry = extruded;
    rounded.set(key, geometry);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

/**
 * Per-face planar UVs on a non-indexed geometry, in world units ÷ `scale`:
 * across each face along the level line, up each face along the slope (the
 * shingle rows run along the eaves).
 */
function slopeUVs(geometry: THREE.BufferGeometry, scale: number) {
  const position = geometry.attributes.position;
  const uv: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    n.subVectors(c, b).cross(t.subVectors(a, b)).normalize();
    t.crossVectors(up, n);
    if (t.lengthSq() < 1e-6) {
      t.set(1, 0, 0);
    }
    t.normalize();
    s.crossVectors(n, t).normalize();
    for (const p of [a, b, c]) {
      uv.push(p.dot(t) / scale, p.dot(s) / scale);
    }
  }
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

function fromTriangles(
  triangles: number[][],
  groups?: { count: number; material: number }[],
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(triangles.flat(), 3),
  );
  if (groups) {
    let start = 0;
    for (const group of groups) {
      geometry.addGroup(start, group.count, group.material);
      start += group.count;
    }
  }
  geometry.computeVertexNormals();
  slopeUVs(geometry, 2.3);
  return geometry;
}

/**
 * A gable roof over `width` × `depth`, ridge along x, eaves at y = 0.
 * Group 0: the two slopes; group 1: the gable ends.
 */
export function gableRoof(
  width: number,
  depth: number,
  rise: number,
): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const fl = [-w, 0, d];
  const fr = [w, 0, d];
  const bl = [-w, 0, -d];
  const br = [w, 0, -d];
  const rl = [-w, rise, 0];
  const rr = [w, rise, 0];
  const slopes = [fl, fr, rr, fl, rr, rl, br, bl, rl, br, rl, rr];
  const ends = [bl, fl, rl, fr, br, rr];
  return fromTriangles(
    [...slopes, ...ends],
    [
      { count: slopes.length, material: 0 },
      { count: ends.length, material: 1 },
    ],
  );
}

/**
 * A hipped roof over `width` × `depth` (width ≥ depth), eaves at y = 0: a
 * ridge along x, or a point when the footprint is square.
 */
export function hipRoof(
  width: number,
  depth: number,
  rise: number,
): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const ridge = Math.max(0, w - d);
  const fl = [-w, 0, d];
  const fr = [w, 0, d];
  const bl = [-w, 0, -d];
  const br = [w, 0, -d];
  const rl = [-ridge, rise, 0];
  const rr = [ridge, rise, 0];
  const triangles = [
    fl,
    fr,
    rr,
    fl,
    rr,
    rl,
    br,
    bl,
    rl,
    br,
    rl,
    rr,
    bl,
    fl,
    rl,
    fr,
    br,
    rr,
  ];
  return fromTriangles(triangles);
}

/**
 * A roof running round a square courtyard: eaves on the outer square
 * (half side `outer`) and the inner one (`inner`), ridge on the square
 * between, `rise` above the eaves.
 */
export function ringRoof(
  outer: number,
  inner: number,
  rise: number,
): THREE.BufferGeometry {
  const r = (outer + inner) / 2;
  const triangles: number[][] = [];
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i];
    const [bx, bz] = corners[(i + 1) % 4];
    const o1 = [ax * outer, 0, az * outer];
    const o2 = [bx * outer, 0, bz * outer];
    const r1 = [ax * r, rise, az * r];
    const r2 = [bx * r, rise, bz * r];
    const i1 = [ax * inner, 0, az * inner];
    const i2 = [bx * inner, 0, bz * inner];
    // Outer slope faces out, inner slope faces the courtyard
    triangles.push(o1, r1, o2, o2, r1, r2);
    triangles.push(i1, i2, r1, i2, r2, r1);
  }
  return fromTriangles(triangles);
}

/** A pine: a trunk and three tiers, with snow on the tiers if `snow` is set. */
export function pine(
  kit: VillageKit,
  radius: number,
  height: number,
  rand: () => number,
  snow: THREE.Material | null,
): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.09, radius * 0.12, height * 0.22, 6),
    kit.trunk,
  );
  trunk.position.y = height * 0.11;
  group.add(trunk);
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const share = 1 - i * 0.26;
    const r = radius * share;
    const h = height * (0.46 - i * 0.04);
    const y = height * (0.16 + i * 0.24);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 9, 1),
      kit.needles,
    );
    cone.position.y = y + h / 2;
    cone.rotation.y = rand() * Math.PI;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
    if (snow) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.62, h * 0.6, 9, 1),
        snow,
      );
      cap.position.y = y + h - h * 0.3 + 0.012;
      cap.rotation.y = cone.rotation.y;
      group.add(cap);
    }
  }
  return group;
}

/**
 * A lantern on a slim post: an iron frame, a warm glass and a cap of snow
 * on top (the only part seen from above, so it reads as snow).
 */
export function lantern(
  kit: VillageKit,
  light: THREE.Material,
  height = 0.5,
  capMaterial: THREE.Material = kit.snow,
): THREE.Group {
  const group = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.026, height, 6),
    kit.iron,
  );
  post.position.y = height / 2;
  const glass = box(0.09, 0.11, 0.09, light, 0, height + 0.055, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 4), kit.iron);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + 0.145;
  // The cap is all a camera sees from above: snow, or a pale enamel colour
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.07, 8),
    capMaterial,
  );
  cap.position.y = height + 0.17;
  group.add(post, glass, roof, cap);
  return group;
}

/**
 * A wall panel `width` × `height`, `depth` thick, with `count` round-headed
 * openings (a belfry side). Centred on x, standing on y = 0, centred on z.
 */
export function archPanel(
  width: number,
  height: number,
  depth: number,
  count: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();
  const pier = 0.16;
  const opening = (width - pier * (count + 1)) / count;
  const radius = opening / 2;
  const sill = height * 0.14;
  const spring = height - 0.12 - radius;
  for (let i = 0; i < count; i++) {
    const x0 = -width / 2 + pier + i * (opening + pier);
    const hole = new THREE.Path();
    hole.moveTo(x0, sill);
    hole.lineTo(x0 + opening, sill);
    hole.lineTo(x0 + opening, spring);
    hole.absarc(x0 + radius, spring, radius, 0, Math.PI, false);
    hole.lineTo(x0, sill);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}
