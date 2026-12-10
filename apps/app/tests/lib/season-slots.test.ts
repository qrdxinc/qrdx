// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { computeSlots } from "@/components/seasonal/site-slots";

// Where the season's characters stand on a marketing page
// (components/seasonal/site-slots.ts). The clean pages are rows as wide as
// the window with a 1312 px column inside: the gutters beside that column
// hold the characters, never the column itself.

const setWindow = (width: number, height: number) => {
  Object.assign(window, { innerWidth: width, innerHeight: height });
};

const SIZES = {
  top: { width: 56, height: 32 },
  mid: { width: 36, height: 42, drift: 4 },
  bottom: { width: 48, height: 66 },
};

describe("gutter slots", () => {
  afterEach(() => setWindow(1024, 768));

  it("fill the gutters beside the page's column on a wide window", () => {
    setWindow(1920, 1080);
    const layout = new DOMRect(0, 0, 1920, 1080);
    const column = new DOMRect(304, 0, 1312, 1080);
    const slots = computeSlots(layout, SIZES, column);
    expect(slots.top).not.toBeNull();
    expect(slots.mid).not.toBeNull();
    expect(slots.bottom).not.toBeNull();
    // Each one clear of the column (8 px from its sides).
    expect(slots.top?.x).toBeGreaterThanOrEqual(column.right + 8 + 56);
    expect((slots.mid?.x ?? 0) + 36 + 4).toBeLessThanOrEqual(column.left - 8);
    // The web stays at the layout's edge.
    expect(slots.web.x).toBe(0);
  });

  it("find no gutter when the column is the whole window", () => {
    setWindow(1920, 1080);
    const layout = new DOMRect(0, 0, 1920, 1080);
    const slots = computeSlots(layout, SIZES);
    expect([slots.top, slots.mid, slots.bottom]).toEqual([null, null, null]);
  });

  it("keep only the narrow ones at 1440 px (64 px gutters)", () => {
    setWindow(1440, 900);
    const slots = computeSlots(
      new DOMRect(0, 0, 1440, 900),
      // The champagne bottle (22 px) fits; the cat (48 px) doesn't.
      { mid: { width: 22, height: 34 }, bottom: SIZES.bottom },
      new DOMRect(64, 0, 1312, 900),
    );
    expect(slots.mid).not.toBeNull();
    expect(slots.bottom).toBeNull();
  });
});
