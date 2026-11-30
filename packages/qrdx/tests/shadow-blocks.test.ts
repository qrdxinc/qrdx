// The shadow under the blocks finish (looks.ts resolveShadow): the side
// faces already reach BLOCK_DEPTH (0.2) of a module into the light gaps,
// and a copy shifted on top of them was refused outright until 30 Nov
// 2026, because even the default shadow at the full 0.3 shift missed jsQR
// in sharp 14 px renders on every body. A closer, lighter copy reads:
// under blocks it is shifted at most SHADOW_BLOCKS_OFFSET_MAX on each axis
// and its sliver stays within SHADOW_BLOCKS_INK_SHARE of the contrast
// (SHADOW_BLOCKS_INK_SHARE_DARK on a dark background), at every opacity.
//
// Measured 30 Nov 2026 on every body, sharp (resvg, 4 to 20 px per
// module, jsQR and ZXing) and through the camera model (4, 6 and 9 px,
// both decoders), with the copy shifted down-right, right, left and
// up-left: on white an ink at 0.2 of the contrast reads at shifts up to
// 0.15 modules (0.3 of the contrast misses sharp jsQR renders up-left on
// diamond, mosaic, rounded, leaf and horizontal-line from 0.1 to 0.15).
// Light modules on a dark background take 0.1: at 0.15 of the contrast
// random-dots and circle miss jsQR at 20 px. circle-mixed and star
// already miss a sharp jsQR render under blocks with no shadow at all,
// and a 5% to 10% grey copy 0.1 to 0.15 of a module away cost them
// another (circle-mixed at 6 px, star at 20 px); pacman lost a 20 px read
// to the rule's own ink 0.1 of a module up and left. Those three take
// none (BLOCKS_SHADOWLESS_BODIES). The misses don't grow steadily with the
// shift, so each body is read at 0.1 of a module as well as at the widest
// shift, in four directions. Nothing here may be loosened.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BLOCKS_SHADOWLESS_BODIES,
  fitShadowInk,
  getShadowRisk,
  resolveShadow,
} from "../src/looks";
import { getScanScore } from "../src/scan-score";
import type { QRProps } from "../types";
import {
  BODY_PATTERN,
  SHADOW_BLOCKS_INK_SHARE,
  SHADOW_BLOCKS_INK_SHARE_DARK,
  SHADOW_BLOCKS_OFFSET_MAX,
  SHADOW_OPACITY_PLAIN,
} from "../types/constants";
import { INVERTED } from "./support/catalog";
import { installFakeDom } from "./support/fake-dom";
import { SIZES, VALUES } from "./support/new-shapes";
import { renderSvg } from "./support/qr";
import { missedRenders } from "./support/sharp-capture";

const VALUE = "https://qrdx.dev/q/Ab3dE9x?utm=campaign";
const BLACK_ON_WHITE = { bgColor: "#ffffff", fgColor: "#000000" };
const BLOCKS = { ...BLACK_ON_WHITE, finish: "blocks" as const };
const MAX = SHADOW_BLOCKS_OFFSET_MAX;

/** A grey `value` (0 to 255) as a hex color. */
const grey = (value: number) =>
  `#${Math.round(value).toString(16).padStart(2, "0").repeat(3)}`;
/** The darkest opaque ink the blocks rule prints on white with black dots. */
const EDGE_INK = grey(255 * (1 - SHADOW_BLOCKS_INK_SHARE));
/**
 * The lightest opaque ink it prints with white dots on #111827, which reads
 * 23.6 to both decoders.
 */
const EDGE_INK_DARK = grey(23.6 + SHADOW_BLOCKS_INK_SHARE_DARK * (255 - 23.6));
/** Down-right, right, left and up-left, at 0.1 of a module and the widest shift. */
const SHIFTS = [0.1, MAX].flatMap((d) => [
  [d, d],
  [d, 0],
  [-d, 0],
  [-d, -d],
]) as [number, number][];

const TAKING = BODY_PATTERN.filter(
  (body) => !BLOCKS_SHADOWLESS_BODIES.has(body)
);

describe("the blocks rule's edge decodes on every body that takes it", () => {
  for (const body of TAKING) {
    it(`${body}: the darkest ink the rule prints, at 0.1 of a module and the widest shift, reads wherever the code reads`, async () => {
      const base = {
        ...BLOCKS,
        bodyPattern: body,
        level: "M" as const,
        size: 256,
      };
      const without = await missedRenders(base, VALUES, SIZES);
      for (const [dx, dy] of SHIFTS) {
        const shadow = { color: EDGE_INK, opacity: 1, dx, dy };
        // Drawn as picked: the test is of the edge itself
        expect(resolveShadow(shadow, base)).toMatchObject({
          opacity: 1,
          dx,
          dy,
        });
        const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
        expect(
          missed.filter((render) => !without.includes(render)),
          `${dx},${dy}`
        ).toEqual([]);
      }
    }, 600_000);
  }
});

describe("resolveShadow under the blocks finish", () => {
  const opacityOf = (shadow: QRProps["shadow"], code: object = BLOCKS) =>
    resolveShadow(shadow, code)?.opacity;

  it("draws the copy closer, on each axis, keeping its direction", () => {
    expect(resolveShadow({ dx: 0.3, dy: -0.3 }, BLOCKS)).toMatchObject({
      dx: MAX,
      dy: -MAX,
    });
    expect(resolveShadow({ dx: 0.1, dy: 0 }, BLOCKS)).toMatchObject({
      dx: 0.1,
      dy: 0,
    });
    expect(resolveShadow({ dx: 0, dy: 0 }, BLOCKS)).toBeNull();
  });

  it("holds the ink rule at every opacity, the plain range included", () => {
    // Black on white: the opacity is the ink's share of the contrast
    expect(opacityOf({ opacity: 0.3, color: "#000000" })).toBeCloseTo(
      SHADOW_BLOCKS_INK_SHARE,
      6
    );
    expect(opacityOf({ opacity: 0.1, color: "#000000" })).toBe(0.1);
    expect(opacityOf({ opacity: 1, color: EDGE_INK })).toBe(1);
    // The cyan of the offset print look reads a little dark for it
    const cyan = opacityOf({ opacity: 1, color: "#5cd6ff" }) ?? 0;
    expect(cyan).toBeGreaterThan(0.6);
    expect(cyan).toBeLessThan(1);
    // Light on dark: the smaller share, from the dark side
    expect(
      opacityOf(
        { opacity: 1, color: EDGE_INK_DARK },
        { ...INVERTED, finish: "blocks" }
      )
    ).toBeCloseTo(1, 1);
    expect(
      opacityOf(
        { opacity: 1, color: "#ffffff" },
        { ...INVERTED, finish: "blocks" }
      )
    ).toBeCloseTo(SHADOW_BLOCKS_INK_SHARE_DARK, 6);
  });

  it("takes no shadow with circle-mixed, pacman or star dots, or colors it can't read", () => {
    expect([...BLOCKS_SHADOWLESS_BODIES].sort()).toEqual([
      "circle-mixed",
      "pacman",
      "star",
    ]);
    for (const bodyPattern of BLOCKS_SHADOWLESS_BODIES) {
      const code = { ...BLOCKS, bodyPattern };
      expect(resolveShadow({}, code)).toBeNull();
      expect(getShadowRisk({ ...code, shadow: {} })).toMatchObject({
        reason: "blocks",
        cause: "dots",
      });
      expect(
        renderSvg({ value: VALUE, size: 256, ...code, shadow: {} })
      ).not.toContain('data-qrdx-look="shadow"');
      // Other finishes are as before
      expect(resolveShadow({}, { ...code, finish: "gloss" })).not.toBeNull();
    }
    const seeThrough = { ...BLOCKS, bgColor: "transparent" };
    expect(resolveShadow({}, seeThrough)).toBeNull();
    expect(getShadowRisk({ ...seeThrough, shadow: {} })).toMatchObject({
      reason: "blocks",
      cause: "colors",
    });
  });

  it("draws the fitted copy in the SVG", () => {
    const group = (props: Partial<QRProps>) =>
      /<g data-qrdx-look="shadow"[^>]*>/.exec(
        renderSvg({ value: VALUE, size: 256, ...props })
      )?.[0];
    const fitted = group({
      ...BLOCKS,
      shadow: { color: "#000000", opacity: 1, dx: 0.3, dy: 0.3 },
    });
    expect(fitted).toContain(
      `fill="#000000" opacity="${SHADOW_BLOCKS_INK_SHARE}"`
    );
    // The same shift a flat code draws when that close is picked
    const shift = (tag: string | undefined) =>
      /transform="([^"]+)"/.exec(tag ?? "")?.[1];
    expect(shift(fitted)).toBe(
      shift(group({ ...BLACK_ON_WHITE, shadow: { dx: MAX, dy: MAX } }))
    );
  });
});

describe("getShadowRisk and fitShadowInk under the blocks finish", () => {
  it("says how the copy was moved, and nothing for one drawn as picked", () => {
    const risk = getShadowRisk({ ...BLOCKS, shadow: {} });
    expect(risk).toMatchObject({
      reason: "adjusted",
      opacity: expect.closeTo(SHADOW_BLOCKS_INK_SHARE, 6),
      shift: { dx: MAX, dy: MAX },
    });
    expect(risk?.message).toContain("at 20% instead of 30%");
    expect(risk?.message).toContain(
      `at most ${MAX} of a module away instead of 0.2`
    );
    expect(risk?.message).toContain("blocks");
    // Only the shift moved: no ink to suggest
    const closer = getShadowRisk({
      ...BLOCKS,
      shadow: { color: EDGE_INK, opacity: 1, dx: 0.3, dy: 0 },
    });
    expect(closer).toMatchObject({
      reason: "adjusted",
      opacity: 1,
      ink: null,
      shift: { dx: MAX, dy: 0 },
    });
    expect(
      getShadowRisk({
        ...BLOCKS,
        shadow: { color: EDGE_INK, opacity: 1, dx: MAX, dy: -0.1 },
      })
    ).toBeNull();
  });

  it("names a lighter ink that is drawn as picked, at any opacity", () => {
    const ink = fitShadowInk("#000000", SHADOW_OPACITY_PLAIN, BLOCKS);
    expect(ink).toMatch(/^#[0-9a-f]{6}$/);
    expect(
      resolveShadow({ color: ink ?? "", opacity: SHADOW_OPACITY_PLAIN }, BLOCKS)
        ?.opacity
    ).toBe(SHADOW_OPACITY_PLAIN);
    expect(
      getShadowRisk({ ...BLOCKS, shadow: { color: "#000000", opacity: 0.4 } })
    ).toMatchObject({ ink });
    // No ink where the code takes no shadow
    expect(
      fitShadowInk("#000000", 1, { ...BLOCKS, bodyPattern: "star" })
    ).toBeNull();
  });
});

describe("the scan score under the blocks finish", () => {
  let uninstall: () => void;
  beforeAll(() => {
    uninstall = installFakeDom();
  });
  afterAll(() => uninstall());

  it("passes a shadow check that says how it was drawn, and warns where none is", async () => {
    const base = {
      value: VALUE,
      level: "M" as const,
      size: 256,
      margin: 4,
      ...BLOCKS,
    };
    const fitted = await getScanScore({ ...base, shadow: {} });
    const check = fitted.checks.find((item) => item.id === "shadow");
    expect(check?.passed).toBe(true);
    expect(check?.severity).toBeUndefined();
    expect(check?.message).toContain("at 20% instead of 30%");
    const star = await getScanScore({
      ...base,
      bodyPattern: "star",
      shadow: {},
    });
    const refused = star.checks.find((item) => item.id === "shadow");
    expect(refused).toMatchObject({ passed: true, severity: "warning" });
  });
});
