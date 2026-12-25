import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { BACKDROP_LOOKS } from "./backdrops";
import {
  type BackdropId,
  LIGHT_BACKDROPS,
  type LightId,
  type SkyId,
} from "./catalog";
import { createSky, createSnowfall, type Effect } from "./effects";
import {
  ISLAND_BACKDROP_SKIES,
  ISLAND_SETTINGS,
  ISLAND_VIEW,
  type IslandSkyColours,
} from "./island-sky";
import { LIGHT_PRESETS } from "./lights";
import { getSceneMatrix, QUIET_ZONE } from "./matrix";
import { mergeByMaterial } from "./merge";
import { partitionDark } from "./partition";
import { createRandom, seedFrom } from "./random";
import { QUIET } from "./scenes/tile";
import type { IslandSetting, SceneDefinition } from "./scenes/types";

// One stage per canvas for the canvas's whole life: the renderer, its
// camera and the post chain stay; a scene (built from the link, the scene
// and its frame) is content that swaps in with a short cross-fade, and the
// colour, light, sky and backdrop change in place with a shorter one. Built
// scenes are cached (a few at a time, the rest disposed), so switching back
// is instant.

const DEG = Math.PI / 180;
/** The faced view's field of view just before it turns orthographic. */
const FACED_FOV = 1.2;
/** The most device pixels per CSS pixel the stage draws (cost vs crispness). */
const MAX_PIXEL_RATIO = 2;
/** A new scene or frame cross-fades in over this long (ms). */
const SWAP_FADE_MS = 300;
/** A new colour, light, sky or backdrop cross-fades over this long (ms). */
const OPTION_FADE_MS = 250;
/**
 * Facing you, the finished picture's pale tones are this much brighter
 * (display colours, after tone mapping, eased in over the end of the turn;
 * the dark tones stay as they are). A pale floor under the top light lands
 * near 225 to 230 of 255, because the tone curve's shoulder holds it there
 * however bright the light; that is the very edge of what a scanner still
 * takes for the paper beside it at small sizes (measured: a faced picture
 * 2 % darker lost its quiet zone at 160 px). The lift puts it clear of that
 * edge. Lifting the whole picture instead also lifts the dark modules, and
 * that cost the scene with the palest dark ones (the cake) its small sizes.
 */
export const FACED_LIFT = 0.05;
/**
 * Built scenes kept for switching back (the one on screen included): one
 * per hero scene, so after the others are prebuilt every scene switch is
 * instant. Scenes not yet drawn hold no GPU memory (only their shaders).
 */
const CACHE_SIZE = 5;

/** A rectangle on the canvas, in CSS pixels from its top-left corner. */
export interface FrameRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** What a scene's look is made of: the frame needs a build, the rest applies in place. */
export interface StageChoice {
  backdrop: BackdropId;
  colour: string;
  frame: string;
  light: LightId;
  sky: SkyId;
}

/** A scene to show: its definition, the link its code holds, and its look. */
export interface StageContent {
  choice?: StageChoice;
  link: string;
  scene: SceneDefinition;
}

/** The faced code and its quiet zone as pixels, for the scan score. */
export interface CodePixels {
  data: Uint8ClampedArray;
  /** What was drawn: the scene (its key, else its id), its frame, colour and light, and the link */
  drawn: {
    colour: string;
    frame: string;
    light: LightId;
    link: string;
    scene: string;
  };
  height: number;
  /** Modules across the code (no quiet zone) */
  modules: number;
  /** Light modules round the code in the picture */
  quiet: number;
  width: number;
}

export interface Stage {
  /** True when frames change over time (snow, smoke, twinkle): keep drawing */
  readonly animated: boolean;
  /** Parts drawn, one per block (for checks) */
  readonly blockCount: number;
  /** True while a change cross-fades or a scene is being built: keep drawing */
  readonly busy: boolean;
  /** True for a calm scene (types.ts): the page turns it a little slower */
  readonly calm: boolean;
  /** A full turn in seconds, for a scene that sets its own (types.ts) */
  readonly turnSeconds: number | undefined;
  /**
   * The faced view of the code and its quiet zone, `width` px across, drawn
   * off the page's view (the canvas shows what it showed); null before a
   * scene is shown.
   */
  codePixels: (width: number) => CodePixels | null;
  dispose: () => void;
  /** Draws at exactly `width` × `height` pixels from now on (a recording), whatever the canvas's size on the page */
  fixSize: (width: number, height: number) => void;
  /** GPU memory in use and what's cached (for checks) */
  info: () => {
    cached: number;
    geometries: number;
    programs: number;
    textures: number;
  };
  /** Builds a scene into the cache in idle time, so switching to it is quick */
  prebuild: (content: StageContent) => void;
  /** Draws a frame; `time` in seconds moves the snow and lights */
  render: (time: number) => void;
  resize: () => void;
  /**
   * Where on the canvas the scene sits (the rest is backdrop): the page
   * keeps it clear of its controls. `faced` is where the code goes when it
   * faces you; the view eases from one to the other as it turns. Null for
   * the whole canvas.
   */
  setFrame: (frame: FrameRect | null, faced?: FrameRect | null) => void;
  /** Colour, light, sky and backdrop: in place, with a short cross-fade */
  setOptions: (options: Omit<StageChoice, "frame">) => void;
  /** 0 = at an angle, 1 = facing the viewer (the readable code) */
  setTurn: (turn: number) => void;
  /**
   * Shows another scene, frame or link: built off the page's view (the old
   * one stays on screen meanwhile), then cross-faded in, keeping the turn.
   * Resolves true once it's shown, false if a later call replaced it.
   */
  show: (content: StageContent) => Promise<boolean>;
  /**
   * Draws the current view once at `width` × `height` pixels, filling the
   * picture, and returns it as a PNG data URL (for downloads); the canvas
   * keeps its size. `turn` draws it at that turn (0 at an angle, 1 facing
   * you) instead of the current one.
   */
  snapshot: (
    width: number,
    height: number,
    time?: number,
    turn?: number,
  ) => string;
}

export interface StageOptions extends StageContent {
  /** False for reduced motion: no falling snow, smoke, twinkle or blur */
  motion?: boolean;
  /**
   * How much a sky island draws (islandQuality): "high" is everything,
   * "low" (phones, few cores) has no ambient occlusion, no bloom, a smaller
   * shadow map, half the clouds and a lower pixel ratio. "auto" decides.
   */
  quality?: "auto" | IslandQuality;
}

export type IslandQuality = "high" | "low";

/**
 * The island tier for this device: low on a touch screen with a dense
 * display (a phone or tablet) and on four cores or fewer, else high.
 */
export function islandQuality(): IslandQuality {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return "high";
  }
  const cores = navigator.hardwareConcurrency || 8;
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const dense = (window.devicePixelRatio || 1) >= 2;
  return cores <= 4 || (coarse && dense) ? "low" : "high";
}

/** Per island tier: the shadow map, the most pixels per CSS pixel, the cloud sea. */
const ISLAND_TIERS: Record<
  IslandQuality,
  { clouds: number; detail: number; pixelRatio: number; shadow: number }
> = {
  high: { clouds: 1, detail: 3, pixelRatio: MAX_PIXEL_RATIO, shadow: 4096 },
  low: { clouds: 0.5, detail: 2, pixelRatio: 1.5, shadow: 2048 },
};

/** A soft 9-tap blur, `uAmount` texels wide (0 draws the frame as it is). */
const SWING_BLUR = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
      vec2 d = uTexel * uAmount;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.2;
      sum += texture2D(tDiffuse, vUv + vec2(d.x, 0.0)) * 0.1;
      sum += texture2D(tDiffuse, vUv - vec2(d.x, 0.0)) * 0.1;
      sum += texture2D(tDiffuse, vUv + vec2(0.0, d.y)) * 0.1;
      sum += texture2D(tDiffuse, vUv - vec2(0.0, d.y)) * 0.1;
      sum += texture2D(tDiffuse, vUv + d) * 0.1;
      sum += texture2D(tDiffuse, vUv - d) * 0.1;
      sum += texture2D(tDiffuse, vUv + vec2(d.x, -d.y)) * 0.1;
      sum += texture2D(tDiffuse, vUv + vec2(-d.x, d.y)) * 0.1;
      gl_FragColor = sum;
    }
  `,
};

/**
 * One direction of a separable gaussian blur, `uSigma` texels: taps in
 * pairs read between two texels with both their weights (exact while the
 * reach fits 24 pairs; wider, the pairs spread evenly), so a strong blur
 * stays smooth with no grain at any amount.
 */
const GAUSSIAN_BLUR = {
  uniforms: {
    tDiffuse: { value: null },
    uDirection: { value: new THREE.Vector2(1, 0) },
    uSigma: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uDirection;
    uniform vec2 uTexel;
    uniform float uSigma;
    varying vec2 vUv;
    void main() {
      float sigma = max(uSigma, 0.001);
      float reach = 3.0 * sigma;
      float stride = max(1.0, reach / 48.0);
      vec2 along = uDirection * uTexel * stride;
      vec4 sum = texture2D(tDiffuse, vUv);
      float total = 1.0;
      for (int k = 1; k <= 24; k++) {
        float i1 = float(k) * 2.0 - 1.0;
        if (i1 * stride > reach) break;
        float i2 = i1 + 1.0;
        float w1 = exp(-0.5 * pow(i1 * stride / sigma, 2.0));
        float w2 = exp(-0.5 * pow(i2 * stride / sigma, 2.0));
        float w = w1 + w2;
        vec2 at = along * ((i1 * w1 + i2 * w2) / w);
        sum += (texture2D(tDiffuse, vUv + at) + texture2D(tDiffuse, vUv - at)) * w;
        total += 2.0 * w;
      }
      gl_FragColor = sum / total;
    }
  `,
};

/**
 * The last pass, on display colours: the faced picture's lift (`uLift`, see
 * FACED_LIFT), the cross-fade from the frame before a change (`tOld`, `uMix`
 * of it), and half a step of noise so the backdrop's gradients never band.
 */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    tOld: { value: null as THREE.Texture | null },
    uLift: { value: 0 },
    uMix: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tOld;
    uniform float uMix;
    uniform float uLift;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec4 colour = texture2D(tDiffuse, vUv);
      vec3 pale = smoothstep(vec3(0.3), vec3(0.75), colour.rgb);
      colour.rgb = min(colour.rgb * (1.0 + uLift * pale), vec3(1.0));
      if (uMix > 0.0) {
        colour.rgb = mix(colour.rgb, texture2D(tOld, vUv).rgb, uMix);
      }
      colour.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
      gl_FragColor = vec4(colour.rgb, 1.0);
    }
  `,
};

/**
 * A sky island's focus blur (a miniature's look): one direction of a
 * blur that grows with the distance from a band across the frame
 * (`focus`, `band`, in the frame's height from its foot), `amount` texels
 * a step at its widest.
 */
const TILT_BLUR = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0 },
    band: { value: 0.2 },
    dir: { value: new THREE.Vector2(1 / 1024, 0) },
    focus: { value: 0.47 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 dir;
    uniform float amount;
    uniform float focus;
    uniform float band;
    varying vec2 vUv;
    void main() {
      float d = max(0.0, abs(vUv.y - focus) - band);
      vec2 st = dir * amount * d * 8.0;
      vec4 s = texture2D(tDiffuse, vUv) * 0.1633;
      s += (texture2D(tDiffuse, vUv + st) + texture2D(tDiffuse, vUv - st)) * 0.1531;
      s += (texture2D(tDiffuse, vUv + 2.0 * st) + texture2D(tDiffuse, vUv - 2.0 * st)) * 0.12245;
      s += (texture2D(tDiffuse, vUv + 3.0 * st) + texture2D(tDiffuse, vUv - 3.0 * st)) * 0.0918;
      s += (texture2D(tDiffuse, vUv + 4.0 * st) + texture2D(tDiffuse, vUv - 4.0 * st)) * 0.051;
      gl_FragColor = s;
    }
  `,
};

/**
 * A sky island's sky: a sphere round the camera, overhead to horizon to
 * below in a gradient, the sun's glow, and stars at night.
 */
const ISLAND_SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w * 0.9999;
  }
`;
const ISLAND_SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uBelow;
  uniform vec3 uSun;
  uniform vec3 uSunDir;
  uniform float uNight;
  varying vec3 vDir;
  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  }
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 c = y > 0.0
      ? mix(uHorizon, mix(uMid, uTop, smoothstep(0.12, 0.6, y)), smoothstep(0.0, 0.1, y))
      : mix(uHorizon, uBelow, smoothstep(0.0, 0.3, -y));
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    c += uSun * (pow(s, 60.0) * 0.9 + pow(s, 6.0) * 0.18) * (1.0 - uNight * 0.6);
    if (uNight > 0.0 && y > 0.02) {
      vec3 q = floor(d * 380.0);
      float star = step(0.9965, hash(q));
      c += vec3(star) * smoothstep(0.02, 0.3, y) * 0.9 * uNight;
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

/**
 * The studio wall, drawn first and behind everything: a radial gradient
 * centred behind the hero, a soft band of light at the horizon, and for the
 * darker backdrops fine stars and a few large out-of-focus lights.
 */
const STUDIO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const STUDIO_FRAGMENT = /* glsl */ `
  uniform vec3 uInner;
  uniform vec3 uOuter;
  uniform vec3 uGlow;
  uniform vec2 uCentre;
  uniform float uAspect;
  uniform float uSpread;
  uniform float uHorizon;
  uniform float uNight;
  varying vec2 vUv;
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }
  float disc(vec2 p, vec2 c, float r) {
    return 1.0 - smoothstep(r * 0.55, r, length(p - c));
  }
  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y);
    vec2 c = vec2(uCentre.x * uAspect, uCentre.y);
    float r = length(p - c) / uSpread;
    vec3 colour = mix(uInner, uOuter, smoothstep(0.0, 1.0, r));
    // The horizon's glow, a wide soft band behind the tile
    float band = exp(-pow((vUv.y - uHorizon) / 0.16, 2.0));
    colour += uGlow * band;
    if (uNight > 0.0) {
      float sky = smoothstep(uHorizon + 0.02, uHorizon + 0.2, vUv.y);
      // Fine stars on a grid of cells, one in a few dozen lit
      vec2 grid = p * 150.0;
      vec2 cell = floor(grid);
      float lit = step(0.982, hash(cell));
      float star = lit * (1.0 - smoothstep(0.05, 0.16, length(fract(grid) - 0.5)));
      colour += vec3(0.86, 0.9, 1.0) * star * (0.25 + 0.5 * hash(cell + 3.1)) * sky * uNight;
      // A few far-off lights, large and soft, as if out of focus
      vec3 warm = vec3(1.0, 0.72, 0.42);
      vec3 cool = vec3(0.55, 0.68, 1.0);
      float h = uHorizon;
      vec3 bokeh = warm * disc(p, vec2(0.12 * uAspect, h + 0.06), 0.05) * 0.08;
      bokeh += cool * disc(p, vec2(0.24 * uAspect, h + 0.15), 0.08) * 0.05;
      bokeh += warm * disc(p, vec2(0.83 * uAspect, h + 0.09), 0.06) * 0.07;
      bokeh += cool * disc(p, vec2(0.92 * uAspect, h + 0.24), 0.1) * 0.04;
      bokeh += warm * disc(p, vec2(0.68 * uAspect, h + 0.3), 0.045) * 0.05;
      bokeh += cool * disc(p, vec2(0.05 * uAspect, h + 0.3), 0.07) * 0.04;
      colour += bokeh * uNight * smoothstep(uHorizon - 0.05, uHorizon + 0.05, vUv.y);
    }
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/**
 * The floor under the tile: a faint disc of the floor's colour that fades
 * into the wall, a wide soft contact shadow round the tile's footprint, and
 * on the darker backdrops a little light spilling out from under it.
 */
const FLOOR_VERTEX = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vXZ = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const FLOOR_FRAGMENT = /* glsl */ `
  uniform vec3 uFloor;
  uniform vec3 uGlow;
  uniform float uHalf;
  uniform float uShadow;
  uniform float uFaced;
  varying vec2 vXZ;
  void main() {
    float r = length(vXZ) / (uHalf * 3.4);
    float floorAlpha = 0.6 * (1.0 - smoothstep(0.2, 1.0, r)) * (1.0 - 0.6 * uFaced);
    vec2 q = abs(vXZ) - vec2(uHalf);
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float shadow = uShadow * (1.0 - smoothstep(-uHalf * 0.08, uHalf * 0.5, edge)) * (1.0 - 0.5 * uFaced);
    float glow = (1.0 - smoothstep(0.0, uHalf * 0.7, edge)) * step(0.0, edge);
    float alpha = clamp(max(floorAlpha, shadow), 0.0, 1.0);
    vec3 colour = uFloor * (1.0 - 0.8 * shadow / max(alpha, 0.001)) + uGlow * glow * 0.6;
    gl_FragColor = vec4(colour, alpha);
  }
`;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (from: number, to: number, t: number) => {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** A scene built for the stage: its parts and what the view needs to frame it. */
interface Content {
  angledView: ReturnType<typeof angledFit>;
  applyOptions?: (options: {
    backdrop: BackdropId;
    colour: string;
    light: LightId;
  }) => void;
  blocks: number;
  definition: SceneDefinition;
  /** The scene's own effects (smoke, an older scene's snow) */
  effects: Effect[];
  /** The tile's half width with its frame, facing you */
  faceRadius: number;
  /** The tile's underside */
  floorY: number;
  /** The frame it was built with ("" for a scene's own) */
  frame: string;
  /** The base's half width at a turn, where it changes (the floor's shadow follows it) */
  footprint?: (t: number) => number;
  framePoints: THREE.Vector3[];
  group: THREE.Group;
  /** The code's half width with the stage's quiet zone (older scenes' framing) */
  half: number;
  /** Light modules round the code on its tile (a hero's quiet zone) */
  quiet: number;
  key: string;
  layers?: Record<string, THREE.Object3D>;
  link: string;
  onFrame?: (time: number) => void;
  onTurn?: (t: number, layers?: Record<string, THREE.Object3D>) => void;
  /** What an angled view keeps in frame, from the middle */
  reach: number;
  /** Modules across the code */
  size: number;
  /** A sky island's own: its top's span, its setting and the cloud sea under it (the sky's only) */
  island?: {
    clouds: THREE.InstancedMesh | null;
    setting: IslandSetting;
    /** The code and its quiet zone, in modules across */
    span: number;
    /** The scene's own angled view (`SceneDefinition.island.view`) */
    view?: { aim?: number; closer?: number; wide?: number };
  };
}

const contentKey = ({ choice, link, scene }: StageContent, motion: boolean) =>
  `${scene.key ?? scene.id}\u0000${choice?.frame ?? ""}\u0000${motion ? 1 : 0}\u0000${link}`;

function buildContent(
  { choice, link, scene: definition }: StageContent,
  motion: boolean,
  quality: IslandQuality = "high",
): Content {
  const matrix = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const blocks = partitionDark(matrix.dark, definition.limits, rand);
  const half = matrix.size / 2 + QUIET_ZONE;
  const hero = definition.hero;
  const isIsland = definition.island !== undefined;
  const group = new THREE.Group();
  if (!(hero || isIsland)) {
    group.add(createGround(definition.ground, half));
    if (definition.bed !== undefined) {
      group.add(createBed(matrix.dark, definition.bed));
    }
  }
  const built = definition.build({
    choice: choice && {
      colour: choice.colour,
      frame: choice.frame,
      light: choice.light,
    },
    blocks,
    dark: matrix.dark,
    motion,
    rand,
    size: matrix.size,
  });
  // Many small parts draw as one mesh per material (an island's kit
  // merges its own)
  const parts = hero && !isIsland ? mergeByMaterial(built) : built;
  group.add(parts);
  let island: Content["island"];
  if (isIsland) {
    const span = matrix.size + 2 * QUIET_ZONE;
    const setting = definition.island?.setting ?? "sky";
    const clouds = ISLAND_SETTINGS[setting].clouds
      ? createCloudSea(span, ISLAND_TIERS[quality])
      : null;
    if (clouds) group.add(clouds);
    island = { clouds, setting, span, view: definition.island?.view };
  }
  const effects: Effect[] = [
    ...((parts.userData.effects as Effect[] | undefined) ?? []),
  ];
  const reach =
    (parts.userData.radius as number | undefined) ?? half * Math.SQRT2;
  const bounds = new THREE.Box3().setFromObject(parts);
  const framePoints: THREE.Vector3[] =
    (parts.userData.framePoints as THREE.Vector3[] | undefined) ??
    boxCorners(bounds);
  const snowCount = motion && !hero ? definition.snow : 0;
  if (snowCount > 0) {
    const fall = createSnowfall({
      count: snowCount,
      width: reach * 2.6,
      height: reach * 1.4,
      bottom: -2,
    });
    group.add(fall.object);
    effects.push(fall);
  }
  return {
    angledView: angledFit(definition, framePoints),
    applyOptions: parts.userData.applyOptions as Content["applyOptions"],
    blocks: blocks.length,
    definition,
    effects,
    faceRadius: island
      ? island.span / 2 / ISLAND_VIEW.fit[1]
      : ((parts.userData.faceRadius as number | undefined) ?? half),
    island,
    floorY: Number.isFinite(bounds.min.y) ? bounds.min.y : 0,
    footprint: parts.userData.footprint as Content["footprint"],
    frame: choice?.frame ?? "",
    framePoints,
    group,
    half,
    key: contentKey({ choice, link, scene: definition }, motion),
    layers: parts.userData.layers as Content["layers"],
    link,
    onFrame: parts.userData.onFrame as Content["onFrame"],
    quiet: hero && !isIsland ? QUIET : QUIET_ZONE,
    onTurn: parts.userData.onTurn as Content["onTurn"],
    reach,
    size: matrix.size,
  };
}

/** Frees an object's geometry, materials and textures, a shader's own uniforms' textures included. */
function disposeObject(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        if (material instanceof THREE.ShaderMaterial) {
          for (const uniform of Object.values(material.uniforms)) {
            if (uniform.value instanceof THREE.Texture) {
              uniform.value.dispose();
            }
          }
        }
        material.dispose();
      }
    }
  });
}

/** Resolves when the page is idle (or soon, where it can't tell). */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout: 120 });
    } else {
      setTimeout(resolve, 16);
    }
  });
}

let stageCount = 0;

export function createStage(
  canvas: HTMLCanvasElement,
  {
    choice: firstChoice,
    link,
    motion = true,
    quality: askedQuality = "auto",
    scene: definition,
  }: StageOptions,
): Stage {
  const quality = askedQuality === "auto" ? islandQuality() : askedQuality;
  const tier = ISLAND_TIERS[quality];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  // Which stage drew the canvas (a check reads it: an option change keeps it)
  stageCount += 1;
  canvas.dataset.stage = String(stageCount);
  let pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(definition.angled.fov, 1, 0.1, 10);
  // Fully faced, the view is truly orthographic: upright faces (walls, lit
  // windows) have no width at all, even at the frame's edge
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  let eye: THREE.Camera = camera;

  const hemisphere = new THREE.HemisphereLight(0xff_ff_ff, 0xff_ff_ff, 1);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xff_ff_ff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);
  // A sky island's cool light from the side away from the sun (off otherwise)
  const fill = new THREE.DirectionalLight(0xff_ff_ff, 0);
  scene.add(fill);
  // A sky island's haze far off (no fog otherwise)
  const islandFog = new THREE.Fog(0xff_ff_ff, 100, 400);

  // The studio: its wall in a scene of its own, drawn first; its floor
  // under the tile, in the scene, so the tile stands on it
  const studio = new THREE.Scene();
  const studioUniforms = {
    uInner: { value: new THREE.Color() },
    uOuter: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uCentre: { value: new THREE.Vector2(0.5, 0.55) },
    uAspect: { value: 1 },
    uSpread: { value: 0.8 },
    uHorizon: { value: 0.45 },
    uNight: { value: 0 },
  };
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: studioUniforms,
      vertexShader: STUDIO_VERTEX,
      fragmentShader: STUDIO_FRAGMENT,
      depthTest: false,
      depthWrite: false,
    }),
  );
  wall.frustumCulled = false;
  studio.add(wall);
  const studioCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // A sky island's sky, drawn in place of the studio wall, from the view
  const skyScene = new THREE.Scene();
  const skyUniforms = {
    uTop: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uBelow: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 },
  };
  const skySphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: ISLAND_SKY_VERTEX,
      fragmentShader: ISLAND_SKY_FRAGMENT,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    }),
  );
  skySphere.frustumCulled = false;
  skyScene.add(skySphere);
  const floorUniforms = {
    uFloor: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uHalf: { value: 1 },
    uShadow: { value: 0.25 },
    uFaced: { value: 0 },
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1;
  scene.add(floor);

  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  // The studio wall, or a sky island's sky
  const backdropPass = new RenderPass(studio, studioCamera);
  composer.addPass(backdropPass);
  const renderPass = new RenderPass(scene, camera);
  renderPass.clear = false;
  composer.addPass(renderPass);
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.enabled = false;
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.2, 2);
  // A tight glow round each light: the widest blur levels, summed over a
  // few hundred windows, would lay a warm haze over the whole scene
  bloom.compositeMaterial.uniforms.bloomFactors.value = [
    1, 0.55, 0.22, 0.06, 0.015,
  ];
  composer.addPass(bloom);
  const tightBloom = [1, 0.55, 0.22, 0.06, 0.015];
  // A sky island's bloom is the pass's own, wide and soft
  const softBloom = [1, 0.8, 0.6, 0.4, 0.2];
  // A sky island's focus blur: across, then down (off otherwise)
  const tilt = [new THREE.Vector2(1, 0), new THREE.Vector2(0, 1)].map(
    (direction) => {
      const pass = new ShaderPass(TILT_BLUR);
      pass.uniforms.dir.value = direction;
      pass.enabled = false;
      composer.addPass(pass);
      return pass;
    },
  );
  // A soft blur in the middle of a turn (none at rest; off with reduced
  // motion), so the swing reads as motion and lands crisp
  let blur: ShaderPass | null = null;
  const strongBlur: ShaderPass[] = [];
  if (motion) {
    blur = new ShaderPass(SWING_BLUR);
    blur.enabled = false;
    composer.addPass(blur);
    // A scene's strong blur: a gaussian across, then down
    for (const direction of [
      new THREE.Vector2(1, 0),
      new THREE.Vector2(0, 1),
    ]) {
      const pass = new ShaderPass(GAUSSIAN_BLUR);
      pass.uniforms.uDirection.value = direction;
      pass.enabled = false;
      composer.addPass(pass);
      strongBlur.push(pass);
    }
  }
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FINISH);
  composer.addPass(finish);

  let current: Content | null = null;
  const cache = new Map<string, Content>();
  let options: Omit<StageChoice, "frame"> = {
    backdrop: firstChoice?.backdrop ?? "paper",
    colour: firstChoice?.colour ?? "mixed",
    light: firstChoice?.light ?? "day",
    sky: firstChoice?.sky ?? "none",
  };
  let preset = LIGHT_PRESETS[options.light];
  /** A calm scene is on the stage (types.ts): Day's light, no effects */
  const calm = () => current?.definition.hero?.calm === true;
  const choosePreset = () => {
    preset = LIGHT_PRESETS[calm() ? "day" : options.light];
  };
  const angledSun = new THREE.Color();
  const facedSun = new THREE.Color();
  const angledSky = new THREE.Color();
  const facedSky = new THREE.Color();
  const applyPreset = () => {
    angledSun.setHex(preset.sun.color);
    facedSun.setHex(preset.faced.sunColor);
    angledSky.setHex(preset.sky.color);
    facedSky.setHex(preset.faced.skyColor);
    hemisphere.groundColor.setHex(preset.sky.ground);
    renderer.toneMappingExposure = preset.exposure;
    sun.shadow.radius = preset.shadowSoftness;
    bloom.threshold = preset.bloom.threshold;
    bloom.radius = preset.bloom.radius;
  };
  const applyBackdrop = () => {
    const look = BACKDROP_LOOKS[options.backdrop];
    studioUniforms.uInner.value.setHex(look.inner);
    studioUniforms.uOuter.value.setHex(look.outer);
    const glow = calm() ? 0 : look.glow;
    studioUniforms.uGlow.value.setHex(glow);
    studioUniforms.uNight.value = calm() ? 0 : look.night;
    floorUniforms.uFloor.value.setHex(look.floor);
    floorUniforms.uGlow.value.setHex(glow);
    floorUniforms.uShadow.value = look.shadow;
  };

  let turn = 0;
  let frame: FrameRect | null = null;
  let facedFrame: FrameRect | null = null;
  let viewport = { width: 1, height: 1 };
  let disposed = false;
  /** The latest show() call: an earlier one that's still building gives way */
  let wanted = 0;
  let building = 0;
  const prebuilds: StageContent[] = [];
  let prebuilding = false;
  /** The frame before a change, fading out over the new one */
  let fade: { duration: number; start: number; texture: THREE.Texture } | null =
    null;
  let drawnOnce = false;

  /** The scene's place on the drawing (fractions), and its aspect */
  const placeOf = () => {
    const { width, height } = viewport;
    const whole = { x: 0, y: 0, width, height };
    const from = frame ?? whole;
    const to = facedFrame ?? from;
    const k = turn * turn * (3 - 2 * turn);
    const rect = {
      x: lerp(from.x, to.x, k),
      y: lerp(from.y, to.y, k),
      width: lerp(from.width, to.width, k),
      height: lerp(from.height, to.height, k),
    };
    return {
      aspect: rect.width / Math.max(1, rect.height),
      sx: rect.width / width,
      sy: rect.height / height,
      tx: ((rect.x + rect.width / 2) / width) * 2 - 1,
      ty: 1 - ((rect.y + rect.height / 2) / height) * 2,
    };
  };
  // Squeezes a projection into the frame rectangle (clip space)
  const shift = new THREE.Matrix4();
  const aim = (target: THREE.Camera, place: ReturnType<typeof placeOf>) => {
    shift.set(
      place.sx,
      0,
      0,
      place.tx,
      0,
      place.sy,
      0,
      place.ty,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    target.projectionMatrix.premultiply(shift);
    target.projectionMatrixInverse.copy(target.projectionMatrix).invert();
  };

  // The air: snow, petals, leaves or fireflies, sized to the scene on screen
  let skyEffect: Effect | null = null;
  const setSky = (sky: SkyId) => {
    if (skyEffect) {
      scene.remove(skyEffect.object);
      disposeObject(skyEffect.object);
      skyEffect = null;
    }
    if (!(motion && current) || sky === "none" || calm() || current.island) {
      return;
    }
    skyEffect = createSky(sky, {
      width: current.reach * 2.2,
      height: current.reach * 1.5,
      bottom: -1,
    });
    scene.add(skyEffect.object);
  };
  const effects = (): Effect[] =>
    current
      ? skyEffect
        ? [...current.effects, skyEffect]
        : current.effects
      : [];

  /** The time the frame being drawn shows, in seconds (a sky island's idle drift reads it) */
  let clock = 0;
  const islandSun = new THREE.Vector3();
  const colourA = new THREE.Color();
  const colourB = new THREE.Color();
  /** Two hex colours, `k` of the way from one to the other, into `out` */
  const mixHex = (out: THREE.Color, a: number, b: number, k: number) =>
    out.setHex(a).lerp(colourB.setHex(b), k);

  /** The island's setting (the sky's when there's no island on the stage) */
  const settingOf = () => ISLAND_SETTINGS[current?.island?.setting ?? "sky"];

  /** A sky island's light and sky for the chosen light and backdrop (in place). */
  const applyIslandLook = () => {
    const setting = settingOf();
    const look = setting.lights[options.light];
    const own = LIGHT_BACKDROPS[options.light] === options.backdrop;
    const backdrop = ISLAND_BACKDROP_SKIES[options.backdrop];
    // A light's own backdrop leaves its sky; another tints it, less at night
    const k = own ? 0 : setting.backdropMix * (look.night ? 0.6 : 1);
    for (const key of ["top", "mid", "horizon", "below", "sun"] as const) {
      const uniform = {
        top: skyUniforms.uTop,
        mid: skyUniforms.uMid,
        horizon: skyUniforms.uHorizon,
        below: skyUniforms.uBelow,
        sun: skyUniforms.uSun,
      }[key];
      mixHex(
        uniform.value,
        look.sky[key as keyof IslandSkyColours],
        backdrop[key],
        k,
      );
    }
    skyUniforms.uNight.value = Math.max(look.night, backdrop.stars * k);
    mixHex(islandFog.color, look.fog, backdrop.horizon, k);
    hemisphere.color.setHex(look.hemisphere.sky);
    hemisphere.groundColor.setHex(look.hemisphere.ground);
    fill.color.setHex(look.fill.colour);
    bloom.threshold = look.bloom.threshold;
    bloom.radius = look.bloom.radius;
    sun.shadow.radius = 1;
    const clouds = current?.island?.clouds?.material as
      | THREE.MeshStandardMaterial
      | undefined;
    if (clouds) {
      mixHex(clouds.color, look.cloud.colour, backdrop.below, k * 0.5);
      clouds.emissive.setHex(look.cloud.emissive);
      clouds.emissiveIntensity = look.cloud.emissiveIntensity;
    }
  };

  /**
   * A sky island's view at the turn: only the camera moves (and the sun,
   * the sky light and the camera's exposure with it, and the post effects
   * fade). From a low angle at golden hour it rises to straight above, its
   * field of view narrowing to almost none, the sun climbing overhead and
   * whitening so no shadow lies on a pale square, the exposure opening.
   */
  const applyIslandTurn = (content: Content, span: number) => {
    const t = turn;
    const place = placeOf();
    const { aspect } = place;
    const setting = settingOf();
    const look = setting.lights[options.light];
    const view = ISLAND_VIEW;
    const fade = 1 - t;
    // With motion, the view drifts a little while it's at an angle
    const drift = motion ? fade : 0;
    const pitch = lerp(setting.view.pitch ?? view.pitch[0], view.pitch[1], t);
    const yaw =
      lerp(view.yaw[0], view.yaw[1], t) + drift * 4 * Math.sin(clock * 0.18);
    const fov = Math.exp(lerp(Math.log(view.fov[0]), Math.log(view.fov[1]), t));
    const across = span * lerp(view.span[0], view.span[1], t);
    const radius = across / lerp(view.fit[0], view.fit[1], t) / 2;
    // A setting may come closer at an angle (the town's square fills the
    // frame), and a scene may frame itself (a cake on its stand)
    const own = current?.island?.view;
    const closer = own?.closer ?? setting.view.closer;
    const near = across / lerp(view.fit[0] * closer, view.fit[1], t) / 2;
    const tanV = Math.tan((fov / 2) * DEG);
    // Fit the top's height, and the island's width in a narrow frame
    const wide = lerp(own?.wide ?? setting.view.wide, view.wide[1], t);
    const distance = Math.max(near / tanV, (radius * wide) / (tanV * aspect));
    camera.fov = fov;
    camera.aspect = aspect;
    camera.rotation.set(-pitch * DEG, yaw * DEG, 0, "YXZ");
    const ahead = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    const aimAt = new THREE.Vector3(
      0,
      lerp((own?.aim ?? view.targetY) * span, 0, t) +
        drift * 0.4 * Math.sin(clock * 0.3),
      0,
    );
    camera.position.copy(aimAt).addScaledVector(ahead, -distance);
    camera.near = Math.max(0.1, distance - span * 9);
    camera.far = distance + span * 12;
    camera.updateProjectionMatrix();
    // The lens shift: the island sits lower in its frame at an angle
    aim(camera, { ...place, ty: place.ty - 2 * view.shift * fade * place.sy });
    if (t >= 0.999) {
      const w = aspect >= 1 ? radius * aspect : radius;
      const h = aspect >= 1 ? radius : radius / aspect;
      Object.assign(flat, { left: -w, right: w, top: h, bottom: -h });
      flat.near = camera.near;
      flat.far = camera.far;
      flat.position.copy(camera.position);
      flat.quaternion.copy(camera.quaternion);
      flat.updateProjectionMatrix();
      aim(flat, place);
      eye = flat;
    } else {
      eye = camera;
    }
    renderPass.camera = eye;
    backdropPass.camera = eye;
    skySphere.position.copy(camera.position);
    skySphere.scale.setScalar(camera.far * 0.9);
    islandFog.near = distance + span * setting.fog[0];
    islandFog.far = distance + span * setting.fog[1];
    // The sun climbs overhead and whitens as the view rises
    const elevation = lerp(look.sun.elevation, 89.4, t) * DEG;
    const azimuth = lerp(look.sun.azimuth, 0, t) * DEG;
    islandSun.set(
      Math.cos(elevation) * Math.sin(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.cos(azimuth),
    );
    skyUniforms.uSunDir.value.copy(islandSun);
    sun.position.copy(islandSun).multiplyScalar(span * 3);
    sun.target.position.set(0, 0, 0);
    fill.position.set(-islandSun.x, 0.6, -islandSun.z).multiplyScalar(span * 3);
    fill.intensity = look.fill.intensity;
    sun.color.copy(
      colourA
        .setHex(look.sun.colour[0])
        .lerp(colourB.setHex(look.sun.colour[1]), t),
    );
    sun.intensity = lerp(look.sun.intensity[0], look.sun.intensity[1], t);
    hemisphere.intensity = lerp(
      look.hemisphere.intensity[0],
      look.hemisphere.intensity[1],
      t,
    );
    // A setting whose sky light is a room's at an angle turns to the sky's faced
    const facedSky = look.hemisphere.faced;
    if (facedSky) {
      hemisphere.color
        .setHex(look.hemisphere.sky)
        .lerp(colourB.setHex(facedSky.sky), t);
      hemisphere.groundColor
        .setHex(look.hemisphere.ground)
        .lerp(colourB.setHex(facedSky.ground), t);
    }
    scene.environmentIntensity = 0;
    renderer.toneMappingExposure = lerp(look.exposure[0], look.exposure[1], t);
    // Ambient occlusion, bloom and the focus blur fade to nothing faced
    ao.blendIntensity = quality === "high" ? fade : 0;
    ao.enabled = ao.blendIntensity > 0.01;
    bloom.strength = quality === "high" ? look.bloom.strength * fade : 0;
    bloom.enabled = bloom.strength > 0.001;
    const texel = [
      1 / Math.max(1, viewport.width * pixelRatio),
      1 / Math.max(1, viewport.height * pixelRatio),
    ] as const;
    const centre = (place.ty + 1) / 2;
    for (const [i, pass] of tilt.entries()) {
      pass.uniforms.amount.value = fade * pixelRatio;
      pass.uniforms.dir.value.set(
        i === 0 ? texel[0] : 0,
        i === 0 ? 0 : texel[1],
      );
      pass.uniforms.focus.value = centre - 0.03 * place.sy;
      pass.uniforms.band.value = view.focusBand * place.sy;
      pass.enabled = fade > 0.01;
    }
    if (blur) blur.enabled = false;
    for (const pass of strongBlur) pass.enabled = false;
    finish.uniforms.uLift.value = FACED_LIFT * smooth(0.6, 1, t);
    content.onTurn?.(t, content.layers);
  };

  const applyTurn = () => {
    if (!current) return;
    const content = current;
    if (content.island) {
      applyIslandTurn(content, content.island.span);
      return;
    }
    for (const pass of tilt) pass.enabled = false;
    const { definition: shown, angledView, faceRadius, reach } = content;
    const hero = shown.hero;
    const t = turn;
    const place = placeOf();
    const { aspect } = place;
    const { angled } = shown;
    // The perspective flattens late, so the scene keeps its depth while it turns
    const fov = Math.exp(
      lerp(Math.log(angled.fov), Math.log(FACED_FOV), t ** 1.6),
    );
    // On a tall, narrow frame (a phone) the base may run off the sides a
    // little, so the scene itself is larger
    const angledRadius = hero
      ? angledView.radius(aspect) * (aspect < 0.9 ? 0.86 : 1)
      : content.half * angled.zoom;
    // The swing pulls back a little mid-turn, then settles (not a calm scene's)
    const radius =
      lerp(angledRadius, faceRadius, t) *
      (1 + (hero?.calm ? 0 : 0.07) * Math.sin(Math.PI * t));
    const pitch = lerp(angled.pitch, 90, t);
    // From the far side (hero.back) the view comes round 135 degrees, not 45
    const yaw = lerp(angledYaw(shown), 0, t);
    const tanV = Math.tan((fov / 2) * DEG);
    const distance = radius / Math.min(tanV, tanV * aspect);
    camera.fov = fov;
    camera.aspect = aspect;
    // A scene's small spin: the picture rolls in its plane and comes back
    const roll = (hero?.spin ?? 0) * Math.sin(Math.PI * t);
    camera.rotation.set(-pitch * DEG, yaw * DEG, roll * DEG, "YXZ");
    const view = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    const aimAt = hero
      ? angledView.target.clone().lerp(new THREE.Vector3(0, 0, 0), t)
      : new THREE.Vector3(0, lerp(angled.targetY, 0, t), 0);
    camera.position.copy(aimAt).addScaledVector(view, -distance);
    camera.near = Math.max(0.1, distance - reach * 3);
    camera.far = distance + reach * 4;
    camera.updateProjectionMatrix();
    aim(camera, place);
    if (t >= 0.999) {
      const w = aspect >= 1 ? radius * aspect : radius;
      const h = aspect >= 1 ? radius : radius / aspect;
      Object.assign(flat, { left: -w, right: w, top: h, bottom: -h });
      flat.near = camera.near;
      flat.far = camera.far;
      flat.position.copy(camera.position);
      flat.quaternion.copy(camera.quaternion);
      flat.updateProjectionMatrix();
      aim(flat, place);
      eye = flat;
    } else {
      eye = camera;
    }
    renderPass.camera = eye;
    // The studio's light sits behind the scene, a little above its middle
    studioUniforms.uCentre.value.set(
      (place.tx + 1) / 2,
      (place.ty + 1) / 2 + 0.06 * place.sy * (1 - t),
    );
    studioUniforms.uAspect.value =
      viewport.width / Math.max(1, viewport.height);
    studioUniforms.uSpread.value =
      0.62 * Math.max(place.sy, (place.sx * viewport.width) / viewport.height);
    studioUniforms.uHorizon.value = (place.ty + 1) / 2 - 0.02 * place.sy;
    floorUniforms.uFaced.value = t;
    floorUniforms.uHalf.value = content.footprint?.(t) ?? content.faceRadius;
    finish.uniforms.uLift.value = FACED_LIFT * smooth(0.6, 1, t);
    if (blur) {
      const amount = Math.sin(Math.PI * t);
      const strong = hero?.turnBlur ?? 0;
      const texel = [
        1 / Math.max(1, viewport.width * pixelRatio),
        1 / Math.max(1, viewport.height * pixelRatio),
      ] as const;
      blur.uniforms.uAmount.value = amount * 2.2;
      blur.uniforms.uTexel.value.set(...texel);
      blur.enabled =
        strong === 0 && amount > 0.02 && (!hero?.calm || hero.soft === true);
      // A strong blur is given in pixels on a frame 900 high: its gaussian's
      // spread is half that at the peak, in the middle of the turn
      const sigma =
        (amount * strong * 0.5 * viewport.height * pixelRatio) / 900;
      for (const pass of strongBlur) {
        pass.uniforms.uSigma.value = sigma;
        pass.uniforms.uTexel.value.set(...texel);
        pass.enabled = strong > 0 && sigma > 0.25;
      }
    }
    if (hero?.ao) {
      // Gone well before the view turns orthographic (the pass stays on the
      // perspective camera)
      ao.blendIntensity = hero.ao.intensity * (1 - smooth(0.25, 0.65, t));
      ao.enabled = ao.blendIntensity > 0.01;
    } else {
      ao.enabled = false;
    }

    // The sun climbs overhead, so no shadow falls on a light module
    const elevation =
      lerp(hero ? preset.sun.elevation : shown.sun.elevation, 90, t) * DEG;
    renderer.toneMappingExposure = preset.exposure;
    fill.intensity = 0;
    if (hero) {
      // The mood eases into a top light bright enough to read the code
      const k = smooth(0.2, 0.95, t);
      sun.color.copy(angledSun).lerp(facedSun, k);
      hemisphere.color.copy(angledSky).lerp(facedSky, k);
      sun.intensity = lerp(preset.sun.intensity, preset.faced.sun, k);
      hemisphere.intensity = lerp(preset.sky.intensity, preset.faced.sky, k);
      scene.environmentIntensity = lerp(
        preset.environment,
        preset.faced.environment,
        k,
      );
    } else {
      sun.color.setHex(shown.sun.color).lerp(new THREE.Color(0xff_ff_ff), t);
      const dim = lerp(shown.angledLight ?? 1, 1, t);
      hemisphere.color.setHex(shown.hemisphere.sky);
      hemisphere.groundColor.setHex(shown.hemisphere.bounce);
      hemisphere.intensity =
        (shown.hemisphere.intensity +
          shown.sun.intensity * (1 - Math.sin(elevation)) * 0.8) *
        dim;
      sun.intensity = shown.sun.intensity * dim;
      scene.environmentIntensity = 0;
    }
    // The sun turns with a far-side view, so the light falls the same way
    const azimuth =
      (hero ? preset.sun.azimuth + (hero.back ? 180 : 0) : shown.sun.azimuth) *
      DEG;
    sun.position.set(
      Math.cos(elevation) * Math.sin(azimuth) * 120,
      Math.sin(elevation) * 120,
      Math.cos(elevation) * Math.cos(azimuth) * 120,
    );
    content.onTurn?.(t, content.layers);
    // Snow and smoke clear away and the glow settles as it faces you
    const left = 1 - smooth(0.15, 0.7, t);
    for (const effect of effects()) {
      effect.setOpacity(left);
    }
    bloom.strength =
      hero && !hero.calm
        ? preset.bloom.strength * (1 - smooth(0.45, 0.9, t))
        : 0;
    bloom.enabled = bloom.strength > 0.001;
  };

  /** Point sprites are sized in world units: half the drawing's height in pixels */
  const scaleEffects = (pixels: number) => {
    for (const effect of effects()) {
      const material = effect.object.material as THREE.ShaderMaterial;
      material.uniforms.uScale.value = pixels / 2;
    }
  };

  const setSize = (width: number, height: number, ratio: number) => {
    viewport = { width, height };
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    scaleEffects(height * ratio);
  };

  const endFade = () => {
    if (!fade) return;
    fade.texture.dispose();
    fade = null;
    finish.uniforms.tOld.value = null;
    finish.uniforms.uMix.value = 0;
  };
  /** Keeps the frame on screen now, to fade from it to whatever is drawn next */
  const beginFade = (duration: number) => {
    // Nothing drawn yet, or the view is moving (a turn): change at once
    if (!(drawnOnce && current) || (turn > 0.001 && turn < 0.999)) {
      endFade();
      return;
    }
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext("2d");
    if (!context) return;
    context.drawImage(canvas, 0, 0);
    endFade();
    const texture = new THREE.CanvasTexture(copy);
    texture.colorSpace = THREE.NoColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    fade = { duration, start: performance.now(), texture };
    finish.uniforms.tOld.value = texture;
    finish.uniforms.uMix.value = 1;
  };

  const draw = () => {
    if (!current) return;
    if (fade) {
      const k = (performance.now() - fade.start) / fade.duration;
      if (k >= 1) {
        endFade();
      } else {
        finish.uniforms.uMix.value = 1 - easeOut(clamp01(k));
      }
    }
    composer.render();
    drawnOnce = true;
  };

  /** Draws one frame for a picture: no cross-fade in it */
  const drawStill = () => {
    const mix = finish.uniforms.uMix.value;
    finish.uniforms.uMix.value = 0;
    composer.render();
    finish.uniforms.uMix.value = mix;
  };

  /** The most pixels per CSS pixel for what's on the stage (a sky island's tier may draw fewer) */
  const ratioCap = () =>
    Math.min(
      window.devicePixelRatio || 1,
      current?.island ? tier.pixelRatio : MAX_PIXEL_RATIO,
    );
  const setShadowSize = (size: number) => {
    if (sun.shadow.mapSize.x === size) return;
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  };

  const resize = () => {
    pixelRatio = ratioCap();
    setSize(
      Math.max(1, canvas.clientWidth),
      Math.max(1, canvas.clientHeight),
      pixelRatio,
    );
    applyTurn();
  };

  const tick = (time: number) => {
    clock = time;
    const island = current?.island;
    if (island) {
      // The cloud sea turns slowly, and the view drifts while at an angle
      if (island.clouds) island.clouds.rotation.y = motion ? time * 0.006 : 0;
      if (motion && turn < 0.999) applyTurn();
    }
    if (motion) {
      current?.onFrame?.(time);
    }
    for (const effect of effects()) {
      effect.update(time);
    }
  };

  /** Puts `content` on the stage in place of the current scene, keeping the turn. */
  const swapTo = (content: Content) => {
    if (current === content) return;
    beginFade(SWAP_FADE_MS);
    if (current) {
      scene.remove(current.group);
    }
    current = content;
    scene.add(content.group);
    const hero = content.definition.hero;
    const island = content.island;
    wall.visible = !island;
    floor.visible = !island;
    backdropPass.scene = island ? skyScene : studio;
    backdropPass.camera = island ? camera : studioCamera;
    scene.fog = island ? islandFog : null;
    bloom.compositeMaterial.uniforms.bloomFactors.value = island
      ? softBloom
      : tightBloom;
    setShadowSize(island ? tier.shadow : 2048);
    if (ratioCap() !== pixelRatio) {
      pixelRatio = ratioCap();
      setSize(viewport.width, viewport.height, pixelRatio);
    }
    if (island) {
      ao.updateGtaoMaterial({
        radius: 0.9,
        distanceExponent: 1.4,
        thickness: 1.2,
        scale: 1.1,
        samples: 16,
      });
    } else if (hero?.ao) {
      ao.updateGtaoMaterial({
        radius: hero.ao.radius,
        distanceExponent: 1.6,
        thickness: 1.2,
        scale: 1,
        samples: 12,
      });
    }
    // A sky island's shadows reach its rocks and balloons and the clouds below
    const shadowHalf = island
      ? island.span * ISLAND_SETTINGS[island.setting].shadow
      : content.reach * 1.05;
    Object.assign(sun.shadow.camera, {
      left: -shadowHalf,
      right: shadowHalf,
      top: shadowHalf,
      bottom: -shadowHalf,
      near: 1,
      far: island ? island.span * 8 : 260,
    });
    sun.shadow.camera.updateProjectionMatrix();
    // The floor just under the tile, wide enough to fade out before its edge
    floor.position.y = content.floorY - 0.02;
    floor.scale.setScalar(content.faceRadius * 8);
    floorUniforms.uHalf.value = content.faceRadius;
    choosePreset();
    applyPreset();
    applyBackdrop();
    if (island) applyIslandLook();
    content.applyOptions?.({
      backdrop: options.backdrop,
      colour: options.colour,
      light: options.light,
    });
    setSky(options.sky);
    scaleEffects(viewport.height * pixelRatio);
    applyTurn();
    evict();
  };

  /** Keeps the cache to CACHE_SIZE scenes, the one on screen always among them. */
  const evict = () => {
    while (cache.size > CACHE_SIZE) {
      const oldest = [...cache.values()].find((entry) => entry !== current);
      if (!oldest) break;
      cache.delete(oldest.key);
      disposeObject(oldest.group);
    }
  };

  const touch = (content: Content) => {
    // Most recently used last
    cache.delete(content.key);
    cache.set(content.key, content);
  };

  /** Shader programs for `content` compiled ahead, so its first frame doesn't stall */
  const compile = async (content: Content) => {
    try {
      await renderer.compileAsync(content.group, camera, scene);
    } catch {
      // Compiled on first draw instead
    }
  };

  const runPrebuilds = async () => {
    if (prebuilding) return;
    prebuilding = true;
    while (prebuilds.length > 0 && !disposed) {
      await whenIdle();
      if (disposed || building > 0) {
        continue;
      }
      const next = prebuilds.shift();
      if (!next) break;
      const key = contentKey(next, motion);
      if (cache.has(key)) continue;
      const content = buildContent(next, motion, quality);
      cache.set(key, content);
      await compile(content);
      evict();
    }
    prebuilding = false;
  };

  applyPreset();
  applyBackdrop();
  {
    const first = buildContent(
      { choice: firstChoice, link, scene: definition },
      motion,
      quality,
    );
    cache.set(first.key, first);
    swapTo(first);
  }
  resize();

  return {
    get animated() {
      return (
        fade !== null ||
        building > 0 ||
        (motion && (effects().length > 0 || current?.onFrame !== undefined))
      );
    },
    get blockCount() {
      return current?.blocks ?? 0;
    },
    get busy() {
      return fade !== null || building > 0;
    },
    get calm() {
      return calm();
    },
    get turnSeconds() {
      return (
        current?.definition.island?.turnSeconds ??
        current?.definition.hero?.turnSeconds
      );
    },
    snapshot(width, height, time = 0, at?: number) {
      const previous = { ...viewport };
      const previousFrame = frame;
      const previousFaced = facedFrame;
      const previousTurn = turn;
      frame = null;
      facedFrame = null;
      if (at !== undefined) {
        turn = clamp01(at);
      }
      setSize(width, height, 1);
      applyTurn();
      tick(time);
      drawStill();
      const url = canvas.toDataURL("image/png");
      frame = previousFrame;
      facedFrame = previousFaced;
      turn = previousTurn;
      setSize(previous.width, previous.height, pixelRatio);
      applyTurn();
      draw();
      return url;
    },
    codePixels(width) {
      if (!current) return null;
      const content = current;
      const crop = Math.max(1, Math.round(width));
      // Facing you the view spans the tile's face; the code and its quiet
      // zone (the light floor inside the frame) are the middle of it
      const codeHalf = content.size / 2 + content.quiet;
      const total = Math.ceil((crop * content.faceRadius) / codeHalf);
      const previous = { ...viewport };
      const previousFrame = frame;
      const previousFaced = facedFrame;
      const previousTurn = turn;
      frame = null;
      facedFrame = null;
      turn = 1;
      setSize(total, total, 1);
      applyTurn();
      drawStill();
      const out = document.createElement("canvas");
      out.width = crop;
      out.height = crop;
      const context = out.getContext("2d", { willReadFrequently: true });
      const span = (total * codeHalf) / content.faceRadius;
      const offset = (total - span) / 2;
      context?.drawImage(canvas, offset, offset, span, span, 0, 0, crop, crop);
      const image = context?.getImageData(0, 0, crop, crop);
      frame = previousFrame;
      facedFrame = previousFaced;
      turn = previousTurn;
      setSize(previous.width, previous.height, pixelRatio);
      applyTurn();
      draw();
      if (!image) return null;
      return {
        data: image.data,
        drawn: {
          colour: options.colour,
          frame: content.frame,
          light: options.light,
          link: content.link,
          scene: content.definition.key ?? content.definition.id,
        },
        width: crop,
        height: crop,
        modules: content.size,
        quiet: content.quiet,
      };
    },
    setOptions(next) {
      const changed =
        next.colour !== options.colour ||
        next.light !== options.light ||
        next.sky !== options.sky ||
        next.backdrop !== options.backdrop;
      if (!changed) return;
      beginFade(OPTION_FADE_MS);
      options = { ...next };
      choosePreset();
      applyPreset();
      applyBackdrop();
      if (current?.island) applyIslandLook();
      current?.applyOptions?.({
        backdrop: options.backdrop,
        colour: options.colour,
        light: options.light,
      });
      setSky(options.sky);
      scaleEffects(viewport.height * pixelRatio);
      applyTurn();
    },
    async show(next) {
      wanted += 1;
      const id = wanted;
      const key = contentKey(next, motion);
      const cached = cache.get(key);
      if (cached) {
        touch(cached);
        swapTo(cached);
        return true;
      }
      building += 1;
      try {
        // The old scene stays on screen; the new one builds when the page is idle
        await whenIdle();
        if (disposed || id !== wanted) return false;
        const content = buildContent(next, motion, quality);
        cache.set(key, content);
        await compile(content);
        if (disposed) return false;
        if (id !== wanted) {
          evict();
          return false;
        }
        swapTo(content);
        return true;
      } finally {
        building -= 1;
      }
    },
    prebuild(next) {
      prebuilds.push(next);
      runPrebuilds();
    },
    info() {
      return {
        cached: cache.size,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? 0,
      };
    },
    setFrame(next, faced) {
      const usable = (rect?: FrameRect | null) =>
        rect && rect.width > 0 && rect.height > 0 ? rect : null;
      frame = usable(next);
      facedFrame = usable(faced);
      setSize(viewport.width, viewport.height, pixelRatio);
      applyTurn();
    },
    setTurn(next) {
      turn = clamp01(next);
      if (fade && turn > 0.001 && turn < 0.999) {
        endFade();
      }
      applyTurn();
    },
    fixSize(width, height) {
      setSize(width, height, 1);
      applyTurn();
    },
    render(time) {
      tick(time);
      draw();
    },
    resize,
    dispose() {
      disposed = true;
      endFade();
      setSky("none");
      for (const content of cache.values()) {
        disposeObject(content.group);
      }
      cache.clear();
      current = null;
      disposeObject(studio);
      disposeObject(skyScene);
      disposeObject(floor);
      scene.environment?.dispose();
      pmrem.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}

function boxCorners(box: THREE.Box3): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        points.push(new THREE.Vector3(x, y, z));
      }
    }
  }
  return points;
}

/**
 * The angled view's aim and reach: the point it looks at (the middle of
 * what it must show) and, for a frame's aspect, the half-height at that
 * point that keeps every frame point in view with a small margin.
 */
/** The angled view's yaw: turned 180 degrees for a scene seen from its far side. */
const angledYaw = (definition: SceneDefinition) =>
  definition.angled.yaw - (definition.hero?.back ? 180 : 0);

function angledFit(definition: SceneDefinition, points: THREE.Vector3[]) {
  const { fov, pitch } = definition.angled;
  const yaw = angledYaw(definition);
  const rotation = new THREE.Euler(-pitch * DEG, yaw * DEG, 0, "YXZ");
  const inverse = new THREE.Quaternion().setFromEuler(rotation).invert();
  const local = points.map((p) => p.clone().applyQuaternion(inverse));
  const tanV = Math.tan((fov / 2) * DEG);
  // Aim at the middle of the points as seen along the view
  const xs = local.map((p) => p.x);
  const ys = local.map((p) => p.y);
  const zs = local.map((p) => p.z);
  const mid = new THREE.Vector3(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  );
  const target = mid
    .clone()
    .applyQuaternion(new THREE.Quaternion().setFromEuler(rotation));
  const centred = local.map((p) => p.clone().sub(mid));
  return {
    target,
    radius(aspect: number) {
      const tanH = tanV * aspect;
      let distance = 0;
      for (const p of centred) {
        distance = Math.max(
          distance,
          p.z + Math.abs(p.x) / tanH,
          p.z + Math.abs(p.y) / tanV,
        );
      }
      // The stage turns a distance back into a half-height at the target
      return distance * Math.min(tanV, tanH) * 1.04;
    },
  };
}

/** The light ground under an older scene (no base of its own). */
function createGround(color: number, half: number): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 10, half * 10),
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/**
 * The bed: a flat dark mask exactly on the dark modules, just above the
 * ground, under the parts, so seams between parts read dark from above.
 */
function createBed(
  dark: readonly (readonly boolean[])[],
  color: number,
): THREE.Mesh {
  const size = dark.length;
  const positions: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark[y][x]) {
        continue;
      }
      const x0 = x - size / 2;
      const z0 = y - size / 2;
      const x1 = x0 + 1;
      const z1 = z0 + 1;
      positions.push(x0, 0, z0, x0, 0, z1, x1, 0, z1);
      positions.push(x0, 0, z0, x1, 0, z1, x1, 0, z0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  const bed = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  bed.position.y = 0.004;
  bed.receiveShadow = true;
  return bed;
}

/**
 * The sea of clouds under a sky island: puffy clusters of round puffs,
 * flat-bottomed and round on top, near and far, one instanced mesh. Seeded
 * from the island's size, so the same code always gets the same sky.
 */
function createCloudSea(
  span: number,
  tier: { clouds: number; detail: number },
): THREE.InstancedMesh {
  const rand = createRandom(seedFrom(`clouds:${span}`));
  const range = (a: number, b: number) => a + (b - a) * rand();
  const grow = Math.sqrt(span / 37);
  const seaY = -span * 1.05;
  const puffs: [number, number, number, number][] = [];
  const cloud = (x: number, y: number, z: number, size: number) => {
    const n = 5 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * size * 1.3;
      const r = size * range(0.45, 0.9) * (1 - d / (size * 2.2));
      puffs.push([
        x + Math.cos(a) * d,
        y + r * range(0.1, 0.45),
        z + Math.sin(a) * d,
        r,
      ]);
    }
  };
  const near = Math.round(300 * tier.clouds);
  const far = Math.round(40 * tier.clouds);
  for (let i = 0; i < near; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * span * 3.8;
    cloud(
      Math.cos(a) * rad,
      seaY + range(-1.5, 1.5) * grow,
      Math.sin(a) * rad,
      range(3, 7) * grow,
    );
  }
  for (let i = 0; i < far; i++) {
    const a = rand() * Math.PI * 2;
    const rad = range(span * 3.4, span * 5.5);
    cloud(
      Math.cos(a) * rad,
      seaY + range(2, 14) * grow,
      Math.sin(a) * rad,
      range(8, 16) * grow,
    );
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, tier.detail),
    new THREE.MeshStandardMaterial({ color: 0xff_ff_ff, roughness: 1 }),
    puffs.length,
  );
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  for (const [i, [x, y, z, r]] of puffs.entries()) {
    matrix.compose(
      at.set(x, y, z),
      turn,
      scale.set(r * 1.15, r * 0.82, r * 1.15),
    );
    mesh.setMatrixAt(i, matrix);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.offCode = true;
  return mesh;
}
