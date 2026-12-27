// The 3D scenes' scan score (components/scene/scene-score.ts): what it
// tells the engine about a faced scene's pixels, and that the engine's own
// pixel scorer grades a clean faced code Great from them. The pixels here
// are drawn by hand from the code's matrix, the way the stage's faced view
// lays the modules out (stage.ts codePixels): the code and its quiet zone,
// square, dark tops on dark modules and light ones elsewhere.
import { getScanScoreFromPixels } from "qrdx/core";
import { describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import {
  SCORE_CODE_WIDTH,
  sceneScoreProps,
} from "@/components/scene/scene-score";
import type { CodePixels } from "@/components/scene/stage";

const QUIET = 2;

/** A faced code as pixels: `dark` and `light` RGB, `noise` of each module's tone varied. */
function draw(
  link: string,
  dark: [number, number, number],
  light: [number, number, number],
  noise = 0,
): CodePixels {
  const { dark: modules, size } = getSceneMatrix(link);
  const across = size + 2 * QUIET;
  const width = SCORE_CODE_WIDTH;
  const data = new Uint8ClampedArray(width * width * 4);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  for (let py = 0; py < width; py++) {
    for (let px = 0; px < width; px++) {
      const column = Math.floor((px / width) * across) - QUIET;
      const row = Math.floor((py / width) * across) - QUIET;
      const isDark =
        column >= 0 &&
        row >= 0 &&
        column < size &&
        row < size &&
        Boolean(modules[row]?.[column]);
      const base = isDark ? dark : light;
      const vary = (rand() - 0.5) * noise;
      const i = (py * width + px) * 4;
      data[i] = base[0] + vary;
      data[i + 1] = base[1] + vary;
      data[i + 2] = base[2] + vary;
      data[i + 3] = 255;
    }
  }
  return {
    data,
    drawn: {
      colour: "mixed",
      frame: "petals",
      light: "day",
      link,
      scene: "flowers",
    },
    height: width,
    modules: size,
    quiet: QUIET,
    width,
  };
}

describe("the scenes' scan score", () => {
  it("tells the engine the link, level H, the quiet zone drawn and the measured colours", () => {
    const link = "https://qrdx.dev";
    const props = sceneScoreProps(
      draw(link, [0x1e, 0x3a, 0x26], [0xf6, 0xf0, 0xe8]),
      link,
    );
    expect(props).toMatchObject({
      value: link,
      level: "H",
      margin: QUIET,
      size: SCORE_CODE_WIDTH,
      fgColor: "#1e3a26",
      bgColor: "#f6f0e8",
    });
  });

  it("measures the middle tone, so a few odd modules don't move it", () => {
    const link = "https://qrdx.dev/menu";
    const props = sceneScoreProps(
      draw(link, [0x30, 0x20, 0x40], [0xf0, 0xf0, 0xf4], 30),
      link,
    );
    const channel = (hex: string, at: number) =>
      Number.parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16);
    expect(Math.abs(channel(props.fgColor as string, 0) - 0x30)).toBeLessThan(
      12,
    );
    expect(Math.abs(channel(props.bgColor as string, 2) - 0xf4)).toBeLessThan(
      12,
    );
  });

  it("scores a clean faced code as the engine scores the plain code for the same link", async () => {
    // The engine decodes each picture at 96, 160 and 320 px across: a long
    // link's dense code fails the smallest sizes whatever it's drawn as, so
    // the plain black and white code is the bar a scene has to meet
    for (const link of [
      "https://qrdx.dev",
      "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
    ]) {
      const scene = draw(link, [0x1e, 0x3a, 0x26], [0xf6, 0xf0, 0xe8], 16);
      const plain = draw(link, [0, 0, 0], [255, 255, 255]);
      const [ours, bar] = await Promise.all([
        getScanScoreFromPixels(sceneScoreProps(scene, link), scene),
        getScanScoreFromPixels(sceneScoreProps(plain, link), plain),
      ]);
      expect(ours.score, link).toBeGreaterThanOrEqual(bar.score - 5);
    }
    // And a short link's scene is Great
    const link = "https://qrdx.dev";
    const pixels = draw(link, [0x1e, 0x3a, 0x26], [0xf6, 0xf0, 0xe8], 16);
    const result = await getScanScoreFromPixels(
      sceneScoreProps(pixels, link),
      pixels,
    );
    expect(result.grade).toBe("great");
  }, 60_000);
  it("needs the pale floor near paper white: a long link on a dim floor scores under its plain code", async () => {
    // What went wrong at Night (16 Dec 2026): the engine sets the picture on
    // white paper, and a floor near 200 of 255 beside it reads as dark at
    // 160 px, so the quiet zone is lost. The tones are the ones measured in
    // the faced renders, before and after the top light was brought up to
    // Day's (lights.ts) and the faced picture lifted (stage.ts FACED_LIFT).
    const link =
      "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr";
    const score = async (pixels: CodePixels) =>
      (await getScanScoreFromPixels(sceneScoreProps(pixels, link), pixels))
        .score;
    const bar = await score(draw(link, [0, 0, 0], [255, 255, 255]));
    const dark: [number, number, number] = [0x18, 0x30, 0x20];
    // Night before: the tree's floor (200, 201, 210)
    expect(await score(draw(link, dark, [200, 201, 210]))).toBeLessThan(bar);
    // Night now: the village's floor, the bluest (224, 231, 249), the
    // cake's (237, 233, 232) and the tree's (241, 240, 246)
    for (const floor of [
      [224, 231, 249],
      [237, 233, 232],
      [241, 240, 246],
    ] as [number, number, number][]) {
      expect(
        await score(draw(link, dark, floor)),
        floor.join(" "),
      ).toBeGreaterThanOrEqual(bar);
    }
  });
});
