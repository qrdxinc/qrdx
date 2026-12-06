// The panel's check of a vector copy (src/ui/compare.ts) compares drawings
// averaged down from SUPERSAMPLE times the size, so anti-aliasing that
// differs along every edge doesn't count while a wrongly drawn shape does.
// Chrome drew the two differently (a <circle> and the same circle as path
// data); resvg, which these tests use elsewhere, draws them alike, so here
// the edge noise is made by hand.

import { describe, expect, it } from "vitest";
import { boxDownsample, differingShare, SUPERSAMPLE } from "../src/ui/compare";

const LIMIT = 0.005;

describe("boxDownsample", () => {
  it("averages each block into one pixel", () => {
    // 4 × 2 pixels, red channel 0, 40, 80, 120 / 160, 200, 240, 255
    const reds = [0, 40, 80, 120, 160, 200, 240, 255];
    const data = reds.flatMap((red) => [red, 10, 20, 255]);
    const out = boxDownsample(data, 4, 2, 2);
    expect(Array.from(out)).toEqual([
      (0 + 40 + 160 + 200) / 4,
      10,
      20,
      255,
      (80 + 120 + 240 + 255) / 4,
      10,
      20,
      255,
    ]);
  });

  it("refuses a size that isn't a multiple of the block", () => {
    expect(() =>
      boxDownsample(new Uint8ClampedArray(3 * 3 * 4), 3, 3, 2)
    ).toThrow();
  });
});

/** A grid of dark dots on white, `cells` across, as a code's body is drawn. */
function dots(
  cells: number,
  cell: number,
  shade: (distance: number, radius: number, dx: number, dy: number) => number
): Uint8ClampedArray {
  const size = cells * cell;
  const radius = cell * 0.45;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = (Math.floor(x / cell) + 0.5) * cell;
      const cy = (Math.floor(y / cell) + 0.5) * cell;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const value = shade(Math.hypot(dx, dy), radius, dx, dy);
      const i = (y * size + x) * 4;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  return data;
}

describe("the comparison the panel makes", () => {
  // 40 dots across, each 8 pixels at the compared size (a version 4 code at
  // 320 px is 8.6), drawn SUPERSAMPLE times larger
  const CELLS = 40;
  const CELL = 8 * SUPERSAMPLE;
  const SIZE = CELLS * CELL;
  const disc = (distance: number, radius: number) =>
    distance <= radius ? 0 : 255;
  const original = dots(CELLS, CELL, disc);
  // The same dots with the outermost drawn pixel of every edge lighter by
  // more than the tolerance, as Chrome's two ways of drawing a circle differ
  const edgeNoise = dots(CELLS, CELL, (distance, radius) =>
    distance <= radius - 1 ? 0 : distance <= radius ? 100 : 255
  );
  // A flattener that draws each dot as a square of the same width
  const squares = dots(CELLS, CELL, (_distance, radius, dx, dy) =>
    Math.max(Math.abs(dx), Math.abs(dy)) <= radius ? 0 : 255
  );
  const compared = (image: Uint8ClampedArray) =>
    differingShare(
      boxDownsample(original, SIZE, SIZE, SUPERSAMPLE),
      boxDownsample(image, SIZE, SIZE, SUPERSAMPLE)
    );

  it("edge noise fails pixel by pixel at full size, so averaging is needed", () => {
    expect(differingShare(original, edgeNoise)).toBeGreaterThan(LIMIT);
  });

  it("ignores edge noise once averaged", () => {
    expect(compared(edgeNoise)).toBeLessThanOrEqual(LIMIT);
  });

  it("still catches a dot drawn as the wrong shape", () => {
    expect(compared(squares)).toBeGreaterThan(LIMIT * 4);
  });
});
