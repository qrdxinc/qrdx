// The docs page on QR Sekai (apps/docs/content/docs/features/3d-scenes.mdx)
// stays true of the page: it names every scene in this release by its
// English name, its counts are product-facts tokens, and Generate is
// described only where a deployment offers it (<IfAvailable>), since the
// built-in scenes are free and Generate needs a release, a key and a plan.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RELEASED_SCENES } from "@/components/scene/catalog";
import en from "@/messages/en.json";

const page = readFileSync(
  path.join(
    import.meta.dirname,
    "../../../docs/content/docs/features/3d-scenes.mdx",
  ),
  "utf8",
);
const GATE_OPEN =
  '<IfAvailable feature="sceneGenerate" title="Generate a scene">';
const gate = page.indexOf(GATE_OPEN);
const free = page.slice(0, gate);
const generate = page.slice(gate, page.indexOf("</IfAvailable>", gate));

describe("the 3D scenes docs page", () => {
  it("lists every scene on the page, by its English name", () => {
    const listed = [...free.matchAll(/^- \*\*(.+?)\*\*:/gm)].map((m) => m[1]);
    const names = RELEASED_SCENES.map((id) => en.qrScenes.scenes[id].name);
    for (const name of names) expect(listed).toContain(name);
    expect(free).toContain("There are {facts.sekaiScenes} scenes");
  });

  it("keeps Generate behind its availability, with the counts from code", () => {
    expect(gate).toBeGreaterThan(0);
    expect(free).not.toMatch(/Generate|Pro\b|Business/);
    for (const token of [
      "{facts.proScenesGeneratedPerMonth}",
      "{facts.businessScenesGeneratedPerMonth}",
      "{facts.scenePromptMax}",
      "{facts.sceneDailyAttempts}",
    ]) {
      expect(generate).toContain(token);
    }
    // No typed allowance: the numbers are only ever tokens.
    expect(generate).not.toMatch(/\b\d+ (?:generated )?scenes a month/);
  });

  it("is in the docs sidebar under Features", () => {
    // The AI Features page's Generate text links here (/docs/features/3d-scenes).
    const meta = JSON.parse(
      readFileSync(
        path.join(
          import.meta.dirname,
          "../../../docs/content/docs/features/meta.json",
        ),
        "utf8",
      ),
    ) as { pages: string[] };
    expect(meta.pages).toContain("3d-scenes");
  });
});
