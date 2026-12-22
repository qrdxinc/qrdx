// Frame Studio: template specs, quiet-zone clamps, SVG import sanitizing,
// JSON export and the local library. No database or network.

import { getFrameSpecIssues, getQRAsPrintPDFBuffer, toSVGString } from "qrdx";
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyLook,
  DEFAULT_LOOK,
  ensureCtaLabel,
  specFromLook,
} from "@/lib/frame-studio/customize";
import {
  FRAME_STUDIO_APPLY_KEY,
  storeStudioFrame,
  takeStudioFrame,
} from "@/lib/frame-studio/handoff";
import {
  FRAME_STUDIO_LIBRARY_KEY,
  listStudioFrames,
  saveStudioFrame,
} from "@/lib/frame-studio/library";
import {
  clampPlacement,
  placementOf,
  withPlacement,
} from "@/lib/frame-studio/placement";
import { customFrameOf, specJson } from "@/lib/frame-studio/spec";
import { importStudioSvg, svgLooksUnsafe } from "@/lib/frame-studio/svg";
import {
  FRAME_STUDIO_GEOMETRIES,
  studioTemplate,
} from "@/lib/frame-studio/templates";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key) {
      return data.get(key) ?? null;
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key) {
      data.delete(key);
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

beforeEach(() => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: memoryStorage(),
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: memoryStorage(),
  });
});

describe("Frame Studio templates", () => {
  it("builds a valid spec for every geometry and CTA position", () => {
    for (const geometry of FRAME_STUDIO_GEOMETRIES) {
      for (const position of ["top", "bottom"] as const) {
        const spec = studioTemplate(geometry, position);
        expect(getFrameSpecIssues(spec), `${geometry} ${position}`).toEqual([]);
      }
    }
  });

  it("applies colors, type, icon and gradient without breaking the spec", () => {
    const spec = specFromLook({
      ...DEFAULT_LOOK,
      geometry: "badge",
      gradient: true,
      font: "serif",
      weight: "regular",
      icon: "star",
      text: "Scan me",
    });
    expect(getFrameSpecIssues(spec)).toEqual([]);
    expect(spec.labels[0]?.font).toBe("serif");
    expect(spec.shapes.some((shape) => shape.type === "icon")).toBe(true);
  });
});

describe("quiet-zone placement", () => {
  it("keeps padding at least 4% of the code and the plate on the artboard", () => {
    const spec = studioTemplate("rounded");
    const clamped = clampPlacement(spec, {
      x: -40,
      y: -40,
      size: 10,
      padding: 0,
    });
    expect(clamped.size).toBeGreaterThanOrEqual(
      Math.min(spec.artboard.width, spec.artboard.height) * 0.5,
    );
    expect(clamped.padding).toBeGreaterThanOrEqual(clamped.size * 0.04);
    const next = withPlacement(spec, clamped);
    expect(getFrameSpecIssues(next)).toEqual([]);
    const place = placementOf(next);
    expect(place.x - place.padding).toBeGreaterThanOrEqual(0);
    expect(place.y - place.padding).toBeGreaterThanOrEqual(0);
  });

  it("clamps padding that would push the quiet zone off the artboard", () => {
    const spec = studioTemplate("rounded");
    const next = withPlacement(spec, {
      ...placementOf(spec),
      padding: 200,
    });
    expect(getFrameSpecIssues(next)).toEqual([]);
    const place = placementOf(next);
    expect(place.padding).toBeLessThan(200);
    expect(place.x - place.padding).toBeGreaterThanOrEqual(0);
    expect(place.y - place.padding).toBeGreaterThanOrEqual(0);
    expect(place.x + place.size + place.padding).toBeLessThanOrEqual(
      spec.artboard.width,
    );
  });

  it("refuses a placement that would cover the CTA label", () => {
    const spec = studioTemplate("rounded", "bottom");
    const label = spec.labels[0];
    expect(label?.type).toBe("text");
    if (label?.type !== "text") return;
    const next = withPlacement(spec, {
      ...placementOf(spec),
      y: label.box.y,
    });
    expect(next.qr.y).toBe(spec.qr.y);
    expect(getFrameSpecIssues(next)).toEqual([]);
  });
});

describe("SVG import", () => {
  it("flags unsafe markup and still converts a plain SVG to a spec", () => {
    const dirty = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="100" height="100" fill="#111" onclick="steal()"/></svg>`;
    expect(svgLooksUnsafe(dirty)).toBe(true);
    const result = importStudioSvg(dirty);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(getFrameSpecIssues(result.spec)).toEqual([]);
      expect(JSON.stringify(result.spec)).not.toContain("script");
      expect(JSON.stringify(result.spec)).not.toContain("onclick");
    }
  });
});

describe("export and library", () => {
  it("exports JSON the engine accepts and draws as SVG and PDF", async () => {
    const spec = specFromLook({ ...DEFAULT_LOOK, font: "serif" });
    const parsed = JSON.parse(specJson(spec));
    expect(getFrameSpecIssues(parsed)).toEqual([]);
    const props = {
      value: "https://qrdx.dev",
      frame: customFrameOf(spec),
    };
    const svg = toSVGString(props);
    expect(svg).toContain("<svg");
    expect(svg).toContain("Scan me");
    expect(svg).toContain("Times New Roman");
    const pdf = await getQRAsPrintPDFBuffer(props, { size: 40 });
    expect(
      new TextDecoder().decode(new Uint8Array(pdf)).startsWith("%PDF-"),
    ).toBe(true);
  });

  it("saves a frame in the local library and hands it to the playground", () => {
    const spec = studioTemplate("ticket");
    saveStudioFrame("Ticket night", spec);
    expect(listStudioFrames()[0]?.name).toBe("Ticket night");
    storeStudioFrame(customFrameOf(spec, { text: "Scan me" }));
    expect(sessionStorage.getItem(FRAME_STUDIO_APPLY_KEY)).toBeTruthy();
    const taken = takeStudioFrame();
    expect(taken?.style).toBe("custom");
    expect(takeStudioFrame()).toBeNull();
    localStorage.removeItem(FRAME_STUDIO_LIBRARY_KEY);
  });
});

describe("applyLook on an imported spec", () => {
  it("keeps the imported shapes", () => {
    const imported = importStudioSvg(
      `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="240" fill="#222"/></svg>`,
    );
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const next = applyLook(imported.spec, DEFAULT_LOOK);
    expect(next.shapes.length).toBeGreaterThan(0);
    expect(getFrameSpecIssues(next)).toEqual([]);
  });

  it("adds a CTA label when the imported spec has none", () => {
    const imported = importStudioSvg(
      `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="240" fill="#222"/></svg>`,
    );
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.spec.labels).toEqual([]);
    const labeled = ensureCtaLabel(imported.spec, "bottom", "Scan now");
    expect(labeled.labels[0]?.slot).toBe("primary");
    expect(labeled.labels[0]?.text).toBe("Scan now");
    const next = applyLook(imported.spec, {
      ...DEFAULT_LOOK,
      text: "Scan now",
      icon: "star",
    });
    expect(getFrameSpecIssues(next)).toEqual([]);
    expect(next.labels[0]?.text).toBe("Scan now");
    expect(next.shapes.some((shape) => shape.type === "icon")).toBe(true);
  });
});
