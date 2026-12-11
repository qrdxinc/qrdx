import { describe, expect, it } from "vitest";
import { crystalPixels } from "@/components/seasonal/snowfall";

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
