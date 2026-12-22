/** biome-ignore-all lint/style/noMagicNumbers: sizes and pixel values */
import { describe, expect, it } from "vitest";
import {
  encodeAnimatedGIF,
  isAnimatedGIFFile,
  isGIFFile,
  quantizeRGBA,
} from "../src/utils/gif";
import { isMP4File, muxAvcMp4 } from "../src/utils/mp4";
import { decodePng } from "../src/utils/png";
import { encodePNG } from "../src/utils/png-encode";

const solid = (
  width: number,
  height: number,
  r: number,
  g: number,
  b: number
) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    const at = pixel * 4;
    data[at] = r;
    data[at + 1] = g;
    data[at + 2] = b;
    data[at + 3] = 255;
  }
  return data;
};

describe("encodeAnimatedGIF", () => {
  it("writes a looping GIF with two frames", () => {
    const a = quantizeRGBA(solid(4, 4, 0, 0, 0), 4, 4);
    const b = quantizeRGBA(solid(4, 4, 255, 255, 255), 4, 4);
    const file = encodeAnimatedGIF(
      [
        { image: a, delayCs: 8 },
        { image: b, delayCs: 8 },
      ],
      0
    );
    expect(String.fromCharCode(...file.subarray(0, 6))).toBe("GIF89a");
    expect(isAnimatedGIFFile(file)).toBe(true);
    expect(isGIFFile(file)).toBe(false);
    const text = String.fromCharCode(...file);
    expect(text.includes("NETSCAPE2.0")).toBe(true);
  });

  it("rejects a single-size mismatch and an empty list", () => {
    const a = quantizeRGBA(solid(4, 4, 0, 0, 0), 4, 4);
    const b = quantizeRGBA(solid(5, 4, 0, 0, 0), 5, 4);
    expect(() => encodeAnimatedGIF([])).toThrow(RangeError);
    expect(() =>
      encodeAnimatedGIF([
        { image: a, delayCs: 8 },
        { image: b, delayCs: 8 },
      ])
    ).toThrow(RangeError);
  });
});

describe("encodePNG", () => {
  it("round-trips RGBA pixels", async () => {
    const data = solid(3, 2, 12, 34, 56);
    const file = await encodePNG(data, 3, 2);
    const decoded = await decodePng(file);
    expect(decoded?.width).toBe(3);
    expect(decoded?.height).toBe(2);
    expect(decoded?.data[0]).toBe(12);
    expect(decoded?.data[1]).toBe(34);
    expect(decoded?.data[2]).toBe(56);
  });
});

describe("muxAvcMp4", () => {
  it("writes an ftyp MP4", () => {
    const description = Uint8Array.of(1, 0x42, 0, 0x1f, 0xff, 0xe1, 0, 0);
    const file = muxAvcMp4(
      [{ data: Uint8Array.of(0, 0, 0, 1, 0x65), duration: 1000, key: true }],
      description,
      16,
      16,
      1000
    );
    expect(isMP4File(file)).toBe(true);
  });
});
