// The flattener that turns qrdx's SVG into the filled paths Adobe Express
// draws. Every drawing is held to the original pixel by pixel (both drawn
// by resvg), with the same tolerance the panel's own check uses.

import { resolveQRCodeProps, toSVGString } from "qrdx";
import {
  BODY_PATTERN,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  MODULE_FINISHES,
} from "qrdx/types";
import { describe, expect, it } from "vitest";
import { buildPayload } from "../src/core/content";
import { buildQRProps, DEFAULT_STYLE, PRESETS } from "../src/core/presets";
import {
  parseColor,
  REFUSAL_MESSAGES,
  svgSize,
  svgToVector,
  type VectorArt,
  vectorToSvg,
} from "../src/core/vector";
import { differingShare } from "../src/ui/compare";
import { rasterize } from "./support/raster";

/** The panel's check allows 0.5%; the flattener should do far better. */
const MAX_DIFFERING = 0.001;

function flatten(markup: string): VectorArt {
  const result = svgToVector(markup);
  if (!result.ok) throw new Error(`${result.refusal}: ${result.detail}`);
  return result.art;
}

/** The share of pixels where the flattened drawing differs from the SVG. */
function difference(markup: string, width = 400): number {
  const art = flatten(markup);
  const original = rasterize(markup, width);
  const copy = rasterize(vectorToSvg(art), width);
  expect(copy.height).toBe(original.height);
  return differingShare(original.data, copy.data);
}

function svg(body: string, size = 100): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;
}

function codeMarkup(
  extra: Record<string, unknown>,
  value = "https://qrdx.dev/adobe-express"
) {
  return toSVGString(
    resolveQRCodeProps({
      value,
      size: 400,
      level: "Q",
      margin: 2,
      hideLogo: true,
      ...extra,
    })
  );
}

const VALUES = {
  link: "https://qrdx.dev/adobe-express",
  wifi: (() => {
    const payload = buildPayload("wifi", {
      ssid: "Studio Guest",
      password: "correct horse battery",
    });
    if (!payload.ok) throw new Error(payload.message);
    return payload.data;
  })(),
  text: "QRdx draws QR codes. ".repeat(12).trim(),
};

describe("parseColor", () => {
  it("reads hex, rgb() and the basic named colors as 0–1 channels", () => {
    expect(parseColor("#0051FF")).toEqual({
      red: 0,
      green: 0x51 / 255,
      blue: 1,
      alpha: 1,
    });
    expect(parseColor("#fff8")).toEqual({
      red: 1,
      green: 1,
      blue: 1,
      alpha: 0x88 / 255,
    });
    expect(parseColor("rgba(255, 0, 0, 0.5)")).toEqual({
      red: 1,
      green: 0,
      blue: 0,
      alpha: 0.5,
    });
    expect(parseColor("rgb(0 128 255 / 25%)")).toEqual({
      red: 0,
      green: 128 / 255,
      blue: 1,
      alpha: 0.25,
    });
    expect(parseColor("white")).toEqual({
      red: 1,
      green: 1,
      blue: 1,
      alpha: 1,
    });
    expect(parseColor("none")).toBeNull();
    expect(parseColor("transparent")).toBeNull();
  });
});

describe("what goes in as a PNG instead", () => {
  const cases: [string, string, keyof typeof REFUSAL_MESSAGES][] = [
    [
      "a gradient fill",
      '<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><rect width="10" height="10" fill="url(#g)"/>',
      "gradient",
    ],
    [
      "an image (a logo)",
      '<image href="data:image/png;base64,AA==" width="10" height="10"/>',
      "image",
    ],
    ["frame text", '<text x="10" y="10">Scan me</text>', "text"],
    ["a stroke", '<rect width="10" height="10" stroke="#000"/>', "effect"],
    [
      "see-through groups",
      '<g opacity="0.3"><rect width="10" height="10"/></g>',
      "effect",
    ],
    ["a filter", '<rect width="10" height="10" filter="url(#f)"/>', "effect"],
    [
      "a clip path",
      '<rect width="10" height="10" clip-path="url(#c)"/>',
      "effect",
    ],
    [
      "inline styles",
      '<rect width="10" height="10" style="fill:red"/>',
      "effect",
    ],
    [
      "a pattern fill",
      '<defs><pattern id="p" width="2" height="2"/></defs><rect width="10" height="10" fill="url(#p)"/>',
      "effect",
    ],
    ["a use element", '<use href="#a"/>', "effect"],
    [
      "a shape outside the box",
      '<rect x="90" width="20" height="10"/>',
      "effect",
    ],
  ];
  for (const [what, body, refusal] of cases) {
    it(what, () => {
      const result = svgToVector(svg(body));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.refusal).toBe(refusal);
    });
  }

  it("says why in words the panel shows", () => {
    expect(REFUSAL_MESSAGES.image).toBe("It has a logo or an image.");
    expect(REFUSAL_MESSAGES.gradient).toContain("solid colors only");
  });

  it("a halo or a shadow (qrdx draws them with strokes and opacity)", () => {
    const plain = codeMarkup({});
    for (const look of [{ halo: {} }, { shadow: {} }]) {
      const markup = codeMarkup(look);
      expect(markup, JSON.stringify(look)).not.toBe(plain);
      const result = svgToVector(markup);
      expect(result.ok, JSON.stringify(look)).toBe(false);
      if (!result.ok) expect(result.refusal).toBe("effect");
    }
  });
});

describe("shapes and path data", () => {
  it("draws rects, rounded rects, circles, ellipses and polygons", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<rect x="5" y="5" width="30" height="20" rx="6" fill="#123"/>' +
      '<rect x="40" y="5" width="20" height="30" rx="4" ry="9" fill="#456"/>' +
      '<circle cx="80" cy="20" r="12" fill="#789"/>' +
      '<ellipse cx="25" cy="60" rx="20" ry="10" fill="#abc"/>' +
      '<polygon points="60,50 95,55 75,95" fill="#def"/>';
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
  });

  it("reads every path command, relative and absolute, with arcs and curves", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<path fill="#000" d="M10 10h20v10H10z m40 0 l10 0 10 10 -10 10z"/>' +
      '<path fill="#000" d="M10 40 C10 30 30 30 30 40 S50 50 50 40 Q60 30 70 40 T90 40 V60 H10 Z"/>' +
      '<path fill="#000" d="M20 70 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0z M60 80 A15 8 30 0 1 90 80 L75 95z"/>';
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
  });

  it("applies every kind of transform", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<g transform="translate(10 5) scale(0.8)"><rect width="30" height="20" fill="#000" transform="rotate(30, 15, 10)"/></g>' +
      '<rect x="50" y="10" width="20" height="20" fill="#333" transform="skewX(10)"/>' +
      '<rect x="10" y="60" width="20" height="20" fill="#666" transform="matrix(1 0.2 0 1 5 0) skewY(5)"/>';
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
  });

  it("keeps even-odd holes as holes in a nonzero path", () => {
    const ring =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<path fill="#000" fill-rule="evenodd" d="M10 10H90V90H10Z M30 30H70V70H30Z M40 40H60V60H40Z"/>' +
      // The same direction for every contour: nonzero alone would fill the hole.
      '<path fill="#000" fill-rule="evenodd" d="M5 92H95V98H5Z"/>';
    expect(difference(svg(ring), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
    expect(flatten(svg(ring)).layers).toHaveLength(2);
  });

  it("merges a color's shapes into one path, even across other colors that don't overlap", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<rect x="5" y="5" width="10" height="10" fill="#f00"/>' +
      '<rect x="20" y="5" width="10" height="10" fill="#00f"/>' +
      '<rect x="35" y="5" width="10" height="10" fill="#f00"/>';
    const art = flatten(svg(body));
    expect(art.layers.map((layer) => layer.color)).toEqual([
      { red: 1, green: 1, blue: 1, alpha: 1 },
      { red: 1, green: 0, blue: 0, alpha: 1 },
      { red: 0, green: 0, blue: 1, alpha: 1 },
    ]);
  });

  it("keeps paint order where colors overlap", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<rect x="10" y="10" width="50" height="50" fill="#f00"/>' +
      '<rect x="30" y="30" width="50" height="50" fill="#00f"/>' +
      '<rect x="50" y="50" width="40" height="40" fill="#f00"/>';
    const art = flatten(svg(body));
    expect(art.layers).toHaveLength(4);
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
  });

  it("keeps translucent shapes apart so overlaps still blend", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<rect x="10" y="10" width="50" height="50" fill="rgba(0,0,255,0.5)"/>' +
      '<rect x="30" y="30" width="50" height="50" fill="rgba(0,0,255,0.5)"/>';
    expect(flatten(svg(body)).layers).toHaveLength(3);
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
  });

  it("reads a nested <svg> (qrdx puts the code in one inside a frame)", () => {
    const body =
      '<rect width="100" height="100" fill="#fff"/>' +
      '<svg x="20" y="20" width="60" height="60" viewBox="0 0 30 30"><rect width="30" height="30" fill="#eee"/><circle cx="15" cy="15" r="10" fill="#000"/></svg>';
    expect(difference(svg(body), 300)).toBeLessThanOrEqual(MAX_DIFFERING);
    const spill =
      '<svg x="20" y="20" width="60" height="60" viewBox="0 0 30 30"><rect x="20" width="30" height="30"/></svg>';
    expect(svgToVector(svg(spill)).ok).toBe(false);
  });

  it("skips what draws nothing", () => {
    const body =
      '<defs><clipPath id="c"><rect width="5" height="5"/></clipPath></defs>' +
      '<rect width="100" height="100" fill="#fff"/>' +
      '<rect width="10" height="10" fill="none"/>' +
      '<rect width="0" height="10"/>' +
      '<g display="none"><rect width="50" height="50"/></g>' +
      "<!-- a comment -->";
    expect(flatten(svg(body)).layers).toHaveLength(1);
  });

  it("writes the layers back as an SVG of the same size", () => {
    const art = flatten(
      svg('<rect width="100" height="40" fill="#000"/>', 100)
    );
    const again = vectorToSvg(art);
    expect(svgSize(again)).toEqual({ width: 100, height: 100 });
    expect(again).toContain('fill="rgba(0,0,0,1)"');
    expect(art.layers[0]?.bounds).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 40,
    });
  });
});

describe("every look qrdx draws, as vector shapes", () => {
  it("every body pattern, with three kinds of content", () => {
    for (const bodyPattern of BODY_PATTERN) {
      for (const [kind, value] of Object.entries(VALUES)) {
        const markup = codeMarkup({ bodyPattern }, value);
        const share = difference(markup);
        expect(share, `${bodyPattern} / ${kind}`).toBeLessThanOrEqual(
          MAX_DIFFERING
        );
        // One path for the background and one for the code
        expect(flatten(markup).layers, bodyPattern).toHaveLength(2);
      }
    }
  });

  it("every corner eye and eye dot pattern", () => {
    for (const cornerEyePattern of CORNER_EYE_PATTERNS) {
      expect(
        difference(codeMarkup({ cornerEyePattern })),
        cornerEyePattern
      ).toBeLessThanOrEqual(MAX_DIFFERING);
    }
    for (const cornerEyeDotPattern of CORNER_EYE_DOT_PATTERNS) {
      expect(
        difference(codeMarkup({ cornerEyeDotPattern })),
        cornerEyeDotPattern
      ).toBeLessThanOrEqual(MAX_DIFFERING);
    }
  });

  it("every preset, in its own solid colors and with custom colors", () => {
    for (const preset of PRESETS) {
      const style = { ...DEFAULT_STYLE, presetId: preset.id };
      const own = toSVGString(
        resolveQRCodeProps({ ...buildQRProps(VALUES.link, style), size: 400 })
      );
      if (svgToVector(own).ok) {
        expect(difference(own), preset.id).toBeLessThanOrEqual(MAX_DIFFERING);
      }
      const custom = toSVGString(
        resolveQRCodeProps({
          ...buildQRProps(VALUES.link, {
            ...style,
            fgColor: "#0b3d2e",
            bgColor: "#fff8e7",
          }),
          size: 400,
        })
      );
      expect(difference(custom), `${preset.id} custom`).toBeLessThanOrEqual(
        MAX_DIFFERING
      );
      expect(flatten(custom).layers, preset.id).toHaveLength(2);
    }
  });

  it("separate code, eye and dot colors: one path per color", () => {
    const markup = codeMarkup({
      fgColor: "#1d4ed8",
      eyeColor: "#be123c",
      dotColor: "#15803d",
    });
    expect(difference(markup)).toBeLessThanOrEqual(MAX_DIFFERING);
    expect(flatten(markup).layers).toHaveLength(4);
  });

  it("every module finish: drawn exactly, or a PNG", () => {
    const kinds: string[] = [];
    for (const finish of MODULE_FINISHES) {
      const markup = codeMarkup({ finish });
      const result = svgToVector(markup);
      kinds.push(`${finish}:${result.ok ? "vector" : result.refusal}`);
      if (result.ok) {
        expect(difference(markup), finish).toBeLessThanOrEqual(MAX_DIFFERING);
      }
    }
    expect(kinds).toContain("flat:vector");
  });

  it("outlines, a rounded background, smaller modules and a transparent background", () => {
    for (const extra of [
      { shape: "circle" },
      { shape: "heart" },
      { bgRadius: 40 },
      { moduleScale: 0.7 },
      { bgColor: "transparent" },
      { eyeColors: { topLeft: { outer: "#ff0000", inner: "#0000ff" } } },
    ]) {
      const markup = codeMarkup(extra);
      expect(difference(markup), JSON.stringify(extra)).toBeLessThanOrEqual(
        MAX_DIFFERING
      );
    }
  });
});
