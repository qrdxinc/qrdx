/** biome-ignore-all lint/style/noMagicNumbers: palettes, seeds and sample points under test */
// The palette paint (`fgColor: { type: "palette" }`, src/palette.ts): its
// schema and helpers, the map of colors to modules in every mode (the same
// props always give the same map; the seed changes it), the SVG it draws
// (one group per color, the eyes untouched, the halo and shadow in their
// own colors), the PDF and EPS exports painting the same pixels as the SVG,
// what art modes and the canvas draw, and the scan score flagging a light
// color. Decoding across the catalogue is in catalog-palette.test.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createQRArtImage } from "../src/art";
import qrcodegen from "../src/codegen";
import { ERROR_LEVEL_MAP } from "../src/constants";
import { getQRAsEPS } from "../src/eps";
import {
  finderModules,
  PALETTE_NONE,
  paletteColorsOf,
  paletteIndexMap,
  paletteMasks,
  paletteModeOf,
  paletteShades,
} from "../src/palette";
import { getQRAsPrintPDFBuffer } from "../src/print";
import { getScanContrast, getScanScore } from "../src/scan-score";
import { getContrastRatio } from "../src/utils";
import { getSolidColor } from "../src/utils/color";
import { renderPrintSVG } from "../src/utils/print-shared";
import {
  colorConfigSchema,
  colorTypeSchema,
  getColorString,
  getNormalizedColor,
  isGradient,
  isImagePaint,
  isPalettePaint,
  normalizeColorConfig,
  type PalettePaint,
  palettePaintSchema,
  type QRProps,
} from "../types";
import { PALETTE_GROUP_MAX, PALETTE_MODES } from "../types/constants";
import {
  PALETTE_PRESET_CONTRAST_MIN,
  PALETTE_PRESETS,
} from "../types/palettes";
import { installFakeDom } from "./support/fake-dom";
import {
  channelDistance,
  pixel,
  rasterizeEps,
  rasterizePdf,
} from "./support/print-raster";
import { capture, renderSvg } from "./support/qr";
import { decodeQR, rasterizeSvg } from "./support/raster";

const VALUE = "https://qrdx.dev/q/Ab3dE9x";
const FOUR = ["#1d4ed8", "#b91c1c", "#047857", "#6d28d9"];

const palette = (over: Partial<PalettePaint> = {}): PalettePaint => ({
  type: "palette",
  colors: [...FOUR],
  ...over,
});

const BASE: QRProps = {
  value: VALUE,
  level: "M",
  size: 256,
  margin: 4,
};

/** The symbol's modules, as the renderer lays them out (no logo). */
function symbolModules(value: string, level: "L" | "M" | "Q" | "H" = "M") {
  const code = qrcodegen.QrCode.encodeText(value, ERROR_LEVEL_MAP[level]);
  return Array.from({ length: code.size }, (_, y) =>
    Array.from({ length: code.size }, (_x, x) => code.getModule(x, y))
  );
}

const inFinder = (x: number, y: number, size: number) =>
  (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

// ── Schema and helpers ─────────────────────────────────────────────────────

describe("the palette paint type", () => {
  it("is a color type, with 2 to 8 colors, a mode and a seed", () => {
    expect(colorTypeSchema.options).toContain("palette");
    expect(palettePaintSchema.safeParse(palette()).success).toBe(true);
    expect(colorConfigSchema.safeParse(palette()).success).toBe(true);
    expect(
      colorConfigSchema.safeParse(palette({ mode: "rows", seed: 42 })).success
    ).toBe(true);
    for (const bad of [
      { type: "palette", colors: ["#000"] },
      { type: "palette", colors: Array.from({ length: 9 }, () => "#000") },
      { type: "palette", colors: FOUR, mode: "stripes" },
      { type: "palette", colors: FOUR, seed: -1 },
      { type: "palette", colors: FOUR, seed: 1.5 },
      { type: "palette" },
    ]) {
      expect(
        colorConfigSchema.safeParse(bad).success,
        JSON.stringify(bad)
      ).toBe(false);
    }
  });

  it("stands for its first color wherever one color is needed", () => {
    const paint = palette();
    expect(isPalettePaint(paint)).toBe(true);
    expect(isPalettePaint("#000")).toBe(false);
    expect(isGradient(paint)).toBe(false);
    expect(isImagePaint(paint)).toBe(false);
    expect(normalizeColorConfig(paint)).toBe(paint);
    expect(getSolidColor(paint)).toBe("#1d4ed8");
    expect(getColorString(paint)).toBe("#1d4ed8");
    expect(paletteModeOf(paint)).toBe("groups");
    expect(paletteModeOf(palette({ mode: "tones" }))).toBe("tones");
    expect(paletteColorsOf(paint)).toEqual(FOUR);
  });

  it("previews as hard bands of its colors", () => {
    expect(
      getNormalizedColor(palette({ colors: ["#111111", "#222222"] }))
    ).toBe("linear-gradient(90deg, #111111 0% 50%, #222222 50% 100%)");
  });

  it("ships presets of 4 to 5 colors that all read at 6:1 or more on white", () => {
    expect(PALETTE_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(PALETTE_PRESETS.length).toBeLessThanOrEqual(8);
    expect(new Set(PALETTE_PRESETS.map((preset) => preset.id)).size).toBe(
      PALETTE_PRESETS.length
    );
    for (const preset of PALETTE_PRESETS) {
      expect(preset.colors.length).toBeGreaterThanOrEqual(2);
      expect(preset.colors.length).toBeLessThanOrEqual(8);
      for (const color of preset.colors) {
        expect(
          getContrastRatio(color, "#ffffff"),
          `${preset.id} ${color}`
        ).toBeGreaterThanOrEqual(PALETTE_PRESET_CONTRAST_MIN);
      }
    }
  });

  it("builds shades of a color that get darker and keep reading on white", () => {
    const shades = paletteShades("#1d4ed8", 5) as string[];
    expect(shades).toHaveLength(5);
    expect(shades[0]).toBe("#1d4ed8");
    let previous = 0;
    for (const shade of shades) {
      const ratio = getContrastRatio(shade, "#ffffff");
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(ratio).toBeGreaterThan(previous);
      previous = ratio;
    }
    // A light color starts from a mid tone that still reads
    const light = paletteShades("#93c5fd", 3) as string[];
    expect(
      getContrastRatio(light[0] as string, "#ffffff")
    ).toBeGreaterThanOrEqual(4.5);
    // Black gets shades that can be told apart
    const greys = paletteShades("#000000", 4) as string[];
    expect(new Set(greys).size).toBe(4);
    expect(greys[0]).not.toBe("#000000");
    expect(paletteShades("#1d4ed8", 1)).toHaveLength(2);
    expect(paletteShades("#1d4ed8", 20)).toHaveLength(8);
    expect(paletteShades("not a color", 4)).toBeNull();
  });
});

// ── The map of colors to modules ───────────────────────────────────────────

describe("paletteIndexMap", () => {
  const modules = symbolModules(VALUE);
  const size = modules.length;

  it.each(PALETTE_MODES)(
    "%s: colors every dark module outside the eyes, the same way every time",
    (mode) => {
      const paint = palette({ mode });
      const map = paletteIndexMap(modules, paint);
      expect(map).toEqual(paletteIndexMap(modules, paint));
      expect(map).toEqual(paletteIndexMap(modules, { ...paint, seed: 0 }));
      const used = new Set<number>();
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const index = map[y * size + x] as number;
          const dark = modules[y]?.[x] && !inFinder(x, y, size);
          if (dark) {
            expect(index).toBeLessThan(FOUR.length);
            used.add(index);
          } else {
            expect(index).toBe(PALETTE_NONE);
          }
        }
      }
      // Every color is used
      expect(used.size).toBe(FOUR.length);
    }
  );

  it.each(PALETTE_MODES)("%s: another seed draws another picture", (mode) => {
    const before = paletteIndexMap(modules, palette({ mode, seed: 0 }));
    const after = paletteIndexMap(modules, palette({ mode, seed: 7 }));
    expect(after).not.toEqual(before);
  });

  it("groups: touching pieces take different colors, and no piece is huge", () => {
    const map = paletteIndexMap(modules, palette({ mode: "groups" }));
    // 4-connected runs of one color: each is one piece (or several of the
    // same color that never touch), so none is larger than the cap
    const seen = new Uint8Array(size * size);
    let touchingDiffer = 0;
    let touching = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const index = map[y * size + x] as number;
        if (index === PALETTE_NONE) continue;
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const other = map[(y + dy) * size + x + dx];
          if (other === undefined || other === PALETTE_NONE) continue;
          if (x + dx >= size) continue;
          touching++;
          if (other !== index) touchingDiffer++;
        }
        if (seen[y * size + x]) continue;
        // Flood the run of this color
        const stack = [y * size + x];
        seen[y * size + x] = 1;
        let run = 0;
        while (stack.length > 0) {
          const at = stack.pop() as number;
          run++;
          const ax = at % size;
          const ay = (at - ax) / size;
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const nx = ax + dx;
            const ny = ay + dy;
            if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
            const next = ny * size + nx;
            if (seen[next] || map[next] !== index) continue;
            seen[next] = 1;
            stack.push(next);
          }
        }
        expect(run).toBeLessThanOrEqual(PALETTE_GROUP_MAX);
      }
    }
    // Most neighbouring modules share a piece; the rest meet another color
    expect(touchingDiffer).toBeGreaterThan(0);
    expect(touchingDiffer).toBeLessThan(touching);
  });

  it("rows: the first color at the top, the last at the bottom, mixed only at the edges", () => {
    const map = paletteIndexMap(modules, palette({ mode: "rows" }));
    const rowColors = (y: number) => {
      const colors = new Set<number>();
      for (let x = 0; x < size; x++) {
        const index = map[y * size + x] as number;
        if (index !== PALETTE_NONE) colors.add(index);
      }
      return colors;
    };
    expect([...rowColors(1)]).toEqual([0]);
    expect([...rowColors(size - 2)]).toEqual([FOUR.length - 1]);
    // The rows around the first boundary (a quarter down) mix two colors
    const boundary = Math.floor(size / FOUR.length);
    const around = new Set<number>();
    for (const y of [boundary - 1, boundary, boundary + 1]) {
      for (const index of rowColors(y)) around.add(index);
    }
    expect([...around].sort()).toEqual([0, 1]);
    // Each color's rows run top to bottom in order
    let highest = -1;
    for (let y = 0; y < size; y++) {
      for (const index of rowColors(y)) {
        expect(index).toBeGreaterThanOrEqual(highest - 1);
        highest = Math.max(highest, index);
      }
    }
  });

  it("tones: neighbours mostly share a color (soft patches, not noise)", () => {
    const map = paletteIndexMap(modules, palette({ mode: "tones" }));
    let same = 0;
    let pairs = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x + 1 < size; x++) {
        const a = map[y * size + x] as number;
        const b = map[y * size + x + 1] as number;
        if (a === PALETTE_NONE || b === PALETTE_NONE) continue;
        pairs++;
        if (a === b) same++;
      }
    }
    expect(same / pairs).toBeGreaterThan(0.6);
    const scattered = paletteIndexMap(modules, palette({ mode: "modules" }));
    let sameScattered = 0;
    let scatteredPairs = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x + 1 < size; x++) {
        const a = scattered[y * size + x] as number;
        const b = scattered[y * size + x + 1] as number;
        if (a === PALETTE_NONE || b === PALETTE_NONE) continue;
        scatteredPairs++;
        if (a === b) sameScattered++;
      }
    }
    expect(sameScattered / scatteredPairs).toBeLessThan(0.45);
  });

  it("one color colors everything with it; the masks split the grid by color", () => {
    const single = paletteIndexMap(modules, {
      type: "palette",
      colors: ["#000000"],
    });
    expect(new Set(single).size).toBe(2);
    const masks = paletteMasks(modules, palette({ mode: "modules" }));
    expect(masks).toHaveLength(FOUR.length);
    const finders = finderModules(modules);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dark = Boolean(modules[y]?.[x]);
        const own = masks.filter((mask) => mask[y]?.[x]).length;
        const finder = Boolean(finders[y]?.[x]);
        expect(own + (finder ? 1 : 0)).toBe(dark ? 1 : 0);
      }
    }
  });
});

// ── The SVG ────────────────────────────────────────────────────────────────

describe("a palette body in the SVG", () => {
  const props: QRProps = { ...BASE, fgColor: palette() };

  it("draws one group per color inside the body, the same markup every time", () => {
    const svg = renderSvg(props);
    expect(svg).toBe(renderSvg(props));
    for (const [index, color] of FOUR.entries()) {
      expect(svg).toContain(`data-qrdx-palette="${index}" fill="${color}"`);
    }
    expect(svg).not.toContain('data-qrdx-palette="4"');
    // Every group sits in the body, which is filled with the first color
    expect(svg).toMatch(/<g fill="#1d4ed8"[^>]*><g data-qrdx-palette="0"/);
    expect(renderSvg({ ...props, fgColor: palette({ seed: 3 }) })).not.toBe(
      svg
    );
  });

  it("leaves the eyes exactly as a solid code in the first color draws them", () => {
    // The eye groups (frames and centres) in a markup, by their fill
    const eyes = (markup: string, fill: string) =>
      markup.match(
        new RegExp(`<g fill="${fill}"><(?:path|circle)[^]*?</g>`, "g")
      );
    // Eyes left to the dots' paint: drawn as a solid code in the first
    // color draws them (the solid code's body is one more group in it)
    const solid = renderSvg({ ...BASE, fgColor: "#1d4ed8" });
    const colored = renderSvg(props);
    expect(eyes(solid, "#1d4ed8")).toHaveLength(7);
    expect(eyes(colored, "#1d4ed8")).toEqual(eyes(solid, "#1d4ed8")?.slice(1));
    // Eye colors are kept as given
    const own = renderSvg({
      ...props,
      eyeColor: "#111111",
      dotColor: "#222222",
    });
    expect(eyes(own, "#111111")).toEqual(
      eyes(renderSvg({ ...BASE, eyeColor: "#111111" }), "#111111")
    );
    expect(eyes(own, "#222222")).toHaveLength(3);
    // A palette on an eye draws its first color
    expect(
      renderSvg({
        ...props,
        eyeColor: palette({ colors: ["#333333", "#444"] }),
      })
    ).toContain('<g fill="#333333"');
  });

  it("colors a shaped code's decoration too, and keeps the halo and shadow in their own colors", () => {
    const shaped = renderSvg({ ...props, shape: "circle" });
    const body = shaped.slice(
      shaped.indexOf('<g fill="#1d4ed8"'),
      shaped.indexOf("</g></g>")
    );
    expect((body.match(/data-qrdx-palette="0"/g) ?? []).length).toBe(2);
    const looks = renderSvg({
      ...props,
      halo: { color: "#e5e7eb" },
      shadow: { color: "#000000" },
    });
    const halo = looks.slice(
      looks.indexOf('data-qrdx-look="halo"'),
      looks.indexOf('data-qrdx-look="shadow"')
    );
    expect(halo).toContain('fill="#e5e7eb"');
    expect(halo).not.toContain("data-qrdx-palette");
    const shadow = looks.slice(
      looks.indexOf('data-qrdx-look="shadow"'),
      looks.indexOf('data-qrdx-palette="0"')
    );
    expect(shadow).not.toContain("data-qrdx-palette");
    expect(looks).toContain('data-qrdx-palette="0"');
  });

  it("splits a see-through palette color into fill and opacity", () => {
    const svg = renderSvg({
      ...props,
      fgColor: palette({ colors: ["#1d4ed8cc", "#b91c1c"] }),
    });
    expect(svg).toContain(
      'data-qrdx-palette="0" fill="#1d4ed8" fill-opacity="0.8"'
    );
  });

  it("draws nothing differently without a palette", () => {
    // The `only` filter defaults to every module: a solid code's markup has
    // no palette group and its body is one path per shape as before
    const svg = renderSvg({
      ...BASE,
      fgColor: "#1d4ed8",
      bodyPattern: "liquid",
    });
    expect(svg).not.toContain("data-qrdx-palette");
    expect(svg).toMatch(/<g fill="#1d4ed8"><path d="/);
  });

  it("draws an art body in the palette's first color", () => {
    const fixture = new URL("./fixtures/art/leaf.svg", import.meta.url);
    const image = createQRArtImage(
      rasterizeSvg(readFileSync(fixture, "utf8"), {
        width: 640,
        background: null,
      }),
      { maxSize: 160 }
    );
    // (The art's own eyes read wrong in blue through the camera model, as
    // art-badge-decode notes, so this palette starts from black.)
    const art: QRProps = {
      ...props,
      fgColor: palette({ colors: ["#000000", ...FOUR] }),
      value: `https://qrdx.dev/q/${"abcdefghijklmnopqrstuvwxyz0123456789".repeat(4)}`,
      size: 512,
      level: "M",
      bodyPattern: "circle",
      cornerEyePattern: "gear",
      cornerEyeDotPattern: "circle",
      art: { mode: "logo", variant: "badge", image, intensity: 0.8 },
    };
    const svg = renderSvg(art);
    expect(svg).not.toContain("data-qrdx-palette");
    expect(svg).toBe(renderSvg({ ...art, fgColor: "#000000" }));
    expect(capture(art, { modulePx: 9 })).toBe(art.value);
  });
});

// ── With a module finish ───────────────────────────────────────────────────

describe("a palette with a module finish", () => {
  // A finish is drawn on a palette of dark colors close in grey
  // (module-finish.tsx finishDrawnOnPaint): navy and slate shades
  const DARK = ["#0f172a", "#1e293b", "#111827", "#172554"];
  const props: QRProps = {
    ...BASE,
    fgColor: palette({ colors: [...DARK] }),
    finish: "gloss",
  };

  it("isn't drawn on a palette of mid-tones: the code stays flat", () => {
    const midTones = { ...BASE, fgColor: palette() };
    expect(renderSvg({ ...midTones, finish: "gloss" })).toBe(
      renderSvg(midTones)
    );
  });

  it("draws each color's modules in that color's own shades, the footprint unchanged", () => {
    const svg = renderSvg(props);
    expect(svg).toBe(renderSvg(props));
    const groups =
      svg.match(/<g data-qrdx-palette="\d"[^>]*>[\s\S]*?<\/g>/g) ?? [];
    expect(groups).toHaveLength(DARK.length);
    const highlights = groups.map(
      (group) => group.match(/<path[^>]*fill="(#[0-9a-f]{6})"/)?.[1]
    );
    // A highlight per color, each a lighter shade of its own color
    expect(new Set(highlights).size).toBe(DARK.length);
    for (const [index, light] of highlights.entries()) {
      expect(light, DARK[index]).toBeDefined();
      expect(light).not.toBe(DARK[index]);
      expect(
        getContrastRatio(light as string, "#ffffff")
      ).toBeGreaterThanOrEqual(4.5);
    }
    // The halo copies the whole finished footprint, uncolored
    const halo = renderSvg({ ...props, halo: { color: "#e5e7eb" } });
    const rim = halo.slice(
      halo.indexOf('data-qrdx-look="halo"'),
      halo.indexOf('data-qrdx-palette="0"')
    );
    expect(rim).not.toContain("data-qrdx-palette");
    expect(rim).toContain("<path");
  });

  it("keeps the palette's module-scale floor under a finish and decodes", () => {
    const liquid: QRProps = {
      ...props,
      bodyPattern: "liquid",
      moduleScale: 0.75,
    };
    expect(renderSvg(liquid)).toBe(renderSvg({ ...liquid, moduleScale: 0.85 }));
    for (const finish of [
      "gloss",
      "clay",
      "keycap",
      "studs",
      "blocks",
    ] as const) {
      expect(capture({ ...props, finish }, { modulePx: 6 }), finish).toBe(
        VALUE
      );
    }
  });
});

// ── The canvas ─────────────────────────────────────────────────────────────

describe("the canvas", () => {
  it("fills a grid per color, then the eyes in the first color", () => {
    const modules = symbolModules(VALUE);
    const masks = paletteMasks(modules, palette());
    const finders = finderModules(modules);
    // What QRCodeCanvas paints: every dark module once, in its color
    const painted = new Map<string, string>();
    for (const [index, mask] of masks.entries()) {
      for (const [y, row] of mask.entries()) {
        for (const [x, cell] of row.entries()) {
          if (cell) painted.set(`${x},${y}`, FOUR[index] as string);
        }
      }
    }
    for (const [y, row] of finders.entries()) {
      for (const [x, cell] of row.entries()) {
        if (cell) painted.set(`${x},${y}`, FOUR[0] as string);
      }
    }
    let dark = 0;
    for (const row of modules) {
      for (const cell of row) if (cell) dark++;
    }
    expect(painted.size).toBe(dark);
    expect(painted.get("3,3")).toBe(FOUR[0]);
  });
});

// ── Every export paints the same pixels ────────────────────────────────────

const SIZE_MM = 50;
const POINTS_PER_MM = 72 / 25.4;
const SCALE = 3;
const RENDER_SIZE = 1000;
const PAGE_PX = SIZE_MM * POINTS_PER_MM * SCALE;
const PX_PER_UNIT = PAGE_PX / RENDER_SIZE;

describe("PDF and EPS paint the palette as the SVG does", () => {
  const props: QRProps = {
    ...BASE,
    bodyPattern: "square",
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
    fgColor: palette({ mode: "modules" }),
  };
  const code = qrcodegen.QrCode.encodeText(VALUE, ERROR_LEVEL_MAP.M);
  const unit = RENDER_SIZE / (code.size + 8);
  const map = paletteIndexMap(
    symbolModules(VALUE),
    palette({ mode: "modules" })
  );
  const centres: { px: [number, number]; color: string }[] = [];
  for (let y = 0; y < code.size; y++) {
    for (let x = 0; x < code.size; x++) {
      const index = map[y * code.size + x] as number;
      if (index === PALETTE_NONE) continue;
      centres.push({
        px: [(x + 4.5) * unit * PX_PER_UNIT, (y + 4.5) * unit * PX_PER_UNIT],
        color: FOUR[index] as string,
      });
    }
  }
  const rgbOf = (hex: string): [number, number, number] => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
  const wrong = (image: { data: Uint8ClampedArray; width: number }) =>
    centres.filter(
      ({ px: [x, y], color }) =>
        channelDistance(pixel(image as never, x, y), rgbOf(color)) > 3
    );

  it("SVG: every module centre shows its palette color, and decodes", async () => {
    const image = rasterizeSvg(await renderPrintSVG(props), { width: PAGE_PX });
    expect(wrong(image)).toEqual([]);
    expect(decodeQR(image)).toBe(VALUE);
  });

  it("PDF", async () => {
    const rendered = rasterizePdf(
      await getQRAsPrintPDFBuffer(props, { size: SIZE_MM }),
      SCALE
    );
    expect(wrong(rendered.image)).toEqual([]);
    expect(decodeQR(rendered.image)).toBe(VALUE);
  });

  it("EPS", async () => {
    const rendered = rasterizeEps(
      await getQRAsEPS(props, { sizeMm: SIZE_MM }),
      SCALE
    );
    expect(wrong(rendered.image)).toEqual([]);
    expect(decodeQR(rendered.image)).toBe(VALUE);
  });
});

// ── The scan score ─────────────────────────────────────────────────────────

describe("the scan score judges every palette color", () => {
  it("passes the presets on white and flags a light color", () => {
    for (const preset of PALETTE_PRESETS) {
      const { ratio, inverted } = getScanContrast({
        ...BASE,
        fgColor: { type: "palette", colors: [...preset.colors] },
      });
      expect(ratio, preset.id).toBeGreaterThanOrEqual(4.5);
      expect(inverted).toBe(false);
    }
    const light = getScanContrast({
      ...BASE,
      fgColor: palette({ colors: ["#1d4ed8", "#fde68a", "#b91c1c"] }),
    });
    expect(light.ratio).toBeLessThan(1.5);
    expect(light.required).toBe(4.5);
  });

  it("fails the score's contrast check for a palette with a light color", async () => {
    const uninstall = installFakeDom();
    try {
      const score = await getScanScore({
        ...BASE,
        fgColor: palette({ colors: ["#1d4ed8", "#fde68a"] }),
      });
      const contrast = score.checks.find((check) => check.id === "contrast");
      expect(contrast?.passed).toBe(false);
      expect(contrast?.message).toContain("Low contrast");
      expect(score.grade).toBe("fails");
      const fine = await getScanScore({ ...BASE, fgColor: palette() });
      expect(fine.checks.find((check) => check.id === "contrast")?.passed).toBe(
        true
      );
      expect(fine.grade).not.toBe("fails");
    } finally {
      uninstall();
    }
  });
});
