import { describe, expect, it } from "vitest";
import {
  type Box,
  EDGE_GAP,
  fits,
  type Grid,
  hangFrom,
  hangingColumn,
  headerOf,
  measureGrid,
  meets,
  placeStanding,
  SIDE_GAP,
  type Side,
  type Size,
  standingPlacer,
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

describe("pieces sharing a gutter", () => {
  // The marketing site's blog posts, compare pages and /customers: the
  // header's rule, a short breadcrumb row's rule 49 px under it, then a tall
  // row. The bauble hangs from the header's rule into the left gutter; the
  // snowman wants the first rule in the same gutter.
  const grid: Grid = {
    width: 1440,
    left: 64,
    right: 1376,
    rules: [154, 632, 1520],
    header: 105,
  };
  const snowman = { width: 38, height: 40 };
  const tree = { width: 38, height: 48 };
  const baubleX = hangFrom({ ...grid, rules: [105] }, "left", 24) ?? 0;
  // Thread 56 px, body 26 px.
  const bauble = hangingColumn(baubleX, 105, 24, 56 + 26);

  const boxOn = (y: number, side: Side, size: Size): Box | null => {
    const at = standOn(grid, y, side, size);
    return at
      ? { left: at.x, top: at.y, right: at.x + size.width, bottom: y }
      : null;
  };

  it("takes the hanging piece's whole column: the rule, the thread, the body and 12 px", () => {
    expect(bauble).toEqual({ left: 32, top: 105, right: 56, bottom: 199 });
    // Where the snowman stood before: under the bauble, in its thread.
    const before = boxOn(154, "left", snowman);
    expect(before && meets(before, bauble)).toBe(true);
  });

  it("moves the standing piece to the next rule below the hanging one's body", () => {
    const placed = placeStanding(grid, { side: "left", rule: 0 }, snowman, [
      bauble,
    ]);
    expect(placed).toMatchObject({
      side: "left",
      rule: 632,
      x: 64 - SIDE_GAP - 38,
      y: 592,
    });
    expect(placed && meets(placed.box, bauble)).toBe(false);
  });

  it("else to the other gutter's free rule, else it isn't shown", () => {
    const short = { ...grid, rules: [154] };
    expect(
      placeStanding(short, { side: "left", rule: 0 }, snowman, [bauble]),
    ).toMatchObject({ side: "right", rule: 154, x: 1376 + SIDE_GAP });
    const lights = { left: 1384, top: 105, right: 1432, bottom: 128 };
    expect(
      placeStanding(short, { side: "left", rule: 0 }, snowman, [
        bauble,
        lights,
      ]),
    ).toBeNull();
  });

  it("never lets a line cross a piece: a row too short for it moves it down", () => {
    // 48 px of tree in the 48 px breadcrumb row would touch the header's rule.
    expect(
      placeStanding(grid, { side: "right", rule: 0 }, tree, []),
    ).toMatchObject({ side: "right", rule: 632 });
    expect(
      placeStanding(
        { ...grid, header: undefined },
        { side: "right", rule: 0 },
        tree,
        [],
      ),
    ).toMatchObject({ rule: 154 });
  });

  it("places pieces one by one, each clear of the ones before it", () => {
    const place = standingPlacer(grid, [bauble]);
    const left = place({ side: "left", rule: 0 }, snowman);
    const right = place({ side: "right", rule: 0 }, tree);
    // The gift wants the second rule; the tree took it.
    const gift = place({ side: "right", rule: 1 }, { width: 40, height: 34 });
    expect([left?.rule, right?.rule, gift?.rule]).toEqual([632, 632, 1520]);
  });

  it("sees the header's rule from the page, where the header rests", () => {
    const page = measureGrid(
      box(0, 0, 1440, 3000),
      box(64, 41, 1376, 105),
      [box(0, 106, 1440, 155), box(0, 155, 1440, 633)],
      0,
      106,
    );
    expect(page).toEqual({ ...grid, rules: [154, 632] });
    expect(page && headerOf(page)).toEqual({
      width: 1440,
      left: 64,
      right: 1376,
      rules: [105],
    });
  });
});
