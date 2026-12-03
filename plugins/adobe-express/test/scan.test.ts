// Every kind of content, in every style and in sample saved themes, drawn at
// the size the add-on inserts it (DEFAULT_INSERT_SIZE) both ways it can go
// in, then read back with two decoders:
//
// - vector: the flattened paths the sandbox draws (vectorToSvg), 400 px
// - PNG: qrdx's own markup drawn by resvg at the PNG's pixel size (800 px)
//   and at the inserted size (400 px)
//
// The panel draws its PNG with a canvas rather than resvg; the local harness
// (scripts/harness.mjs) reads that one back in a browser.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import jsQR from "jsqr";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import {
  buildPayload,
  type ContentFields,
  type ContentType,
} from "../src/core/content";
import {
  DEFAULT_INSERT_SIZE,
  type DesignChoice,
  designLevel,
  designMarkup,
  designProps,
  planInsert,
  pngScale,
} from "../src/core/design";
import { DEFAULT_STYLE, PRESETS } from "../src/core/presets";
import type { SavedTheme } from "../src/core/themes";
import { vectorToSvg } from "../src/core/vector";
import { type Pixels, rasterize } from "./support/raster";

const require = createRequire(import.meta.url);

beforeAll(async () => {
  const wasm = readFileSync(
    require.resolve("zxing-wasm/reader/zxing_reader.wasm")
  );
  await prepareZXingModule({
    overrides: {
      wasmBinary: wasm.buffer.slice(
        wasm.byteOffset,
        wasm.byteOffset + wasm.byteLength
      ) as ArrayBuffer,
    },
    fireImmediately: true,
  });
});

/** One realistic entry of each kind, the way someone would fill the form. */
const SAMPLES: Record<ContentType, ContentFields> = {
  url: { url: "qrdx.dev/adobe-express?utm_source=adobe-express" },
  text: { text: "Doors open at 7 pm.\nShow this code at the desk." },
  wifi: {
    ssid: "Café Lumen Guest",
    security: "WPA",
    password: "correct horse battery",
  },
  contact: {
    firstName: "Ada",
    lastName: "Lovelace",
    organization: "Café Lumen",
    title: "Owner",
    phone: "+44 20 7946 0958",
    workPhone: "+44 20 7946 0000",
    email: "ada@example.com",
    website: "example.com",
    street: "12 Market Street",
    city: "London",
    postalCode: "EC1A 1BB",
    country: "United Kingdom",
    note: "Open Monday to Saturday, 8 to 6.",
  },
  email: {
    to: "hello@example.com",
    subject: "Table for four",
    body: "Hi, could we book a table for Friday at 8?",
  },
  phone: { phone: "+1 (555) 010-0199" },
  sms: { phone: "+1 555 010 0199", message: "RSVP yes" },
};

const LOGO_DATA_URL = `data:image/png;base64,${readFileSync(
  new URL("../assets/logo.png", import.meta.url)
).toString("base64")}`;

/** Saved themes as GET /v1/themes returns them (made up, with a margin as the editor saves every design). */
const THEMES: SavedTheme[] = [
  {
    id: "logo",
    name: "With the QRdx logo",
    style: {
      margin: 4,
      bodyPattern: "rounded",
      cornerEyePattern: "rounded",
      cornerEyeDotPattern: "rounded",
      fgColor: "#111827",
      showLogo: true,
      level: "H",
    },
  },
  {
    id: "frame",
    name: "Banner frame",
    style: {
      margin: 4,
      bodyPattern: "square",
      frame: { style: "banner-bottom", text: "Scan me", color: "#0051ff" },
    },
  },
  {
    id: "outline",
    name: "Circle outline",
    style: {
      margin: 4,
      shape: "circle",
      bodyPattern: "circle",
      fgColor: "#0b3d2e",
      bgColor: "#fff8e7",
      eyeColors: { topLeft: { outer: "#be123c", inner: "#be123c" } },
    },
  },
  {
    id: "halo",
    name: "Halo",
    style: {
      margin: 4,
      halo: {},
      bodyPattern: "diamond",
      fgColor: "#1d4ed8",
    },
  },
];

const DESIGNS: { name: string; choice: DesignChoice }[] = [
  ...PRESETS.map((preset) => ({
    name: `style ${preset.id}`,
    choice: {
      kind: "preset" as const,
      style: { ...DEFAULT_STYLE, presetId: preset.id },
    },
  })),
  ...THEMES.map((theme) => ({
    name: `theme ${theme.id}`,
    choice: { kind: "theme" as const, theme },
  })),
];

function jsqrText(image: Pixels): string | null {
  const result = jsQR(image.data, image.width, image.height);
  return result
    ? new TextDecoder().decode(Uint8Array.from(result.binaryData))
    : null;
}

async function zxingText(image: Pixels): Promise<string | null> {
  // zxing-wasm reads anything shaped like ImageData (Node has no ImageData)
  const [result] = await readBarcodes(image as ImageData, {
    formats: ["QRCode"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return result?.text ?? null;
}

type Form = "vector" | "png800" | "png400";

interface Read {
  form: Form;
  label: string;
  jsqr: boolean;
  zxing: boolean;
}

const reads: Read[] = [];
const formats = { vector: 0, png: 0 };

async function read(
  form: Form,
  label: string,
  svg: string,
  width: number,
  expected: string
): Promise<Read> {
  const image = rasterize(svg, width, "#ffffff");
  const result = {
    form,
    label,
    jsqr: jsqrText(image) === expected,
    zxing: (await zxingText(image)) === expected,
  };
  reads.push(result);
  return result;
}

/** "jsQR 51/56, zxing-wasm 56/56" for the reads of one form. */
function counts(form: Form): string {
  const ofForm = reads.filter((entry) => entry.form === form);
  const jsqr = ofForm.filter((entry) => entry.jsqr).length;
  const zxing = ofForm.filter((entry) => entry.zxing).length;
  return `jsQR ${jsqr}/${ofForm.length}, zxing-wasm ${zxing}/${ofForm.length}`;
}

afterAll(() => {
  const misses = reads.flatMap((entry) => [
    ...(entry.jsqr ? [] : [`jsQR misses ${entry.form} ${entry.label}`]),
    ...(entry.zxing ? [] : [`zxing-wasm misses ${entry.form} ${entry.label}`]),
  ]);
  console.log(
    [
      `Scan check at ${DEFAULT_INSERT_SIZE} units: ${formats.vector} codes insert as vector, ${formats.png} as PNG`,
      `vector, drawn ${DEFAULT_INSERT_SIZE} px: ${counts("vector")}`,
      `PNG, its own pixels: ${counts("png800")}`,
      `PNG, drawn ${DEFAULT_INSERT_SIZE} px: ${counts("png400")}`,
      ...misses,
    ].join("\n")
  );
});

describe(`every code reads back at the default size (${DEFAULT_INSERT_SIZE})`, () => {
  for (const type of Object.keys(SAMPLES) as ContentType[]) {
    it(type, async () => {
      for (const { name, choice } of DESIGNS) {
        const payload = buildPayload(type, SAMPLES[type], designLevel(choice));
        if (!payload.ok) throw new Error(`${type}: ${payload.message}`);
        const props = designProps(
          payload.data,
          choice,
          DEFAULT_INSERT_SIZE,
          LOGO_DATA_URL
        );
        const markup = designMarkup(props);
        const plan = planInsert(markup);
        const label = `${type} / ${name}`;
        const results: Read[] = [];
        if (plan.format === "vector") {
          formats.vector += 1;
          results.push(
            await read(
              "vector",
              label,
              vectorToSvg(plan.art),
              DEFAULT_INSERT_SIZE,
              payload.data
            )
          );
        } else {
          formats.png += 1;
        }
        // Every design can also go in as a PNG (dragging the preview does)
        results.push(
          await read(
            "png800",
            label,
            markup,
            Math.round(DEFAULT_INSERT_SIZE * pngScale(DEFAULT_INSERT_SIZE)),
            payload.data
          ),
          await read("png400", label, markup, DEFAULT_INSERT_SIZE, payload.data)
        );
        for (const result of results) {
          // ZXing reads exactly what goes into the document, and every code
          // reads with one of the two at the inserted size. jsQR misses some
          // eye shapes and some dense codes; its misses are counted and
          // listed when the suite ends, not hidden.
          if (result.form !== "png400") {
            expect(result.zxing, `zxing-wasm ${result.form} ${label}`).toBe(
              true
            );
          }
          expect(
            result.zxing || result.jsqr,
            `neither reader ${result.form} ${label}`
          ).toBe(true);
        }
      }
    });
  }

  it("covers both formats", () => {
    expect(formats.vector).toBeGreaterThan(0);
    expect(formats.png).toBeGreaterThan(0);
  });
});
