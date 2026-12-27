// The props the engine's scan score (qrdx/core getScanScoreFromPixels) reads
// for a 3D scene's faced code: pure, no DOM and no worker, so the page's
// score (./scene-score.ts) and the server's scan check of a generated scene
// (./generated/scan-check.ts) score the same way.
import type { QRProps } from "qrdx/core";
import { getSceneMatrix } from "./matrix";
import type { CodePixels } from "./stage";

/**
 * The code and its quiet zone are drawn this many pixels across for the
 * score: the engine's PIXEL_SCORE_MIN_CODE_WIDTH, so each of its test sizes
 * is a downscale of the picture, as a phone's camera sees a printed code.
 */
export const SCORE_CODE_WIDTH = 640;

/** The pixels the score reads (stage.ts CodePixels, or a top-raster.ts view). */
export type ScorePixels = Pick<
  CodePixels,
  "data" | "height" | "quiet" | "width"
>;

const luma = (rgb: readonly number[]) =>
  0.299 * (rgb[0] as number) +
  0.587 * (rgb[1] as number) +
  0.114 * (rgb[2] as number);

const hex = (rgb: readonly number[]) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

/** The middle colour of `tones` by lightness. */
const median = (tones: number[][]) => {
  const sorted = [...tones].sort((a, b) => luma(a) - luma(b));
  return sorted[Math.floor(sorted.length / 2)] ?? [0, 0, 0];
};

/**
 * The props the score reads for a scene's pixels: the link, level H, the
 * quiet zone drawn, and the code's colours as measured in the picture (the
 * middle tone of the dark modules' centres and of the light ones'), since a
 * scene has no single colour of its own for the contrast checks.
 */
export function sceneScoreProps(pixels: ScorePixels, link: string): QRProps {
  const { dark, size } = getSceneMatrix(link);
  const across = size + 2 * pixels.quiet;
  const unit = pixels.width / across;
  const reach = Math.max(1, Math.floor(unit * 0.2));
  const darkTones: number[][] = [];
  const lightTones: number[][] = [];
  for (let row = 0; row < across; row++) {
    for (let column = 0; column < across; column++) {
      const x = column - pixels.quiet;
      const y = row - pixels.quiet;
      const isDark =
        x >= 0 && y >= 0 && x < size && y < size && Boolean(dark[y]?.[x]);
      const cx = Math.floor((column + 0.5) * unit);
      const cy = Math.floor((row + 0.5) * unit);
      const sum = [0, 0, 0];
      let count = 0;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const px = Math.min(pixels.width - 1, Math.max(0, cx + dx));
          const py = Math.min(pixels.height - 1, Math.max(0, cy + dy));
          const i = (py * pixels.width + px) * 4;
          sum[0] += pixels.data[i] as number;
          sum[1] += pixels.data[i + 1] as number;
          sum[2] += pixels.data[i + 2] as number;
          count++;
        }
      }
      (isDark ? darkTones : lightTones).push(sum.map((c) => c / count));
    }
  }
  return {
    value: link,
    level: "H",
    margin: pixels.quiet,
    size: pixels.width,
    fgColor: hex(median(darkTones)),
    bgColor: hex(median(lightTones)),
  };
}
