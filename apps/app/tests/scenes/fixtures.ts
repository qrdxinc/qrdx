// Shared by the generated-scene tests: the generated_scene table's column
// defaults for the fake database, a row builder, and model answers.
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import type {
  SceneSpec,
  SceneSpecModelOutput,
} from "@/components/scene/generated/spec";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";
import { fakeDb } from "../support/fake-db";

/**
 * What Postgres fills in on insert (packages/database/schema.ts,
 * generatedScene; generated-scene-schema.test.ts holds them equal).
 */
export const sceneDefaults = (): Record<string, unknown> => ({
  userId: null,
  status: "pending",
  name: null,
  spec: null,
  specVersion: 2,
  kit: "sekai",
  safety: 0,
  scores: null,
  failure: null,
  plan: null,
  modelId: null,
  inputTokens: 0,
  outputTokens: 0,
  costMicros: 0,
  createdAt: new Date(),
  finishedAt: null,
});

/** The fake generated_scene table: `defaults` (sceneDefaults) and the unique public id. */
export function useSceneTable(defaults = sceneDefaults) {
  fakeDb.defaults("generatedScene", defaults);
  fakeDb.unique("generatedScene", "publicId");
}

/** A model answer the sanitiser keeps as it is: the first of the prompt's examples. */
export const EXAMPLE_ANSWER: SceneSpecModelOutput = SCENE_EXAMPLES[0]!.answer;

export const EXAMPLE_SPEC: SceneSpec = (() => {
  // Seeded by the description the route tests send, as the route seeds it
  // (the example leaves its surroundings to the description)
  const spec = sanitizeSceneSpec(EXAMPLE_ANSWER, {
    seed: "a pepperoni pizza with mushrooms and olives",
  });
  if (!spec) throw new Error("The pizza example no longer sanitises");
  return spec;
})();

let seq = 0;

/** A generated_scene row (a ready example pizza in ws-a by u1, made now) with `patch` over it. */
export function sceneRow(patch: Record<string, unknown> = {}) {
  seq += 1;
  return {
    id: `row${String(seq).padStart(6, "0")}`,
    publicId: `Pub${String(seq).padStart(9, "0")}`,
    organizationId: "ws-a",
    userId: "u1",
    status: "ready",
    prompt: "a pepperoni pizza with mushrooms and olives",
    name: EXAMPLE_SPEC.name,
    spec: EXAMPLE_SPEC,
    safety: 1,
    scores: { short: [100, 100], long: [92, 90] },
    plan: "pro",
    modelId: "google/gemini-3-flash",
    inputTokens: 1200,
    outputTokens: 600,
    costMicros: 4100,
    createdAt: new Date(),
    finishedAt: new Date(),
    ...patch,
  };
}

/** A language model answer from the gateway, its text the given JSON. */
export function modelAnswer(
  output: unknown,
  { cost = "0.0041", input = 1200, out = 600 } = {},
): Response {
  return Response.json({
    content: [
      {
        type: "text",
        text: typeof output === "string" ? output : JSON.stringify(output),
      },
    ],
    finishReason: { unified: "stop", raw: "STOP" },
    usage: {
      inputTokens: {
        total: input,
        noCache: input,
        cacheRead: 0,
        cacheWrite: 0,
      },
      outputTokens: { total: out, text: out, reasoning: 0 },
    },
    providerMetadata: { gateway: { cost, generationId: "gen_test" } },
    warnings: [],
  });
}
