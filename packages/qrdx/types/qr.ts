import type * as CSS from "csstype";
import { z } from "zod";
import { type QRArt, qrArtSchema } from "./art";
import { type ColorConfig, colorConfigSchema } from "./color";
import {
  BG_RADIUS_MAX,
  EYE_GRADIENT_SPANS,
  type EYE_POSITIONS,
  HALO_WIDTH_MAX,
  HALO_WIDTH_MIN,
  LOGO_PADDING_MAX,
  LOGO_SHAPES,
  LOGO_SIZE_MAX,
  LOGO_SIZE_MIN,
  MODULE_SCALE_MAX,
  MODULE_SCALE_MIN,
  QR_SHAPES,
  QR_SILHOUETTE_MAX_CELLS,
  QR_SILHOUETTE_MIN_CELLS,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_MIN,
} from "./constants";
import {
  type CornerEyeDotPattern,
  cornerEyeDotPatternSchema,
} from "./corner-dot";
import { type CornerEyePattern, cornerEyePatternSchema } from "./corner-eye";
import { type AnyQRFrame, anyFrameSchema } from "./frame-spec";
import { type BodyPattern, bodyPatternSchema } from "./image-pattern";
import { type ModuleFinish, moduleFinishSchema } from "./module-finish";
import type { TemplateDefinition } from "./template";

export {
  AUTO_LEVEL_LOGO_COVERAGE,
  BG_RADIUS_MAX,
  BG_RADIUS_QUIET_RATIO,
  EYE_GRADIENT_SPANS,
  EYE_POSITIONS,
  HALO_COLOR_DEFAULT,
  HALO_WIDTH_DEFAULT,
  HALO_WIDTH_MAX,
  HALO_WIDTH_MIN,
  LOGO_PADDING_MAX,
  LOGO_SHAPES,
  LOGO_SIZE_DEFAULT,
  LOGO_SIZE_MAX,
  LOGO_SIZE_MIN,
  MODULE_SCALE_MAX,
  MODULE_SCALE_MIN,
  QR_CIRCLE_QUIET_MIN,
  QR_SHAPES,
  QR_SILHOUETTE_MAX_CELLS,
  QR_SILHOUETTE_MIN_CELLS,
  QR_SILHOUETTE_MIN_SHARE,
  SHADOW_COLOR_DEFAULT,
  SHADOW_OFFSET_DEFAULT,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_DEFAULT,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_MIN,
} from "./constants";

export const logoShapeSchema = z.enum(LOGO_SHAPES);
export type LogoShape = z.infer<typeof logoShapeSchema>;

// Zod schemas
export const imageSettingsSchema = z.object({
  src: z.string(),
  height: z.number(),
  width: z.number(),
  excavate: z.boolean(),
  x: z.number().optional(),
  y: z.number().optional(),
  /**
   * Extra clear space around the logo when `excavate` is on, in the same
   * pixels as `width` and `height` (default 0).
   */
  padding: z.number().min(0).optional(),
  /** Crop the logo to this shape (default "square": no crop). */
  shape: logoShapeSchema.optional(),
  /**
   * Solid color of a plate behind the logo, in the logo's shape. The plate
   * fills the logo box and the logo is drawn inset inside it.
   */
  plate: z.string().optional(),
});

/**
 * Logo layout for `getQRData` and `<QRCode>`, in units that don't depend on
 * the render size: `size` is a share of the code's width, `padding` is clear
 * space in modules, `x` and `y` place the logo's center across the code
 * (0 to 1, 0.5 is the middle; the logo always stays inside the code).
 * `shape` crops it and `plate` draws a solid plate behind it.
 */
export const logoOptionsSchema = z.object({
  size: z.number().min(LOGO_SIZE_MIN).max(LOGO_SIZE_MAX).optional(),
  padding: z.number().min(0).max(LOGO_PADDING_MAX).optional(),
  x: z.number().min(0).max(1).optional(),
  y: z.number().min(0).max(1).optional(),
  shape: logoShapeSchema.optional(),
  plate: z.string().optional(),
});
export type LogoOptions = z.infer<typeof logoOptionsSchema>;

export const errorLevelSchema = z.enum(["L", "M", "Q", "H"]);

export const qrShapeSchema = z.enum(QR_SHAPES);
export type QRShape = z.infer<typeof qrShapeSchema>;
/**
 * An outline of your own for `shape`: a small grid sampled from a picture's
 * alpha or darkness (`createQRSilhouette`, `loadQRSilhouette`), never the
 * picture itself. The symbol sits in the middle of the silhouette's largest
 * square and the rest of it fills with decorative modules, like a circle
 * code. `getQRSilhouetteFit` says whether one is roomy enough; one that
 * isn't draws as a square code.
 */
export const qrSilhouetteSchema = z
  .object({
    type: z.literal("silhouette"),
    width: z
      .number()
      .int()
      .min(QR_SILHOUETTE_MIN_CELLS)
      .max(QR_SILHOUETTE_MAX_CELLS),
    height: z
      .number()
      .int()
      .min(QR_SILHOUETTE_MIN_CELLS)
      .max(QR_SILHOUETTE_MAX_CELLS),
    cells: z
      .string()
      .max(QR_SILHOUETTE_MAX_CELLS * QR_SILHOUETTE_MAX_CELLS)
      .regex(/^[01]*$/)
      .describe(
        'Row by row, "1" inside the shape and "0" outside: width × height characters'
      ),
  })
  .refine(
    (silhouette) =>
      silhouette.cells.length === silhouette.width * silhouette.height,
    {
      message: "Silhouette cells do not match its width and height",
    }
  );
export type QRSilhouette = z.infer<typeof qrSilhouetteSchema>;

/** What `shape` takes: a named outline or a silhouette. */
export const qrCodeShapeSchema = z.union([qrShapeSchema, qrSilhouetteSchema]);
export type QRCodeShape = QRShape | QRSilhouette;

export type EyePosition = (typeof EYE_POSITIONS)[number];

/** Colors of one eye: `outer` is the frame, `inner` the dot in it. */
export const eyeColorOverrideSchema = z.object({
  outer: colorConfigSchema.optional(),
  inner: colorConfigSchema.optional(),
});

/** Per-eye overrides of `eyeColor` (outer) and `dotColor` (inner). */
export const eyeColorsSchema = z.object({
  topLeft: eyeColorOverrideSchema.optional(),
  topRight: eyeColorOverrideSchema.optional(),
  bottomLeft: eyeColorOverrideSchema.optional(),
});

/** Shapes of one eye: `outer` is the frame, `inner` the centre. */
export const eyeShapeOverrideSchema = z.object({
  outer: cornerEyePatternSchema.optional(),
  inner: cornerEyeDotPatternSchema.optional(),
});

/** Per-eye overrides of `cornerEyePattern` (outer) and `cornerEyeDotPattern` (inner). */
export const eyeShapesSchema = z.object({
  topLeft: eyeShapeOverrideSchema.optional(),
  topRight: eyeShapeOverrideSchema.optional(),
  bottomLeft: eyeShapeOverrideSchema.optional(),
});

/** Where an eye's gradient runs: around its own corner, or across the code. */
export const eyeGradientSpanSchema = z.enum(EYE_GRADIENT_SPANS);

/**
 * A light rim around every dark module and eye. `width` is in modules
 * (HALO_WIDTH_MIN to HALO_WIDTH_MAX, default HALO_WIDTH_DEFAULT); `color`
 * is a solid color (default HALO_COLOR_DEFAULT, #e5e7eb), drawn opaque
 * (its alpha is dropped). Drawn only on an opaque background at least as
 * light as HALO_LIGHT_MIN (getHaloRisk says why not otherwise). Any color
 * is taken: one decoders read darker than HALO_LIGHT_MIN or lighter than
 * the background is drawn in the closest color between the two
 * (fitHaloColor).
 */
export const haloSchema = z.object({
  color: z.string().optional(),
  width: z.number().min(HALO_WIDTH_MIN).max(HALO_WIDTH_MAX).optional(),
});

/**
 * A copy of the dark modules and eyes under them, shifted by `dx` and
 * `dy` modules (−SHADOW_OFFSET_MAX to SHADOW_OFFSET_MAX, default
 * SHADOW_OFFSET_DEFAULT each), in a solid `color` (default black) at
 * `opacity` (SHADOW_OPACITY_MIN to SHADOW_OPACITY_MAX): see-through up to
 * SHADOW_OPACITY_PLAIN, drawn as picked; above it a second ink, as a
 * two-color print laid out of register, drawn as opaque as the ink's
 * lightness allows so the code still scans (getShadowRisk says how far
 * it was moved).
 */
export const shadowSchema = z.object({
  color: z.string().optional(),
  opacity: z
    .number()
    .min(SHADOW_OPACITY_MIN)
    .max(SHADOW_OPACITY_MAX)
    .optional(),
  dx: z.number().min(-SHADOW_OFFSET_MAX).max(SHADOW_OFFSET_MAX).optional(),
  dy: z.number().min(-SHADOW_OFFSET_MAX).max(SHADOW_OFFSET_MAX).optional(),
});

export const qrPropsSchema = z.object({
  value: z.string(),
  size: z.number().optional(),
  level: errorLevelSchema.optional(),
  bgColor: colorConfigSchema.optional(),
  fgColor: colorConfigSchema.optional(),
  eyeColor: colorConfigSchema.optional(),
  dotColor: colorConfigSchema.optional(),
  bodyPattern: bodyPatternSchema.optional(),
  cornerEyePattern: cornerEyePatternSchema.optional(),
  cornerEyeDotPattern: cornerEyeDotPatternSchema.optional(),
  margin: z.number().optional(),
  imageSettings: imageSettingsSchema.optional(),
  isOGContext: z.boolean().optional(),
  customProps: z.record(z.string(), z.any()).optional(),
  frame: anyFrameSchema.optional(),
  art: qrArtSchema.optional(),
  eyeColors: eyeColorsSchema.optional(),
  moduleScale: z
    .number()
    .min(MODULE_SCALE_MIN)
    .max(MODULE_SCALE_MAX)
    .optional(),
  autoLevel: z.boolean().optional(),
  exactLevel: z.boolean().optional(),
  shape: qrCodeShapeSchema.optional(),
  eyeShapes: eyeShapesSchema.optional(),
  eyeGradient: eyeGradientSpanSchema.optional(),
  bgRadius: z.number().min(0).max(BG_RADIUS_MAX).optional(),
  backdrop: z.string().optional(),
  halo: haloSchema.optional(),
  shadow: shadowSchema.optional(),
  finish: moduleFinishSchema.optional(),
});

// Inferred types
export type ImageSettings = z.infer<typeof imageSettingsSchema>;
export type ErrorLevel = z.infer<typeof errorLevelSchema>;
export type EyeColorOverride = z.infer<typeof eyeColorOverrideSchema>;
export type EyeColors = z.infer<typeof eyeColorsSchema>;
export type EyeShapeOverride = z.infer<typeof eyeShapeOverrideSchema>;
export type EyeShapes = z.infer<typeof eyeShapesSchema>;
export type EyeGradientSpan = z.infer<typeof eyeGradientSpanSchema>;
export type QRHalo = z.infer<typeof haloSchema>;
export type QRShadow = z.infer<typeof shadowSchema>;

export interface QRProps {
  value: string;
  size?: number;
  level?: ErrorLevel;
  bgColor?: ColorConfig;
  fgColor?: ColorConfig;
  eyeColor?: ColorConfig;
  dotColor?: ColorConfig;
  bodyPattern?: BodyPattern;
  cornerEyePattern?: CornerEyePattern;
  cornerEyeDotPattern?: CornerEyeDotPattern;
  margin?: number;
  style?: QRStyle;
  imageSettings?: ImageSettings;
  isOGContext?: boolean;
  // Artwork you draw in code around the code: the template's wrapper gets
  // the drawn code and returns the whole picture (see types/template.ts)
  customTemplate?: TemplateDefinition<any>;
  // Props for the template's wrapper, spread after fgColor and bgColor
  // (each template defines its own)
  customProps?: Record<string, any>;
  // Frame around the code: a built-in style, or { style: "custom", spec }
  // (see types/frame-spec.ts); the rendered output grows to fit it
  frame?: AnyQRFrame;
  // Blend a logo or photo into the modules (vector, no AI); see types/art.ts
  art?: QRArt;
  // Per-eye colors; each overrides eyeColor (outer) / dotColor (inner)
  eyeColors?: EyeColors;
  // Size of each data module, 0.5 to 1 (default 1). Connected styles get
  // thinner lines instead. Alignment patterns stay full size.
  moduleScale?: number;
  // Raise error correction to H when the logo covers more than 7% of the
  // code (off by default, so existing output never changes)
  autoLevel?: boolean;
  // Encode at exactly the level the code is drawn at. By default the encoder
  // raises it to Q or H when the data still fits the same version (more
  // error correction for free); a Swiss QR-bill must be M, so it sets this.
  // Off by default, so existing output never changes.
  exactLevel?: boolean;
  // Outline: "circle" or "heart" puts the symbol in a disc or a heart of
  // decorative modules (see QR_SHAPES); a QRSilhouette fills an outline of
  // your own. Ignored with a template.
  shape?: QRCodeShape;
  // Per-eye shapes; each overrides cornerEyePattern (outer) /
  // cornerEyeDotPattern (inner) on that eye only
  eyeShapes?: EyeShapes;
  // Where the eyes' gradients run: "corner" (default) sweeps each eye on its
  // own; "code" lays them over the whole code like the dots' gradient, so
  // eyes that share the dots' gradient continue it
  eyeGradient?: EyeGradientSpan;
  // Corner radius of the background, as a share of the code's width (0 to
  // BG_RADIUS_MAX; 0.5 is a disc). Capped so the symbol keeps its quiet
  // zone (BG_RADIUS_QUIET_RATIO × margin modules). Square codes only: a
  // shaped code (circle, heart, silhouette) has its own outline.
  bgRadius?: number;
  // Solid color outside the rounded background (see-through by default);
  // drawn only when bgRadius rounds a corner
  backdrop?: string;
  // A light rim around the dark modules and eyes, on a light opaque
  // background (see QRHalo). A look, not a quiet zone.
  halo?: QRHalo;
  // A see-through copy of the dark modules and eyes under them, shifted a
  // fraction of a module (see QRShadow)
  shadow?: QRShadow;
  // How each dark module is surfaced: "flat" (default), "gloss", "clay",
  // "keycap", "studs" or "blocks" (see MODULE_FINISHES). Drawn in shades of
  // the module colour on top of any body pattern; an image fill stays flat.
  finish?: ModuleFinish;
  // For editors drawing a live preview: marks each frame label <text> with
  // data-qrdx-frame-label (its FrameLabel.field). Off by default, and every
  // export (getQRAsSVGDataUri and the PNG, JPG, PDF and EPS built on it)
  // drops it, so downloads never carry the marker.
  frameLabelMarkers?: boolean;
  // For editors drawing a live preview: marks the drawn parts with
  // data-qrdx-part ("eye-outer" and "eye-centre", each with data-qrdx-eye,
  // "body", "logo", "background"; see QR_PART_ATTRIBUTE). Off by default,
  // and every export drops it, like frameLabelMarkers.
  partMarkers?: boolean;
}

/**
 * Inline styles for the root element, as a style object (`{ maxWidth: 200 }`):
 * the same type as React's `CSSProperties`, without needing React.
 */
export type QRStyle = CSS.Properties<string | number>;

/**
 * Attributes for the root `<svg>`, with React's names (`className`, `style`,
 * `aria-label`, `data-*`…). Event handlers and functions are left out of
 * markup, as React leaves them out.
 */
export interface QRSVGAttributes {
  [attribute: string]: any;
}

/** What the core draws (`createQRCodeTree`, `toSVGString`): `QRProps` plus root attributes. */
export type QRSVGOptions = QRProps & QRSVGAttributes;
