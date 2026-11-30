/** biome-ignore-all lint/style/noMagicNumbers: sizes and thresholds under test */
// A palette one colour a dot (mode "modules") on patterns whose modules
// join (palette-body.ts): rendered by resvg (the PNG path) at sizes where
// module edges fall between pixels, every pixel on the edge two joined
// neighbours share shows their colours, never the background. Before the
// fix, two shapes that only touched let the background through: a hairline
// seam of about a quarter background between colours, and between
// same-coloured squares drawn as separate elements.
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import qrcodegen from "../src/codegen";
import { ERROR_LEVEL_MAP } from "../src/constants";
import { PALETTE_NONE, paletteColorsOf, paletteIndexMap } from "../src/palette";
import { parseColor } from "../src/utils/parse-color";
import type { QRProps } from "../types";
import { PALETTE_PRESETS } from "../types/palettes";
import { VALUE } from "./support/catalog";
import { childReads } from "./support/child-reads";
import { renderSvg } from "./support/qr";

const spectrum = PALETTE_PRESETS.find((preset) => preset.id === "spectrum");
const paint = {
  type: "palette" as const,
  colors: [...(spectrum?.colors ?? [])],
  mode: "modules" as const,
};

/**
 * Joined patterns, the axes their modules join along, and half the length
 * of the edge two joined modules share (in modules): only pixels within it
 * are measured (outside it a pattern's own notches show the background).
 */
const JOINED: [QRProps["bodyPattern"], "both" | "rows" | "columns", number][] =
  [
    ["liquid", "both", 0.5],
    ["liquid-horizontal", "rows", 0.43],
    ["liquid-vertical", "columns", 0.43],
    ["classy", "both", 0.5],
    ["classy-rounded", "both", 0.5],
    ["pixel", "both", 0.5],
    ["square", "both", 0.5],
    ["rounded", "both", 0.3],
    ["horizontal-line", "rows", 0.43],
    ["vertical-line", "columns", 0.357],
    ["leaf", "both", 0.1],
    ["plus", "both", 0.22],
  ];

type RGB = [number, number, number];
const rgb = (color: string): RGB => {
  const parsed = parseColor(color);
  return parsed ? [parsed.r, parsed.g, parsed.b] : [0, 0, 0];
};

/** resvg renders measured in a child (resvg keeps its memory until exit). */
const READER = fileURLToPath(
  new URL("./support/seam-reads.mjs", import.meta.url)
);

/**
 * The worst background share on the edges joined neighbours share, along
 * the line through their centres, at each width.
 */
function worstSeams(
  bodyPattern: QRProps["bodyPattern"],
  axes: "both" | "rows" | "columns",
  band: number,
  widths: readonly number[]
): { share: number; at: string }[] {
  const margin = 2;
  const props: QRProps = {
    value: VALUE,
    size: 512,
    level: "M",
    margin,
    bodyPattern,
    fgColor: paint,
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  };
  const qr = qrcodegen.QrCode.encodeText(VALUE, ERROR_LEVEL_MAP.M);
  const size = qr.size;
  const modules = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_x, x) => qr.getModule(x, y))
  );
  const map = paletteIndexMap(modules, paint);
  const colors = paletteColorsOf(paint).map(rgb);
  const edges: {
    edge: number;
    across: number;
    horizontal: boolean;
    a: RGB;
    b: RGB;
    band: number;
    label: string;
  }[] = [];
  const sides: [number, number][] = [];
  if (axes !== "columns") {
    sides.push([1, 0]);
  }
  if (axes !== "rows") {
    sides.push([0, 1]);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const here = map[y * size + x] as number;
      for (const [dx, dy] of sides) {
        if (here === PALETTE_NONE || x + dx >= size || y + dy >= size) {
          continue;
        }
        const there = map[(y + dy) * size + x + dx] as number;
        if (there === PALETTE_NONE) {
          continue;
        }
        edges.push({
          edge: (dx ? x + 1 : y + 1) + margin,
          across: (dx ? y : x) + 0.5 + margin,
          horizontal: dx !== 0,
          a: colors[here] as RGB,
          b: colors[there] as RGB,
          band,
          label: `${x},${y} → ${x + dx},${y + dy}`,
        });
      }
    }
  }
  const svg = renderSvg(props);
  return childReads<{ share: number; at: string }[]>(READER, {
    renders: widths.map((width) => ({
      svg,
      width,
      cells: size + 2 * margin,
      edges,
    })),
  });
}

describe("a palette one colour a dot shows no seams between joined modules", () => {
  it.each(JOINED)("%s", (bodyPattern, axes, band) => {
    const widths = [512, 777, 2048] as const;
    const seams = worstSeams(bodyPattern, axes, band, widths);
    for (const [i, width] of widths.entries()) {
      const seam = seams[i];
      expect(seam?.share, `${width} px: ${seam?.at}`).toBeLessThan(0.08);
    }
  });
});
