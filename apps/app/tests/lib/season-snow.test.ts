import { describe, expect, it } from "vitest";
import { crystalPixels, snowCounts } from "@/components/seasonal/snowfall";

// The snow's six-armed crystals are drawn once per angle as whole pixels
// (components/seasonal/snowfall.tsx).

describe("snow crystals", () => {
  const side = (radius: number) => radius * 2 + 1;
  const has = (pixels: Set<number>, radius: number, x: number, y: number) =>
    pixels.has((radius + y) * side(radius) + (radius + x));

  it("stay inside their grid and keep their centre", () => {
    for (const radius of [6, 12, 16]) {
      for (let frame = 0; frame < 12; frame++) {
        const pixels = crystalPixels(radius, (frame / 12) * (Math.PI / 3));
        for (const pixel of pixels) {
          expect(pixel).toBeGreaterThanOrEqual(0);
          expect(pixel).toBeLessThan(side(radius) ** 2);
        }
        expect(has(pixels, radius, 0, 0)).toBe(true);
      }
    }
  });

  it("have six arms reaching their full length", () => {
    const radius = 14;
    const pixels = crystalPixels(radius, 0);
    // Arms at 0°, 60°, … 300°: the tips at the radius.
    for (let arm = 0; arm < 6; arm++) {
      const a = (arm * Math.PI) / 3;
      const x = Math.round(radius + radius * Math.cos(a));
      const y = Math.round(radius + radius * Math.sin(a));
      expect(pixels.has(y * side(radius) + x)).toBe(true);
    }
  });

  it("look the same a sixth of a turn later", () => {
    const radius = 12;
    const start = crystalPixels(radius, 0);
    const turned = crystalPixels(radius, Math.PI / 3);
    // Rounding can move a pixel or two on the diagonals, no more.
    const moved = [...start].filter((pixel) => !turned.has(pixel)).length;
    expect(moved).toBeLessThanOrEqual(2);
    expect(Math.abs(start.size - turned.size)).toBeLessThanOrEqual(2);
  });
});

describe("how much snow", () => {
  const total = (counts: ReturnType<typeof snowCounts>) =>
    counts.flakes.reduce((sum, n) => sum + n, 0);

  it("falls 2.5 times as thick as it did on every width, phones more", () => {
    // Christmas had 64 flakes on a wide window (0.7× under 1280 px, 0.35×
    // under 640 px) and 4 / 3 / 2 crystals.
    const before = { 1440: 64, 1024: 45, 390: 22 };
    expect(total(snowCounts(160, 1440))).toBe(160);
    expect(total(snowCounts(160, 1024))).toBe(112);
    expect(total(snowCounts(160, 390))).toBe(80);
    expect(total(snowCounts(160, 1440)) / before[1440]).toBe(2.5);
    expect(total(snowCounts(160, 1024)) / before[1024]).toBeGreaterThan(2.4);
    expect(total(snowCounts(160, 390)) / before[390]).toBeGreaterThan(3.5);
    expect(
      [1440, 1024, 390].map((width) => snowCounts(160, width).crystals),
    ).toEqual([8, 6, 4]);
  });

  it("keeps a share for the nearest snow, the pixel snowflakes", () => {
    const { flakes } = snowCounts(160, 1440);
    expect(flakes).toHaveLength(4);
    expect(flakes.at(-1)).toBe(16);
  });
});
