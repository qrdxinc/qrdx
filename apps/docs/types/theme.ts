import {
  anyFrameSchema,
  BG_RADIUS_MAX,
  bodyPatternSchema,
  cornerEyeDotPatternSchema,
  cornerEyePatternSchema,
  errorLevelSchema,
  eyeGradientSpanSchema,
  eyeShapesSchema,
  haloSchema,
  logoOptionsSchema,
  MODULE_SCALE_MAX,
  MODULE_SCALE_MIN,
  moduleFinishSchema,
  qrArtSchema,
  qrShapeSchema,
  shadowSchema,
} from "qrdx/types";
import { z } from "zod";
import {
  savedColorConfigSchema,
  savedEyeColorsSchema,
} from "@/lib/paint/saved-paint";
import { savedSilhouetteSchema } from "@/lib/qr-design/silhouette";

/**
 * QR Code Style Configuration Schema
 */
export const themeStylePropsSchema = z.object({
  size: z
    .number()
    .positive()
    .optional()
    .describe("Size of the QR code in pixels"),
  bgColor: savedColorConfigSchema
    .optional()
    .describe(
      "Background color of the QR code - supports solid colors, gradients and image fills (a data:image URL, never a link)",
    ),
  fgColor: savedColorConfigSchema
    .optional()
    .describe(
      "Foreground (main) color of the QR code - supports solid colors, gradients and image fills (a data:image URL, never a link)",
    ),
  eyeColor: savedColorConfigSchema
    .optional()
    .describe(
      "Color of the corner eye patterns - supports solid colors, gradients and image fills (a data:image URL, never a link)",
    ),
  dotColor: savedColorConfigSchema
    .optional()
    .describe(
      "Color of the corner eye dots - supports solid colors, gradients and image fills (a data:image URL, never a link)",
    ),
  bodyPattern: bodyPatternSchema
    .optional()
    .describe("Pattern style for the QR code body"),
  cornerEyePattern: cornerEyePatternSchema
    .optional()
    .describe("Pattern style for the corner eyes"),
  cornerEyeDotPattern: cornerEyeDotPatternSchema
    .optional()
    .describe("Pattern style for the corner eye dots"),
  level: errorLevelSchema
    .optional()
    .describe("Error correction level (L, M, Q, H)"),
  margin: z
    .number()
    .min(0)
    .optional()
    .describe("Margin (quiet zone) around the QR code, in modules"),
  frame: anyFrameSchema
    .optional()
    .describe(
      "Call-to-action frame around the QR code, e.g. a 'Scan me' banner (text up to 24 characters), or a custom frame drawn from a frame spec (style 'custom')",
    ),
  showLogo: z.boolean().optional().describe("Whether to show a logo in center"),
  customLogo: z
    .string()
    .optional()
    .describe("Custom logo image URL or data URI"),
  art: qrArtSchema
    .optional()
    .describe("Logo QR or Image QR (halftone) art built from an image"),
  eyeColors: savedEyeColorsSchema
    .optional()
    .describe(
      "Per-eye colors (topLeft, topRight, bottomLeft), each with an outer frame and inner dot color that override eyeColor and dotColor",
    ),
  moduleScale: z
    .number()
    .min(MODULE_SCALE_MIN)
    .max(MODULE_SCALE_MAX)
    .optional()
    .describe("Size of each data module, 0.5 to 1 (default 1)"),
  autoLevel: z
    .boolean()
    .optional()
    .describe(
      "Raise error correction to H when the logo covers more than 7% of the code",
    ),
  shape: qrShapeSchema
    .optional()
    .describe(
      "Outline of the code: square (default), circle or heart, which put the code in a disc or a heart of decorative dots",
    ),
  silhouette: savedSilhouetteSchema
    .optional()
    .describe(
      "A shape of your own the code is filled into (instead of shape): a grid of cells traced from a picture in the editor, never the picture. Grids the code doesn't fit in are refused",
    ),
  logoOptions: logoOptionsSchema
    .optional()
    .describe(
      "Logo size (share of the code width), clear space in modules and position (0 to 1 across the code)",
    ),
  eyeShapes: eyeShapesSchema
    .optional()
    .describe(
      "Per-eye shapes (topLeft, topRight, bottomLeft), each with an outer frame and inner center shape that override cornerEyePattern and cornerEyeDotPattern",
    ),
  eyeGradient: eyeGradientSpanSchema
    .optional()
    .describe(
      "Where the eyes' gradients run: corner (each eye on its own, the default) or code (across the whole code, so eyes continue the dots' gradient)",
    ),
  bgRadius: z
    .number()
    .min(0)
    .max(BG_RADIUS_MAX)
    .optional()
    .describe(
      "Corner radius of the background as a share of the code's width, 0 to 0.5; the engine caps it so the quiet zone keeps the code's corners",
    ),
  backdrop: z
    .string()
    .optional()
    .describe(
      "Solid color outside the rounded background (see-through by default)",
    ),
  halo: haloSchema
    .optional()
    .describe(
      "A light rim around the dark modules and eyes: { color, width } with width in modules, 0.1 to 0.5. Drawn on an opaque background at least as light as #d1d5db; any color is taken, and one darker than #d1d5db or lighter than the background is drawn in the closest color between the two so the code stays scannable",
    ),
  shadow: shadowSchema
    .optional()
    .describe(
      "A copy of the dark modules and eyes under them: { color, opacity 0.1 to 1, dx and dy from -0.3 to 0.3 modules }. Up to opacity 0.4 it is drawn as picked; above it the copy is a second ink, drawn as opaque as its lightness allows so the code still scans",
    ),
  finish: moduleFinishSchema
    .optional()
    .describe(
      "How each dark module is surfaced: flat (default), gloss, clay, keycap, studs or blocks, drawn in shades of the dots' color",
    ),
});

export type ThemeStyles = z.infer<typeof themeStylePropsSchema>;

export interface ThemeEditorPreviewProps {
  styles: ThemeStyles;
}

/** Shelf a built-in theme sits on in the theme gallery. */
export type ThemeCategory =
  | "essentials"
  | "brand"
  | "pastel"
  | "bold"
  | "dark"
  | "gradient"
  | "elegant"
  | "playful"
  | "industry"
  | "seasonal";

export type ThemePreset = {
  source?: "SAVED" | "BUILT_IN";
  createdAt?: string;
  label?: string;
  styles: ThemeStyles;
  /** Built-in themes only: gallery shelf */
  category?: ThemeCategory;
  /** Built-in themes only: extra search words */
  tags?: string[];
};

// Type alias for backward compatibility
export type QRPreset = ThemePreset;
export type QRStyle = ThemeStyles;

// The saved-theme row type (`Theme`) and the editor's props stay in the main
// app, which has the database: the docs site only needs the style shapes.

/**
 * Download Format Options
 */
export const downloadFormatSchema = z.enum([
  "png",
  "jpg",
  "webp",
  "svg",
  "pdf",
  "eps",
]);
export type DownloadFormat = z.infer<typeof downloadFormatSchema>;

/**
 * Download Size Preset
 */
export const downloadSizePresetSchema = z.enum([
  "small",
  "medium",
  "large",
  "xlarge",
  "2xl",
  "3xl",
  "custom",
]);
export type DownloadSizePreset = z.infer<typeof downloadSizePresetSchema>;

/**
 * Download Size Options
 */
export const downloadSizeSchema = z.object({
  width: z.number().min(50).max(5000),
  height: z.number().min(50).max(5000),
});

export type DownloadSize = z.infer<typeof downloadSizeSchema>;

/**
 * Download Options for UI
 */
export const downloadOptionsSchema = z.object({
  format: downloadFormatSchema,
  sizePreset: downloadSizePresetSchema,
  width: z.number(),
  height: z.number(),
  filename: z.string().optional(),
  multiplier: z.number().default(1), // new Field
  transparent: z.boolean().default(false), // new Field
});

export type DownloadOptions = z.infer<typeof downloadOptionsSchema>;
