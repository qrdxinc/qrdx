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
import { describe, expect, it } from "vitest";
import { getLayoutMargin } from "../src/qr-shape";
import type { ModuleFinish, QRProps } from "../types";
import { BODY_PATTERN } from "../types/image-pattern";
import { MODULE_FINISHES } from "../types/module-finish";
import { PLAIN, VALUE } from "./support/catalog";
import { childReads } from "./support/child-reads";
import { renderSvg, symbolSize } from "./support/qr";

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
  const jobs: { svg: string; width: number; pad: number; value: string }[] =
    [];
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
  it("every finish reads wherever the flat body reads", () => {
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
