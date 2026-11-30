/** biome-ignore-all lint/style/noMagicNumbers: decode sizes and colours under test */
// Module finishes (src/module-finish.tsx): gloss, clay, keycap, studs and
// blocks, drawn in shades of the dots' colour over any body pattern. Each
// one must read wherever the flat body reads: through the camera model
// (contrast loss + ¼-module blur, as the catalogue tests do) with every
// body, default and square eyes, light-on-dark, brand colours and a
// mid-tone colour, at 4, 6 and 9 px per module; and, with the four core
// bodies, drawn sharp by resvg and read by jsQR and ZXing as well. The
// finishes also reach every export as plain paths, leave the output alone
// when unset, and keep the element count flat.
// Nothing here may be loosened: a finish that loses a read is redesigned or
// dropped, never allowed.
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, it as test } from "vitest";
import { createQRArtImage } from "../src/art";
import { toQRdxCodeHTML } from "../src/element";
import { svgToEPS } from "../src/eps";
import {
  BLOCK_DEPTH,
  FINISH_CONTRAST_MIN,
  finishPaints,
  getFinishRisk,
} from "../src/module-finish";
import { QRCodeCanvas } from "../src/qr-code-canvas";
import { resolveQRCodeProps } from "../src/qr-code-props";
import { getScanScore } from "../src/scan-score";
import { getLuminance, hexToRgb } from "../src/utils";
import type { ModuleFinish, QRProps } from "../types";
import { SHADOW_OFFSET_MAX } from "../types/constants";
import { BODY_PATTERN } from "../types/image-pattern";
import { MODULE_FINISHES } from "../types/module-finish";
import { qrPropsSchema } from "../types/qr";
import {
  captureFramed,
  INVERTED,
  LOGO,
  PLAIN,
  unreadable,
  VALUE,
} from "./support/catalog";
import { childReads } from "./support/child-reads";
import { installFakeDom } from "./support/fake-dom";
import { PHONE_MODULE_SIZES, renderSvg, symbolSize } from "./support/qr";
import { cameraRender, decodeZXing } from "./support/sharp-capture";

/** The finishes that draw something (flat is the default look). */
const FINISHES = MODULE_FINISHES.filter(
  (finish): finish is Exclude<ModuleFinish, "flat"> => finish !== "flat"
);
/** The bodies every finish is read with sharp and by ZXing too. */
const CORE_BODIES = ["square", "rounded", "circle", "liquid"] as const;

/** A mid-tone colour: it reads flat with most bodies, with little to spare. */
const MID_TONE = "#7c3aed";
const BRAND = {
  fgColor: "#1e3a8a",
  bgColor: "#fef3c7",
  eyeColor: "#7c2d12",
  dotColor: "#166534",
} as const;

/** The conditions every finish is read under, each with the flat body too. */
const CONDITIONS: {
  name: string;
  props: Partial<QRProps>;
  page?: string;
}[] = [
  { name: "default eyes", props: {} },
  { name: "square eyes", props: PLAIN },
  {
    name: "light on dark",
    props: { ...PLAIN, ...INVERTED },
    page: INVERTED.bgColor,
  },
  { name: "brand colours", props: { ...PLAIN, ...BRAND } },
  { name: "mid-tone", props: { ...PLAIN, fgColor: MID_TONE } },
];

/** Flat reads lost, per body and condition, computed once. */
const flatMisses = new Map<string, readonly number[]>();
function flatMissed(
  bodyPattern: QRProps["bodyPattern"],
  condition: (typeof CONDITIONS)[number]
): readonly number[] {
  const key = `${bodyPattern}/${condition.name}`;
  let missed = flatMisses.get(key);
  if (!missed) {
    missed = unreadable(
      { ...condition.props, bodyPattern },
      PHONE_MODULE_SIZES,
      condition.page
    );
    flatMisses.set(key, missed);
  }
  return missed;
}

describe("finish: defaults draw exactly as before", () => {
  const base: QRProps = { value: VALUE, size: 256, bodyPattern: "rounded" };

  it("without a finish, and with flat", () => {
    const before = renderSvg(base);
    expect(renderSvg({ ...base, finish: undefined })).toBe(before);
    expect(renderSvg({ ...base, finish: "flat" })).toBe(before);
    expect(before).not.toContain("fg-light");
  });

  it("a picture fill stays flat: shading would hide the picture", () => {
    const picture = {
      type: "image" as const,
      src: LOGO,
      underlay: "#111827",
    };
    const before = renderSvg({ ...base, fgColor: picture });
    for (const finish of FINISHES) {
      expect(renderSvg({ ...base, fgColor: picture, finish })).toBe(before);
    }
    expect(getFinishRisk({ finish: "gloss", fgColor: picture })?.reason).toBe(
      "picture"
    );
  });

  it("art modes draw their own body and ignore it", () => {
    // A small two-tone image: enough for logo art to have something to draw
    const side = 16;
    const data = new Uint8ClampedArray(side * side * 4);
    for (let i = 0; i < side * side; i++) {
      const dark = (i % side) + Math.floor(i / side) < side;
      data.set(dark ? [20, 40, 160, 255] : [250, 250, 250, 255], i * 4);
    }
    const art = {
      mode: "logo" as const,
      image: createQRArtImage({ width: side, height: side, data }),
    };
    const before = renderSvg({ ...base, art });
    expect(before).toContain('data-qrdx-art="logo"');
    expect(renderSvg({ ...base, art, finish: "blocks" })).toBe(before);
    expect(getFinishRisk({ finish: "blocks", art })).toBeNull();
  });

  it("is validated by the schema", () => {
    for (const finish of MODULE_FINISHES) {
      expect(qrPropsSchema.safeParse({ value: "x", finish }).success).toBe(
        true
      );
    }
    expect(
      qrPropsSchema.safeParse({ value: "x", finish: "shiny" }).success
    ).toBe(false);
  });

  it("reaches QRCode's props, the web component and not the canvas", () => {
    expect(resolveQRCodeProps({ value: VALUE, finish: "studs" }).finish).toBe(
      "studs"
    );
    expect(resolveQRCodeProps({ value: VALUE, finish: "flat" }).finish).toBe(
      undefined
    );
    expect(toQRdxCodeHTML({ value: VALUE, finish: "studs" })).toBe(
      toQRdxCodeHTML({ value: VALUE, finish: "studs" })
    );
    expect(toQRdxCodeHTML({ value: VALUE, finish: "studs" })).not.toBe(
      toQRdxCodeHTML({ value: VALUE })
    );
    const canvas = renderToStaticMarkup(
      createElement(QRCodeCanvas, { value: VALUE, finish: "gloss" })
    );
    expect(canvas).toContain("<canvas");
    expect(canvas).not.toContain("finish");
  });
});

describe("finish: shades", () => {
  const contrast = (color: string, background: string) => {
    const a = hexToRgb(color) as { r: number; g: number; b: number };
    const b = hexToRgb(background) as { r: number; g: number; b: number };
    const la = getLuminance(a.r, a.g, a.b);
    const lb = getLuminance(b.r, b.g, b.b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  it("lighten and darken the dots' colour, hue kept", () => {
    const paints = finishPaints("gloss", "#1d4ed8", "#ffffff");
    expect(paints).not.toBeNull();
    const light = hexToRgb(paints?.light as string) as { b: number; r: number };
    const dark = hexToRgb(paints?.dark as string) as { b: number; r: number };
    expect(light.b).toBeGreaterThan(0xd8);
    expect(dark.b).toBeLessThan(0xd8);
    // Still blue: more blue than red in both
    expect(light.b).toBeGreaterThan(light.r);
    expect(dark.b).toBeGreaterThan(dark.r);
  });

  it("shade a gradient stop by stop", () => {
    const paints = finishPaints(
      "clay",
      {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#1d4ed8", offset: 0 },
          { color: "#7c3aed", offset: 100 },
        ],
      },
      "#ffffff"
    );
    expect(paints?.light).toMatchObject({ type: "linear", angle: 45 });
    const light = paints?.light as { stops: unknown[] } | undefined;
    expect(light?.stops).toHaveLength(2);
  });

  it("keep the scan score's contrast line against the background", () => {
    // Black has room; a mid-tone's highlight stops at the line
    const black = finishPaints("gloss", "#000000", "#ffffff");
    expect(contrast(black?.light as string, "#ffffff")).toBeGreaterThan(8);
    const mid = finishPaints("gloss", MID_TONE, "#ffffff");
    expect(contrast(mid?.light as string, "#ffffff")).toBeGreaterThanOrEqual(
      FINISH_CONTRAST_MIN - 0.05
    );
    expect(mid?.light).not.toBe(MID_TONE);
    // Light on dark: the darker shades stop at the line too
    const inverted = finishPaints("blocks", "#ffffff", "#111827");
    expect(
      contrast(inverted?.side as string, "#111827")
    ).toBeGreaterThanOrEqual(FINISH_CONTRAST_MIN - 0.05);
  });

  it("a colour past the line gets no shade, and the risk says so", () => {
    const pale = "#c4b5fd";
    const paints = finishPaints("keycap", pale, "#ffffff");
    expect(paints?.light).toBe(pale);
    expect(paints?.dark).toBe(pale);
    const risk = getFinishRisk({ finish: "keycap", fgColor: pale });
    expect(risk?.reason).toBe("contrast");
    expect(risk?.fix).toBeTruthy();
    expect(getFinishRisk({ finish: "keycap", fgColor: "#000000" })).toBeNull();
    expect(getFinishRisk({ fgColor: pale })).toBeNull();
  });
});

describe.each(FINISHES)("%s reads wherever the flat body reads", (finish) => {
  test.each(BODY_PATTERN)("%s body", (bodyPattern) => {
    const lost: string[] = [];
    for (const condition of CONDITIONS) {
      const flat = flatMissed(bodyPattern, condition);
      const missed = unreadable(
        { ...condition.props, bodyPattern, finish },
        PHONE_MODULE_SIZES,
        condition.page
      );
      for (const modulePx of missed) {
        if (!flat.includes(modulePx)) {
          lost.push(`${condition.name} at ${modulePx} px`);
        }
      }
    }
    expect(lost, "reads lost to the finish").toEqual([]);
  });
});

/** jsQR and ZXing reads of codes drawn sharp by resvg, in one child. */
const READER = fileURLToPath(
  new URL("./support/halo-reads.mjs", import.meta.url)
);

describe("finishes drawn sharp, read by jsQR and ZXing", () => {
  const colours = [
    { name: "black on white", fgColor: "#000000", page: "#ffffff" },
    { name: "mid-tone on white", fgColor: MID_TONE, page: "#ffffff" },
  ];
  const props = (
    bodyPattern: QRProps["bodyPattern"],
    fgColor: string,
    finish?: ModuleFinish
  ): QRProps => ({
    value: VALUE,
    size: 256,
    level: "M",
    margin: 4,
    ...PLAIN,
    bodyPattern,
    fgColor,
    ...(finish && { finish }),
  });
  const looks: (ModuleFinish | undefined)[] = [undefined, ...FINISHES];

  it("lose no sharp read to a finish", () => {
    const jobs = colours.flatMap((colour) =>
      CORE_BODIES.flatMap((body) =>
        looks.flatMap((finish) => {
          const svg = renderSvg(props(body, colour.fgColor, finish));
          return PHONE_MODULE_SIZES.map((modulePx) => ({
            svg,
            page: colour.page,
            modulePx,
          }));
        })
      )
    );
    const reads = childReads<[boolean, boolean][]>(READER, {
      value: VALUE,
      modules: symbolSize(VALUE, "M") + 8,
      jobs,
    });
    const lost: string[] = [];
    let at = 0;
    for (const colour of colours) {
      for (const body of CORE_BODIES) {
        let flat = new Set<string>();
        for (const finish of looks) {
          const read = new Set<string>();
          for (const modulePx of PHONE_MODULE_SIZES) {
            const [byJsQR, byZXing] = reads[at++] ?? [];
            if (byJsQR) {
              read.add(`jsQR@${modulePx}`);
            }
            if (byZXing) {
              read.add(`ZXing@${modulePx}`);
            }
          }
          if (!finish) {
            flat = read;
            continue;
          }
          for (const one of flat) {
            if (!read.has(one)) {
              lost.push(`${finish}, ${body}, ${colour.name}: ${one}`);
            }
          }
        }
      }
    }
    expect(lost, "sharp reads lost to a finish").toEqual([]);
  }, 180_000);

  it("lose no camera-model read to ZXing", async () => {
    const lost: string[] = [];
    for (const colour of colours) {
      for (const body of CORE_BODIES) {
        for (const modulePx of PHONE_MODULE_SIZES) {
          const flat =
            (await decodeZXing(
              cameraRender(props(body, colour.fgColor), modulePx)
            )) === VALUE;
          if (!flat) {
            continue;
          }
          for (const finish of FINISHES) {
            const read = await decodeZXing(
              cameraRender(props(body, colour.fgColor, finish), modulePx)
            );
            if (read !== VALUE) {
              lost.push(`${finish}, ${body}, ${colour.name} at ${modulePx} px`);
            }
          }
        }
      }
    }
    expect(lost, "camera reads lost to a finish").toEqual([]);
  }, 180_000);
});

describe("finishes with the other looks", () => {
  const base: QRProps = {
    value: VALUE,
    size: 256,
    level: "M",
    margin: 4,
    ...PLAIN,
    bodyPattern: "rounded",
  };
  const gradient = {
    type: "linear" as const,
    angle: 45,
    stops: [
      { color: "#1d4ed8", offset: 0 },
      { color: "#7c3aed", offset: 100 },
    ],
  };
  const looks: [string, Partial<QRProps>][] = [
    ["a gradient", { fgColor: gradient }],
    ["smaller dots", { moduleScale: 0.8 }],
    ["a circle code", { shape: "circle", bodyPattern: "liquid" }],
    ["a heart code", { shape: "heart" }],
    [
      "a centre logo at H",
      {
        level: "H",
        imageSettings: { src: LOGO, width: 56, height: 56, excavate: true },
      },
    ],
    ["a halo", { halo: { width: 0.5 } }],
    ["a shadow", { shadow: { dx: SHADOW_OFFSET_MAX, dy: SHADOW_OFFSET_MAX } }],
    ["rounded corners", { bgRadius: 0.2, backdrop: "#1e3a8a" }],
    [
      "per-eye shapes",
      { eyeShapes: { topRight: { outer: "leaf", inner: "leaf" } } },
    ],
  ];

  describe.each(FINISHES)("%s", (finish) => {
    it.each(looks)("reads with %s wherever flat does", (_name, look) => {
      const flat = unreadable({ ...base, ...look });
      const missed = unreadable({ ...base, ...look, finish });
      expect(missed.filter((px) => !flat.includes(px))).toEqual([]);
    });

    it("reads in a frame", () => {
      const framed: QRProps = {
        ...base,
        frame: { style: "speech-bubble", text: "Scan me" },
      };
      for (const modulePx of PHONE_MODULE_SIZES) {
        if (captureFramed(framed, modulePx) !== VALUE) {
          continue;
        }
        expect(captureFramed({ ...framed, finish }, modulePx)).toBe(VALUE);
      }
    });
  });

  it("the halo and the shadow copy the finish's footprint", () => {
    const halo = renderSvg({ ...base, finish: "blocks", halo: {} });
    const rim = /<g data-qrdx-look="halo"[^>]*>([\s\S]*?)<\/g>/.exec(halo)?.[1];
    // The side faces and the top faces, then the eyes
    expect((rim?.match(/<path/g) ?? []).length).toBeGreaterThanOrEqual(2 + 3);
    const shadow = renderSvg({ ...base, finish: "clay", shadow: {} });
    const copy = /<g data-qrdx-look="shadow"[^>]*>([\s\S]*?)<\/g>/.exec(
      shadow
    )?.[1];
    expect((copy?.match(/<path/g) ?? []).length).toBeGreaterThanOrEqual(2 + 3);
  });

  it("the decorative modules of a shaped code take the finish too", () => {
    const marked = { ...base, shape: "circle", partMarkers: true } as const;
    const body = (svg: string) =>
      /<g[^>]*data-qrdx-part="body"[^>]*>([\s\S]*?)<\/g>/.exec(svg)?.[1] ?? "";
    const flat = body(renderSvg(marked));
    const studs = body(renderSvg({ ...marked, finish: "studs" }));
    // Three layers for the code's modules and three for the decoration
    expect((studs.match(/<path/g) ?? []).length).toBe(
      (flat.match(/<path/g) ?? []).length + 6
    );
  });
});

describe("finishes export as plain paths and stay light", () => {
  const styles = FINISHES.flatMap((finish) =>
    (["square", "circle", "liquid"] as const).map(
      (bodyPattern): [string, QRProps] => [
        `${finish} ${bodyPattern}`,
        { value: VALUE, size: 256, bodyPattern, finish },
      ]
    )
  );

  it.each(styles)(
    "%s uses only painter-supported, deterministic markup",
    async (_label, props) => {
      const svg = renderSvg(props);
      expect(renderSvg(props)).toBe(svg);
      expect(svg).not.toMatch(
        /<(mask|clipPath|use|pattern|filter)\b|opacity=|NaN|Infinity/
      );
      const eps = await svgToEPS(svg);
      expect(eps).not.toMatch(/NaN|Infinity/);
      const painted = (svg.match(/<(path|rect|circle|polygon)\b/g) ?? [])
        .length;
      const fills =
        (eps.match(/ e?f$/gm) ?? []).length +
        (eps.match(/ e?f grestore$/gm) ?? []).length;
      expect(fills).toBe(painted);
    }
  );

  it("a gradient's shades are gradients of their own, defined once each", () => {
    const svg = renderSvg({
      value: VALUE,
      size: 256,
      finish: "gloss",
      fgColor: {
        type: "radial",
        stops: [
          { color: "#111827", offset: 0 },
          { color: "#1d4ed8", offset: 100 },
        ],
      },
    });
    expect(svg.match(/<radialGradient/g)).toHaveLength(3);
    expect(svg).toMatch(/fill="url\(#fg-light-[0-9a-z]+\)"/);
    expect(svg).toMatch(/fill="url\(#fg-dark-[0-9a-z]+\)"/);
  });

  it("adds a few merged paths to a version-10 code, not one per module", () => {
    const value = "https://qrdx.dev/q/".padEnd(260, "abcdefghij0123456789");
    for (const bodyPattern of ["square", "circle", "liquid"] as const) {
      const flat = renderSvg({ value, size: 512, bodyPattern });
      for (const finish of FINISHES) {
        const svg = renderSvg({ value, size: 512, bodyPattern, finish });
        const elements = (svg.match(/<(path|rect|circle)\b/g) ?? []).length;
        // Background, up to 4 layers, then 3 eye frames and 3 centres in
        // up to 3 layers each (the finish covers the eyes)
        expect(elements, `${finish} ${bodyPattern}`).toBeLessThanOrEqual(23);
        // Blocks sweep the body three times under it, nothing sweeps more
        expect(svg.length, `${finish} ${bodyPattern}`).toBeLessThanOrEqual(
          4.5 * flat.length
        );
      }
    }
  });

  it("blocks reach less than a third of a module into the gaps", () => {
    expect(BLOCK_DEPTH).toBeLessThanOrEqual(SHADOW_OFFSET_MAX);
  });
});

describe("finish: scan score", () => {
  it("scores every finish as scannable, and reports a finish it can't show", async () => {
    const uninstall = installFakeDom();
    try {
      const reference = await getScanScore({
        value: VALUE,
        size: 256,
        margin: 4,
        ...PLAIN,
      });
      for (const finish of FINISHES) {
        const result = await getScanScore({
          value: VALUE,
          size: 256,
          margin: 4,
          ...PLAIN,
          finish,
        });
        const failed = result.checks
          .filter((check) => !check.passed && check.id !== "decode-96")
          .map((check) => check.id);
        expect(failed, finish).toEqual([]);
        expect(result.score, finish).toBeGreaterThanOrEqual(reference.score);
        expect(result.checks.find((check) => check.id === "finish")).toBe(
          undefined
        );
      }
      const pale = await getScanScore({
        value: VALUE,
        size: 256,
        margin: 4,
        ...PLAIN,
        fgColor: "#c4b5fd",
        finish: "gloss",
      });
      const check = pale.checks.find((item) => item.id === "finish");
      expect(check?.passed).toBe(true);
      expect(check?.message).toMatch(/gloss finish isn't visible/);
      // An eye pair the finish isn't drawn with: it reads as flat and
      // scores the same, with a warning that says why
      const eyes = {
        value: VALUE,
        size: 256,
        margin: 4,
        cornerEyePattern: "cushion",
        cornerEyeDotPattern: "rounded-triangle",
      } as const;
      const flatEyes = await getScanScore(eyes);
      const keycap = await getScanScore({ ...eyes, finish: "keycap" });
      const eyeCheck = keycap.checks.find((item) => item.id === "finish");
      expect(eyeCheck?.passed).toBe(true);
      expect(eyeCheck?.severity).toBe("warning");
      expect(eyeCheck?.message).toMatch(
        /keycap finish isn't drawn with cushion eye frames and rounded-triangle centres/
      );
      expect(keycap.score).toBe(flatEyes.score);
    } finally {
      uninstall();
    }
  }, 120_000);
});
