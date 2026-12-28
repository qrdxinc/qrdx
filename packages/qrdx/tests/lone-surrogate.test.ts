// Text cut in the middle of an emoji ("👋".slice(0, 1)) holds half a
// surrogate pair, which has no UTF-8 form. It's drawn as U+FFFD, as browsers
// and TextEncoder write it, instead of throwing encodeURI's "URI malformed".
import { describe, expect, it } from "vitest";
import { getQRSymbol } from "../src/helpers";
import { toSVGString } from "../src/svg";
import { decodeQR, rasterizeSvg } from "./support/raster";

const modules = (value: string) => getQRSymbol({ value }).modules;

describe("text with half a surrogate pair", () => {
  it.each([
    ["the first half, at the end", "hi \ud83d", "hi \ufffd"],
    ["the second half, at the start", "\ude00 hi", "\ufffd hi"],
    ["the first half, before a letter", "\ud83dx", "\ufffdx"],
    ["the halves the wrong way round", "\ude00\ud83d", "\ufffd\ufffd"],
    ["a half next to a whole emoji", "\ud83d😀\ude00", "\ufffd😀\ufffd"],
  ])("encodes %s as U+FFFD", (_, value, drawn) => {
    expect(modules(value)).toEqual(modules(drawn));
  });

  it("draws a code that reads back", () => {
    const svg = toSVGString({ value: "hi \ud83d", size: 256, margin: 4 });
    expect(decodeQR(rasterizeSvg(svg))).toBe("hi \ufffd");
  });

  it("leaves whole characters alone", () => {
    const value = "Zażółć 你好 👩‍👩‍👧 😀";
    const svg = toSVGString({ value, size: 512, margin: 4 });
    expect(decodeQR(rasterizeSvg(svg))).toBe(value);
  });
});
