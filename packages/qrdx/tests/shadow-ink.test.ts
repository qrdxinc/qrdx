// The shadow's ink rule (looks.ts resolveShadow, getShadowRisk,
// fitShadowInk): above SHADOW_OPACITY_PLAIN a shadow is an ink, drawn as
// opaque as its lightness allows. What shows of the copy is the sliver it
// lays over the light modules next to the dark ones, so to every decoder's
// grey the ink over the background may read no further from the
// background than SHADOW_INK_SHARE of the way to the dots.
//
// Measured 29 Nov 2026 on every body shape, sharp (resvg, 4 to 20 px per
// module, jsQR and ZXing) and through the camera model (4, 6 and 9 px):
// on white an ink at 0.4 of the contrast reads wherever the code reads
// without one at shifts up to 0.4 modules on both axes; at 0.5 of the
// contrast the 9 px sharp renders miss in both decoders at every shift,
// and at 0.5 modules the 14 px renders miss. Light modules on a dark
// background take less: at 0.3 modules on both axes an ink at 0.2 of the
// contrast reads on every body, at 0.25 the star misses jsQR at 20 px and
// at 0.3 the stitch and pixel do, and at 0.4 modules even 0.4 of the
// contrast misses in both decoders, so the shift keeps its 0.3 cap. The
// edges are pinned here on every body.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createQRArtImage } from "../src/art";
import { fitShadowInk, getShadowRisk, resolveShadow } from "../src/looks";
import { getScanScore } from "../src/scan-score";
import { parseSvgMarkup, type SvgNode } from "../src/utils/svg-geometry";
import type { QRProps } from "../types";
import {
  BODY_PATTERN,
  MODULE_FINISHES,
  SHADOW_INK_SHARE,
  SHADOW_INK_SHARE_DARK,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_PLAIN,
} from "../types/constants";
import { PALETTE_PRESETS } from "../types/palettes";
import { INVERTED } from "./support/catalog";
import { installFakeDom } from "./support/fake-dom";
import { SIZES, VALUES } from "./support/new-shapes";
import { renderSvg } from "./support/qr";
import { rasterizeSvg } from "./support/raster";
import { missedRenders } from "./support/sharp-capture";

const VALUE = "https://qrdx.dev/q/Ab3dE9x?utm=campaign";
const WHITE_ON_BLACK = { bgColor: "#ffffff", fgColor: "#000000" };

/** The grey that reads exactly `share` of the way from white to black. */
const greyAt = (share: number) =>
  `#${Math.round(255 * (1 - share))
    .toString(16)
    .padStart(2, "0")
    .repeat(3)}`;
/** The darkest ink the rule prints opaque on white with black dots. */
const EDGE_INK = greyAt(SHADOW_INK_SHARE);

describe("the ink rule's edge decodes on every body", () => {
  for (const body of BODY_PATTERN) {
    it(`${body}: the darkest opaque ink at the widest shift reads wherever the code reads`, async () => {
      const base = { bodyPattern: body, level: "M" as const, size: 256 };
      const without = await missedRenders(base, VALUES, SIZES);
      for (const [dx, dy] of [
        [SHADOW_OFFSET_MAX, SHADOW_OFFSET_MAX],
        [SHADOW_OFFSET_MAX, 0],
        [-SHADOW_OFFSET_MAX, 0],
      ]) {
        const shadow = { color: EDGE_INK, opacity: 1, dx, dy };
        // The rule draws this ink as picked: the test is of the edge itself
        expect(resolveShadow(shadow, WHITE_ON_BLACK)?.opacity).toBe(1);
        const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
        expect(
          missed.filter((render) => !without.includes(render)),
          `${dx},${dy}`
        ).toEqual([]);
      }
    }, 600_000);
  }

  it.each(["square", "circle", "rounded", "stitch", "pixel"] as const)(
    "%s, light on dark: the edge ink reads wherever the code reads",
    async (body) => {
      const base = {
        bodyPattern: body,
        level: "M" as const,
        size: 256,
        ...INVERTED,
      };
      const without = await missedRenders(base, VALUES, SIZES);
      // #111827 reads 23.6 to both decoders; the edge ink sits the dark
      // share of the way to white
      const ink = `#${Math.round(23.6 + SHADOW_INK_SHARE_DARK * (255 - 23.6))
        .toString(16)
        .padStart(2, "0")
        .repeat(3)}`;
      const shadow = {
        color: ink,
        opacity: 1,
        dx: SHADOW_OFFSET_MAX,
        dy: SHADOW_OFFSET_MAX,
      };
      expect(resolveShadow(shadow, INVERTED)?.opacity).toBeCloseTo(1, 1);
      const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
      expect(missed.filter((render) => !without.includes(render))).toEqual([]);
    },
    600_000
  );
});

// The other looks added in the same round: a palette paint on the dots
// (src/palette.ts) keeps the copy in the ink's one color, and a finish
// (src/module-finish.tsx) has the copy follow its footprint. The ink rule
// reads every palette color as a dot color, so a light palette color
// leaves less room; the finish changes the footprint, not the sliver's
// darkness. Each is read at the rule's edge, as the plain bodies are.
describe("the ink with a palette body and with each finish", () => {
  const spectrum = PALETTE_PRESETS.find((item) => item.id === "spectrum")
    ?.colors as readonly string[];
  const palette = { type: "palette" as const, colors: [...spectrum] };
  // Blocks take no shadow at all (the refusal below)
  const finishes = MODULE_FINISHES.filter(
    (finish) => finish !== "flat" && finish !== "blocks"
  );

  it("draws no copy under the blocks finish, at any opacity, and says why", () => {
    const code = { ...WHITE_ON_BLACK, finish: "blocks" as const };
    for (const shadow of [{ opacity: 0.3 }, { opacity: 1, color: EDGE_INK }]) {
      expect(resolveShadow(shadow, code)).toBeNull();
      expect(getShadowRisk({ ...code, shadow })?.reason).toBe("blocks");
      expect(
        renderSvg({ value: VALUE, size: 256, finish: "blocks", shadow })
      ).not.toContain('data-qrdx-look="shadow"');
    }
    // Measured 30 Nov 2026 on square, rounded, stitch and pixel: at the
    // 0.3 shift even the default shadow (black at 30%) and an ink at 0.2
    // of the contrast miss jsQR in sharp 14 px renders under blocks
    expect(
      getShadowRisk({ ...WHITE_ON_BLACK, finish: "gloss", shadow: {} })
    ).toBeNull();
  });

  it("reads a palette's lightest color as a dot color and lowers the ink for it", () => {
    const code = { bgColor: "#ffffff", fgColor: palette };
    const lowered = resolveShadow({ color: EDGE_INK, opacity: 1 }, code);
    expect(lowered?.opacity).toBeLessThan(1);
    expect(lowered?.opacity).toBeGreaterThanOrEqual(SHADOW_OPACITY_PLAIN);
    // Drawn as picked once the ink stays within the lightest color's room
    const ink = fitShadowInk(EDGE_INK, 1, code);
    expect(ink).not.toBeNull();
    expect(resolveShadow({ color: ink ?? "", opacity: 1 }, code)?.opacity).toBe(
      1
    );
  });

  it.each(["stitch", "pixel", "square", "circle"] as const)(
    "%s with the spectrum palette: the ink the rule prints solid reads wherever the code reads",
    async (body) => {
      const base = {
        bodyPattern: body,
        level: "M" as const,
        size: 256,
        fgColor: palette,
      };
      const ink = fitShadowInk(EDGE_INK, 1, base) as string;
      const shadow = {
        color: ink,
        opacity: 1,
        dx: SHADOW_OFFSET_MAX,
        dy: SHADOW_OFFSET_MAX,
      };
      expect(resolveShadow(shadow, base)?.opacity).toBe(1);
      const without = await missedRenders(base, VALUES, SIZES);
      const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
      expect(missed.filter((render) => !without.includes(render))).toEqual([]);
    },
    600_000
  );

  for (const finish of finishes) {
    it.each(["stitch", "pixel", "square", "rounded"] as const)(
      `%s with the ${finish} finish: the darkest opaque ink at the widest shift reads wherever the code reads`,
      async (body) => {
        const base = {
          bodyPattern: body,
          level: "M" as const,
          size: 256,
          finish,
        };
        const shadow = {
          color: EDGE_INK,
          opacity: 1,
          dx: SHADOW_OFFSET_MAX,
          dy: SHADOW_OFFSET_MAX,
        };
        expect(resolveShadow(shadow, base)?.opacity).toBe(1);
        const svg = renderSvg({ ...base, value: VALUE, shadow });
        expect(svg).toContain('data-qrdx-look="shadow"');
        const without = await missedRenders(base, VALUES, SIZES);
        const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
        expect(missed.filter((render) => !without.includes(render))).toEqual(
          []
        );
      },
      600_000
    );
  }
});

describe("resolveShadow draws an ink as opaque as its lightness allows", () => {
  const opacityOf = (shadow: QRProps["shadow"], code = WHITE_ON_BLACK) =>
    resolveShadow(shadow, code)?.opacity;

  it("keeps the plain range as it always was, in any color", () => {
    expect(opacityOf({ opacity: SHADOW_OPACITY_PLAIN })).toBe(
      SHADOW_OPACITY_PLAIN
    );
    expect(opacityOf({ opacity: 0.35, color: "#000000" })).toBe(0.35);
    expect(opacityOf({ opacity: 0.1, color: "#ff0000" })).toBe(0.1);
    // Without the code's colors, as picked (an editor's slider)
    expect(resolveShadow({ opacity: 1 })?.opacity).toBe(SHADOW_OPACITY_MAX);
  });

  it("prints a light ink solid and lowers a dark one toward the plain range", () => {
    expect(opacityOf({ opacity: 1, color: EDGE_INK })).toBe(1);
    expect(opacityOf({ opacity: 1, color: "#5cd6ff" })).toBe(1);
    expect(opacityOf({ opacity: 1, color: "#000000" })).toBe(
      SHADOW_OPACITY_PLAIN
    );
    // #666666 reads 102: 0.4 × 255 of room over 153 of distance
    expect(opacityOf({ opacity: 1, color: "#666666" })).toBeCloseTo(
      (SHADOW_INK_SHARE * 255) / 153,
      6
    );
    // Picked below the ceiling: as picked
    expect(opacityOf({ opacity: 0.6, color: "#666666" })).toBe(0.6);
  });

  it("reads the room from the lowest contrast: every stop, the eyes too", () => {
    const stops = (...colors: string[]) => ({
      type: "linear" as const,
      angle: 0,
      stops: colors.map((color, index) => ({
        color,
        offset: (index * 100) / (colors.length - 1),
      })),
    });
    // Grey dots halve the room black dots leave
    expect(
      opacityOf({ opacity: 1, color: "#cccccc" }, { fgColor: "#808080" })
    ).toBeLessThan(opacityOf({ opacity: 1, color: "#cccccc" }) ?? 0);
    expect(
      opacityOf(
        { opacity: 1, color: "#cccccc" },
        { fgColor: stops("#000000", "#808080") }
      )
    ).toBe(opacityOf({ opacity: 1, color: "#cccccc" }, { fgColor: "#808080" }));
    expect(
      opacityOf(
        { opacity: 1, color: "#cccccc" },
        { fgColor: "#000000", eyeColor: "#808080" }
      )
    ).toBe(opacityOf({ opacity: 1, color: "#cccccc" }, { fgColor: "#808080" }));
    expect(
      opacityOf(
        { opacity: 1, color: "#cccccc" },
        { fgColor: "#000000", eyeColors: { topLeft: { inner: "#808080" } } }
      )
    ).toBe(opacityOf({ opacity: 1, color: "#cccccc" }, { fgColor: "#808080" }));
  });

  it("stays in the plain range where a paint can't be read", () => {
    const photo =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    for (const code of [
      { bgColor: "transparent", fgColor: "#000000" },
      { bgColor: "#ffffff80", fgColor: "#000000" },
      { bgColor: { type: "image" as const, src: photo }, fgColor: "#000000" },
      { bgColor: "#ffffff", fgColor: { type: "image" as const, src: photo } },
      { bgColor: "#ffffff", fgColor: "#ffffff" },
    ]) {
      expect(opacityOf({ opacity: 1, color: EDGE_INK }, code)).toBe(
        SHADOW_OPACITY_PLAIN
      );
    }
  });

  it("light on dark: a smaller share, from the dark side", () => {
    expect(opacityOf({ opacity: 1, color: "#ffffff" }, INVERTED)).toBe(
      SHADOW_OPACITY_PLAIN
    );
    // #333333 reads 51: 27 past the background, within 0.2 × 231 of room
    expect(opacityOf({ opacity: 1, color: "#333333" }, INVERTED)).toBe(1);
    // #808080 reads 128: 104 past it, over the room, so lowered
    expect(opacityOf({ opacity: 1, color: "#808080" }, INVERTED)).toBeCloseTo(
      (SHADOW_INK_SHARE_DARK * (255 - 23.6)) / (128 - 23.6),
      2
    );
    // Dark dots on a light background keep the larger share
    expect(
      opacityOf({ opacity: 1, color: "#808080" }, WHITE_ON_BLACK)
    ).toBeGreaterThan(0.75);
  });
});

describe("getShadowRisk and fitShadowInk", () => {
  it("is null without a shadow, in the plain range, or when drawn as picked", () => {
    expect(getShadowRisk({ ...WHITE_ON_BLACK })).toBeNull();
    expect(
      getShadowRisk({ ...WHITE_ON_BLACK, shadow: { opacity: 0.4 } })
    ).toBeNull();
    expect(
      getShadowRisk({
        ...WHITE_ON_BLACK,
        shadow: { opacity: 1, color: EDGE_INK },
      })
    ).toBeNull();
    expect(
      getShadowRisk({ ...WHITE_ON_BLACK, shadow: { opacity: 1, dx: 0, dy: 0 } })
    ).toBeNull();
  });

  it("says how far a dark ink was lowered and names a lighter one", () => {
    const risk = getShadowRisk({
      ...WHITE_ON_BLACK,
      shadow: { opacity: 1, color: "#000000" },
    });
    expect(risk).toMatchObject({
      reason: "adjusted",
      opacity: SHADOW_OPACITY_PLAIN,
      ink: EDGE_INK,
    });
    expect(risk?.message).toContain("Shadow drawn at 40% instead of 100%");
    expect(risk?.fix).toContain(EDGE_INK);
  });

  it("keeps the ink's hue when it lightens it", () => {
    const ink = fitShadowInk("#1e3a8a", 1, WHITE_ON_BLACK);
    expect(ink).toMatch(/^#[0-9a-f]{6}$/);
    // The suggestion is drawn as picked
    expect(
      resolveShadow({ opacity: 1, color: ink ?? "" }, WHITE_ON_BLACK)?.opacity
    ).toBe(1);
    // Still a blue: more blue than red
    const [r, b] = [ink?.slice(1, 3), ink?.slice(5, 7)].map((hex) =>
      Number.parseInt(hex ?? "0", 16)
    );
    expect(b).toBeGreaterThan(r);
    expect(fitShadowInk("#1e3a8a", 0.3, WHITE_ON_BLACK)).toBeNull();
    expect(
      fitShadowInk("#1e3a8a", 1, { bgColor: "transparent", fgColor: "#000" })
    ).toBeNull();
  });
});

describe("the ink in the drawing", () => {
  it("draws an opaque ink in one solid group, and a lowered one at the opacity drawn", () => {
    const base = { value: VALUE, level: "M" as const, size: 256 };
    expect(
      renderSvg({
        ...base,
        shadow: { color: "#5cd6ff", opacity: 1, dx: 0.3, dy: 0.3 },
      })
    ).toContain('data-qrdx-look="shadow" fill="#5cd6ff" opacity="1"');
    expect(
      renderSvg({
        ...base,
        shadow: { color: "#000000", opacity: 1, dx: 0.3, dy: 0.3 },
      })
    ).toContain('data-qrdx-look="shadow" fill="#000000" opacity="0.4"');
    // The plain range draws exactly as before
    expect(
      renderSvg({ ...base, shadow: { color: "#7c2d12", opacity: 0.3 } })
    ).toContain('data-qrdx-look="shadow" fill="#7c2d12" opacity="0.3"');
  });

  it("with art, the ink copies the eyes only (the dots are the picture)", () => {
    const image = createQRArtImage(
      rasterizeSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#1d4ed8"/></svg>',
        { width: 320, background: null }
      ),
      { maxSize: 160 }
    );
    const shadow = { color: "#5cd6ff", opacity: 1, dx: 0.3, dy: 0.3 };
    const base = { value: VALUE, level: "H" as const, size: 256, shadow };
    /** The shadow group's shapes (the default body draws circles, not a path). */
    const SHAPES = new Set(["path", "circle", "rect", "polygon", "ellipse"]);
    const groupOf = (svg: string) => {
      const find = (node: SvgNode): SvgNode | null => {
        if (node.attrs["data-qrdx-look"] === "shadow") {
          return node;
        }
        for (const child of node.children) {
          const found = find(child);
          if (found) {
            return found;
          }
        }
        return null;
      };
      const group = find(parseSvgMarkup(svg) as SvgNode);
      expect(group).not.toBeNull();
      let shapes = 0;
      const walk = (node: SvgNode) => {
        if (SHAPES.has(node.name)) {
          shapes += 1;
        }
        for (const child of node.children) {
          walk(child);
        }
      };
      walk(group as SvgNode);
      return { shapes, opacity: group?.attrs.opacity };
    };
    const plain = groupOf(renderSvg(base));
    const art = groupOf(
      renderSvg({
        ...base,
        art: { mode: "logo", variant: "badge", image, intensity: 0.5 },
      })
    );
    // The dots are gone from the copy; the eyes stay, opaque
    expect(art.shapes).toBeLessThan(plain.shapes / 2);
    expect(art.shapes).toBeGreaterThan(0);
    expect(art.opacity).toBe("1");
  });
});

describe("the scan score reports a lowered ink", () => {
  let uninstall: () => void;
  beforeAll(() => {
    uninstall = installFakeDom();
  });
  afterAll(() => uninstall());

  it("passes a shadow check that names the opacity drawn, and nothing when drawn as picked", async () => {
    const base = {
      value: VALUE,
      level: "M" as const,
      size: 256,
      margin: 4,
      ...WHITE_ON_BLACK,
    };
    const lowered = await getScanScore({
      ...base,
      shadow: { color: "#000000", opacity: 1, dx: 0.3, dy: 0.3 },
    });
    const check = lowered.checks.find((item) => item.id === "shadow");
    expect(check?.passed).toBe(true);
    expect(check?.message).toContain("40% instead of 100%");
    const asPicked = await getScanScore({
      ...base,
      shadow: { color: EDGE_INK, opacity: 1, dx: 0.3, dy: 0.3 },
    });
    expect(
      asPicked.checks.find((item) => item.id === "shadow")
    ).toBeUndefined();
  });
});
