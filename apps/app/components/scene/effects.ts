import * as THREE from "three";
import { createRandom } from "./random";

/**
 * Small moving touches drawn on the GPU (one draw call each; the CPU only
 * sets the time): falling snow and chimney smoke. Both fade out as the
 * scene faces you, so they never sit over the code.
 */
export interface Effect {
  object: THREE.Points;
  /** 0–1: how much of it shows (the stage fades it with the turn) */
  setOpacity: (opacity: number) => void;
  update: (time: number) => void;
}

function softDot(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.85)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * Gentle falling snow in a box `width` wide and `height` tall, centred on
 * the scene. Flakes drift a little sideways; `size` is a flake's width in
 * world units.
 */
export function createSnowfall({
  count,
  width,
  height,
  bottom = 0,
  size = 0.16,
}: {
  bottom?: number;
  count: number;
  height: number;
  size?: number;
  width: number;
}): Effect {
  const rand = createRandom(11);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = (rand() - 0.5) * width;
    seeds[i * 4 + 1] = rand() * height;
    seeds[i * 4 + 2] = (rand() - 0.5) * width;
    seeds[i * 4 + 3] = rand();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uHeight: { value: height },
      uBottom: { value: bottom },
      uSize: { value: size },
      uScale: { value: 1 },
      uMap: { value: softDot() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTime, uHeight, uBottom, uSize, uScale;
      varying float vFade;
      void main() {
        float speed = 0.35 + seed.w * 0.45;
        float y = mod(seed.y - uTime * speed, uHeight);
        vec3 p = vec3(
          seed.x + sin(uTime * 0.5 + seed.w * 40.0) * 0.35,
          uBottom + y,
          seed.z + cos(uTime * 0.37 + seed.w * 23.0) * 0.35
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // A size in world units, in pixels at this depth
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        gl_PointSize = uSize * (0.55 + seed.w * 0.6) * projectionMatrix[1][1] * perspective * uScale;
        // Fade in at the top and out at the bottom of the fall
        vFade = smoothstep(0.0, 0.08, y / uHeight) * (1.0 - smoothstep(0.85, 1.0, y / uHeight));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vFade * 0.9;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(1.0), a);
      }
    `,
  });
  const object = new THREE.Points(geometry, material);
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  return {
    object,
    setOpacity(opacity) {
      material.uniforms.uOpacity.value = opacity;
      object.visible = opacity > 0.01;
    },
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}

/**
 * Wisps of smoke rising from chimney tops: a few soft puffs per chimney
 * that rise, widen and fade on a loop.
 */
export function createSmoke(
  sources: readonly THREE.Vector3[],
  { puffs = 5, size = 0.55 } = {},
): Effect {
  const count = sources.length * puffs;
  const rand = createRandom(23);
  const base = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 2);
  for (let s = 0; s < sources.length; s++) {
    const phase = rand();
    for (let p = 0; p < puffs; p++) {
      const i = s * puffs + p;
      base[i * 3] = sources[s].x;
      base[i * 3 + 1] = sources[s].y;
      base[i * 3 + 2] = sources[s].z;
      seeds[i * 2] = (p / puffs + phase) % 1;
      seeds[i * 2 + 1] = rand();
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(base, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSize: { value: size },
      uScale: { value: 1 },
      uMap: { value: softDot() },
    },
    vertexShader: /* glsl */ `
      attribute vec2 seed;
      uniform float uTime, uSize, uScale;
      varying float vAge;
      void main() {
        float age = fract(seed.x + uTime * 0.11);
        vec3 p = position + vec3(
          sin(age * 3.0 + seed.y * 6.0) * 0.12 + age * 0.45,
          age * 1.5,
          age * 0.18
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        gl_PointSize = uSize * (0.35 + age * 1.1) * projectionMatrix[1][1] * perspective * uScale;
        vAge = age;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vAge;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a;
        a *= smoothstep(0.0, 0.15, vAge) * (1.0 - vAge) * 0.42 * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.96, 0.96, 0.97), a);
      }
    `,
  });
  const object = new THREE.Points(geometry, material);
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  return {
    object,
    setOpacity(opacity) {
      material.uniforms.uOpacity.value = opacity;
      object.visible = opacity > 0.01;
    },
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}

/** What can be in the air (components/scene/catalog.ts SKY_IDS, less "none"). */
const SKY_KINDS = {
  snow: {
    count: 520,
    size: 0.2,
    fall: [0.35, 0.8],
    sway: 0.35,
    colors: [0xff_ff_ff],
    shape: "dot",
    glow: false,
  },
  petals: {
    count: 240,
    size: 0.3,
    fall: [0.2, 0.45],
    sway: 0.7,
    colors: [0xf7_c6_d4, 0xfb_dd_e6, 0xf2_a9_c0],
    shape: "petal",
    glow: false,
  },
  leaves: {
    count: 200,
    size: 0.32,
    fall: [0.25, 0.5],
    sway: 0.8,
    colors: [0xd9_8a_3a, 0xc2_5a_2a, 0xe6_b4_4a, 0x8f_9a_3a],
    shape: "leaf",
    glow: false,
  },
  fireflies: {
    count: 110,
    size: 0.2,
    fall: [0, 0],
    sway: 0.9,
    colors: [0xf6_f2_8a, 0xe8_f6_9a],
    shape: "dot",
    glow: true,
  },
} as const;

export type SkyKind = keyof typeof SKY_KINDS;

function spriteFor(shape: "dot" | "petal" | "leaf"): THREE.CanvasTexture {
  if (shape === "dot") {
    return softDot();
  }
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#fff";
    context.beginPath();
    if (shape === "petal") {
      context.ellipse(32, 32, 13, 24, 0, 0, Math.PI * 2);
    } else {
      context.moveTo(32, 4);
      context.quadraticCurveTo(58, 30, 32, 60);
      context.quadraticCurveTo(6, 30, 32, 4);
    }
    context.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * Things in the air: snow, petals, leaves (they fall and tumble) or
 * fireflies (they wander and pulse), in a box `width` wide and `height`
 * tall. Sizes are world units.
 */
export function createSky(
  kind: SkyKind,
  {
    width,
    height,
    bottom = 0,
  }: { bottom?: number; height: number; width: number },
): Effect {
  const spec = SKY_KINDS[kind];
  const rand = createRandom(31);
  const seeds = new Float32Array(spec.count * 4);
  const colours = new Float32Array(spec.count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < spec.count; i++) {
    seeds[i * 4] = (rand() - 0.5) * width;
    seeds[i * 4 + 1] = rand() * height;
    seeds[i * 4 + 2] = (rand() - 0.5) * width;
    seeds[i * 4 + 3] = rand();
    colour.setHex(spec.colors[Math.floor(rand() * spec.colors.length)]);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(spec.count * 3), 3),
  );
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(colours, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: spec.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uHeight: { value: height },
      uBottom: { value: bottom },
      uSize: { value: spec.size },
      uScale: { value: 1 },
      uFall: { value: new THREE.Vector2(spec.fall[0], spec.fall[1]) },
      uSway: { value: spec.sway },
      uGlow: { value: spec.glow ? 1 : 0 },
      uMap: { value: spriteFor(spec.shape) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute vec3 tint;
      uniform float uTime, uHeight, uBottom, uSize, uScale, uSway, uGlow;
      uniform vec2 uFall;
      varying float vFade;
      varying float vSpin;
      varying float vBokeh;
      varying vec3 vTint;
      void main() {
        float speed = mix(uFall.x, uFall.y, seed.w);
        float y = mod(seed.y - uTime * speed, uHeight);
        float wander = uGlow * 0.6;
        vec3 p = vec3(
          seed.x + sin(uTime * 0.5 + seed.w * 40.0) * uSway + sin(uTime * 0.23 + seed.w * 9.0) * wander,
          uBottom + y + sin(uTime * 0.31 + seed.w * 17.0) * wander,
          seed.z + cos(uTime * 0.37 + seed.w * 23.0) * uSway
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        float pulse = uGlow > 0.5 ? 0.55 + 0.45 * sin(uTime * 2.1 + seed.w * 30.0) : 1.0;
        // One in seven is out of focus: a big, faint, soft disc (bokeh)
        vBokeh = step(0.86, fract(seed.w * 7.31));
        gl_PointSize = uSize * (0.6 + seed.w * 0.6) * mix(1.0, 4.2, vBokeh) * projectionMatrix[1][1] * perspective * uScale;
        vFade = smoothstep(0.0, 0.08, y / uHeight) * (1.0 - smoothstep(0.85, 1.0, y / uHeight)) * pulse;
        vSpin = uTime * (0.6 + seed.w) + seed.w * 6.28;
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity, uGlow;
      varying float vFade;
      varying float vSpin;
      varying float vBokeh;
      varying vec3 vTint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float s = sin(vSpin), k = cos(vSpin);
        vec2 r = vec2(k * c.x - s * c.y, s * c.x + k * c.y) + 0.5;
        float sharp = texture2D(uMap, r).a;
        // Bokeh: a soft disc with a slightly brighter rim, whatever the shape
        float d = length(c) * 2.0;
        float disc = (1.0 - smoothstep(0.62, 1.0, d)) * (0.7 + 0.3 * smoothstep(0.35, 0.85, d));
        float a = mix(sharp, disc * 0.28, vBokeh) * uOpacity * vFade * 0.9;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint * (1.0 + uGlow * 1.5), a);
      }
    `,
  });
  const object = new THREE.Points(geometry, material);
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  return {
    object,
    setOpacity(opacity) {
      material.uniforms.uOpacity.value = opacity;
      object.visible = opacity > 0.01;
    },
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}
