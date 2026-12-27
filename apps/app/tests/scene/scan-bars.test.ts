// The links, bars and lights a generated scene is checked against
// (components/scene/generated/scan-bars.ts) are shared by the server's check
// and the page's own, so the module must load in a browser bundle without
// three.js or anything server-only, and the lights it checks must be every
// light the page offers a generated scene (catalog.ts LIGHT_IDS).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIGHT_IDS } from "@/components/scene/catalog";
import { SCAN_BARS, SCAN_LIGHTS } from "@/components/scene/generated/scan-bars";
import * as check from "@/components/scene/generated/scan-check";

const SOURCE = readFileSync(
  join(__dirname, "../../components/scene/generated/scan-bars.ts"),
  "utf8",
);

describe("the generated scenes' scan bars", () => {
  it("imports nothing at run time, only types", () => {
    const imports = SOURCE.split("\n").filter((line) =>
      /^\s*(import|export\s.*\sfrom)\b/.test(line),
    );
    expect(imports.length).toBeGreaterThan(0);
    for (const line of imports) {
      expect(line, line).toMatch(/^import type /);
    }
    expect(SOURCE).not.toMatch(/\bimport\(/);
    expect(SOURCE).not.toMatch(/\brequire\(/);
  });

  it("checks every light the page offers, in its order", () => {
    expect([...SCAN_LIGHTS]).toEqual([...LIGHT_IDS]);
  });

  it("is what the server's check uses", () => {
    expect(check.SCAN_BARS).toBe(SCAN_BARS);
    expect(check.SCAN_LIGHTS).toBe(SCAN_LIGHTS);
    expect(SCAN_BARS).toEqual({ short: 92, long: 65 });
  });
});
