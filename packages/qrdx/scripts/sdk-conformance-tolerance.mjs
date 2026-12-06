// Measures the PNG tolerance in sdks/conformance (PNG_TOLERANCE in
// sdk-conformance.mjs): how far apart the PNGs of one drawing written two
// ways land, and how close two different drawings come. The tolerance has to
// pass the first and catch the second.
//
//   node scripts/sdk-conformance-tolerance.mjs   (bun run sdk:conformance:tolerance)
//
// Three measurements over every drawn case of the committed corpus:
// - nudged: every decimal coordinate moved by ±0.0005 (alternating), what a
//   port that rounds a tie the other way writes, drawn by resvg;
// - librsvg: the same SVG drawn by another rasterizer (sharp), for ports
//   that don't use resvg;
// - different: every pair of body, eye or eye-centre cases, which differ in
//   that one shape.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import {
  CORPUS_DIR,
  PNG_TOLERANCE,
  PNG_WIDTH,
  pngDifference,
  rasterize,
} from "./sdk-conformance.mjs";

const manifest = JSON.parse(
  readFileSync(join(CORPUS_DIR, "manifest.json"), "utf8")
);
const cases = manifest.cases
  .map(({ id }) =>
    JSON.parse(readFileSync(join(CORPUS_DIR, "cases", `${id}.json`), "utf8"))
  )
  .filter((c) => c.expected.svg !== null);

const GEOMETRY =
  /\s(x|y|width|height|cx|cy|r|rx|ry|x1|x2|y1|y2|fx|fy|d|points|transform)="([^"]*)"/g;

/**
 * Every decimal number in a geometry attribute moved by ±`step`, the root
 * <svg> left alone. Integers stay: arc flags and rotate() angles are.
 */
function nudge(svg, step) {
  let count = 0;
  const rootEnd = svg.indexOf(">") + 1;
  const body = svg.slice(rootEnd).replace(GEOMETRY, (_, name, value) => {
    const moved = value.replace(/-?\d*\.\d+/g, (number) => {
      count += 1;
      const next = Number(number) + (count % 2 ? step : -step);
      return String(Math.round(next * 1e6) / 1e6);
    });
    return ` ${name}="${moved}"`;
  });
  return svg.slice(0, rootEnd) + body;
}

async function librsvg(svg, height) {
  const width = Number(/width="([\d.]+)"/.exec(svg)?.[1]);
  return await sharp(Buffer.from(svg), { density: (72 * PNG_WIDTH) / width })
    .resize(PNG_WIDTH, height, { fit: "fill" })
    .png()
    .toBuffer();
}

const hasText = (c) => c.expected.svg.includes("<text");

function report(label, shares) {
  const sorted = [...shares].sort((a, b) => a - b);
  const at = (p) =>
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
  const percent = (share) => `${(share * 100).toFixed(3)}%`;
  const passing = sorted.filter((share) => share <= PNG_TOLERANCE.share);
  console.log(
    `${label}: ${passing.length}/${sorted.length} within the tolerance; median ${percent(at(0.5))}, 95th percentile ${percent(at(0.95))}, max ${percent(sorted.at(-1) ?? 0)}`
  );
}

const nudged = { text: [], plain: [] };
const other = { text: [], plain: [] };
const failures = [];
const pngs = new Map();
for (const c of cases) {
  const png = readFileSync(join(CORPUS_DIR, "cases", c.expected.png.file));
  pngs.set(c.id, png);
  const kind = hasText(c) ? "text" : "plain";
  const moved = await pngDifference(
    png,
    rasterize(nudge(c.expected.svg, 5e-4))
  );
  nudged[kind].push(moved?.share ?? 1);
  if ((moved?.share ?? 1) > PNG_TOLERANCE.share) {
    failures.push(`${c.id} ${((moved?.share ?? 1) * 100).toFixed(3)}%`);
  }
  const drawn = await pngDifference(
    png,
    await librsvg(c.expected.svg, c.expected.png.height)
  );
  other[kind].push(drawn?.share ?? 1);
}

const families = [
  /^body-[a-z-]+$/,
  /^eye-(?!centre|shapes|colors)[a-z-]+$/,
  /^eye-centre-[a-z-]+$/,
];
const different = [];
for (const family of families) {
  const ids = cases
    .map((c) => c.id)
    .filter((id) => family.test(id) && !id.includes("-scale-"));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const difference = await pngDifference(
        pngs.get(ids[i]),
        pngs.get(ids[j])
      );
      different.push({
        pair: `${ids[i]} / ${ids[j]}`,
        share: difference.share,
      });
    }
  }
}

console.log(
  `Tolerance: a pixel differs when a channel is more than ${PNG_TOLERANCE.channel} levels apart; at most ${PNG_TOLERANCE.share * 100}% may differ.\n`
);
report("Nudged ±0.0005, no text", nudged.plain);
report("Nudged ±0.0005, with text", nudged.text);
console.log(`  outside: ${failures.join(", ") || "none"}`);
report("librsvg, no text", other.plain);
report("librsvg, with text", other.text);
const caught = different.filter((d) => d.share > PNG_TOLERANCE.share).length;
different.sort((a, b) => a.share - b.share);
console.log(
  `Different shapes: ${caught}/${different.length} pairs caught; closest: ${different
    .slice(0, 3)
    .map((d) => `${d.pair} ${(d.share * 100).toFixed(3)}%`)
    .join(", ")}`
);
