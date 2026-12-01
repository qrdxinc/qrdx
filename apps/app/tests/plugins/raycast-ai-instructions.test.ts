// The Raycast extension's AI instructions (plugins/raycast/ai.yaml) tell the
// model which shapes and finishes it may ask for. The extension draws with
// the qrdx it pins from npm, not the workspace engine, and an id that
// version doesn't know renders as its default shape without an error. So
// every id listed there must be one the pinned version has, and every one it
// has is listed, there and in the AI tool's docs (src/tools/generate-qr.ts).

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const plugin = join(import.meta.dirname, "../../../../plugins/raycast");
const instructions = readFileSync(join(plugin, "ai.yaml"), "utf8");
const toolDocs = readFileSync(join(plugin, "src/tools/generate-qr.ts"), "utf8");
const pinned = createRequire(join(plugin, "package.json"))("qrdx") as {
  BODY_PATTERN: readonly string[];
  CORNER_EYE_PATTERNS: readonly string[];
  CORNER_EYE_DOT_PATTERNS: readonly string[];
  MODULE_FINISHES: readonly string[];
};

/** The ids after "Options:" in the AI tool's docs of `field`. */
function toolOptions(field: string): string[] {
  const docs = new RegExp(
    `/\\*\\*((?:(?!\\*/)[\\s\\S])*?)\\*/\\s*${field}\\?:`,
  ).exec(toolDocs)?.[1];
  const line = docs?.split("\n").find((text) => text.includes("Options:"));
  if (!line) throw new Error(`No options in the docs of ${field}`);
  return line
    .slice(line.indexOf("Options:") + "Options:".length)
    .split("|")
    .map((id) => id.trim());
}

/** The comma-separated ids after `label:` in the instructions. */
function listed(label: string): string[] {
  const line = instructions
    .split("\n")
    .find((text) => text.trim().startsWith(`${label}:`));
  if (!line) throw new Error(`No "${label}" line in ai.yaml`);
  return line
    .slice(line.indexOf(":") + 1)
    .split(",")
    .map((id) => id.trim());
}

describe("Raycast AI instructions", () => {
  it.each([
    ["Supported body patterns", pinned.BODY_PATTERN],
    ["Supported corner eye patterns", pinned.CORNER_EYE_PATTERNS],
    ["Supported corner dot patterns", pinned.CORNER_EYE_DOT_PATTERNS],
    ["Supported finishes", pinned.MODULE_FINISHES],
  ])(
    "%s: every id the pinned qrdx draws, and only those",
    (label, catalogue) => {
      expect([...listed(label)].sort()).toEqual([...catalogue].sort());
    },
  );

  it.each([
    ["bodyPattern", pinned.BODY_PATTERN],
    ["cornerEyePattern", pinned.CORNER_EYE_PATTERNS],
    ["cornerEyeDotPattern", pinned.CORNER_EYE_DOT_PATTERNS],
    ["finish", pinned.MODULE_FINISHES],
  ])(
    "the AI tool offers every %s the pinned qrdx draws",
    (field, catalogue) => {
      expect([...toolOptions(field)].sort()).toEqual([...catalogue].sort());
    },
  );
});
