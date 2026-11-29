// Preset palettes for the palette paint (color.ts palettePaintSchema), the
// ones the editor offers as swatches and the CLI and docs name. Every
// color reads at 6:1 or more on white (PALETTE_PRESET_CONTRAST_MIN), well
// over the scan score's 4.5:1 line: a code mixing several colors leaves
// each one less margin under a decoder's local threshold than one color
// alone gets, and colors between 4.5:1 and 6:1 missed the camera model in
// thin body patterns. Each palette decodes in every mode with every body
// pattern through the camera model, in sharp renders and with ZXing
// (tests/catalog-palette.test.ts). Zod-free: the editor and the engine
// read these without loading a schema.

/** Least contrast on white a preset color has (the test pins it). */
export const PALETTE_PRESET_CONTRAST_MIN = 6;

export interface PalettePreset {
  /** A short id, stable once shipped */
  id: string;
  /** Its name in the editor */
  name: string;
  colors: readonly string[];
}

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: "ink",
    name: "Ink",
    colors: ["#111827", "#374151", "#1f2937", "#4b5563"],
  },
  {
    id: "ocean",
    name: "Ocean",
    colors: ["#0c4a6e", "#075985", "#1e40af", "#155e75"],
  },
  {
    id: "forest",
    name: "Forest",
    colors: ["#14532d", "#166534", "#3f6212", "#065f46"],
  },
  {
    id: "berry",
    name: "Berry",
    colors: ["#881337", "#9f1239", "#86198f", "#be123c"],
  },
  {
    id: "ember",
    name: "Ember",
    colors: ["#7c2d12", "#9a3412", "#92400e", "#b91c1c"],
  },
  {
    id: "plum",
    name: "Plum",
    colors: ["#4c1d95", "#5b21b6", "#7e22ce", "#6d28d9"],
  },
  {
    id: "spectrum",
    name: "Spectrum",
    colors: ["#1d4ed8", "#b91c1c", "#065f46", "#6d28d9", "#9a3412"],
  },
  {
    id: "candy",
    name: "Candy",
    colors: ["#be185d", "#a21caf", "#155e75", "#4338ca"],
  },
];
