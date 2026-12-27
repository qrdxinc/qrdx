import "server-only";

import {
  generateText,
  type ModelMessage,
  NoObjectGeneratedError,
  Output,
} from "ai";
import { sanitizeSceneSpecDetailed } from "@/components/scene/generated/sanitize";
import {
  type SceneSpec,
  SPEC_REFUSALS,
  type SpecRefusal,
  sceneSpecModelSchema,
} from "@/components/scene/generated/spec";
import { AI_MODELS, textProviderOptions } from "@/lib/ai/models";
import { languageModel } from "@/lib/ai/providers";
import {
  SCENE_CHECK_MIN_MS,
  SCENE_FALLBACK_PRICE,
  SCENE_MAX_OUTPUT_TOKENS,
  SCENE_MODEL_TIMEOUT_MS,
} from "@/lib/scenes/config";
import { screenSceneLabels } from "@/lib/scenes/content-screen";
import {
  SCENE_SYSTEM,
  sceneRepairMessage,
  sceneRequestMessage,
} from "@/lib/scenes/generate-prompt";

// The AI half of Generate: one text-model call through the gateway that
// answers with a scene spec as structured output, then the sanitiser. When
// the answer can't be made a spec, ONE repair call sends the problems back;
// nothing else is retried (a scene that doesn't scan is fixed by the safety
// ladder, not by asking again). The call sits behind `SceneModel`, so tests
// fake it, or fake the gateway itself (tests/support/fake-gateway.ts).

export const SCENE_MODEL_ID = AI_MODELS["scene-generation"].model;

export interface SceneModelRequest {
  messages: ModelMessage[];
  /** The person's request: aborting it stops the call */
  signal: AbortSignal;
  timeoutMs: number;
}

export interface SceneModelAnswer {
  /** The answer as JSON, or null when it wasn't JSON at all */
  output: unknown;
  /** What the model wrote (sent back with the repair call) */
  text: string;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
}

export type SceneModel = (
  request: SceneModelRequest,
) => Promise<SceneModelAnswer>;

/** The call took longer than its time. */
export class SceneModelTimeoutError extends Error {
  constructor() {
    super("The scene model took too long");
    this.name = "SceneModelTimeoutError";
  }
}

/** The gateway or the model failed (not a timeout, not the person's abort). */
export class SceneModelError extends Error {
  constructor(cause: unknown) {
    super("The scene model failed", { cause });
    this.name = "SceneModelError";
  }
}

/** A call's cost in micro-dollars: the gateway's figure, or tokens × the fallback price. */
export function costMicrosOf(
  metadata: unknown,
  inputTokens: number,
  outputTokens: number,
): number {
  const reported = (metadata as { gateway?: { cost?: unknown } } | undefined)
    ?.gateway?.cost;
  const usd = Number(reported);
  if (reported !== undefined && reported !== null && Number.isFinite(usd)) {
    return Math.max(0, Math.round(usd * 1_000_000));
  }
  return Math.round(
    (inputTokens * SCENE_FALLBACK_PRICE.input +
      outputTokens * SCENE_FALLBACK_PRICE.output) *
      1_000_000,
  );
}

function parseJson(text: string | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The real model: Gemini through Vercel AI Gateway (lib/ai/models.ts). */
export const gatewaySceneModel: SceneModel = async ({
  messages,
  signal,
  timeoutMs,
}) => {
  const timeout = AbortSignal.timeout(timeoutMs);
  try {
    const result = await generateText({
      abortSignal: AbortSignal.any([signal, timeout]),
      maxOutputTokens: SCENE_MAX_OUTPUT_TOKENS,
      // One call is one try; the repair call is the only second one.
      maxRetries: 0,
      model: languageModel("scene-generation"),
      providerOptions: textProviderOptions("scene-generation"),
      instructions: SCENE_SYSTEM,
      output: Output.object({ schema: sceneSpecModelSchema }),
      messages,
    });
    const inputTokens = result.usage.inputTokens ?? 0;
    const outputTokens = result.usage.outputTokens ?? 0;
    return {
      output: result.output,
      text: result.text,
      inputTokens,
      outputTokens,
      costMicros: costMicrosOf(
        result.providerMetadata,
        inputTokens,
        outputTokens,
      ),
    };
  } catch (error) {
    if (signal.aborted) throw signal.reason ?? error;
    if (timeout.aborted) throw new SceneModelTimeoutError();
    // An answer that isn't the schema: the sanitiser may still fix it.
    if (NoObjectGeneratedError.isInstance(error)) {
      const inputTokens = error.usage?.inputTokens ?? 0;
      const outputTokens = error.usage?.outputTokens ?? 0;
      return {
        output: parseJson(error.text),
        text: error.text ?? "",
        inputTokens,
        outputTokens,
        costMicros: costMicrosOf(undefined, inputTokens, outputTokens),
      };
    }
    throw new SceneModelError(error);
  }
};

/** What the model calls of one try used, added up as they happen. */
export interface SceneTally {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
  modelMs: number;
}

export const emptyTally = (): SceneTally => ({
  calls: 0,
  inputTokens: 0,
  outputTokens: 0,
  costMicros: 0,
  modelMs: 0,
});

export type SpecOutcome =
  | { kind: "spec"; spec: SceneSpec }
  | { kind: "refused"; reason: SpecRefusal }
  | { kind: "invalid"; issues: string[] };

function refusalOf(raw: unknown): SpecRefusal | null {
  if (!(raw && typeof raw === "object")) return null;
  const { refused, refusal } = raw as { refused?: unknown; refusal?: unknown };
  if (refused !== true) return null;
  return SPEC_REFUSALS.includes(refusal as SpecRefusal)
    ? (refusal as SpecRefusal)
    : "other";
}

/** A spec, its labels screened; or why there's none. `prompt` seeds what the answer leaves open. */
function outcomeOf(raw: unknown, prompt: string): SpecOutcome {
  const refused = refusalOf(raw);
  if (refused) return { kind: "refused", reason: refused };
  const { spec, issues } = sanitizeSceneSpecDetailed(raw, { seed: prompt });
  if (!spec) return { kind: "invalid", issues };
  const labels = screenSceneLabels(spec);
  if (!labels.ok) return { kind: "refused", reason: labels.reason };
  return { kind: "spec", spec };
}

export interface GenerateSpecOptions {
  prompt: string;
  /** The language of the name, line and palette names, by its English name (the page's) */
  language: string;
  signal: AbortSignal;
  /** Milliseconds since the epoch by which the model's part must end (the check's time is kept back) */
  deadline: number;
  tally: SceneTally;
  model?: SceneModel;
}

/**
 * The description to a spec: one call, and one repair call when the answer
 * can't be made a spec. Every call's tokens and cost go into `tally` as it
 * ends, also when a later step throws.
 */
export async function generateSceneSpec({
  prompt,
  language,
  signal,
  deadline,
  tally,
  model = gatewaySceneModel,
}: GenerateSpecOptions): Promise<SpecOutcome> {
  const messages: ModelMessage[] = [
    { role: "user", content: sceneRequestMessage(prompt, language) },
  ];
  let outcome: SpecOutcome = { kind: "invalid", issues: [] };
  for (let call = 0; call < 2; call += 1) {
    const timeoutMs = Math.min(
      SCENE_MODEL_TIMEOUT_MS,
      deadline - SCENE_CHECK_MIN_MS - Date.now(),
    );
    if (timeoutMs < 1000) throw new SceneModelTimeoutError();
    const started = Date.now();
    let answer: SceneModelAnswer;
    try {
      answer = await model({ messages, signal, timeoutMs });
    } finally {
      tally.modelMs += Date.now() - started;
    }
    tally.calls += 1;
    tally.inputTokens += answer.inputTokens;
    tally.outputTokens += answer.outputTokens;
    tally.costMicros += answer.costMicros;
    outcome = outcomeOf(answer.output, prompt);
    if (outcome.kind !== "invalid") return outcome;
    messages.push(
      { role: "assistant", content: answer.text || "{}" },
      { role: "user", content: sceneRepairMessage(outcome.issues) },
    );
  }
  return outcome;
}
