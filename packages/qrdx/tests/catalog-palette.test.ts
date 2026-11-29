/** biome-ignore-all lint/style/noMagicNumbers: decode sizes and the palettes under test */
// Catalog test for the palette paint (`fgColor: { type: "palette" }`,
// src/palette.ts), under the same bar as every style in catalog-*.test.ts:
// it must decode with jsQR through the camera model (contrast loss and
// ¼-module blur) at 4, 6 and 9 px per module, plus sharp renders through
// resvg read by jsQR and ZXing, and zbar where it is installed. Every
// preset in every mode, every body pattern, and the paint with frames,
// shapes, a logo, the halo, the shadow, a smaller module scale, per-eye
// colors and every error level. A palette that fails here is fixed or
// dropped, never allowed through.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, it as test } from "vitest";
import { MODULE_SCALE_FLOOR } from "../src/body-patterns";
import {
  PALETTE_MODULE_SCALE_FLOOR,
  paletteModuleScale,
  paletteShades,
} from "../src/palette";
import { getLayoutMargin } from "../src/qr-shape";
import type { PaletteMode, PalettePaint, QRProps } from "../types";
import { MODULE_FINISHES, PALETTE_MODES } from "../types/constants";
import { CORNER_EYE_PATTERNS } from "../types/corner-eye";
import { BODY_PATTERN } from "../types/image-pattern";
import { PALETTE_PRESETS } from "../types/palettes";
import {
  captureFramed,
  FRAME_TEXT,
  LEVELS,
  LOGO,
  PLAIN,
  unreadable,
  VALUE,
} from "./support/catalog";
import { PHONE_MODULE_SIZES, renderSvg, symbolSize } from "./support/qr";
import { type RasterImage, rasterizeSvg, toPng } from "./support/raster";
import { missedRenders } from "./support/sharp-capture";

const preset = (id: string) =>
  PALETTE_PRESETS.find((item) => item.id === id)?.colors as readonly string[];

const paint = (
  colors: readonly string[],
  mode: PaletteMode = "groups",
  seed = 0
): PalettePaint => ({ type: "palette", colors: [...colors], mode, seed });

const SPECTRUM = preset("spectrum");
const CANDY = preset("candy");
const OCEAN = preset("ocean");
const INK = preset("ink");
const SHADES = paletteShades("#1d4ed8", 5) as string[];

describe("every preset in every mode", () => {
  describe.each(PALETTE_PRESETS.map((item) => item.id))("%s", (id) => {
    it.each(PALETTE_MODES)("decodes in %s mode", (mode) => {
      const fgColor = paint(preset(id), mode);
      expect(unreadable({ fgColor, bodyPattern: "circle" })).toEqual([]);
      expect(unreadable({ ...PLAIN, fgColor })).toEqual([]);
      expect(unreadable({ fgColor, bodyPattern: "liquid" })).toEqual([]);
    });
  });
});

describe("every body pattern with a palette", () => {
  it.each(BODY_PATTERN)("%s decodes in groups and modules mode", (body) => {
    for (const mode of ["groups", "modules"] as const) {
      const fgColor = paint(SPECTRUM, mode);
      expect(
        unreadable({ fgColor, bodyPattern: body }),
        `${body} ${mode} gear eyes`
      ).toEqual([]);
      expect(
        unreadable({ ...PLAIN, fgColor, bodyPattern: body }),
        `${body} ${mode} square eyes`
      ).toEqual([]);
    }
  });

  it.each(BODY_PATTERN)("%s decodes in rows and tones mode", (body) => {
    expect(
      unreadable({ fgColor: paint(OCEAN, "rows"), bodyPattern: body }),
      `${body} rows`
    ).toEqual([]);
    expect(
      unreadable({ fgColor: paint(SHADES, "tones"), bodyPattern: body }),
      `${body} tones`
    ).toEqual([]);
  });
});

describe("every body pattern at its smallest palette module scale", () => {
  // small-square sits out, as it does in the three-way mix: its 0.71-module
  // squares miss jsQR at 4 px per module in any one color but black
  const bodies = BODY_PATTERN.filter((body) => body !== "small-square");

  it("raises the plain floor only where several colors need it", () => {
    for (const body of BODY_PATTERN) {
      const plain = MODULE_SCALE_FLOOR[body] ?? 1;
      const raised = PALETTE_MODULE_SCALE_FLOOR[body];
      if (raised !== undefined) expect(raised, body).toBeGreaterThan(plain);
      expect(paletteModuleScale(0.5, body)).toBe(raised ?? plain);
      expect(paletteModuleScale(undefined, body)).toBe(1);
      expect(paletteModuleScale(1, body)).toBe(1);
    }
  });

  it.each(bodies)(
    "%s decodes at its floor with two presets, two modes and four seeds",
    (body) => {
      const floor = paletteModuleScale(0.5, body);
      const missed: string[] = [];
      for (const [name, colors] of [
        ["spectrum", SPECTRUM],
        ["ink", INK],
      ] as const) {
        for (const mode of ["groups", "modules"] as const) {
          for (const seed of [0, 1, 2, 3]) {
            const misses = unreadable({
              bodyPattern: body,
              moduleScale: floor,
              fgColor: paint(colors, mode, seed),
            });
            if (misses.length > 0) {
              missed.push(
                `${name} ${mode} seed ${seed}: ${misses.join(", ")}px`
              );
            }
          }
        }
      }
      expect(missed).toEqual([]);
    }
  );

  it("draws a smaller scale at the floor, the halo and shadow along with it", () => {
    const fgColor = paint(SPECTRUM, "groups");
    const atFloor = renderSvg({
      value: VALUE,
      size: 256,
      bodyPattern: "liquid",
      moduleScale: 0.85,
      fgColor,
      halo: { color: "#e5e7eb" },
    });
    expect(
      renderSvg({
        value: VALUE,
        size: 256,
        bodyPattern: "liquid",
        moduleScale: 0.75,
        fgColor,
        halo: { color: "#e5e7eb" },
      })
    ).toBe(atFloor);
    // A solid body keeps the plain floor
    expect(
      renderSvg({
        value: VALUE,
        size: 256,
        bodyPattern: "liquid",
        moduleScale: 0.75,
      })
    ).not.toBe(
      renderSvg({
        value: VALUE,
        size: 256,
        bodyPattern: "liquid",
        moduleScale: 0.85,
      })
    );
  });
});

describe("a palette with every eye shape, level and seed", () => {
  it.each(CORNER_EYE_PATTERNS)("decodes with %s eyes", (cornerEyePattern) => {
    expect(
      unreadable({
        fgColor: paint(CANDY, "groups"),
        bodyPattern: "rounded",
        cornerEyePattern,
      })
    ).toEqual([]);
  });

  it.each(LEVELS)("decodes at level %s in every mode", (level) => {
    for (const mode of PALETTE_MODES) {
      expect(
        unreadable({
          fgColor: paint(SPECTRUM, mode),
          level,
          bodyPattern: "liquid",
        }),
        mode
      ).toEqual([]);
    }
  });

  it("decodes with other seeds, two colors and eight colors", () => {
    for (const seed of [1, 2, 3, 99, 999_999]) {
      expect(
        unreadable({ fgColor: paint(SPECTRUM, "groups", seed) }),
        `seed ${seed}`
      ).toEqual([]);
    }
    expect(
      unreadable({ fgColor: paint(["#1d4ed8", "#b91c1c"], "groups") })
    ).toEqual([]);
    const eight = [...SPECTRUM, "#0e7490", "#4c1d95", "#374151"];
    for (const mode of PALETTE_MODES) {
      expect(unreadable({ fgColor: paint(eight, mode) }), mode).toEqual([]);
    }
  });

  it("decodes large and on screen", () => {
    const fgColor = paint(SPECTRUM, "groups");
    expect(
      unreadable({ fgColor, size: 1024, bodyPattern: "liquid" }, [9])
    ).toEqual([]);
    expect(
      unreadable({ fgColor, size: 640, bodyPattern: "liquid" }, [12])
    ).toEqual([]);
    expect(
      unreadable({ fgColor, size: 148, level: "M" }, [
        148 / symbolSize(VALUE, "M"),
      ])
    ).toEqual([]);
  });
});

describe("a palette with the rest of the design", () => {
  const fgColor = paint(SPECTRUM, "groups");

  it("decodes with a logo at H, per-eye colors, a smaller module scale and rounded corners", () => {
    expect(
      unreadable({
        fgColor,
        level: "H",
        imageSettings: { src: LOGO, width: 56, height: 56, excavate: true },
      })
    ).toEqual([]);
    expect(
      unreadable({
        fgColor,
        eyeColor: "#7c2d12",
        dotColor: "#166534",
        eyeColors: { topRight: { outer: "#1e3a8a", inner: "#4c1d95" } },
      })
    ).toEqual([]);
    expect(
      unreadable({ fgColor, bodyPattern: "liquid", moduleScale: 0.75 })
    ).toEqual([]);
    expect(
      unreadable({ fgColor, margin: 4, bgRadius: 0.5, backdrop: "#0f172a" })
    ).toEqual([]);
  });

  it("decodes with a halo and a shadow", () => {
    for (const bodyPattern of ["circle", "liquid", "classy"] as const) {
      expect(
        unreadable({
          fgColor,
          bodyPattern,
          margin: 4,
          halo: { color: "#e5e7eb", width: 0.3 },
        }),
        `${bodyPattern} halo`
      ).toEqual([]);
      expect(
        unreadable({
          fgColor,
          bodyPattern,
          shadow: { color: "#000000", opacity: 0.3, dx: 0.2, dy: 0.2 },
        }),
        `${bodyPattern} shadow`
      ).toEqual([]);
    }
  });

  it("decodes as a circle and a heart code, in every mode", () => {
    for (const mode of PALETTE_MODES) {
      for (const shape of ["circle", "heart"] as const) {
        expect(
          unreadable({
            fgColor: paint(SPECTRUM, mode),
            shape,
            margin: 4,
            bodyPattern: "rounded",
          }),
          `${shape} ${mode}`
        ).toEqual([]);
      }
    }
  });

  it("decodes on a tinted background and inverted", () => {
    expect(unreadable({ fgColor, bgColor: "#fef3c7" })).toEqual([]);
    expect(
      unreadable(
        {
          margin: 4,
          bgColor: "#111827",
          fgColor: paint(
            ["#ffffff", "#e0f2fe", "#fef3c7", "#f5f5f4"],
            "groups"
          ),
        },
        PHONE_MODULE_SIZES,
        "#111827"
      )
    ).toEqual([]);
  });

  it.each(["banner-bottom", "circle", "polaroid", "sticker"] as const)(
    "decodes in the %s frame",
    (style) => {
      const props: QRProps = {
        value: VALUE,
        size: 256,
        level: "M",
        margin: 2,
        fgColor: paint(CANDY, "modules"),
        bodyPattern: "rounded",
        frame: { style, ...FRAME_TEXT },
      };
      for (const modulePx of PHONE_MODULE_SIZES) {
        expect(captureFramed(props, modulePx), `${modulePx}px`).toBe(VALUE);
      }
    }
  );
});

// ── With a module finish (module-finish.tsx) ───────────────────────────────

const FINISHES = MODULE_FINISHES.filter((finish) => finish !== "flat");

describe("a palette with every module finish", () => {
  it.each(FINISHES)(
    "%s decodes with every mode on circle and liquid dots",
    (finish) => {
      for (const mode of PALETTE_MODES) {
        const colors = mode === "tones" ? SHADES : SPECTRUM;
        for (const bodyPattern of ["circle", "liquid"] as const) {
          expect(
            unreadable({ fgColor: paint(colors, mode), finish, bodyPattern }),
            `${mode} ${bodyPattern}`
          ).toEqual([]);
        }
      }
      expect(
        unreadable({ ...PLAIN, fgColor: paint(CANDY, "groups"), finish })
      ).toEqual([]);
      expect(
        unreadable({
          fgColor: paint(INK, "modules"),
          finish,
          bodyPattern: "rounded",
        })
      ).toEqual([]);
    }
  );

  it.each(BODY_PATTERN.filter((body) => body !== "small-square"))(
    "%s decodes at its palette floor with gloss and blocks, two seeds",
    (body) => {
      const floor = paletteModuleScale(0.5, body);
      const missed: string[] = [];
      for (const finish of ["gloss", "blocks"] as const) {
        for (const seed of [0, 1]) {
          const misses = unreadable({
            bodyPattern: body,
            moduleScale: floor,
            finish,
            fgColor: paint(SPECTRUM, "groups", seed),
          });
          if (misses.length > 0)
            missed.push(`${finish} seed ${seed}: ${misses.join(", ")}px`);
        }
      }
      expect(missed).toEqual([]);
    }
  );

  it("decodes with a halo, a shadow, a circle code and a frame", () => {
    const fgColor = paint(SPECTRUM, "groups");
    expect(
      unreadable({
        fgColor,
        finish: "clay",
        margin: 4,
        halo: { color: "#e5e7eb" },
      })
    ).toEqual([]);
    expect(
      unreadable({
        fgColor,
        finish: "keycap",
        shadow: { color: "#000000", opacity: 0.3 },
      })
    ).toEqual([]);
    expect(
      unreadable({
        fgColor,
        finish: "studs",
        shape: "circle",
        margin: 4,
        bodyPattern: "rounded",
      })
    ).toEqual([]);
    const framed: QRProps = {
      value: VALUE,
      size: 256,
      level: "M",
      margin: 2,
      fgColor,
      finish: "gloss",
      bodyPattern: "rounded",
      frame: { style: "banner-bottom", ...FRAME_TEXT },
    };
    for (const modulePx of PHONE_MODULE_SIZES) {
      expect(captureFramed(framed, modulePx), `${modulePx}px`).toBe(VALUE);
    }
  });
});

// ── Sharp renders: resvg, read by jsQR and ZXing ───────────────────────────

const SHARP_VALUES = [
  "https://qrdx.dev/q/Ab3dE9x?utm=campaign",
  "WIFI:T:WPA;S:Home;P:hunter22;;",
] as const;

describe("sharp renders and ZXing", () => {
  const cases: [string, Omit<QRProps, "value">][] = [
    ["groups, spectrum, circle dots", { fgColor: paint(SPECTRUM, "groups") }],
    [
      "modules, candy, liquid",
      { fgColor: paint(CANDY, "modules"), bodyPattern: "liquid" },
    ],
    ["rows, ocean, square", { fgColor: paint(OCEAN, "rows"), ...PLAIN }],
    [
      "tones, shades, classy-rounded",
      { fgColor: paint(SHADES, "tones"), bodyPattern: "classy-rounded" },
    ],
    [
      "groups, spectrum, liquid, gloss finish",
      {
        fgColor: paint(SPECTRUM, "groups"),
        bodyPattern: "liquid",
        finish: "gloss",
      },
    ],
    [
      "modules, candy, rounded, blocks finish",
      {
        fgColor: paint(CANDY, "modules"),
        bodyPattern: "rounded",
        finish: "blocks",
      },
    ],
  ];
  for (const [name, style] of cases) {
    it(`${name}: jsQR and ZXing read every sharp render and camera frame`, async () => {
      expect(
        await missedRenders(
          { size: 256, level: "M", margin: 4, ...style },
          SHARP_VALUES,
          { sharp: [4, 6, 9, 14], camera: [4, 6, 9] }
        )
      ).toEqual([]);
    }, 120_000);
  }
});

// ── zbar, where it is installed ────────────────────────────────────────────

const ZBAR = (() => {
  const probe = spawnSync("zbarimg", ["--version"], { encoding: "utf8" });
  return probe.status === 0;
})();
const workDir = ZBAR ? mkdtempSync(join(tmpdir(), "qrdx-palette-")) : "";
afterAll(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
});

describe.skipIf(!ZBAR)("zbar reads crisp renders", () => {
  const read = async (image: RasterImage, name: string) => {
    const file = join(workDir, `${name}.png`);
    writeFileSync(file, await toPng(image));
    return spawnSync("zbarimg", ["--raw", "-q", file], {
      encoding: "utf8",
    }).stdout.replace(/\n$/, "");
  };
  for (const mode of PALETTE_MODES) {
    test(mode, async () => {
      const failed: string[] = [];
      for (const [v, value] of SHARP_VALUES.entries()) {
        for (const bodyPattern of ["circle", "liquid"] as const) {
          const props: QRProps = {
            value,
            size: 256,
            level: "M",
            margin: 4,
            bodyPattern,
            fgColor: paint(mode === "tones" ? SHADES : SPECTRUM, mode),
          };
          const n = symbolSize(value, "M");
          const modules = n + 2 * getLayoutMargin(n, 4, undefined);
          for (const modulePx of [6, 10]) {
            const image = rasterizeSvg(renderSvg(props), {
              width: modules * modulePx,
              pad: 4 * modulePx,
            });
            const name = `${mode}-${v}-${bodyPattern}-${modulePx}`;
            if ((await read(image, name)) !== value) {
              failed.push(`${bodyPattern} ${modulePx}px ${value}`);
            }
          }
        }
      }
      expect(failed).toEqual([]);
    }, 60_000);
  }
});
