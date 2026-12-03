// @vitest-environment jsdom
// Arrow keys in reading order (lib/i18n/reading-arrow.ts): right to left,
// ArrowLeft moves to the next tile, tab or slide, so the handlers that walk
// a row (the editor's tile grids, eye tabs, swatches, the inline toolbar,
// What's new) swap the two before they read them.
import { afterEach, describe, expect, it } from "vitest";
import { readingArrow } from "@/lib/i18n/reading-arrow";

function row(direction?: "rtl" | "ltr") {
  const element = document.createElement("div");
  if (direction) element.style.direction = direction;
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("readingArrow", () => {
  it("swaps ArrowLeft and ArrowRight in a right-to-left row", () => {
    const rtl = row("rtl");
    expect(readingArrow("ArrowLeft", rtl)).toBe("ArrowRight");
    expect(readingArrow("ArrowRight", rtl)).toBe("ArrowLeft");
  });

  it("keeps them left to right, and without an element", () => {
    expect(readingArrow("ArrowLeft", row())).toBe("ArrowLeft");
    expect(readingArrow("ArrowRight", row("ltr"))).toBe("ArrowRight");
    expect(readingArrow("ArrowLeft", null)).toBe("ArrowLeft");
  });

  it("leaves every other key alone", () => {
    const rtl = row("rtl");
    for (const key of ["ArrowUp", "ArrowDown", "Home", "End", "Enter", "a"]) {
      expect(readingArrow(key, rtl)).toBe(key);
    }
  });
});
