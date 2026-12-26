// Generate's page copy (en.json qrScenes.generate) promises only what the
// QR Sekai grounds build: the "can't draw that yet" line names every ground
// (components/scene/generated/world-vocab.ts GROUND_IDS), the example chips
// are descriptions the eval builds (scripts/ai/scene-generate-eval.ts) and
// pass the content screen, and the placeholder is one of them.
import { describe, expect, it } from "vitest";
import { GROUND_IDS } from "@/components/scene/generated/world-vocab";
import { screenScenePrompt } from "@/lib/scenes/content-screen";
import en from "@/messages/en.json";

const copy = en.qrScenes.generate;

/** How the line names each ground; a new ground fails here until it's named. */
const NAMED: Record<(typeof GROUND_IDS)[number], string> = {
  dish: "a pizza",
  cake: "a cake",
  tray: "a tray of chai",
  square: "a town square",
  garden: "a walled flower garden",
  terraces: "a hill village",
  headland: "a seaside headland",
  park: "a city park",
  site: "a rocket launch",
};

const examples = Object.values(copy.examples);

describe("Generate's copy", () => {
  it("names every ground in the can't-draw line, and nothing else", () => {
    expect(Object.keys(NAMED).sort()).toEqual([...GROUND_IDS].sort());
    const line = copy.errors.cantDraw;
    for (const phrase of Object.values(NAMED)) {
      expect(line).toContain(phrase);
    }
    expect(line).toBe(
      `We can't draw that yet. Try ${Object.values(NAMED).slice(0, -1).join(", ")} or ${NAMED.site}. Nothing was used from your allowance.`,
    );
  });

  it("offers three examples the eval builds, in sentence case", () => {
    expect(examples).toEqual([
      "A fishing harbour with a lighthouse",
      "A Black Forest cake",
      "A park with jacaranda trees, a bandstand and coconut carts",
    ]);
    for (const example of examples) {
      expect(example[0]).toBe(example[0]?.toUpperCase());
      expect(screenScenePrompt(example)).toEqual({ ok: true });
      // None of the old leafy kinds, or what the prompt says can't be built
      expect(example).not.toMatch(
        /\b(snow\w*|fir|maple|bauble\w*|pumpkin\w*|hedges?|pie)\b/i,
      );
    }
  });

  it("uses one of the examples as the placeholder", () => {
    const [lead, rest] = copy.placeholder.split(": ");
    expect(lead).toBe("For example");
    expect(
      examples.map((e) => `${e[0]?.toLowerCase()}${e.slice(1)}`),
    ).toContain(rest);
  });
});
