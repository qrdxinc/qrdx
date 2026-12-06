/** biome-ignore-all lint/suspicious/noBitwiseOperators: reads the format bits */
// The SDK conformance corpus (sdks/conformance) against the engine. Ports in
// other languages run these cases and must draw what this engine draws, so
// the committed files must be exactly what the generator writes today: when
// an engine change moves its output, this fails until the corpus is
// regenerated (bun run --filter qrdx sdk:conformance) and committed with it.
// It reads dist/, so build qrdx first.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { beforeAll, describe, expect, it } from "vitest";
import {
  BODY_PATTERN,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  FRAME_STYLES,
} from "../dist/core.mjs";
import {
  buildCorpus,
  CORPUS_DIR,
  compareCorpus,
  PNG_TOLERANCE,
  tierOf,
} from "../scripts/sdk-conformance.mjs";

interface Case {
  id: string;
  tier: "T1" | "T2";
  features: string[];
  input: { value: string; design: Record<string, unknown> };
  expected: {
    version: number;
    level: "L" | "M" | "Q" | "H";
    mask: number;
    moduleCount: number;
    matrix: string[];
    svg: string | null;
    png: { file: string; width: number; height: number } | null;
  };
}

const read = (path: string) => readFileSync(join(CORPUS_DIR, path), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const cases: Case[] = manifest.cases.map(({ id }: { id: string }) =>
  JSON.parse(read(`cases/${id}.json`))
);

/** Level and mask from the first copy of the format bits (ISO/IEC 18004 §7.9). */
function formatOf(matrix: string[]) {
  const cells = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ] as const;
  let bits = 0;
  cells.forEach(([x, y], i) => {
    bits |= (matrix[y]?.[x] === "1" ? 1 : 0) << i;
  });
  const data = (bits ^ 0x54_12) >>> 10;
  return { level: ["M", "L", "H", "Q"][data >>> 3], mask: data & 7 };
}

/**
 * Building the corpus draws and rasterizes about 260 codes: 5 s on a laptop,
 * over 10 s on a CI runner busy with the rest of the suite.
 */
const BUILD_TIMEOUT = 120_000;

describe("SDK conformance corpus", () => {
  let built: Map<string, Buffer>;
  beforeAll(() => {
    built = buildCorpus();
  }, BUILD_TIMEOUT);

  it("is what the engine writes today", async () => {
    const { stale } = await compareCorpus(built);
    expect(
      stale,
      "sdks/conformance is stale. Regenerate it: bun run --filter qrdx build:inplace && bun run --filter qrdx sdk:conformance"
    ).toEqual([]);
  });

  it(
    "writes the same bytes twice",
    () => {
      const again = buildCorpus();
      expect([...again.keys()]).toEqual([...built.keys()]);
      for (const [path, bytes] of built) {
        expect(again.get(path)?.equals(bytes), path).toBe(true);
      }
    },
    BUILD_TIMEOUT
  );

  it("keeps each matrix consistent with its version, level and mask", () => {
    for (const c of cases) {
      const { expected } = c;
      expect(expected.moduleCount, c.id).toBe(expected.version * 4 + 17);
      expect(expected.matrix, c.id).toHaveLength(expected.moduleCount);
      for (const row of expected.matrix) {
        expect(row, c.id).toMatch(
          new RegExp(`^[01]{${expected.moduleCount}}$`)
        );
      }
      expect(formatOf(expected.matrix), c.id).toEqual({
        level: expected.level,
        mask: expected.mask,
      });
    }
  });

  it("validates every design against design.schema.json", () => {
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    const validate = ajv.compile(JSON.parse(read("design.schema.json")));
    for (const c of cases) {
      expect(
        validate(c.input.design),
        `${c.id}: ${ajv.errorsText(validate.errors)}`
      ).toBe(true);
    }
    expect(validate({ bodyPattern: "no-such-pattern" })).toBe(false);
    expect(validate({ notAProp: 1 })).toBe(false);
  });

  it("works each tier out from the design, with no T3 case", () => {
    for (const c of cases) {
      expect(tierOf(c.input.design), c.id).toBe(c.tier);
    }
    expect(cases.filter((c) => c.tier === "T1").length).toBe(
      manifest.counts.T1
    );
    expect(cases.filter((c) => c.tier === "T2").length).toBe(
      manifest.counts.T2
    );
    expect(cases.length).toBe(manifest.counts.total);
  });

  it("draws every shape and frame style, and every version and mask", () => {
    const drawn = cases.filter((c) => c.expected.svg !== null);
    const uses = (prop: string, value: unknown) =>
      drawn.some((c) => c.tier === "T1" && c.input.design[prop] === value);
    for (const body of BODY_PATTERN) {
      expect(uses("bodyPattern", body), body).toBe(true);
    }
    for (const eye of CORNER_EYE_PATTERNS) {
      expect(uses("cornerEyePattern", eye), eye).toBe(true);
    }
    for (const centre of CORNER_EYE_DOT_PATTERNS) {
      expect(uses("cornerEyeDotPattern", centre), centre).toBe(true);
    }
    for (const style of FRAME_STYLES) {
      expect(
        drawn.some(
          (c) => (c.input.design.frame as { style?: string })?.style === style
        ),
        style
      ).toBe(true);
    }
    const versions = new Set(cases.map((c) => c.expected.version));
    expect(versions.size).toBe(40);
    const masks = new Set(cases.map((c) => c.expected.mask));
    expect(masks.size).toBe(8);
  });

  it("gives every drawn case a PNG, and the README the same tolerance", () => {
    for (const c of cases) {
      expect(c.expected.png === null, c.id).toBe(c.expected.svg === null);
      if (c.expected.png) {
        expect(built.has(`cases/${c.expected.png.file}`), c.id).toBe(true);
      }
    }
    expect(manifest.png.tolerance).toEqual(PNG_TOLERANCE);
    const readme = read("README.md");
    expect(readme).toContain(`${PNG_TOLERANCE.channel} levels`);
    expect(readme).toContain(`${PNG_TOLERANCE.share * 100}%`);
  });
});
