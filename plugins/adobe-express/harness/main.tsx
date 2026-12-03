// The local harness: the add-on's panel in a plain browser tab, with a mock
// of what Adobe Express provides (the Host in src/ui/host.ts). It's for
// development and screenshots only: scripts/harness.mjs builds it into
// harness-dist/, never into dist/, and Adobe Express never loads it.
//
//   ?theme=dark       Adobe Express's dark theme
//   ?themes=broken    adds a saved theme this add-on's qrdx can't draw (a
//                     finish from a newer editor), to see the panel survive
//   ?crash=once       the panel crashes until "Start over" is clicked
//
// Saved themes come from a fake of GET https://api.qrdx.dev/v1/themes that
// answers any well-formed key with the sample themes below. Each insert
// lands in the mock document and is read back with jsQR and zxing-wasm, at
// its size on the page.

import jsQR from "jsqr";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { API_URL, isApiKeyFormat, type SavedTheme } from "../src/core/themes";
import { type VectorArt, vectorToSvg } from "../src/core/vector";
import { App } from "../src/ui/app";
import { PanelBoundary } from "../src/ui/boundary";
import type { Host } from "../src/ui/host";
import "../src/ui/styles.css";

/** Made-up themes, in the shape GET /v1/themes returns them (with a margin, as the editor saves every design). */
const SAMPLE_THEMES: SavedTheme[] = [
  {
    id: "sample-rounded",
    name: "Sample: rounded",
    style: {
      margin: 4,
      bodyPattern: "rounded",
      cornerEyePattern: "rounded",
      cornerEyeDotPattern: "rounded",
      fgColor: "#0b3d91",
      bgColor: "#ffffff",
    },
  },
  {
    id: "sample-logo",
    name: "Sample: logo",
    style: {
      margin: 4,
      bodyPattern: "circle",
      cornerEyePattern: "rounded",
      cornerEyeDotPattern: "circle",
      fgColor: "#111827",
      showLogo: true,
      level: "H",
    },
  },
  {
    id: "sample-frame",
    name: "Sample: frame",
    style: {
      margin: 4,
      bodyPattern: "square",
      frame: { style: "banner-bottom", text: "Scan me", color: "#0051ff" },
    },
  },
  {
    id: "sample-circle",
    name: "Sample: circle",
    style: {
      margin: 4,
      shape: "circle",
      bodyPattern: "circle",
      fgColor: "#0b3d2e",
      bgColor: "#fff8e7",
    },
  },
];

/** A theme saved by a newer editor, with a finish this qrdx doesn't know. */
const BROKEN_THEME = {
  id: "sample-broken",
  name: "Sample: newer editor",
  style: { margin: 4, finish: "finish-from-the-future" },
} as unknown as SavedTheme;

const params = new URLSearchParams(location.search);
// ?crash=once: the panel crashes until "Start over" forgets a choice
let crashPending = params.get("crash") === "once";
const themes =
  params.get("themes") === "broken"
    ? [...SAMPLE_THEMES, BROKEN_THEME]
    : SAMPLE_THEMES;

interface Reading {
  form: string;
  pixels: string;
  jsqr: string | null;
  zxing: string | null;
}

interface Inserted {
  kind: "vector" | "png";
  detail: string;
  readings: Reading[];
}

declare global {
  interface Window {
    /** What landed in the mock document, for scripts driving the harness */
    qrdxHarness: { inserted: Inserted[] };
  }
}

window.qrdxHarness = { inserted: [] };

const zxingReady = prepareZXingModule({
  overrides: {
    // The reader's wasm, copied next to the page (no download from a CDN)
    locateFile: (file: string, prefix: string) =>
      file.endsWith(".wasm")
        ? new URL("zxing_reader.wasm", document.baseURI).href
        : prefix + file,
  },
  fireImmediately: true,
});

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (url.startsWith(`${API_URL}/themes`)) {
    const key = (new Headers(init?.headers).get("Authorization") ?? "").replace(
      /^Bearer /,
      ""
    );
    return Promise.resolve(
      isApiKeyFormat(key)
        ? json(200, { data: themes })
        : json(401, { error: "invalid_token" })
    );
  }
  return realFetch(input, init);
};

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** What jsQR and zxing-wasm read from `image` drawn `width` px across. */
async function read(
  image: CanvasImageSource,
  width: number,
  height: number,
  form: string
): Promise<Reading> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The harness couldn't get a canvas.");
  // The page under the code is white
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = context.getImageData(0, 0, canvas.width, canvas.height);
  const fromJsqr = jsQR(data.data, data.width, data.height);
  await zxingReady;
  const [fromZxing] = await readBarcodes(data, {
    formats: ["QRCode"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return {
    form,
    pixels: `${canvas.width} × ${canvas.height} px`,
    jsqr: fromJsqr
      ? new TextDecoder().decode(Uint8Array.from(fromJsqr.binaryData))
      : null,
    zxing: fromZxing?.text ?? null,
  };
}

function show(src: string, inserted: Inserted) {
  window.qrdxHarness.inserted.push(inserted);
  const item = document.createElement("li");
  item.className = "insert";
  const image = document.createElement("img");
  image.alt = `Inserted ${inserted.kind}`;
  image.src = src;
  const facts = document.createElement("dl");
  const add = (term: string, value: string) => {
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.textContent = value;
    facts.append(dt, dd);
  };
  add("Inserted", inserted.detail);
  for (const reading of inserted.readings) {
    add(`jsQR, ${reading.form}`, reading.jsqr ?? "(no read)");
    add(`zxing-wasm, ${reading.form}`, reading.zxing ?? "(no read)");
  }
  item.append(image, facts);
  document.getElementById("doc")?.prepend(item);
}

const storage = new Map<string, unknown>();
const theme =
  new URLSearchParams(location.search).get("theme") === "dark"
    ? "dark"
    : "light";

const host: Host = {
  theme,
  onThemeChange() {
    // The harness's theme is fixed by ?theme=
  },
  storage: {
    get: (key) => Promise.resolve(storage.get(key)),
    set: (key, value) => {
      storage.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      storage.delete(key);
      // "Start over" forgets choices: that clears ?crash=once too
      crashPending = false;
      return Promise.resolve();
    },
  },
  async insertVector(art: VectorArt) {
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      vectorToSvg(art)
    )}`;
    const image = await loadImage(src);
    show(src, {
      kind: "vector",
      detail: `vector, ${art.layers.length} paths, ${art.width} × ${art.height}`,
      readings: [await read(image, art.width, art.height, "drawn at its size")],
    });
  },
  async insertImage(png: Blob, width: number, height: number) {
    const src = URL.createObjectURL(png);
    const image = await loadImage(src);
    show(src, {
      kind: "png",
      detail: `PNG, ${image.naturalWidth} × ${image.naturalHeight} px, placed ${Math.round(width)} × ${Math.round(height)}`,
      readings: [
        await read(
          image,
          image.naturalWidth,
          image.naturalHeight,
          "its own pixels"
        ),
        await read(image, width, height, "drawn at its size"),
      ],
    });
  },
  enableDrag() {
    // Dragging onto the page needs Adobe Express
    return () => undefined;
  },
};

const container = document.getElementById("root");
if (!container) throw new Error("The harness page has no #root element.");
/** Throws while ?crash=once is waiting for "Start over" (see `storage`). */
function CrashOnce() {
  if (crashPending) {
    throw new Error("a test crash from the harness (?crash=once)");
  }
  return null;
}

createRoot(container).render(
  <StrictMode>
    <PanelBoundary storage={host.storage}>
      <CrashOnce />
      <App host={host} />
    </PanelBoundary>
  </StrictMode>
);
