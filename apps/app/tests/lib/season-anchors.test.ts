import { describe, expect, it } from "vitest";
import {
  EDGE_GAP,
  fits,
  hangFrom,
  measureGrid,
  SIDE_GAP,
  standOn,
} from "@/components/seasonal/anchors";

// Where the season's pieces attach on a marketing page
// (components/seasonal/anchors.ts): rows as wide as the window, a hairline
// under each, a 1312 px column. Pieces stand on a row's line or hang from
// one, in the gutters beside the column, or aren't shown.

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});

describe("the page's grid", () => {
  it("reads the column and each row's line in the layer's coordinates", () => {
    const grid = measureGrid(
      box(0, -300, 1920, 4000),
      box(304, -200, 1616, -136),
      [
        box(0, -300, 1920, 284),
        box(0, 284, 1920, 900),
        box(0, -340, 1920, -195),
      ],
      -195 + 300 + 1,
    );
    // Lines are each row's last pixel; the header's (above `from`) is left out.
    expect(grid).toEqual({
      width: 1920,
      left: 304,
      right: 1616,
      rules: [583, 1199],
    });
  });

  it("has none without the kit's column", () => {
    expect(measureGrid(box(0, 0, 1440, 900), null, [])).toBeNull();
  });
});

describe("standing on a rule", () => {
  const wide = { width: 1920, left: 304, right: 1616, rules: [583] };
  const at1440 = { width: 1440, left: 64, right: 1376, rules: [583] };
  const at1024 = { width: 1024, left: 24, right: 1000, rules: [583] };

  it("puts the piece's base on the line, beside the corner mark", () => {
    expect(standOn(wide, 583, "left", { width: 38, height: 40 })).toEqual({
      x: 304 - SIDE_GAP - 38,
      y: 543,
    });
    expect(standOn(wide, 583, "right", { width: 38, height: 48 })).toEqual({
      x: 1616 + SIDE_GAP,
      y: 535,
    });
  });

  it("fits a 48 px cat in a 64 px gutter, not a 56 px roost", () => {
    expect(fits(at1440, "right", 48)).toBe(true);
    expect(fits(at1440, "right", 56)).toBe(false);
    expect(64).toBe(48 + SIDE_GAP + EDGE_GAP);
  });

  it("shows nothing where the gutter is too narrow or there's no rule", () => {
    expect(standOn(at1024, 583, "left", { width: 22, height: 34 })).toBeNull();
    expect(
      standOn(wide, undefined, "left", { width: 22, height: 34 }),
    ).toBeNull();
  });
});

describe("hanging from a rule", () => {
  it("hangs in the gutter clear of the column's side", () => {
    const grid = { width: 1440, left: 64, right: 1376, rules: [104] };
    expect(hangFrom(grid, "left", 24)).toBe(64 - SIDE_GAP - 12);
    expect(hangFrom(grid, "right", 30)).toBe(1376 + SIDE_GAP + 15);
    expect(hangFrom({ ...grid, left: 24 }, "left", 24)).toBeNull();
  });
});
