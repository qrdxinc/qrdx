// The design the panel draws (a preset or a saved theme) and how it goes in.

import { describe, expect, it } from "vitest";
import {
  clampInsertSize,
  DEFAULT_INSERT_SIZE,
  designLevel,
  designMarkup,
  designProps,
  MAX_INSERT_SIZE,
  MIN_INSERT_SIZE,
  planInsert,
  pngScale,
} from "../src/core/design";
import {
  buildQRProps,
  checkColors,
  DEFAULT_STYLE,
  PRESETS,
  sanitizeStyle,
} from "../src/core/presets";
import { svgSize } from "../src/core/vector";

const LINK = "https://qrdx.dev/adobe-express";
const LOGO =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2210%22%20height%3D%2210%22%3E%3Crect%20width%3D%2210%22%20height%3D%2210%22%2F%3E%3C%2Fsvg%3E";

describe("presets", () => {
  it("draw at error correction Q with a two-module quiet zone", () => {
    for (const preset of PRESETS) {
      const props = buildQRProps(LINK, {
        ...DEFAULT_STYLE,
        presetId: preset.id,
      });
      expect(props).toMatchObject({ value: LINK, level: "Q", margin: 2 });
    }
  });

  it("take the person's colors over the preset's", () => {
    const props = buildQRProps(LINK, {
      presetId: PRESETS[1]?.id ?? "",
      fgColor: "#0051ff",
      bgColor: "#ffffee",
    });
    expect(props).toMatchObject({
      fgColor: "#0051ff",
      eyeColor: "#0051ff",
      dotColor: "#0051ff",
      bgColor: "#ffffee",
    });
    expect(
      checkColors({ ...DEFAULT_STYLE, fgColor: "#eeeeee" }).lowContrast
    ).toBe(true);
  });

  it("read stored styles defensively", () => {
    expect(sanitizeStyle(null)).toEqual(DEFAULT_STYLE);
    expect(
      sanitizeStyle({
        presetId: "no-such-preset",
        fgColor: "red",
        bgColor: "#ABCDEF",
      })
    ).toEqual({ ...DEFAULT_STYLE, bgColor: "#abcdef" });
  });
});

describe("designProps", () => {
  it("draws a preset at the size it goes in at", () => {
    const props = designProps(
      LINK,
      { kind: "preset", style: DEFAULT_STYLE },
      400
    );
    expect(props.size).toBe(400);
    expect(svgSize(designMarkup(props))).toEqual({ width: 400, height: 400 });
  });

  it("draws a saved theme, with the logo copy the panel passes", () => {
    const theme = {
      id: "t1",
      name: "Logo",
      style: { showLogo: true, level: "H" as const, fgColor: "#222222" },
    };
    const props = designProps(LINK, { kind: "theme", theme }, 400, LOGO);
    expect(props).toMatchObject({
      fgColor: "#222222",
      logo: LOGO,
      hideLogo: false,
    });
    expect(designLevel({ kind: "theme", theme })).toBe("H");
    expect(designLevel({ kind: "theme", theme: { ...theme, style: {} } })).toBe(
      "Q"
    );
    // Presets draw long content at M, so M caps what they hold
    expect(designLevel({ kind: "preset", style: DEFAULT_STYLE })).toBe("M");
  });
});

describe("planInsert", () => {
  it("inserts solid-color presets as vector shapes and gradient ones as PNGs", () => {
    // Adobe Express's document API fills shapes with solid colors only
    // (FillType has just "Color"), so a gradient goes in as a PNG.
    const formats = Object.fromEntries(
      PRESETS.map((preset) => {
        const markup = designMarkup(
          designProps(
            LINK,
            {
              kind: "preset",
              style: { ...DEFAULT_STYLE, presetId: preset.id },
            },
            400
          )
        );
        const plan = planInsert(markup);
        return [preset.id, plan.format === "png" ? plan.reason : "vector"];
      })
    );
    const gradient =
      "It has a gradient, and shapes in Adobe Express take solid colors only.";
    expect(formats).toEqual({
      classic: "vector",
      minimal: "vector",
      modern: "vector",
      ocean: gradient,
      nature: "vector",
      sunset: "vector",
      lavender: "vector",
      caffeine: "vector",
      pastel: "vector",
      midnight: "vector",
      neon: gradient,
      cyberpunk: gradient,
    });
  });

  it("inserts a gradient preset as vector shapes once its colors are solid", () => {
    const markup = designMarkup(
      designProps(
        LINK,
        {
          kind: "preset",
          style: { presetId: "ocean", fgColor: "#1e40af", bgColor: null },
        },
        400
      )
    );
    expect(planInsert(markup).format).toBe("vector");
  });

  it("falls back to a PNG for a logo, and says why", () => {
    const markup = designMarkup(
      designProps(
        LINK,
        {
          kind: "theme",
          theme: { id: "t", name: "Logo", style: { showLogo: true } },
        },
        400,
        LOGO
      )
    );
    expect(planInsert(markup)).toEqual({
      format: "png",
      reason: "It has a logo or an image.",
    });
  });
});

describe("sizes", () => {
  it("keeps the inserted width in range", () => {
    expect(DEFAULT_INSERT_SIZE).toBe(400);
    expect(clampInsertSize(10)).toBe(MIN_INSERT_SIZE);
    expect(clampInsertSize(99_999)).toBe(MAX_INSERT_SIZE);
    expect(clampInsertSize(Number.NaN)).toBe(DEFAULT_INSERT_SIZE);
    expect(clampInsertSize(512.4)).toBe(512);
  });

  it("draws the PNG at twice the size, up to 4,000 pixels", () => {
    expect(pngScale(400)).toBe(2);
    expect(pngScale(2000)).toBe(2);
    expect(pngScale(3000)).toBeCloseTo(4000 / 3000);
  });
});
