// The palette paint through the app: the picker's palette helpers (lib/
// paint/palette.ts), the contrast fix moving each color, links carrying a
// palette, saved themes and the editor's chat context accepting one, the
// REST API and MCP style taking one on fgColor and refusing a bad one, the
// Get code snippets noting it, and the dot-size floor it needs.
import {
  getNormalizedColor,
  PALETTE_COLORS_MAX,
  PALETTE_MODULE_SCALE_FLOOR,
  PALETTE_PRESETS,
  type PalettePaint,
} from "qrdx";
import { describe, expect, it } from "vitest";
import {
  cliSnippet,
  imageSnippet,
  jsxSnippet,
  mcpSnippet,
  type SnippetInput,
} from "@/components/editor/action-bar/code-snippets";
import { dotSize } from "@/components/editor/control-sections/dot-size-section";
import { editorContextSchema } from "@/lib/ai/agent/editor-context";
import { makeScannable, paintSafety } from "@/lib/paint/contrast";
import {
  addPaletteColor,
  applyPreset,
  paletteToStops,
  presetOf,
  removePaletteColor,
  setPaletteColor,
  setPaletteMode,
  shadesPalette,
  shufflePalette,
  toPalette,
} from "@/lib/paint/palette";
import { paintColors } from "@/lib/paint/swatches";
import { decodeStyleParam, encodeStyleParam } from "@/lib/playground-style";
import { parseApiStyle } from "@/lib/qr-api/style";
import { type ThemeStyles, themeStylePropsSchema } from "@/types/theme";

const FOUR = ["#1d4ed8", "#b91c1c", "#065f46", "#6d28d9"];
const palette = (over: Partial<PalettePaint> = {}): PalettePaint => ({
  type: "palette",
  colors: [...FOUR],
  ...over,
});

describe("the picker's palette helpers", () => {
  it("turns a solid color into shades of itself, a gradient into its stops, and back", () => {
    const fromSolid = toPalette("#1d4ed8", "#1d4ed8");
    expect(fromSolid.type).toBe("palette");
    expect(fromSolid.colors).toHaveLength(4);
    expect(fromSolid.colors[0]).toBe("#1d4ed8");
    expect(fromSolid.mode).toBe("groups");
    const fromGradient = toPalette(
      {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#b91c1c", offset: 100 },
          { color: "#1d4ed8", offset: 0 },
          { color: "#1D4ED8", offset: 50 },
        ],
      },
      "#000000",
    );
    expect(fromGradient.colors).toEqual(["#1d4ed8", "#b91c1c"]);
    expect(toPalette(palette({ seed: 3 }), "#000")).toEqual(
      palette({ seed: 3 }),
    );
    expect(paletteToStops(palette())).toEqual([
      { color: "#1d4ed8", offset: 0 },
      { color: "#b91c1c", offset: 33 },
      { color: "#065f46", offset: 67 },
      { color: "#6d28d9", offset: 100 },
    ]);
    // A picture: its underlay, else the target (shades start from it)
    expect(
      toPalette(
        {
          type: "image",
          src: "data:image/png;base64,AA==",
          fit: "cover",
          scale: 1,
          position: "center",
          opacity: 1,
        },
        "#1d4ed8",
      ).colors[0],
    ).toBe("#1d4ed8");
  });

  it("edits colors between 2 and 8, keeping the selection sensible", () => {
    expect(setPaletteColor(palette(), 1, "#000000").colors[1]).toBe("#000000");
    expect(setPaletteColor(palette(), 9, "#000000")).toEqual(palette());
    const added = addPaletteColor(palette(), 1);
    expect(added?.index).toBe(2);
    expect(added?.paint.colors).toHaveLength(5);
    expect(added?.paint.colors[2]).not.toBe("#b91c1c");
    let full: PalettePaint = palette();
    while (full.colors.length < PALETTE_COLORS_MAX) {
      full = addPaletteColor(full, full.colors.length - 1)?.paint ?? full;
    }
    expect(full.colors).toHaveLength(PALETTE_COLORS_MAX);
    expect(addPaletteColor(full, 0)).toBeNull();
    const removed = removePaletteColor(palette(), 3);
    expect(removed?.paint.colors).toEqual(FOUR.slice(0, 3));
    expect(removed?.index).toBe(2);
    expect(
      removePaletteColor(palette({ colors: ["#000", "#111"] }), 0),
    ).toBeNull();
  });

  it("switches the mode, shuffles the seed, builds shades and applies presets", () => {
    expect(setPaletteMode(palette(), "rows").mode).toBe("rows");
    const shuffled = shufflePalette(palette({ seed: 5 }), () => 0.5);
    expect(shuffled.seed).not.toBe(5);
    expect(shuffled.colors).toEqual(FOUR);
    // A roll that lands on the current seed moves off it
    expect(shufflePalette(palette({ seed: 0 }), () => 0).seed).toBe(1);
    const shades = shadesPalette(palette({ mode: "groups" }), 1);
    expect(shades?.mode).toBe("tones");
    expect(shades?.colors).toHaveLength(4);
    expect(shades?.colors[0]).toBe("#b91c1c");
    expect(shadesPalette(palette({ colors: ["nope", "#000"] }), 0)).toBeNull();
    expect(presetOf(palette())).toBeNull();
    const ink = applyPreset(palette({ mode: "rows", seed: 2 }), "ink");
    expect(presetOf(ink)).toBe("ink");
    expect(ink.mode).toBe("rows");
    expect(ink.seed).toBe(2);
    expect(applyPreset(palette(), "nope")).toEqual(palette());
    expect(PALETTE_PRESETS.length).toBeGreaterThanOrEqual(6);
  });

  it("lists every palette color as a design swatch", () => {
    expect(paintColors(palette())).toEqual(FOUR);
    expect(getNormalizedColor(palette({ colors: ["#000", "#fff"] }))).toContain(
      "linear-gradient",
    );
  });
});

describe("the contrast check and its fix", () => {
  it("judges a palette by its lightest color and darkens each one that falls short", () => {
    const style = { bgColor: "#ffffff" };
    const light = palette({ colors: ["#1d4ed8", "#93c5fd", "#fde68a"] });
    expect(paintSafety("code", light, style).level).toBe("fails");
    expect(paintSafety("code", palette(), style).level).toBe("good");
    const fixed = makeScannable("code", light, style);
    expect(fixed && typeof fixed === "object" && fixed.type).toBe("palette");
    if (!fixed || typeof fixed !== "object" || fixed.type !== "palette") return;
    expect(fixed.colors).toHaveLength(3);
    expect(fixed.colors[0]).toBe("#1d4ed8");
    expect(paintSafety("code", fixed, style).level).toBe("good");
    expect(makeScannable("code", light, { bgColor: "#0a0a0a" })).toBeNull();
  });
});

describe("where a palette travels", () => {
  const styles: ThemeStyles = {
    bgColor: "#ffffff",
    fgColor: palette({ mode: "rows", seed: 12 }),
    bodyPattern: "liquid",
  };

  it("goes into a playground link and comes back", () => {
    const encoded = encodeStyleParam(styles);
    expect(encoded?.omitted ?? []).toEqual([]);
    const decoded = decodeStyleParam(encoded?.value);
    expect(decoded?.styles.fgColor).toEqual(styles.fgColor);
    // Colors that could load something never do
    expect(
      encodeStyleParam({
        fgColor: palette({ colors: ["url(https://x/y.svg)", "#000"] }),
      }),
    ).toBeNull();
  });

  it("is kept by saved themes and read by the chat's editor context", () => {
    expect(themeStylePropsSchema.safeParse(styles).success).toBe(true);
    expect(
      themeStylePropsSchema.safeParse({
        fgColor: { type: "palette", colors: ["#000"] },
      }).success,
    ).toBe(false);
    const context = editorContextSchema.safeParse({
      contentType: "url",
      value: "https://example.com",
      style: styles,
    });
    expect(context.success).toBe(true);
    expect(context.data?.style.fgColor).toEqual(styles.fgColor);
  });

  it("is taken by the REST API and MCP on fgColor, strictly", () => {
    const parsed = parseApiStyle({
      fgColor: {
        type: "palette",
        colors: ["1d4ed8", "#b91c1c"],
        mode: "tones",
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.style.fgColor).toEqual({
      type: "palette",
      colors: ["#1d4ed8", "#b91c1c"],
      mode: "tones",
    });
    for (const bad of [
      { type: "palette", colors: ["#000"] },
      { type: "palette", colors: Array.from({ length: 9 }, () => "#000") },
      { type: "palette", colors: ["#000", "url(https://x)"] },
      { type: "palette", colors: ["#000", "#fff"], mode: "stripes" },
      { type: "palette", colors: ["#000", "#fff"], seed: -1 },
      { type: "palette", colors: ["#000", "#fff"], extra: 1 },
    ]) {
      expect(parseApiStyle({ fgColor: bad }).ok, JSON.stringify(bad)).toBe(
        false,
      );
    }
  });

  it("goes into the Get code snippets that take it, and is noted elsewhere", () => {
    const input: SnippetInput = {
      style: styles,
      value: "https://example.com",
      contentType: "url",
      content: { type: "url", url: "https://example.com" },
    };
    const note = "Palettes (drawn in their first color)";
    // The image API's `style` takes it as it is
    const image = imageSnippet(input);
    expect(image.omitted).not.toContain(note);
    const style = new URL(image.url).searchParams.get("style");
    expect(JSON.parse(style ?? "{}").fgColor).toEqual(styles.fgColor);
    // One with a color the API refuses is drawn in its first color
    const unsafe = imageSnippet({
      ...input,
      style: {
        ...styles,
        fgColor: palette({ colors: ["#1d4ed8", "url(https://x/y.svg)"] }),
      },
    });
    expect(unsafe.omitted).toContain(note);
    expect(unsafe.url).not.toContain("palette");
    expect(unsafe.url).toContain("fg=1d4ed8");
    // The CLI's --fg takes it as JSON (@qrdx/cli 0.0.21), and the eyes
    // take its first color
    const cli = cliSnippet(input);
    expect(cli.omitted).not.toContain(note);
    expect(cli.code).toContain(`--fg '${JSON.stringify(styles.fgColor)}'`);
    expect(cli.code).toContain("--eye-color '#1d4ed8'");
    // design_qr has no palette
    const mcp = mcpSnippet(input);
    expect(mcp.omitted).toContain(note);
    expect(mcp.code.toLowerCase()).toContain("1d4ed8");
    expect(mcp.code).not.toContain("palette");
    // The React snippet hands the palette to the component as it is
    const react = jsxSnippet(input, "react");
    expect(react.code).toContain('type: "palette"');
    expect(react.omitted).not.toContain(note);
  });

  it("raises the dot-size floor to what a palette needs", () => {
    expect(dotSize({ bodyPattern: "liquid" }).floor).toBe(75);
    expect(dotSize({ bodyPattern: "liquid", fgColor: palette() }).floor).toBe(
      Math.round((PALETTE_MODULE_SCALE_FLOOR.liquid as number) * 100),
    );
    expect(dotSize({ bodyPattern: "star", fgColor: palette() }).fixed).toBe(
      true,
    );
    expect(dotSize({ bodyPattern: "circle", fgColor: palette() }).floor).toBe(
      95,
    );
  });
});
