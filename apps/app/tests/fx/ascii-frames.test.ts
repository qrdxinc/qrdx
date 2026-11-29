// The ASCII frame sets (generated/ascii): the committed output matches what
// scripts/ascii-frames generates, every set is well formed and within the
// budget (12 KB gzipped each, the home page's total under its budget), the
// gallery lists every set, and every real code in a still frame scans as
// the link it encodes.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it, it as test } from "vitest";
import { SHEET_GROUPS } from "@/app/(app)/fx-sheet/groups";
import {
  decodeFrame,
  FRAME_ALPHABET,
  type FrameSet,
  frameEnds,
  stillOf,
} from "@/components/fx/frames";
import { SHAPES } from "@/components/fx/glyphs";
import { ASCII_SETS, type AsciiSetCode } from "@/generated/ascii";
import {
  manifestEntry,
  OUT_DIR,
  readmeText,
  renderAll,
} from "@/scripts/ascii-frames/generate";
import {
  createImage,
  decodeQR,
  type RasterImage,
} from "../../../../packages/qrdx/tests/support/raster";

const BUDGET_PER_SET = 12 * 1024;
/** Timing-pattern dividers may use the quiet 20–30 % band (DECISIONS 15). */
const DIVIDER_SETS = new Set([
  "strip-timing",
  "footer-timing",
  "changelog-ladder",
]);
/** spec 6.10: the home page loads at most this much frame data. */
const BUDGET_HOME = 60 * 1024;
const KNOWN_GLYPHS = new Set(` .:-=+*#%@▀▄█${SHAPES}`);

const rendered = renderAll();
const sets = await Promise.all(
  ASCII_SETS.map(async (info) => ({ info, set: await info.load() })),
);

describe("generated/ascii is what the generator writes", () => {
  it("has a module, a still module and a manifest entry per set", async () => {
    expect(rendered.map((r) => r.set.name)).toEqual(
      ASCII_SETS.map((s) => s.name),
    );
    for (const r of rendered) {
      const info = ASCII_SETS.find((s) => s.name === r.set.name);
      expect(info, r.set.name).toBeDefined();
      if (!info) continue;
      // The files are formatted after generation, so compare their data.
      expect(
        await info.load(),
        `${r.set.name}.ts is stale: run bun run ascii:frames`,
      ).toEqual(r.set);
      expect(await info.loadStill(), `${r.set.name}.still.ts is stale`).toEqual(
        stillOf(r.set),
      );
      const { load: _l, loadStill: _s, ...entry } = info;
      expect(entry, "index.ts is stale").toEqual(manifestEntry(r));
    }
    expect(
      readFileSync(join(OUT_DIR, "README.md"), "utf8"),
      "README.md is stale",
    ).toBe(readmeText(rendered));
  });

  it("lists every set in the gallery", () => {
    const listed = new Set(SHEET_GROUPS.flatMap((g) => g.names));
    for (const s of ASCII_SETS) expect(listed.has(s.name), s.name).toBe(true);
  });
});

describe.each(sets)("set $info.name", ({ info, set }) => {
  test("is well formed", () => {
    expect(set.name).toBe(info.name);
    expect(set.cols).toBeGreaterThan(0);
    expect(set.rows).toBeGreaterThan(0);
    expect(set.cellW).toBeGreaterThan(0);
    expect(set.cellH).toBeGreaterThan(0);
    const glyphs = Array.from(set.chars);
    expect(glyphs[0]).toBe(" ");
    expect(new Set(glyphs).size, "chars repeat a glyph").toBe(glyphs.length);
    for (const g of glyphs)
      expect(KNOWN_GLYPHS.has(g), `glyph ${g} is not in the atlas`).toBe(true);
    expect(set.palette.length).toBeLessThanOrEqual(FRAME_ALPHABET.length);
    expect(set.palette[0]).toEqual([0, 0]);
    for (const [g, a, accent] of set.palette) {
      expect(g).toBeLessThan(glyphs.length);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      if (accent !== undefined) expect(accent).toBe(1);
    }
    expect(set.frames.length).toBeGreaterThan(0);
    expect(set.frames.length).toBe(info.frames);
    for (const f of set.frames) {
      expect(f.length, "frame size").toBe(set.cols * set.rows);
      for (const ch of f) {
        const i = FRAME_ALPHABET.indexOf(ch);
        expect(i, `frame character ${ch}`).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(set.palette.length);
      }
    }
    expect(set.still).toBeGreaterThanOrEqual(0);
    expect(set.still).toBeLessThan(set.frames.length);
    if (set.dur) expect(set.dur.length).toBe(set.frames.length);
    expect(frameEnds(set).at(-1)).toBe(info.cycle);
    expect(info.cycle).toBeGreaterThan(0);
    expect(stillOf(set).lines).toHaveLength(set.rows);
    expect(decodeFrame(set, set.still)).toHaveLength(set.cols * set.rows);
  });

  test("is within 12 KB gzipped", () => {
    // The manifest's sizes are of the set's data; the committed module is
    // the formatted text of the same data.
    const payload = JSON.stringify(set);
    expect(info.raw).toBe(Buffer.byteLength(payload));
    expect(info.gzip).toBe(gzipSync(payload).length);
    expect(
      info.gzip,
      `${set.name} is ${info.gzip} bytes gzipped`,
    ).toBeLessThanOrEqual(BUDGET_PER_SET);
    const file = readFileSync(join(OUT_DIR, `${set.name}.ts`));
    expect(gzipSync(file).length, `${set.name}.ts gzipped`).toBeLessThanOrEqual(
      BUDGET_PER_SET,
    );
  });

  test("keeps every look in the backdrop or object band, or the accent", () => {
    const glyphs = Array.from(set.chars);
    set.palette.forEach(([g, a, accent], i) => {
      if (i === 0) return;
      const glyph = glyphs[g];
      if (accent) {
        expect(a, `${set.name} accent look ${glyph}`).toBeGreaterThanOrEqual(
          0.7,
        );
        return;
      }
      const backdrop = a >= 0.12 && a <= 0.18;
      const object = a >= 0.7 && a <= 1;
      const divider = DIVIDER_SETS.has(set.name) && a >= 0.2 && a <= 0.3;
      expect(
        backdrop || object || divider,
        `${set.name} look ${i} (${glyph}) at ${a} is between the ink bands`,
      ).toBe(true);
    });
  });

  test("shows its object at object ink in the still frame", () => {
    // The scatter is a backdrop alone; the timing dividers are quiet by rule.
    if (set.name === "scatter" || DIVIDER_SETS.has(set.name)) return;
    const cells = decodeFrame(set, set.still);
    let objects = 0;
    for (const c of cells) if ((set.palette[c]?.[1] ?? 0) >= 0.7) objects++;
    expect(
      objects,
      `${set.name}: no object cells in the still frame`,
    ).toBeGreaterThan(0);
  });

  test("holds a still frame no frame reaches by accident", () => {
    // The still frame is drawn as the base; a set that plays once ends on it.
    if (!set.loop) expect(set.still).toBe(set.frames.length - 1);
  });
});

/** The modules of a real code as drawn in the still frame. */
function modulesOf(set: FrameSet, code: AsciiSetCode): boolean[][] {
  const cells = decodeFrame(set, set.still);
  const glyphs = Array.from(set.chars);
  const at = (c: number, r: number) =>
    glyphs[set.palette[cells[r * set.cols + c] ?? 0]?.[0] ?? 0] ?? " ";
  const out: boolean[][] = [];
  for (let y = 0; y < code.size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < code.size; x++) {
      if (code.mode === "square") {
        row.push(at(code.col + x, code.row + y) === "█");
      } else if (code.mode === "wide") {
        row.push(at(code.col + x * 2, code.row + y) === "█");
      } else {
        const g = at(code.col + x, code.row + Math.floor(y / 2));
        row.push(g === "█" || (y % 2 === 0 ? g === "▀" : g === "▄"));
      }
    }
    out.push(row);
  }
  return out;
}

function imageOf(modules: boolean[][]): RasterImage {
  const scale = 4;
  const quiet = 4;
  const n = modules.length;
  const size = (n + quiet * 2) * scale;
  const image = createImage(size, size, "#ffffff");
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!modules[y]?.[x]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (x + quiet) * scale + dx;
          const py = (y + quiet) * scale + dy;
          const i = (py * size + px) * 4;
          image.data[i] = 0;
          image.data[i + 1] = 0;
          image.data[i + 2] = 0;
          image.data[i + 3] = 255;
        }
      }
    }
  }
  return image;
}

const withCodes = sets.filter(({ info }) => info.codes.length > 0);

describe.each(withCodes)("the codes in $info.name scan", ({ info, set }) => {
  test.each(info.codes.map((code, i) => [i, code] as const))(
    "code %i reads as its link",
    (_i, code) => {
      const modules = modulesOf(set, code);
      expect(modules).toHaveLength(code.size);
      expect(decodeQR(imageOf(modules))).toBe(code.value);
    },
  );
});

describe("budget", () => {
  it("keeps the home page's sets under 60 KB gzipped", () => {
    const home = ASCII_SETS.filter((s) => s.pages.includes("home"));
    expect(home.length).toBeGreaterThan(0);
    expect(home.reduce((a, s) => a + s.gzip, 0)).toBeLessThanOrEqual(
      BUDGET_HOME,
    );
  });
});
