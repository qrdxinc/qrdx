// The Shadow section and the preview's dots toolbar share ShadowControl
// (control-sections/shadow-section.tsx). Above the plain range a shadow is
// an ink the engine draws as opaque as its lightness allows (qrdx
// getShadowRisk): the control shows the opacity drawn next to the one
// picked, with the closest ink that would print as picked, and offers the
// two looks (a soft shadow, an offset print) in one tap.
import { fitShadowInk } from "qrdx";
import {
  SHADOW_BLOCKS_INK_SHARE,
  SHADOW_BLOCKS_OFFSET_MAX,
  SHADOW_OPACITY_PLAIN,
} from "qrdx/types";
import { describe, expect, it, vi } from "vitest";
import {
  SHADOW_PRESETS,
  shadowDrawnAt,
  shadowDrawnOpacity,
  shadowPresetOf,
} from "@/components/editor/control-sections/shadow-rules";
import {
  ShadowControl,
  shadowSummary,
} from "@/components/editor/control-sections/shadow-section";
import { defaultThemeState } from "@/config/qr";
import type { QRStyle } from "@/types/theme";
import { renderIntl } from "../support/intl";

// The color control's focus store reads the panel's tab from the URL
vi.mock("@/lib/hooks/use-controls-tab-from-url", () => ({
  useControlsTabFromUrl: () => ({
    tab: "customisations",
    handleSetTab: () => undefined,
    aiAvailable: false,
  }),
}));

const style = (extra: Partial<QRStyle>): QRStyle => ({
  ...defaultThemeState.styles,
  bgColor: "#ffffff",
  fgColor: "#000000",
  ...extra,
});

const render = (extra: Partial<QRStyle>) =>
  renderIntl(<ShadowControl onChange={() => undefined} style={style(extra)} />);

describe("the shadow's ink rule in the editor", () => {
  it("reads the opacity drawn from the style's colors", () => {
    expect(shadowDrawnOpacity(style({}))).toBeNull();
    expect(shadowDrawnOpacity(style({ shadow: { opacity: 0.3 } }))).toBe(0.3);
    expect(
      shadowDrawnOpacity(style({ shadow: { opacity: 1, color: "#000000" } })),
    ).toBe(SHADOW_OPACITY_PLAIN);
    expect(
      shadowDrawnOpacity(style({ shadow: { opacity: 1, color: "#5cd6ff" } })),
    ).toBe(1);
    expect(
      shadowSummary({ opacity: 1, color: "#000000" }, "Off", style({})),
    ).toBe("40%");
    expect(shadowSummary({ opacity: 1, color: "#000000" }, "Off")).toBe("100%");
  });

  it("says how far a dark ink was lowered, with a lighter ink to pick", () => {
    expect(shadowDrawnAt(style({}))).toBeNull();
    expect(shadowDrawnAt(style({ shadow: { opacity: 0.4 } }))).toBeNull();
    expect(
      shadowDrawnAt(style({ shadow: { opacity: 1, color: "#5cd6ff" } })),
    ).toBeNull();
    // Black can only be the plain shadow; a dark blue goes a little further
    expect(
      shadowDrawnAt(style({ shadow: { opacity: 1, color: "#000000" } })),
    ).toEqual({ opacity: SHADOW_OPACITY_PLAIN, ink: "#999999" });
    const ink = fitShadowInk("#1e3a8a", 1, {
      bgColor: "#ffffff",
      fgColor: "#000000",
    });
    const blue = shadowDrawnAt(
      style({ shadow: { opacity: 1, color: "#1e3a8a" } }),
    );
    expect(blue?.ink).toBe(ink);
    expect(blue?.opacity).toBeGreaterThan(SHADOW_OPACITY_PLAIN);
    expect(blue?.opacity).toBeLessThan(0.6);
  });

  it("knows its two looks", () => {
    expect(shadowPresetOf(undefined)).toBeNull();
    expect(shadowPresetOf({ ...SHADOW_PRESETS.soft })).toBe("soft");
    expect(shadowPresetOf({ ...SHADOW_PRESETS.print })).toBe("print");
    expect(shadowPresetOf({ ...SHADOW_PRESETS.print, dx: 0.2 })).toBeNull();
    // The print's ink prints solid next to black dots on white
    expect(shadowDrawnOpacity(style({ shadow: SHADOW_PRESETS.print }))).toBe(1);
  });
});

describe("the Shadow control", () => {
  it("shows the opacity drawn and the lighter ink for a dark ink", () => {
    const html = render({ shadow: { opacity: 1, color: "#000000" } });
    expect(html).toContain(
      "Drawn at 40% instead of 100% so the code still scans",
    );
    expect(html).toContain(`data-shadow-drawn="${SHADOW_OPACITY_PLAIN}"`);
    expect(html).toContain("#999999".toUpperCase());
    expect(html).toContain("Offset print");
    expect(html).toContain("Soft shadow");
    // A dark blue keeps its hue in the ink offered
    const blue = render({ shadow: { opacity: 1, color: "#1e3a8a" } });
    const ink = fitShadowInk("#1e3a8a", 1, {
      bgColor: "#ffffff",
      fgColor: "#000000",
    }) as string;
    expect(blue).toContain(`Use ${ink.toUpperCase()}, the closest ink`);
  });

  it("says nothing more for a shadow drawn as picked", () => {
    const html = render({ shadow: { ...SHADOW_PRESETS.print } });
    expect(html).not.toContain("Drawn at");
    expect(html).toContain('aria-pressed="true"');
    const plain = render({ shadow: { opacity: 0.3 } });
    expect(plain).not.toContain("Drawn at");
  });

  it("under the blocks finish, says the shadow is drawn closer and lighter", () => {
    const blocks = style({
      finish: "blocks",
      shadow: { ...SHADOW_PRESETS.soft },
    });
    // Black at 30%, 0.2 away: drawn at 20%, 0.15 away
    expect(shadowDrawnAt(blocks)).toMatchObject({
      opacity: expect.closeTo(SHADOW_BLOCKS_INK_SHARE, 6),
      shift: { dx: SHADOW_BLOCKS_OFFSET_MAX, dy: SHADOW_BLOCKS_OFFSET_MAX },
    });
    expect(shadowSummary(blocks.shadow, "Off", blocks)).toBe("20%");
    const html = render({
      finish: "blocks",
      shadow: { ...SHADOW_PRESETS.soft },
    });
    expect(html).toContain(
      "Under the blocks finish a shadow is drawn at most 15% away",
    );
    expect(html).toContain("Drawn at 20% instead of 30%");
    expect(html).toContain("Offset print");
    expect(html).not.toContain("Won&#x27;t scan here");
    // Only the shift moved: no opacity line
    const close = render({
      finish: "blocks",
      shadow: { color: "#cccccc", opacity: 1, dx: 0.3, dy: 0.3 },
    });
    expect(close).toContain("at most 15% away");
    expect(close).not.toContain("Drawn at");
    // Within its range nothing is said
    const asPicked = render({
      finish: "blocks",
      shadow: { color: "#cccccc", opacity: 1, dx: 0.1, dy: 0.1 },
    });
    expect(asPicked).not.toContain("at most 15% away");
    expect(asPicked).not.toContain("Drawn at");
  });

  it("says why no shadow is drawn with star or circle-mixed dots under blocks, and keeps the switch usable", () => {
    const html = render({
      finish: "blocks",
      bodyPattern: "star",
      shadow: { opacity: 1, color: "#5cd6ff" },
    });
    expect(html).toContain("Won&#x27;t scan here");
    expect(html).toContain("with these dots under the blocks finish");
    expect(html).not.toContain("Offset print");
    expect(html).toContain('aria-checked="true"');
    // The switch's own attribute (its classes name `disabled:` states too)
    const off = render({ finish: "blocks", bodyPattern: "circle-mixed" });
    expect(off).toMatch(/role="switch"[^>]* disabled=""/);
    const seeThrough = render({
      finish: "blocks",
      bgColor: "transparent",
      shadow: {},
    });
    expect(seeThrough).toContain("on a picture or a see-through color");
    expect(
      render({
        finish: "gloss",
        bodyPattern: "star",
        shadow: { opacity: 0.3 },
      }),
    ).toContain("Offset print");
    expect(render({ finish: "blocks" })).not.toMatch(
      /role="switch"[^>]* disabled=""/,
    );
  });

  it("offers the full range of opacity", () => {
    const html = render({ shadow: { opacity: 1, color: "#5cd6ff" } });
    expect(html).toContain("100%");
  });
});
