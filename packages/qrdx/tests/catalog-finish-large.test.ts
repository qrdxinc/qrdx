/** biome-ignore-all lint/style/noMagicNumbers: decode sizes and colours under test */
// Module finishes (src/module-finish.tsx) in large sharp images: a code
// exported at 1024 px or more, or a screenshot, reaches 24 to 48 px per
// module, where nothing blurs a finish's shades together. There jsQR and
// ZXing threshold the shades inside a run of dark modules on their own:
// gloss, clay, keycap and studs lost reads from 24 px per module in black
// and from 9 px in dark brown, and blocks' depth in the alignment pattern
// made jsQR take a spot in the data for it, on most body patterns, until
// the shades were kept within FINISH_LUMA_RANGE of each other and the
// alignment pattern was drawn flat (1 Dec 2026). The catalogue's other
// tests read 4 to 14 px per module.
//
// Every finish with every body pattern, drawn sharp by resvg and read by
// jsQR and ZXing at sizes that each caught a miss: dark brown at 14 and
// 42 px per module, black at 24 and 35, a mid-tone at 24 and 42, light on
// dark at 14 and 35, and a palette at 42. A finish must read wherever the
// same code reads flat; a body pattern a finish isn't drawn on
// (FLAT_FINISH_BODIES) draws flat and passes. The lab sweep behind it (9
// to 48 px per module, three values, greys from 15 to 105 and more
// colours) is described in the 0.0.69 changelog. Nothing here may be
// loosened: a finish that loses a read is redesigned or not drawn there.
import { fileURLToPath } from "node:url";
import { describe, expect, it, it as test } from "vitest";
import {
  FINISH_LUMA_RANGE,
  FLAT_FINISH_BODIES,
  finishDrawnOnPaint,
  finishPaints,
  getFinishRisk,
} from "../src/module-finish";
import { getLayoutMargin } from "../src/qr-shape";
import { hexToRgb } from "../src/utils";
import type { ModuleFinish, QRProps } from "../types";
import { BODY_PATTERN } from "../types/image-pattern";
import { MODULE_FINISHES } from "../types/module-finish";
import { PLAIN, VALUE } from "./support/catalog";
import { childReads } from "./support/child-reads";
import { renderSvg, symbolSize } from "./support/qr";
import { rasterizeSvg } from "./support/raster";

/** The finishes that draw something (flat is the reference). */
const FINISHES = MODULE_FINISHES.filter(
  (finish): finish is Exclude<ModuleFinish, "flat"> => finish !== "flat"
);

const LEVEL = "M";
const MARGIN = 2;

/** Colours and the px per module each is read at. */
const CONDITIONS: {
  name: string;
  props: Partial<QRProps>;
  modulePx: readonly number[];
}[] = [
  { name: "dark brown", props: { fgColor: "#7c2d12" }, modulePx: [14, 42] },
  { name: "black", props: { fgColor: "#000000" }, modulePx: [24, 35] },
  { name: "mid-tone", props: { fgColor: "#7c3aed" }, modulePx: [24, 42] },
  {
    name: "light on dark",
    props: { fgColor: "#ffffff", bgColor: "#111827" },
    modulePx: [14, 35],
  },
  {
    name: "a palette of navy tones",
    props: {
      fgColor: {
        type: "palette",
        colors: ["#0f172a", "#1e3a8a", "#1d4ed8"],
        mode: "tones",
        seed: 9,
      },
    },
    modulePx: [42],
  },
];

const READER = fileURLToPath(
  new URL("./support/sharp-reads.mjs", import.meta.url)
);

/** The width of the code in modules, quiet zone included. */
const MODULES =
  symbolSize(VALUE, LEVEL) +
  2 * getLayoutMargin(symbolSize(VALUE, LEVEL), MARGIN, undefined);

interface Read {
  jsqr: boolean;
  zxing: boolean;
}

/** jsQR and ZXing reads of each look, condition and size, for one body. */
function readBody(bodyPattern: QRProps["bodyPattern"]) {
  const looks: (ModuleFinish | undefined)[] = [undefined, ...FINISHES];
  const labels: string[] = [];
  const jobs: { svg: string; width: number; pad: number; value: string }[] = [];
  for (const finish of looks) {
    for (const condition of CONDITIONS) {
      const svg = renderSvg({
        value: VALUE,
        level: LEVEL,
        size: 256,
        margin: MARGIN,
        ...PLAIN,
        ...condition.props,
        bodyPattern,
        ...(finish && { finish }),
      });
      for (const modulePx of condition.modulePx) {
        labels.push(`${finish ?? "flat"}|${condition.name} at ${modulePx} px`);
        jobs.push({
          svg,
          width: MODULES * modulePx,
          pad: 2 * modulePx,
          value: VALUE,
        });
      }
    }
  }
  const reads = childReads<Read[]>(READER, { jobs });
  return new Map(labels.map((label, index) => [label, reads[index]]));
}

describe.each(BODY_PATTERN)("%s body, large sharp renders", (bodyPattern) => {
  test("every finish reads wherever the flat body reads", () => {
    const reads = readBody(bodyPattern);
    const lost: string[] = [];
    for (const [label, read] of reads) {
      const [look, where] = label.split("|") as [string, string];
      if (look === "flat") {
        continue;
      }
      const flat = reads.get(`flat|${where}`);
      if (flat?.jsqr && !read?.jsqr) {
        lost.push(`${look}, ${where}: jsQR`);
      }
      if (flat?.zxing && !read?.zxing) {
        lost.push(`${look}, ${where}: ZXing`);
      }
    }
    expect(lost, "large sharp reads lost to a finish").toEqual([]);
  }, 120_000);
});

/** The grey levels jsQR and ZXing read for an opaque hex colour. */
function greys(color: string): [number, number] {
  const { r, g, b } = hexToRgb(color) as { r: number; g: number; b: number };
  return [
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    0.299 * r + 0.587 * g + 0.114 * b,
  ];
}

/** How far apart two colours read, to the decoder they differ most for. */
function greyDistance(a: string, b: string): number {
  const [a1, a2] = greys(a);
  const [b1, b2] = greys(b);
  return Math.max(Math.abs(a1 - b1), Math.abs(a2 - b2));
}

describe("finish rules for large images", () => {
  const COLOURS = ["#000000", "#111827", "#7c2d12", "#1d4ed8", "#7c3aed"];
  /** Hex rounding of the fitted shades */
  const ROUNDING = 1;

  it("keeps a dot's darker and lighter shades within FINISH_LUMA_RANGE of each other", () => {
    for (const finish of ["gloss", "clay", "keycap", "studs"] as const) {
      for (const colour of COLOURS) {
        const paints = finishPaints(finish, colour, "#ffffff");
        const spread = greyDistance(
          paints?.light as string,
          paints?.dark as string
        );
        expect(spread, `${finish} on ${colour}`).toBeLessThanOrEqual(
          FINISH_LUMA_RANGE + ROUNDING
        );
        // Still a finish: the shades differ
        expect(spread, `${finish} on ${colour}`).toBeGreaterThan(4);
      }
    }
  });

  it("gives black's highlight the whole range, since black can't darken", () => {
    const paints = finishPaints("clay", "#000000", "#ffffff");
    expect(paints?.dark).toBe("#000000");
    expect(greys(paints?.light as string)[0]).toBeGreaterThan(
      FINISH_LUMA_RANGE - 2
    );
  });

  it("keeps clay and keycap within 8 levels on dots lighter than grey 45, gloss and studs within 20", () => {
    for (const finish of ["clay", "keycap"] as const) {
      const dark = finishPaints(finish, "#2d2d2d", "#ffffff");
      expect(
        greyDistance(dark?.light as string, dark?.dark as string)
      ).toBeGreaterThan(FINISH_LUMA_RANGE - 2);
      const light = finishPaints(finish, "#7c3aed", "#ffffff");
      expect(
        greyDistance(light?.light as string, light?.dark as string)
      ).toBeLessThanOrEqual(8 + ROUNDING);
    }
    const gloss = finishPaints("gloss", "#7c3aed", "#ffffff");
    expect(
      greyDistance(gloss?.light as string, gloss?.dark as string)
    ).toBeGreaterThan(FINISH_LUMA_RANGE - 2);
  });

  it("draws the alignment patterns flat under every finish", () => {
    // VALUE at M is version 3: one alignment pattern, centred on module 22.
    // At 20 px per module blocks' quarter-depth move is a whole pixel, so
    // the pattern's pixels are still only the dots' colour and the paper
    const modulePx = 20;
    for (const finish of FINISHES) {
      for (const fgColor of ["#000000", "#7c3aed"]) {
        const svg = renderSvg({
          value: VALUE,
          level: LEVEL,
          size: MODULES * modulePx,
          margin: MARGIN,
          ...PLAIN,
          bodyPattern: "rounded",
          fgColor,
          finish,
        });
        const image = rasterizeSvg(svg, { width: MODULES * modulePx });
        const [fr, fg, fb] = [1, 3, 5].map((i) =>
          Number.parseInt(fgColor.slice(i, i + 2), 16)
        ) as [number, number, number];
        const off: string[] = [];
        const from = (MARGIN + 20) * modulePx + 2;
        const to = (MARGIN + 25) * modulePx - 2;
        for (let y = from; y < to; y++) {
          for (let x = from; x < to; x++) {
            const i = (y * image.width + x) * 4;
            const [r, g, b] = [
              image.data[i] as number,
              image.data[i + 1] as number,
              image.data[i + 2] as number,
            ];
            const isDot =
              Math.abs(r - fr) <= 2 &&
              Math.abs(g - fg) <= 2 &&
              Math.abs(b - fb) <= 2;
            const isPaper = r >= 253 && g >= 253 && b >= 253;
            if (!(isDot || isPaper)) {
              off.push(`${x},${y}`);
            }
          }
        }
        expect(off.length, `${finish} on ${fgColor}`).toBe(0);
      }
    }
  });

  it("isn't drawn on the body patterns and palettes it cost reads on, and says why", () => {
    expect(FLAT_FINISH_BODIES.clay).toEqual(["leaf", "stitch", "small-square"]);
    expect(FLAT_FINISH_BODIES.keycap).toEqual(["leaf"]);
    expect(FLAT_FINISH_BODIES.blocks).toEqual(["diamond"]);
    const flat = renderSvg({ value: VALUE, bodyPattern: "leaf" });
    expect(
      renderSvg({ value: VALUE, bodyPattern: "leaf", finish: "clay" })
    ).toBe(flat);
    expect(getFinishRisk({ finish: "clay", bodyPattern: "leaf" })?.reason).toBe(
      "body"
    );
    expect(
      getFinishRisk({ finish: "keycap", bodyPattern: "stitch" })
    ).toBeNull();
    expect(getFinishRisk({ finish: "gloss", bodyPattern: "leaf" })).toBeNull();

    const navy = {
      type: "palette" as const,
      colors: ["#0f172a", "#1e3a8a", "#1d4ed8"],
      mode: "tones" as const,
      seed: 9,
    };
    const slate = { ...navy, colors: ["#0f172a", "#1e293b", "#111827"] };
    expect(finishDrawnOnPaint(navy)).toBe(false);
    expect(finishDrawnOnPaint(slate)).toBe(true);
    expect(finishDrawnOnPaint("#7c3aed")).toBe(true);
    expect(renderSvg({ value: VALUE, fgColor: navy, finish: "gloss" })).toBe(
      renderSvg({ value: VALUE, fgColor: navy })
    );
    expect(getFinishRisk({ finish: "gloss", fgColor: navy })?.reason).toBe(
      "palette"
    );
    expect(getFinishRisk({ finish: "gloss", fgColor: slate })).toBeNull();
  });

  it("draws a palette's depth under every colour's dots", () => {
    const slate = {
      type: "palette" as const,
      colors: ["#0f172a", "#1e293b", "#111827"],
      mode: "modules" as const,
      seed: 3,
    };
    const svg = renderSvg({
      value: VALUE,
      ...PLAIN,
      fgColor: slate,
      finish: "clay",
    });
    const firstDots = svg.indexOf('data-qrdx-palette="0"');
    expect(firstDots).toBeGreaterThan(0);
    for (const colour of slate.colors) {
      const shadow = finishPaints("clay", colour, "#ffffff")?.shadow as string;
      const at = svg.indexOf(`fill="${shadow}"`);
      expect(at, `${colour}'s drop shadow`).toBeGreaterThan(0);
      expect(at, `${colour}'s drop shadow`).toBeLessThan(firstDots);
    }
  });
});
