// The docs page on QR Sekai (apps/docs/content/docs/features/3d-scenes.mdx)
// stays true of the page: it names every scene in this release by its
// English name, its counts are product-facts tokens, and Generate is
// described only where a deployment offers it (<IfAvailable>), since the
// built-in scenes are free and Generate needs a release, a key and a plan.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIGHT_IDS, RELEASED_SCENES } from "@/components/scene/catalog";
import {
  CENTRE_IDS,
  CENTRES,
  type CentreId,
  GROUND_IDS,
  type GroundId,
} from "@/components/scene/generated/world-vocab";
import en from "@/messages/en.json";
import { GROUND_NAMES } from "./generate-kinds";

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

  it("says what Generate builds: every ground, its landmarks, the lights, and the honest can't-build", () => {
    const builds = generate.slice(generate.indexOf("### What it builds"));
    expect(builds.length).toBeGreaterThan(0);
    const grounds = GROUND_IDS.map((g) => GROUND_NAMES[g]);
    expect(builds).toContain(
      `${grounds.slice(0, -1).join(", ")} or ${grounds.at(-1)}.`,
    );
    // Each landmark, on its own ground (the launch site always has its rocket)
    const landmarks: Record<CentreId, [GroundId, string]> = {
      lighthouse: ["headland", "headland can have its lighthouse"],
      windmill: ["terraces", "hill village its windmill"],
      glasshouse: ["park", "park its glasshouse"],
      rocket: ["site", "launch site always has its rocket"],
    };
    for (const id of CENTRE_IDS) {
      const [ground, line] = landmarks[id];
      expect(CENTRES[id].ground).toBe(ground);
      expect(builds).toContain(line);
    }
    const lights = LIGHT_IDS.map((l) => en.qrScenes.editor.lights[l]);
    expect(builds).toContain(
      `(${lights.slice(0, -1).join(", ").toLowerCase()} and ${lights.at(-1)?.toLowerCase()})`,
    );
    expect(builds).toMatch(/can't draw that yet[^.]*\. Nothing is used/);
    expect(generate).toContain("refused or that it can't build yet");
  });

  it("is the page the AI Features page's Generate row names, QR Sekai", () => {
    const legal = readFileSync(
      path.join(import.meta.dirname, "../../content/legal/ai-features.mdx"),
      "utf8",
    );
    expect(legal).toContain("| **3D scene Generate** (on the QR Sekai page) |");
    expect(legal).not.toContain("3D QR scenes page");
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
