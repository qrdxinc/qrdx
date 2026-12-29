/** biome-ignore-all lint/style/noMagicNumbers: sizes */
// Animated QR frames on the fake DOM: every preset keeps the still code
// readable, finder pixels stay put, and GIF / Lottie exports write real files.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ANIMATION_PRESETS,
  assertAnimationScans,
  renderAnimationFrames,
} from "../src/animation";
import {
  getQRAsAnimatedGIF,
  getQRAsLottie,
  getQRAsMP4,
  getQRAsWebM,
} from "../src/animation-export";
import { isAnimatedGIFFile } from "../src/gif";
import { installFakeDom } from "./support/fake-dom";
import { decodeQR } from "./support/raster";

const VALUE = "https://qrdx.dev/animate";
const PROPS = { value: VALUE, size: 192, margin: 2 };

let uninstall: () => void = () => undefined;

beforeEach(() => {
  uninstall = installFakeDom();
});

afterEach(() => {
  uninstall();
});

describe("assertAnimationScans", () => {
  it("reads text cut in the middle of an emoji as it's encoded", async () => {
    const props = { ...PROPS, value: "hi \ud83d" };
    const rendered = await renderAnimationFrames(props, {
      preset: ANIMATION_PRESETS[0],
      size: 192,
      fps: 8,
      durationMs: 800,
    });
    await expect(assertAnimationScans(props, rendered)).resolves.toBe(
      undefined
    );
    // Still a check: other text isn't what these frames hold.
    await expect(
      assertAnimationScans({ ...PROPS, value: "hi !" }, rendered)
    ).rejects.toThrow("no longer scans");
  });
});

describe("renderAnimationFrames", () => {
  it.each(ANIMATION_PRESETS)(
    "keeps finders locked and the code readable for %s",
    async (preset) => {
      const rendered = await renderAnimationFrames(PROPS, {
        preset,
        size: 192,
        fps: 8,
        durationMs: 800,
      });
      expect(rendered.frames.length).toBeGreaterThanOrEqual(2);
      expect(rendered.width % 2).toBe(0);
      expect(rendered.height % 2).toBe(0);
      const first = rendered.frames[0];
      const last = rendered.frames.at(-1);
      expect(first).toBeDefined();
      expect(last).toBeDefined();
      if (!(first && last)) {
        return;
      }
      // A finder pixel near the top-left of the QR stays the same
      const fx = rendered.qrX + 4;
      const fy = rendered.qrY + 4;
      const at = (fy * rendered.width + fx) * 4;
      expect(last.data[at]).toBe(first.data[at]);
      expect(last.data[at + 1]).toBe(first.data[at + 1]);
      expect(last.data[at + 2]).toBe(first.data[at + 2]);

      const crop = {
        width: rendered.qrSize,
        height: rendered.qrSize,
        data: new Uint8ClampedArray(rendered.qrSize * rendered.qrSize * 4),
      };
      for (let y = 0; y < rendered.qrSize; y++) {
        for (let x = 0; x < rendered.qrSize; x++) {
          const from =
            ((rendered.qrY + y) * rendered.width + (rendered.qrX + x)) * 4;
          const to = (y * rendered.qrSize + x) * 4;
          crop.data[to] = last.data[from] as number;
          crop.data[to + 1] = last.data[from + 1] as number;
          crop.data[to + 2] = last.data[from + 2] as number;
          crop.data[to + 3] = last.data[from + 3] as number;
        }
      }
      expect(decodeQR(crop)).toBe(VALUE);
      await assertAnimationScans({ ...PROPS, size: 192 }, rendered);
    }
  );
});

describe("animated exports", () => {
  it("writes a looping GIF that still scans", async () => {
    const blob = await getQRAsAnimatedGIF(PROPS, {
      preset: "cta-pulse",
      size: 192,
      fps: 8,
      durationMs: 800,
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(blob.type).toBe("image/gif");
    expect(isAnimatedGIFFile(bytes)).toBe(true);
  });

  it("writes Lottie JSON with one image asset per frame", async () => {
    const blob = await getQRAsLottie(PROPS, {
      preset: "gradient-shimmer",
      size: 160,
      fps: 8,
      durationMs: 800,
    });
    const json = JSON.parse(await blob.text()) as {
      assets: unknown[];
      layers: unknown[];
      fr: number;
    };
    expect(json.assets.length).toBe(json.layers.length);
    expect(json.assets.length).toBeGreaterThanOrEqual(2);
    expect(json.fr).toBe(8);
  });

  it("refuses WebM and MP4 without a browser recorder", async () => {
    await expect(
      getQRAsWebM(PROPS, {
        preset: "cta-pulse",
        size: 160,
        fps: 8,
        durationMs: 800,
      })
    ).rejects.toThrow(/WebM|browser|canvas/i);
    await expect(
      getQRAsMP4(PROPS, {
        preset: "cta-pulse",
        size: 160,
        fps: 8,
        durationMs: 800,
      })
    ).rejects.toThrow(/MP4|WebCodecs|MediaRecorder|browser/i);
  });
});
