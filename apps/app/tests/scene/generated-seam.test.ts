// The seam every generated scene is drawn through (components/scene/
// generated/adapter.ts) now that the kit adapter is written (phase B: the
// organic look, generated/organic-adapter.ts): it draws, it names every
// safety level apart, and the server has a scan check to offer, so
// Generate can be offered where the rest of its setup is in place.
import { describe, expect, it } from "vitest";
import {
  generatedScene,
  generatedScenesBuilt,
} from "@/components/scene/generated/adapter";
import { sceneKitAdapter } from "@/components/scene/generated/kit-adapter";
import { organicAdapter } from "@/components/scene/generated/organic-adapter";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import { checkGeneratedScene } from "@/components/scene/generated/scan-check";
import { SCENE_KIT } from "@/lib/scenes/config";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";
import { loadServerSceneCheck } from "@/lib/scenes/scene-check";

const spec = sanitizeSceneSpec(SCENE_EXAMPLES[0]?.answer);

describe("the generated scenes' adapter seam", () => {
  it("has the organic kit's adapter behind it", () => {
    expect(SCENE_KIT).toBe("organic");
    expect(sceneKitAdapter).toBe(organicAdapter);
    expect(generatedScenesBuilt()).toBe(true);
  });

  it("draws a scene for every safety level, seeded by the public id and keyed by the level", () => {
    expect(spec).not.toBeNull();
    if (!spec) return;
    for (const safety of [0, 1, 2, 3] as const) {
      const definition = generatedScene("Fir0Example1", spec, safety);
      expect(definition.id).toBe("gen:Fir0Example1");
      expect(definition.key).toBe(`gen:Fir0Example1:s${safety}`);
      expect(typeof definition.build).toBe("function");
      expect(definition.hero?.calm).toBe(true);
    }
    // Anything that isn't a level is drawn as 0
    expect(generatedScene("Fir0Example1", spec, 7).key).toBe(
      "gen:Fir0Example1:s0",
    );
  });

  it("gives the server its scan check", async () => {
    expect(await loadServerSceneCheck()).toBe(checkGeneratedScene);
  });
});
