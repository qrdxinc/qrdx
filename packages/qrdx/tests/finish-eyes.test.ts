/** biome-ignore-all lint/style/noMagicNumbers: sizes and colours under test */
// The module finish on the finder eyes (src/eye-finish.tsx): what is drawn,
// what stays flat, and that no layer reaches the finder's light gaps. The
// decode bar (every finish × every eye frame × every centre) is in
// tests/catalog-finish-eyes-*.test.ts.
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { generateCornerDotPath } from "../src/corner-dot";
import { generateCornerSquarePath } from "../src/corner-eye";
import {
  EYE_LUMA_RANGE,
  eyeFinishPaints,
  FLAT_EYE_CENTRES,
  FLAT_EYE_FRAMES,
  finishedEyeShape,
  renderFinishedEye,
} from "../src/eye-finish";
import {
  FLAT_FINISH_EYE_PAIRS,
  finishEyePair,
  getFinishRisk,
} from "../src/module-finish";
import { parseColor } from "../src/utils/parse-color";
import { parseSvgMarkup, type SvgNode } from "../src/utils/svg-geometry";
import type { ModuleFinish, QRProps } from "../types";
import {
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  RETIRED_CORNER_EYE_DOT_PATTERNS,
  RETIRED_CORNER_EYE_PATTERNS,
} from "../types/constants";
import type { CornerEyeDotPattern } from "../types/corner-dot";
import type { CornerEyePattern } from "../types/corner-eye";
import { MODULE_FINISHES } from "../types/module-finish";
import { VALUE } from "./support/catalog";
import { childReads } from "./support/child-reads";
import {
  cameraReads,
  EYE_LOOKS,
  eyeStyle,
  withFinishOnEveryPair,
  withFlatEyes,
} from "./support/finish-eyes";
import { renderSvg, symbolSize } from "./support/qr";
import { rasterizeSvg } from "./support/raster";

const FINISHES = MODULE_FINISHES.filter(
  (finish): finish is Exclude<ModuleFinish, "flat"> => finish !== "flat"
);
/** The finishes drawn on the eyes (keycap keeps them flat). */
const ON_EYES = FINISHES.filter((finish) => finish !== "keycap");

const base: QRProps = {
  value: VALUE,
  size: 256,
  level: "M",
  margin: 2,
  bodyPattern: "square",
  cornerEyePattern: "square",
  cornerEyeDotPattern: "square",
  partMarkers: true,
};

/** Each eye part's subtree, as "eye-outer top-left" → its markup tree. */
function eyeParts(svg: string): Map<string, SvgNode> {
  const parts = new Map<string, SvgNode>();
  const walk = (node: SvgNode) => {
    const part = node.attrs["data-qrdx-part"];
    if (part?.startsWith("eye-")) {
      parts.set(`${part} ${node.attrs["data-qrdx-eye"]}`, node);
      return;
    }
    for (const child of node.children) {
      walk(child);
    }
  };
  const root = parseSvgMarkup(svg);
  if (root) {
    walk(root);
  }
  return parts;
}

/** The fills of every element under `node`. */
function fills(node: SvgNode): string[] {
  return [
    ...(node.attrs.fill ? [node.attrs.fill] : []),
    ...node.children.flatMap(fills),
  ];
}

const luma = (color: string) => {
  const parsed = parseColor(color);
  return parsed
    ? 0.2126 * parsed.r + 0.7152 * parsed.g + 0.0722 * parsed.b
    : Number.NaN;
};

describe("the finish covers the eyes", () => {
  it.each(ON_EYES)("%s draws every eye part in layers", (finish) => {
    const flat = eyeParts(renderSvg({ ...base, fgColor: "#1d4ed8" }));
    const finished = eyeParts(
      renderSvg({ ...base, fgColor: "#1d4ed8", finish })
    );
    expect([...finished.keys()]).toEqual([...flat.keys()]);
    for (const [key, node] of finished) {
      expect(JSON.stringify(node), key).not.toBe(JSON.stringify(flat.get(key)));
      expect(node.children.length, key).toBeGreaterThan(1);
    }
  });

  it("in shades of each part's own colour, close to it", () => {
    const eyeColor = "#7c2d12";
    const dotColor = "#166534";
    const parts = eyeParts(
      renderSvg({ ...base, eyeColor, dotColor, finish: "clay" })
    );
    for (const [key, node] of parts) {
      const own = key.startsWith("eye-outer") ? eyeColor : dotColor;
      const shades = fills(node).filter((fill) => fill !== own);
      expect(shades.length, key).toBeGreaterThan(0);
      for (const shade of shades) {
        // Clay draws a darker and a lighter shade: half the range each way
        expect(Math.abs(luma(shade) - luma(own)), key).toBeLessThanOrEqual(
          EYE_LUMA_RANGE / 2 + 0.5
        );
      }
    }
  });

  it("gives a gradient eye shaded gradients of its own, defined once", () => {
    const svg = renderSvg({
      ...base,
      finish: "gloss",
      eyeColor: {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#1d4ed8", offset: 0 },
          { color: "#7c3aed", offset: 100 },
        ],
      },
    });
    const ids = [...svg.matchAll(/<linearGradient[^>]*id="([^"]+)"/g)].map(
      (match) => match[1]
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => id?.startsWith("corners-square-light-"))).toBe(
      true
    );
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) {
      expect(ids, id).toContain(id);
    }
  });
});

describe("eyes that stay flat", () => {
  const sameEyes = (props: Partial<QRProps>, finish: ModuleFinish) => {
    const flat = eyeParts(renderSvg({ ...base, ...props }));
    const finished = eyeParts(renderSvg({ ...base, ...props, finish }));
    return [...flat].every(
      ([key, node]) =>
        JSON.stringify(node) === JSON.stringify(finished.get(key))
    );
  };

  it.each(FINISHES)("%s leaves its listed shapes flat", (finish) => {
    for (const frame of FLAT_EYE_FRAMES[finish]) {
      expect(finishedEyeShape(finish, "frame", frame), frame).toBe(false);
      const parts = eyeParts(
        renderSvg({ ...base, cornerEyePattern: frame, finish })
      );
      const flat = eyeParts(renderSvg({ ...base, cornerEyePattern: frame }));
      expect(JSON.stringify(parts.get("eye-outer top-left"))).toBe(
        JSON.stringify(flat.get("eye-outer top-left"))
      );
    }
    for (const centre of FLAT_EYE_CENTRES[finish]) {
      expect(finishedEyeShape(finish, "centre", centre), centre).toBe(false);
      const parts = eyeParts(
        renderSvg({ ...base, cornerEyeDotPattern: centre, finish })
      );
      const flat = eyeParts(
        renderSvg({ ...base, cornerEyeDotPattern: centre })
      );
      expect(JSON.stringify(parts.get("eye-centre top-left"))).toBe(
        JSON.stringify(flat.get("eye-centre top-left"))
      );
    }
    // Every other offered shape takes it
    for (const frame of CORNER_EYE_PATTERNS) {
      expect(finishedEyeShape(finish, "frame", frame)).toBe(
        !FLAT_EYE_FRAMES[finish].includes(frame)
      );
    }
    for (const centre of CORNER_EYE_DOT_PATTERNS) {
      expect(finishedEyeShape(finish, "centre", centre)).toBe(
        !FLAT_EYE_CENTRES[finish].includes(centre)
      );
    }
  });

  it("keycap keeps every eye flat", () => {
    expect(FLAT_EYE_FRAMES.keycap).toEqual(CORNER_EYE_PATTERNS);
    expect(FLAT_EYE_CENTRES.keycap).toEqual(CORNER_EYE_DOT_PATTERNS);
    expect(sameEyes({}, "keycap")).toBe(true);
  });

  it("frames too thin for a highlight a quarter module from their edges stay flat", () => {
    const fills = {
      light: { fill: "#555555" },
      dark: { fill: "#000000" },
      side: { fill: "#333333" },
      shadow: { fill: "#999999" },
    };
    const unfit = (finish: Exclude<ModuleFinish, "flat">) => ({
      frames: CORNER_EYE_PATTERNS.filter(
        (frame) =>
          renderFinishedEye({
            part: "frame",
            base: {
              type: "path",
              props: {
                d: generateCornerSquarePath(0, 0, 70, frame),
                fillRule: "evenodd",
              },
              key: null,
            },
            finish,
            fills,
            module: 10,
            key: "eye",
          }) === null
      ),
      centres: CORNER_EYE_DOT_PATTERNS.filter(
        (centre) =>
          renderFinishedEye({
            part: "centre",
            base: generateCornerDotPath(35, 35, 15, centre),
            finish,
            fills,
            module: 10,
            key: "eye",
          }) === null
      ),
    });
    expect(unfit("gloss")).toEqual({
      frames: ["gear", "porthole", "notch"],
      centres: [],
    });
    expect(unfit("clay")).toEqual({
      frames: ["gear", "porthole", "notch", "plus", "bud", "bowl"],
      centres: [],
    });
    expect(unfit("studs")).toEqual({ frames: [], centres: [] });
    expect(unfit("blocks")).toEqual({ frames: [], centres: [] });
    // And such a frame draws exactly as flat
    const gear = { ...base, cornerEyePattern: "gear" } as const;
    expect(
      JSON.stringify(eyeParts(renderSvg(gear)).get("eye-outer top-left"))
    ).toBe(
      JSON.stringify(
        eyeParts(renderSvg({ ...gear, finish: "gloss" })).get(
          "eye-outer top-left"
        )
      )
    );
  });

  it("retired shapes stay flat under every finish", () => {
    const part = (
      props: Partial<QRProps>,
      key: string,
      finish?: ModuleFinish
    ) =>
      JSON.stringify(
        eyeParts(renderSvg({ ...base, ...props, finish })).get(key)
      );
    for (const finish of FINISHES) {
      for (const frame of RETIRED_CORNER_EYE_PATTERNS) {
        const props = { cornerEyePattern: frame };
        expect(part(props, "eye-outer top-left", finish), frame).toBe(
          part(props, "eye-outer top-left")
        );
      }
      for (const centre of RETIRED_CORNER_EYE_DOT_PATTERNS) {
        const props = { cornerEyeDotPattern: centre };
        expect(part(props, "eye-centre top-left", finish), centre).toBe(
          part(props, "eye-centre top-left")
        );
      }
    }
  });

  it("light eyes on a dark code stay flat", () => {
    for (const finish of FINISHES) {
      expect(eyeFinishPaints(finish, "#ffffff", "#111827"), finish).toBeNull();
      expect(
        sameEyes({ fgColor: "#ffffff", bgColor: "#111827" }, finish),
        finish
      ).toBe(true);
    }
  });

  it("eyes on a picture fill or in an art mode stay flat, like the dots", () => {
    const picture = {
      type: "image" as const,
      src: "data:image/png;base64,iVBORw0KGgo=",
      underlay: "#111827",
    };
    expect(sameEyes({ fgColor: picture }, "gloss")).toBe(true);
  });
});

describe("eye pairs a finish isn't drawn with", () => {
  const PAIRS = FINISHES.flatMap((finish) =>
    FLAT_FINISH_EYE_PAIRS[finish].map(
      ([frame, centre]) => [finish, frame, centre] as const
    )
  );

  it("are only the cushion frame with the rounded-triangle centre, under keycap and studs", () => {
    expect(PAIRS).toEqual([
      ["keycap", "cushion", "rounded-triangle"],
      ["studs", "cushion", "rounded-triangle"],
    ]);
  });

  it.each(PAIRS)(
    "%s with the %s frame and %s centre: drawn exactly as flat, and the risk says why",
    (finish, frame, centre) => {
      const pair = { cornerEyePattern: frame, cornerEyeDotPattern: centre };
      for (const look of EYE_LOOKS) {
        const props = { ...base, ...look.props, ...pair };
        expect(renderSvg({ ...props, finish }), look.name).toBe(
          renderSvg(props)
        );
      }
      // One eye with the pair is enough
      const oneEye = {
        ...base,
        eyeShapes: { bottomLeft: { outer: frame, inner: centre } },
      };
      expect(renderSvg({ ...oneEye, finish })).toBe(renderSvg(oneEye));
      expect(finishEyePair(finish, oneEye)).toEqual({
        outer: frame,
        inner: centre,
      });
      const risk = getFinishRisk({ finish, ...pair });
      expect(risk?.reason).toBe("eyes");
      expect(risk?.message).toContain(
        `${finish} finish isn't drawn with ${frame} eye frames and ${centre} centres`
      );
      expect(getFinishRisk({ finish, ...oneEye })?.reason).toBe("eyes");
      // The frame or the centre on its own keeps the finish
      for (const one of [
        { cornerEyePattern: frame },
        { cornerEyeDotPattern: centre },
      ]) {
        expect(getFinishRisk({ finish, ...one })).toBeNull();
        expect(renderSvg({ ...base, ...one, finish })).not.toBe(
          renderSvg({ ...base, ...one })
        );
      }
    }
  );

  it.each(PAIRS)(
    "%s with the %s frame and %s centre still needs it: drawn anyway, it loses a read",
    async (finish, frame, centre) => {
      const look = EYE_LOOKS[0]?.props ?? {};
      const props = eyeStyle(frame, centre, look, finish);
      const flat = await cameraReads(eyeStyle(frame, centre, look));
      const drawn = await cameraReads(
        props,
        undefined,
        withFinishOnEveryPair(finish, () => renderSvg(props))
      );
      expect([...flat].filter((read) => !drawn.has(read))).not.toEqual([]);
    },
    120_000
  );
});

describe("no eye layer reaches the finder's light gaps", () => {
  const modules = symbolSize(VALUE, "M") + 4;
  const px = 20;
  /** Pixels inside the three eyes (7 × 7 modules each, margin 2). */
  const inEyes = (x: number, y: number) => {
    const mx = x / px - 2;
    const my = y / px - 2;
    const size = modules - 4;
    const inside = (a: number) => a >= 0 && a < 7;
    const far = (a: number) => a >= size - 7 && a < size;
    return (
      (inside(mx) && inside(my)) ||
      (far(mx) && inside(my)) ||
      (inside(mx) && far(my))
    );
  };

  it.each(ON_EYES)(
    "%s: every pixel of the eyes that is paper flat stays paper",
    (finish) => {
      for (const [frame, centre] of [
        ["square", "square"],
        ["gear", "circle"],
        ["circle", "rounded"],
        ["leaf", "leaf"],
        ["bowl", "flower"],
        ["octagon", "dots"],
      ] as const) {
        const props = {
          ...base,
          fgColor: "#1d4ed8",
          cornerEyePattern: frame,
          cornerEyeDotPattern: centre,
        };
        const flat = rasterizeSvg(renderSvg(props), { width: modules * px });
        const finished = rasterizeSvg(renderSvg({ ...props, finish }), {
          width: modules * px,
        });
        let reached = 0;
        let lost = 0;
        for (let y = 0; y < flat.height; y++) {
          for (let x = 0; x < flat.width; x++) {
            if (!inEyes(x, y)) {
              continue;
            }
            const i = (y * flat.width + x) * 4;
            // Paper in the flat render: no layer may touch it. Fully inked:
            // it stays inked (a shade, never paper)
            const was = flat.data[i] as number;
            const now = finished.data[i] as number;
            if (was === 255 && now < 253) {
              reached++;
            }
            if (was < 128 && now > 200) {
              lost++;
            }
          }
        }
        expect({ frame, centre, reached, lost }).toEqual({
          frame,
          centre,
          reached: 0,
          lost: 0,
        });
      }
    }
  );
});

/** jsQR and ZXing reads of codes drawn sharp by resvg, in one child. */
const READER = fileURLToPath(
  new URL("./support/halo-reads.mjs", import.meta.url)
);

/** Renders per reader child. */
const BATCH = 48;

describe("finished eyes drawn sharp, read by jsQR and ZXing", () => {
  const sizes = [4, 6, 9, 14] as const;
  const pairs: [CornerEyePattern, CornerEyeDotPattern][] = [
    ...CORNER_EYE_PATTERNS.map(
      (frame): [CornerEyePattern, CornerEyeDotPattern] => [frame, "square"]
    ),
    ...CORNER_EYE_DOT_PATTERNS.filter((centre) => centre !== "square").map(
      (centre): [CornerEyePattern, CornerEyeDotPattern] => ["square", centre]
    ),
  ];

  it.each(ON_EYES)(
    "%s loses no sharp read the flat eyes make",
    (finish) => {
      const props = (frame: CornerEyePattern, centre: CornerEyeDotPattern) => ({
        value: VALUE,
        size: 256,
        level: "M" as const,
        margin: 4,
        bodyPattern: "square" as const,
        fgColor: "#1d4ed8",
        cornerEyePattern: frame,
        cornerEyeDotPattern: centre,
        finish,
      });
      const jobs = pairs.flatMap(([frame, centre]) => {
        const finished = renderSvg(props(frame, centre));
        const flatEyes = withFlatEyes(finish, () =>
          renderSvg(props(frame, centre))
        );
        return [flatEyes, finished].flatMap((svg) =>
          sizes.map((modulePx) => ({ svg, page: "#ffffff", modulePx }))
        );
      });
      // A child per few dozen renders: a whole finish in one child took
      // longer than its time limit on a loaded machine
      const reads: [boolean, boolean][] = [];
      for (let start = 0; start < jobs.length; start += BATCH) {
        reads.push(
          ...childReads<[boolean, boolean][]>(READER, {
            value: VALUE,
            modules: symbolSize(VALUE, "M") + 8,
            jobs: jobs.slice(start, start + BATCH),
          })
        );
      }
      const lost: string[] = [];
      let at = 0;
      for (const [frame, centre] of pairs) {
        const flat = reads.slice(at, at + sizes.length);
        const now = reads.slice(at + sizes.length, at + 2 * sizes.length);
        at += 2 * sizes.length;
        for (const [i, modulePx] of sizes.entries()) {
          const [jsqrFlat, zxingFlat] = flat[i] ?? [];
          const [jsqrNow, zxingNow] = now[i] ?? [];
          if (jsqrFlat && !jsqrNow) {
            lost.push(`${frame} frame, ${centre} centre: jsQR@${modulePx}`);
          }
          if (zxingFlat && !zxingNow) {
            lost.push(`${frame} frame, ${centre} centre: ZXing@${modulePx}`);
          }
        }
      }
      expect(lost).toEqual([]);
    },
    600_000
  );
});
