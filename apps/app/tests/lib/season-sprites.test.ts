import { describe, expect, it } from "vitest";
import {
  balloonsGrid,
  SPRITE_NAMES,
  spriteGrid,
  spritePaths,
  spriteRows,
} from "@/components/seasonal/sprite";

// The seasons' pixel art (components/seasonal/sprite.tsx): a grid of letters
// per character, drawn as square runs.

describe("season sprites", () => {
  it("are rectangles of known letters", () => {
    for (const name of SPRITE_NAMES) {
      const rows = spriteRows(name);
      const { columns } = spriteGrid(name);
      expect(rows.length, name).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.length, name).toBe(columns);
        expect(row, name).toMatch(/^[.kmwoEpLlGg]+$/);
      }
    }
  });

  it("draw each letter as one path of whole-pixel runs", () => {
    const paths = spritePaths(["kk.o", ".kkk"]);
    expect(paths.get("k")).toBe("M0 0h2v1h-2zM1 1h3v1h-3z");
    expect(paths.get("o")).toBe("M3 0h1v1h-1z");
    expect(paths.has(".")).toBe(false);
  });

  it("spell any year in balloons", () => {
    for (const year of [2027, 2028, 2031, 2100]) {
      const rows = balloonsGrid(year);
      expect(new Set(rows.map((row) => row.length))).toEqual(new Set([28]));
      // Four balloons, every other one a pixel lower.
      expect(rows[0]).toBe(
        ["..ooo..", ".......", "..ooo..", "......."].join(""),
      );
      expect(rows[1].slice(7, 14)).toBe("..ooo..");
    }
    expect(balloonsGrid(2027)).not.toEqual(balloonsGrid(2028));
  });
});
