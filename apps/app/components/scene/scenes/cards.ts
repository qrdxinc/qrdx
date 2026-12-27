import * as THREE from "three";
import { paintTexture } from "./parts";

// Instanced soft cards (petals, leaves, needles, snow) for the scenes built
// of thousands of small pieces (through piece-kit.ts): one InstancedMesh per
// kind and role. Each card has two poses: a tidy one, inside its module's
// square (checked here, and by the top-view test), which it takes as the
// code faces you; and a lush one at an angle, bigger and spilling over its
// neighbours, so a canopy reads as foliage rather than as a grid. The
// vertex shader eases from one to the other with the turn.

const tmp = new THREE.Object3D();
const lushPose = new THREE.Object3D();
const corner = new THREE.Vector3();

/** How a card looks at an angle, from its tidy pose: bigger, moved, drooping. */
export interface LushPose {
  /** Extra droop about the card's own width, in radians */
  droop?: number;
  /** The whole pose at an angle, in place of the other fields (a bough on a tree, far from its module) */
  matrix?: THREE.Matrix4;
  /** Where it moves to at an angle (world units) */
  push?: THREE.Vector3;
  /** Its size at an angle, as a multiple of its tidy size */
  scale: number;
  /** Which picture of an atlas texture it shows (0 by default) */
  variant?: number;
}

/**
 * Lets a card material draw each card at its lush pose at an angle, easing
 * to its tidy pose (the instance matrix) by `tidy.value` (0 at an angle, 1
 * facing you). Apply after flattenAsItFaces (this keeps its edit).
 */
export function lushCards(
  material: THREE.Material,
  tidy: { value: number },
  /**
   * Foliage light at an angle: `lift` brightens the cards' own (scan-safe,
   * dark) tones there, and `puff` turns their normals towards the outside
   * of the plant they sit on (out from its upright axis, `up` of the way
   * up), lit the same from both sides, so thousands of flat cards shade as
   * one soft body. Both ease away as the cards tidy.
   */
  foliage?: {
    /** The texture holds this many pictures side by side; each card shows the one its `variant` names */
    atlas?: number;
    /** The lift left when tidy (1 for none) */
    faced?: number;
    /**
     * Facing you, each card's own tone is lifted by `faced` and then held
     * between these two brightnesses (linear), so the shaded cards come up
     * and the lit ones stay a dark module's dark
     */
    facedRange?: [number, number];
    /** Facing you, how far the picture's lights and darks even out (0 to 1): a calm top reads at small sizes */
    calm?: number;
    lift: { value: number };
    /** At an angle, how far each card's colour is drawn towards grey (0 to 1): weathered stone whose deep colours show only as it faces you */
    muted?: number;
    puff: number;
    /** How much brighter the picture's lit parts are at an angle (0 for none): small lit leaves over dark creases */
    tips?: number;
    up: number;
  },
) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uTidy = tidy;
    const instanced = (chunk: string) =>
      chunk.replaceAll("instanceMatrix", "cardMatrix");
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 lushA;\nattribute vec4 lushB;\nattribute vec4 lushC;\nattribute vec4 lushD;\nattribute float variant;\nuniform float uTidy;",
      )
      .replace(
        "void main() {",
        "void main() {\n#ifdef USE_INSTANCING\n\tmat4 lushMatrix = mat4(lushA, lushB, lushC, lushD);\n\tmat4 cardMatrix = lushMatrix + (instanceMatrix - lushMatrix) * uTidy;\n#endif",
      )
      .replace(
        "#include <defaultnormal_vertex>",
        instanced(THREE.ShaderChunk.defaultnormal_vertex) +
          (foliage
            ? `\n#ifdef USE_INSTANCING\n\tvec3 puffNormal = normalize(normalMatrix * normalize(vec3(cardMatrix[3].x, ${foliage.up.toFixed(3)} * length(cardMatrix[3].xz) + 0.001, cardMatrix[3].z)));\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), puffNormal, ${foliage.puff.toFixed(3)} * (1.0 - uTidy)));\n#endif`
            : ""),
      )
      .replace(
        "#include <project_vertex>",
        instanced(THREE.ShaderChunk.project_vertex),
      )
      .replace(
        "#include <uv_vertex>",
        foliage?.atlas
          ? `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv.x = (vMapUv.x + variant) / ${foliage.atlas.toFixed(1)};\n#endif`
          : "#include <uv_vertex>",
      )
      .replace(
        "#include <worldpos_vertex>",
        instanced(THREE.ShaderChunk.worldpos_vertex),
      );
    if (foliage) {
      shader.uniforms.uLift = foliage.lift;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uLift;\nuniform float uTidy;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>\n\tfloat facedLift = ${(foliage.faced ?? 1).toFixed(3)};${
            foliage.facedRange
              ? `\n#ifdef USE_COLOR\n\tfloat cardTone = max(0.0001, dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)));\n\tfacedLift = clamp(cardTone * facedLift, ${foliage.facedRange[0].toFixed(4)}, ${foliage.facedRange[1].toFixed(4)}) / cardTone;\n#endif`
              : ""
          }\n\tdiffuseColor.rgb *= mix(uLift, facedLift, uTidy);${
            foliage.muted
              ? `\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.06, 1.0, 0.9), ${foliage.muted.toFixed(3)} * (1.0 - uTidy));`
              : ""
          }${
            foliage.calm
              ? `\n#ifdef USE_MAP\n\tdiffuseColor.rgb *= mix(1.0, 0.5 / max(sampledDiffuseColor.g, 0.08), ${foliage.calm.toFixed(3)} * uTidy);\n#endif`
              : ""
          }${
            foliage.tips
              ? `\n#ifdef USE_MAP\n\tdiffuseColor.rgb *= 1.0 + ${foliage.tips.toFixed(3)} * smoothstep(0.4, 0.8, sampledDiffuseColor.g) * (1.0 - uTidy);\n#endif`
              : ""
          }`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          THREE.ShaderChunk.normal_fragment_begin.replace(
            "gl_FrontFacing ? 1.0 : - 1.0",
            "1.0",
          ),
        );
    }
  };
  material.customProgramCacheKey = () =>
    `${previousKey()}|lush-cards${foliage ? `|foliage-${foliage.puff}-${foliage.up}-${foliage.faced ?? 1}-${foliage.atlas ?? 1}-${foliage.tips ?? 0}-${foliage.facedRange?.join("-") ?? ""}-${foliage.calm ?? 0}-${foliage.muted ?? 0}` : ""}`;
}

/** The shadow-casting twin of a card material: its alpha cut-out, the same two poses. */
export function cardDepth(
  map: THREE.Texture | null,
  tidy: { value: number },
  /** Pictures side by side in `map` (see lushCards) */
  atlas?: number,
): THREE.MeshDepthMaterial {
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: 0.5,
  });
  if (atlas) {
    lushCards(depth, tidy, { atlas, lift: { value: 1 }, puff: 0, up: 0 });
  } else {
    lushCards(depth, tidy);
  }
  return depth;
}

/**
 * What a set of cards is for, which the top-view test checks: the top of a
 * dark module (dark tones only), the top of a light one (light tones only),
 * or under a module's bed, out of sight from above (any tone).
 */
export type CardRole = "dark" | "light" | "under";

/**
 * Cards, one InstancedMesh per kind and role: adds a card at a position,
 * tilt and size, inside the module (x0, z0) and below `ceiling`, or nothing
 * if it would reach past them.
 */
export class Cards {
  readonly mesh: THREE.InstancedMesh;
  count = 0;
  /** Cards not placed because they would have reached past their module */
  dropped = 0;
  private readonly colour = new THREE.Color();
  private readonly depth: number;
  private readonly lush: THREE.InstancedBufferAttribute[];
  private readonly variant: THREE.InstancedBufferAttribute;
  constructor(
    material: THREE.Material,
    capacity: number,
    role: CardRole,
    depth?: THREE.Material,
    /** Width over height of the card's picture (a petal or leaf is narrow, a whole blossom round) */
    private readonly aspect = 0.62,
    /**
     * The card's own shape in place of a flat square: from (-0.5, 0) to
     * (0.5, 1) like it, bent only along z, so lying flat it covers the same
     * ground (a bough card curls and folds a little)
     */
    shape?: THREE.BufferGeometry,
  ) {
    // A shaped card lies almost flat when tidy (its bend is for the angle)
    this.depth = shape ? 0.04 : 1;
    const geometry = shape ?? new THREE.PlaneGeometry(1, 1);
    // The card's foot at its origin, so it stands up from where it's put
    if (!shape) geometry.translate(0, 0.5, 0);
    // The lush pose's matrix, a column per attribute
    this.lush = ["lushA", "lushB", "lushC", "lushD"].map((name) => {
      const attribute = new THREE.InstancedBufferAttribute(
        new Float32Array(capacity * 4),
        4,
      );
      geometry.setAttribute(name, attribute);
      return attribute;
    });
    this.variant = new THREE.InstancedBufferAttribute(
      new Float32Array(capacity),
      1,
    );
    geometry.setAttribute("variant", this.variant);
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    if (depth) {
      this.mesh.customDepthMaterial = depth;
    }
    // The lush pose reaches past the tidy one's bounds
    this.mesh.frustumCulled = false;
    // Drawn as they are (not merged), and not cast at by the top-view
    // test's rays: the beds under them carry each module's tone from above
    this.mesh.userData.keep = true;
    this.mesh.userData.decor = true;
    this.mesh.userData.cardRole = role;
  }
  add(
    x0: number,
    z0: number,
    position: THREE.Vector3,
    rotation: THREE.Euler,
    size: number,
    colour: number,
    shade: number,
    ceiling = Number.POSITIVE_INFINITY,
    lush: LushPose = { scale: 1 },
  ) {
    if (this.count >= this.mesh.count) {
      return;
    }
    tmp.position.copy(position);
    tmp.rotation.copy(rotation);
    tmp.scale.set(size * this.aspect, size, this.depth);
    tmp.updateMatrix();
    // Its four corners, seen from above, must lie in the module's square
    for (const [u, v] of [
      [-0.5, 0],
      [0.5, 0],
      [-0.5, 1],
      [0.5, 1],
    ]) {
      corner.set(u, v, 0).applyMatrix4(tmp.matrix);
      if (
        corner.x < x0 + 0.004 ||
        corner.x > x0 + 0.996 ||
        corner.z < z0 + 0.004 ||
        corner.z > z0 + 0.996 ||
        corner.y > ceiling
      ) {
        this.dropped += 1;
        return;
      }
    }
    this.mesh.setMatrixAt(this.count, tmp.matrix);
    lushPose.position.copy(position);
    if (lush.push) lushPose.position.add(lush.push);
    lushPose.rotation.copy(rotation);
    if (lush.droop) lushPose.rotation.x += lush.droop;
    lushPose.scale.set(size * this.aspect * lush.scale, size * lush.scale, 1);
    lushPose.updateMatrix();
    const e = (lush.matrix ?? lushPose.matrix).elements;
    for (let column = 0; column < 4; column++) {
      (this.lush[column] as THREE.InstancedBufferAttribute).setXYZW(
        this.count,
        e[column * 4] as number,
        e[column * 4 + 1] as number,
        e[column * 4 + 2] as number,
        e[column * 4 + 3] as number,
      );
    }
    this.variant.setX(this.count, lush.variant ?? 0);
    this.colour.setHex(colour).multiplyScalar(shade);
    this.mesh.setColorAt(this.count, this.colour);
    this.count += 1;
  }
  finish() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
    for (const attribute of this.lush) attribute.needsUpdate = true;
    this.variant.needsUpdate = true;
    this.mesh.computeBoundingBox();
    this.mesh.computeBoundingSphere();
  }
}

/** A card's shape, white with soft shading, its outline in the alpha. */
export function cardTexture(
  kind:
    | "petal"
    | "leaf"
    | "needle"
    | "snow"
    | "bloom"
    | "cluster"
    | "bauble"
    | "bough",
  pale = false,
): THREE.CanvasTexture {
  if (kind === "bough") {
    return boughTexture();
  }
  const texture = paintTexture(64, 64, (context) => {
    context.clearRect(0, 0, 64, 64);
    const shade = context.createLinearGradient(0, 64, 0, 0);
    shade.addColorStop(0, pale ? "#ececec" : "#cfcfcf");
    shade.addColorStop(1, "#ffffff");
    context.fillStyle = shade;
    context.beginPath();
    if (kind === "needle") {
      // A sprig: a stem with needles both sides, fanning out to its tip
      context.strokeStyle = shade;
      context.lineCap = "round";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(32, 63);
      context.lineTo(32, 4);
      for (let i = 0; i < 9; i++) {
        const y = 58 - i * 6.2;
        const reach = 22 - i * 1.6;
        context.moveTo(32, y);
        context.lineTo(32 - reach, y - 9);
        context.moveTo(32, y);
        context.lineTo(32 + reach, y - 9);
      }
      context.stroke();
      return;
    }
    if (kind === "snow") {
      // A soft clump: overlapping rounds
      for (const [x, y, r] of [
        [32, 40, 22],
        [18, 30, 14],
        [46, 30, 14],
        [32, 18, 15],
      ] as const) {
        context.moveTo(x + r, y);
        context.arc(x, y, r, 0, Math.PI * 2);
      }
      context.fill();
      return;
    }
    if (kind === "bauble") {
      // A glossy ball, lit from the upper left, with a small cap on top
      const ball = context.createRadialGradient(24, 28, 2, 32, 36, 24);
      ball.addColorStop(0, "#ffffff");
      ball.addColorStop(0.25, "#e8e8e8");
      ball.addColorStop(1, "#6a6a6a");
      context.fillStyle = ball;
      context.beginPath();
      context.arc(32, 36, 24, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#d8d0b8";
      context.fillRect(28, 8, 8, 6);
      return;
    }
    if (kind === "bloom") {
      // A whole open blossom seen from its face: six rounded petals, each
      // lighter at its tip, round a darker heart
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        context.save();
        context.translate(32, 32);
        context.rotate(a);
        const petal = context.createLinearGradient(0, 0, 0, -30);
        petal.addColorStop(0, "#c8c8c8");
        petal.addColorStop(1, "#ffffff");
        context.fillStyle = petal;
        context.beginPath();
        context.ellipse(0, -16, 9.5, 15, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
      context.fillStyle = "#8a8a8a";
      context.beginPath();
      context.arc(32, 32, 6, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (kind === "cluster") {
      // A round head of small four-petal florets, packed close
      let seed = 3;
      const random = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      for (let k = 0; k < 26; k++) {
        const a = random() * Math.PI * 2;
        const d = Math.sqrt(random()) * 22;
        const x = 32 + Math.cos(a) * d;
        const y = 32 + Math.sin(a) * d;
        const tone = Math.round(200 + 55 * (1 - d / 22));
        context.fillStyle = `rgb(${tone},${tone},${tone})`;
        for (let p = 0; p < 4; p++) {
          const b = (p / 4) * Math.PI * 2 + a;
          context.beginPath();
          context.ellipse(
            x + Math.cos(b) * 3.2,
            y + Math.sin(b) * 3.2,
            3.4,
            2.4,
            b,
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      }
      return;
    }
    if (kind === "petal") {
      // A rounded petal, narrow at its foot
      context.moveTo(32, 62);
      context.bezierCurveTo(4, 44, 6, 6, 32, 3);
      context.bezierCurveTo(58, 6, 60, 44, 32, 62);
    } else {
      // A pointed leaf with a midrib
      context.moveTo(32, 63);
      context.bezierCurveTo(6, 40, 12, 12, 32, 1);
      context.bezierCurveTo(52, 12, 58, 40, 32, 63);
    }
    context.fill();
    if (kind === "leaf") {
      context.strokeStyle = "rgba(0,0,0,0.25)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(32, 62);
      context.lineTo(32, 6);
      context.stroke();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** How many bough pictures the bough texture holds, side by side. */
export const BOUGH_PICTURES = 4;

/**
 * Fir boughs, painted: BOUGH_PICTURES sprays side by side, each a stem with
 * pointed leaflets both sides and smaller spikes on those, so the card's
 * edge is jagged. Every leaflet has a lit half and a shaded half over a
 * dark crease (the card's colour tints them), big enough to stay crisp
 * when a card is forty pixels long. The outline is in the alpha.
 */
function boughTexture(): THREE.CanvasTexture {
  const S = 256;
  const texture = paintTexture(S * BOUGH_PICTURES, S, (context) => {
    context.clearRect(0, 0, S * BOUGH_PICTURES, S);
    const grey = (tone: number) => {
      const v = Math.round(Math.min(255, Math.max(0, tone)));
      return `rgb(${v},${v},${v})`;
    };
    // The sprays: long and narrow, short and broad, a lopsided one, a fan
    const sprays = [
      { pairs: 5, gap: 42, splay: 0.86, reach: 116, taper: 15, seed: 11 },
      { pairs: 4, gap: 50, splay: 1.04, reach: 124, taper: 21, seed: 29 },
      { pairs: 5, gap: 40, splay: 0.72, reach: 108, taper: 13, seed: 47 },
      { pairs: 3, gap: 62, splay: 1.16, reach: 122, taper: 26, seed: 83 },
    ];
    for (const [picture, spray] of sprays.entries()) {
      context.save();
      context.translate(picture * S, 0);
      // Kept inside its own square of the atlas
      context.beginPath();
      context.rect(1, 0, S - 2, S);
      context.clip();
      let seed = spray.seed;
      const random = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      /** A pointed leaflet from (x, y) towards `angle`, lit on one half */
      const leaflet = (
        x: number,
        y: number,
        angle: number,
        long: number,
        wide: number,
        tone: number,
      ) => {
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        // The crease it lies over
        context.fillStyle = grey(52);
        context.beginPath();
        context.moveTo(-4, 0);
        context.quadraticCurveTo(long * 0.4, wide + 5, long + 3, 0);
        context.quadraticCurveTo(long * 0.4, -wide - 5, -4, 0);
        context.fill();
        // Its shaded half, then its lit half
        context.fillStyle = grey(tone - 62);
        context.beginPath();
        context.moveTo(0, 0);
        context.quadraticCurveTo(long * 0.4, wide, long, 0);
        context.closePath();
        context.fill();
        context.fillStyle = grey(tone);
        context.beginPath();
        context.moveTo(0, 0);
        context.quadraticCurveTo(long * 0.4, -wide, long, 0);
        context.closePath();
        context.fill();
        // A bright rim along the lit edge, towards the tip
        context.strokeStyle = grey(tone + 40);
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(long * 0.35, -wide * 0.47);
        context.quadraticCurveTo(long * 0.7, -wide * 0.36, long, 0);
        context.stroke();
        context.restore();
      };
      /** A side twig: a leaflet with smaller spikes down both its sides */
      const twig = (
        x: number,
        y: number,
        angle: number,
        long: number,
        tone: number,
      ) => {
        const spikes = Math.max(1, Math.round(long / 34));
        for (let k = 0; k < spikes; k++) {
          const f = (k + 0.6) / (spikes + 0.4);
          const px = x + Math.cos(angle) * long * f;
          const py = y + Math.sin(angle) * long * f;
          for (const side of [-1, 1]) {
            leaflet(
              px,
              py,
              angle + side * (0.62 + random() * 0.3),
              long * (0.56 - 0.22 * f) * (0.8 + random() * 0.4),
              10,
              tone - 26 + random() * 30 + (side < 0 ? 14 : 0),
            );
          }
        }
        leaflet(x, y, angle, long, 15, tone);
      };
      // From the foot up, so each pair lies over the one below it
      for (let i = 0; i < spray.pairs; i++) {
        const y = 244 - i * spray.gap;
        const height = i / (spray.pairs - 1);
        for (const side of [-1, 1]) {
          const lean = spray.splay + (random() - 0.5) * 0.3;
          const long =
            (spray.reach - i * spray.taper) * (0.84 + random() * 0.24);
          twig(
            128,
            y + random() * 6,
            -Math.PI / 2 + side * lean,
            long,
            178 + height * 56 + random() * 20,
          );
        }
      }
      // The stem, then the tip's own spray
      context.strokeStyle = grey(70);
      context.lineWidth = 7;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(128, 255);
      context.lineTo(128, 60);
      context.stroke();
      twig(128, 244 - (spray.pairs - 1) * spray.gap - 6, -Math.PI / 2, 60, 240);
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * A bough card's shape: its length curls down towards the tip and its two
 * halves fold back from the stem, moved along z only (see Cards).
 */
export function boughShape(curl = 0.16, fold = 0.1): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 2, 4);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    position.setZ(i, -curl * y * y - fold * Math.abs(x) * 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}
