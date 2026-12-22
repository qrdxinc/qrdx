import { describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";

const LINKS = [
  "https://qrdx.dev",
  "https://qrdx.dev/scan?ref=card&utm_source=social&utm_medium=share&lang=en",
  `https://qrdx.dev/${"a".repeat(282)}`,
];

describe("scene parts from the code's matrix", () => {
  for (const [id, scene] of Object.entries(SCENES)) {
    for (const link of LINKS) {
      it(`${id}: every dark module has one part, no part on a light module (${link.length} chars)`, () => {
        const { dark, size } = getSceneMatrix(link);
        const blocks = partitionDark(
          dark,
          scene.limits,
          createRandom(seedFrom(`${id}:${link}`)),
        );
        const covered = dark.map((row) => row.map(() => 0));
        for (const block of blocks) {
          expect(block.w).toBeGreaterThan(0);
          expect(block.h).toBeGreaterThan(0);
          expect(block.w).toBeLessThanOrEqual(scene.limits.maxW);
          expect(block.h).toBeLessThanOrEqual(scene.limits.maxH);
          for (let y = block.y; y < block.y + block.h; y++) {
            for (let x = block.x; x < block.x + block.w; x++) {
              expect(y).toBeLessThan(size);
              expect(x).toBeLessThan(size);
              expect(dark[y][x]).toBe(true);
              covered[y][x]++;
            }
          }
        }
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            expect(covered[y][x]).toBe(dark[y][x] ? 1 : 0);
          }
        }
      });
    }
  }

  it("builds the same parts for the same link", () => {
    const { dark } = getSceneMatrix(LINKS[1]);
    const limits = SCENES.village.limits;
    const a = partitionDark(dark, limits, createRandom(seedFrom("x")));
    const b = partitionDark(dark, limits, createRandom(seedFrom("x")));
    expect(a).toEqual(b);
  });

  it("draws the code for the link exactly as typed", () => {
    // Two links that differ only in case get different codes
    expect(getSceneMatrix("https://qrdx.dev/A").dark).not.toEqual(
      getSceneMatrix("https://qrdx.dev/a").dark,
    );
  });
});
