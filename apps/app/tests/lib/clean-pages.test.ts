// The clean public pages (lib/clean-pages.ts): every page under the two
// marketing layouts is light only, in every language; the app's pages are
// not.
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CLEAN_PATHS, isCleanPath } from "@/lib/clean-pages";

const app = path.resolve(import.meta.dirname, "../../app");

/** The first URL segment of every page folder under a (home) layout. */
function firstSegments(layout: string): string[] {
  return readdirSync(path.join(app, layout), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `/${entry.name}`);
}

describe("isCleanPath", () => {
  it("covers every folder of both marketing layouts", () => {
    const folders = [
      ...firstSegments("[lang]/(home)"),
      ...firstSegments("(app)/(home)"),
    ];
    expect(folders.length).toBeGreaterThan(0);
    expect([...folders].sort()).toEqual([...CLEAN_PATHS].sort());
    for (const folder of folders) expect(isCleanPath(folder)).toBe(true);
  });

  it("holds in every language and under each page", () => {
    for (const path of [
      "/ai/art",
      "/es/ai",
      "/ja/mcp",
      "/ar/scan",
      "/pt-br/ai/art",
      "/legal/privacy-policy",
      "/community/frames/abc",
    ]) {
      expect(isCleanPath(path)).toBe(true);
    }
  });

  it("leaves the app's pages, and look-alike paths, alone", () => {
    for (const path of [
      "/",
      "/playground",
      "/es/playground",
      "/dashboard",
      "/settings/general",
      "/aim",
      "/scanner",
      "/p/abc",
      "/stats/abc",
      null,
    ]) {
      expect(isCleanPath(path)).toBe(false);
    }
  });
});
