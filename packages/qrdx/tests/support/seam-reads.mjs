// Draws SVG codes with resvg and measures, at the pixels straddling the
// edges joined modules share, how much background shows between their
// colours (tests/palette-seams.test.ts). In a child process, like
// halo-reads.mjs: resvg keeps each render's native memory until exit.
//
// Input (a JSON file named by the first argument, support/child-reads.ts):
// { renders: [{ svg, width, cells, edges: [{ edge, across, horizontal, a,
// b, band }] }] } with `edge` and `across` in modules from the image's
// corner; stdout: per render the worst share and where.
import { readFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const { renders } = JSON.parse(readFileSync(process.argv[2], "utf8"));

/** Background (white) share of `p` between `a` and `b`, by least squares. */
function backgroundShare(p, a, b) {
  const d = p.map((v) => v - 255);
  const u = a.map((v) => v - 255);
  const v = b.map((x) => x - 255);
  const dot = (x, y) => x.reduce((sum, value, i) => sum + value * y[i], 0);
  const uu = dot(u, u);
  const vv = dot(v, v);
  const uv = dot(u, v);
  const det = uu * vv - uv * uv;
  if (a.join() === b.join() || Math.abs(det) < 1e-6 * uu * vv) {
    return 1 - dot(d, u) / uu;
  }
  const s = (dot(d, u) * vv - dot(d, v) * uv) / det;
  const t = (dot(d, v) * uu - dot(d, u) * uv) / det;
  return 1 - s - t;
}

const out = [];
for (const { svg, width, cells, edges } of renders) {
  const image = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: "#ffffff",
  }).render();
  const data = image.pixels;
  const px = width / cells;
  const pixel = (x, y) => {
    const i = (y * image.width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  let worst = { share: 0, at: "" };
  for (const { edge, across, horizontal, a, b, band, label } of edges) {
    for (const along of [Math.floor(edge * px - 0.5), Math.floor(edge * px)]) {
      for (const offset of [-2, -1, 0, 1, 2]) {
        // Rows whose pixels lie wholly within the shared edge
        if (Math.abs(offset) + 1 > band * px) {
          continue;
        }
        const line = Math.round(across * px) + offset;
        const p = horizontal ? pixel(along, line) : pixel(line, along);
        const share = backgroundShare(p, a, b);
        if (share > worst.share) {
          worst = { share, at: `${label} (${p.join("/")})` };
        }
      }
    }
  }
  out.push(worst);
}
process.stdout.write(JSON.stringify(out));
