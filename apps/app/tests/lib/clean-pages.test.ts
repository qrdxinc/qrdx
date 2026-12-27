// The clean public pages (lib/clean-pages.ts): every page under the two
// marketing layouts is light only, in every language; the app's pages are
// not.
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCOUNT_PATHS,
  CLEAN_PATHS,
  isCleanPath,
  startsDark,
} from "@/lib/clean-pages";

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

  it("covers the account pages, which live under app/(app)", () => {
    for (const account of ACCOUNT_PATHS) {
      // sign-in, sign-out and session-check sit in the (auth) group
      const folder = ["(app)", "(app)/(auth)"].some((group) =>
        existsSync(path.join(app, group, account)),
      );
      expect(folder, account).toBe(true);
      expect(isCleanPath(account)).toBe(true);
    }
    for (const page of [
      "/sign-in/two-factor",
      "/oauth/authorize",
      "/oauth/confirm",
      "/invite/abc",
      "/join/abc",
    ]) {
      expect(isCleanPath(page), page).toBe(true);
    }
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
      "/integrations",
      "/sign-inside",
      null,
    ]) {
      expect(isCleanPath(path)).toBe(false);
    }
  });
});

// Dark is the signed-in app's default: the provider starts dark there, and on
// the pages on the way in (light whatever the theme), so signing in lands
// dark. Everywhere else, the hosted pages and the scanner included, the
// visitor's system decides.
describe("startsDark", () => {
  it("starts the app and the way into it dark, in every language", () => {
    for (const path of [
      "/dashboard",
      "/dashboard/harbor-lane-coffee/codes",
      "/settings/general",
      "/playground",
      "/es/playground",
      "/sekai",
      "/ja/sekai",
      "/sekai/embed",
      "/sign-in",
      "/invite/abc",
      "/admin",
      "/admin/users/u_1",
    ]) {
      expect(startsDark(path), path).toBe(true);
    }
  });

  it("leaves customer pages, public pages and look-alikes to the system", () => {
    for (const path of [
      "/",
      "/p/abc",
      "/q/abc",
      "/portal/abc",
      "/stats/abc",
      "/ai",
      "/dashboards",
      "/settingsx",
      "/administrator",
      "/sekaix",
      null,
    ]) {
      expect(startsDark(path), String(path)).toBe(false);
    }
  });
});
