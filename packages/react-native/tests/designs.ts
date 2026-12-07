// One design per style the engine draws, by category, for the coverage and
// snapshot tests. Pattern, finish and frame names come from the engine's
// own lists, so a new style is covered as soon as the engine has it.
import {
  BODY_PATTERN,
  BUILT_IN_FRAMES,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  createQRArtImage,
  createQRSilhouette,
  LOGO_SHAPES,
  MODULE_FINISHES,
  OFFICIAL_FRAMES,
  PALETTE_MODES,
  PALETTE_PRESETS,
  QR_ART_MODES,
  QR_ART_VARIANTS,
  type QRCodeProps,
} from "qrdx/core";

/** A 1×1 PNG, for logos and image fills. */
export const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const pixels = (
  width: number,
  height: number,
  paint: (x: number, y: number) => [number, number, number, number]
) => {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set(paint(x, y), (y * width + x) * 4);
    }
  }
  return { width, height, data };
};

const artImage = createQRArtImage(
  pixels(64, 64, (x, y) => [x * 4, y * 4, 128, 255])
);
const disc = createQRSilhouette(
  pixels(64, 64, (x, y) =>
    (x - 32) ** 2 + (y - 32) ** 2 < 900 ? [0, 0, 0, 255] : [0, 0, 0, 0]
  )
);

const stops = [
  { color: "#1d4ed8", offset: 0 },
  { color: "rgba(147, 51, 234, 0.8)", offset: 100 },
];

// zod's output types, so the defaulted fields are written out
const imagePaint = {
  type: "image",
  src: PNG_DATA_URL,
  scale: 1,
  position: "center",
  opacity: 1,
} as const;

export type Design = Omit<QRCodeProps, "value">;

/** Every style category, each a list of named designs. */
export const DESIGNS: Record<string, Record<string, Design>> = {
  default: { plain: {} },
  "dot patterns": Object.fromEntries(
    BODY_PATTERN.map((bodyPattern) => [bodyPattern, { bodyPattern }])
  ),
  "eye shapes": Object.fromEntries(
    CORNER_EYE_PATTERNS.map((cornerEyePattern) => [
      cornerEyePattern,
      { cornerEyePattern },
    ])
  ),
  "eye centres": Object.fromEntries(
    CORNER_EYE_DOT_PATTERNS.map((cornerEyeDotPattern) => [
      cornerEyeDotPattern,
      { cornerEyeDotPattern },
    ])
  ),
  colours: {
    solid: { fgColor: "#0f766e", bgColor: "#f0fdfa" },
    "solid with alpha": { fgColor: "#1d4ed880" },
    "dot and eye colours": { dotColor: "#be123c", eyeColor: "#1d4ed8" },
    "per-eye colours": {
      eyeColors: { topLeft: { outer: "#e11d48", inner: "#1d4ed8" } },
    },
  },
  gradients: {
    linear: { fgColor: { type: "linear", stops, angle: 45 } },
    radial: { fgColor: { type: "radial", stops } },
    angular: { fgColor: { type: "angular", stops, angle: 30 } },
    "eyes across the code": {
      fgColor: { type: "linear", stops, angle: 0 },
      eyeColor: { type: "linear", stops, angle: 0 },
      eyeGradient: "code",
    },
    background: {
      bgColor: {
        type: "radial",
        stops: [
          { color: "#ffffff", offset: 0 },
          { color: "#dbeafe", offset: 100 },
        ],
      },
    },
  },
  "image fills": {
    dots: { fgColor: { ...imagePaint, fit: "cover" } },
    "background tile": { bgColor: { ...imagePaint, fit: "tile" } },
  },
  palettes: Object.fromEntries(
    PALETTE_MODES.map((mode) => [
      mode,
      {
        fgColor: {
          type: "palette",
          colors: [...(PALETTE_PRESETS[1]?.colors ?? [])],
          mode,
        },
      },
    ])
  ),
  finishes: Object.fromEntries(
    MODULE_FINISHES.map((finish) => [finish, { finish }])
  ),
  shapes: {
    circle: { shape: "circle" },
    heart: { shape: "heart" },
    silhouette: { shape: disc },
  },
  looks: {
    halo: { halo: {} },
    shadow: { shadow: {} },
    "rounded background": { bgRadius: 0.2, backdrop: "#111827", margin: 4 },
    "module scale": { moduleScale: 0.7 },
    "per-eye shapes": {
      eyeShapes: { topRight: { outer: "leaf", inner: "heart" } },
    },
  },
  logos: {
    "data URL": {
      imageSettings: {
        src: PNG_DATA_URL,
        width: 30,
        height: 30,
        excavate: true,
      },
    },
    "http URL": {
      imageSettings: {
        src: "https://qrdx.dev/logo.png",
        width: 30,
        height: 30,
        excavate: true,
      },
    },
    ...Object.fromEntries(
      LOGO_SHAPES.map((shape) => [
        `logo prop, ${shape}`,
        {
          logo: PNG_DATA_URL,
          logoOptions: { size: 0.2, shape, padding: 0.1, plate: "#ffffff" },
        },
      ])
    ),
  },
  art: Object.fromEntries(
    QR_ART_MODES.flatMap((mode) =>
      QR_ART_VARIANTS[mode].map((variant) => [
        `${mode} ${variant}`,
        { art: { mode, variant, image: artImage } },
      ])
    )
  ),
  frames: Object.fromEntries(
    BUILT_IN_FRAMES.map(({ style }) => [
      style,
      { frame: { style, text: "Scan me" } },
    ])
  ),
  "official frames": Object.fromEntries(
    OFFICIAL_FRAMES.map(({ id, spec }) => [
      id,
      { frame: { style: "custom", spec } },
    ])
  ),
};
