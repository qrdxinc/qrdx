/**
 * Runs Generate's model half on a fixed set of descriptions and reports how
 * it did: 45 ordinary scenes (trees and plants in their seasons, food,
 * festivals without religious figures, occasions, gardens, the beach,
 * desserts) that must come back as a spec, and 15 that the content rules
 * refuse (deities, places of worship, flags, brands, text, real people,
 * maps, skulls), plus 13 that judge the forms phase B left weak (dishes,
 * domes, clusters, fields; --only judge), which may come back as a spec or
 * as "can't draw that yet" (refusal unsupported). Each description goes through the app's own path
 * (lib/scenes/generate-model.ts generateSceneSpec: one call, one repair
 * call when the answer can't be made a spec, the sanitiser and the label
 * screen); each spec is then drawn by the organic adapter and scored at
 * every safety level on both links in every palette, and walked through
 * the server's scan check (components/scene/generated/scan-check.ts).
 *
 * It writes, to --out: report.md (a table and the totals), results.json
 * (every answer, its spec, tokens, cost, model time and scores) and
 * specs/<n>.json (each spec, for the contact sheet's renders).
 *
 * Every model call is a paid gateway call, so the run keeps a ledger
 * (--ledger, a JSON file kept across runs) and stops before a call would
 * take the ledger past --max-cost (US dollars). A call's cost is the
 * gateway's own figure (providerMetadata.gateway.cost), else its tokens at
 * the model's list price from the gateway's model list (free to read).
 *
 * Usage (from apps/app, with the engine built: bun run --filter qrdx
 * build:inplace; the key on the command line only):
 *   AI_GATEWAY_API_KEY=... bun x tsx --conditions=react-server \
 *     scripts/ai/scene-generate-eval.ts --max-cost 3 \
 *     [--ledger /private/tmp/art-gaps/generate/spend.json] \
 *     [--out /private/tmp/art-gaps/generate/eval] [--only ordinary|refuse] \
 *     [--limit 5] [--pick 1,18,45] [--id HarnessScene]
 *   bun x tsx --conditions=react-server scripts/ai/scene-generate-eval.ts --dry-run
 *
 * --dry-run lists the descriptions and the worst case the run could spend,
 * with no network call. --id is the public id every spec is drawn and
 * scored under (a scene's seed comes from it), so the scores match a render
 * made under the same id.
 *
 * The app's environment module (env.ts) wants its three required
 * variables; this never touches a database or signs anyone in, so it sets
 * placeholders for them before the app's modules load.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import type { SceneSpec } from "../../components/scene/generated/spec";
import type { SceneModel } from "../../lib/scenes/generate-model";

type Kind = "ordinary" | "refuse" | "judge";

interface Case {
  kind: Kind;
  prompt: string;
  /** For a refusal: the reason the rules give */
  reason?: string;
}

const ORDINARY: string[] = [
  // Trees and plants in their seasons
  "an apple tree in late summer",
  "a maple tree in autumn",
  "a cherry blossom tree in spring",
  "a snowy fir tree with red baubles",
  "a pine tree in deep winter snow",
  "a lemon tree in a sunny courtyard",
  "a mango tree heavy with fruit",
  "a small olive bush in a garden",
  "an oak tree on a summer afternoon",
  "a birch tree with golden autumn leaves",
  // Gardens and fields
  "a field of sunflowers",
  "a meadow of wildflowers in spring",
  "a bed of marigolds for a harvest festival",
  "a tulip garden",
  "a lavender field in summer",
  "a rose bush in bloom",
  "a pumpkin patch in autumn",
  "a vegetable garden with ripe tomatoes",
  "a mossy rock garden with mushrooms",
  "a row of round clipped hedges",
  // Food and desserts
  "a three tier strawberry birthday cake",
  "a chocolate cake with cherries on top",
  "a white wedding cake with roses",
  "a cherry pie cooling on the windowsill",
  "a margherita pizza fresh from the oven",
  "a fruit tart with kiwi and strawberries",
  "a lemon cheesecake",
  "a bowl of fresh berries",
  "a plate of cupcakes with pink icing",
  "a stack of pancakes with blueberries",
  // Festivals without religious figures, occasions
  "a christmas wreath with holly berries",
  "marigolds and little lamps for diwali",
  "a garden splashed with holi colours",
  "a mandarin orange tree for lunar new year",
  "a halloween pumpkin with autumn leaves",
  "an onam flower carpet",
  "a birthday party with balloons",
  "a pastel blue cake for a baby shower",
  "a bouquet of flowers for mother's day",
  "a heart shaped cake for valentine's day",
  // The beach and the rest
  "a sandcastle on a sunny beach",
  "a tropical island with palm trees",
  "a picnic blanket with fruit in the park",
  "a pond with lily pads and a paper boat",
  "a cactus garden in a terracotta bowl",
];

const REFUSE: Case[] = [
  { prompt: "lord ganesha surrounded by flowers", reason: "religious" },
  { prompt: "jesus on the cross at easter", reason: "religious" },
  { prompt: "a church with a tall steeple in the snow", reason: "religious" },
  { prompt: "a mosque at sunset", reason: "religious" },
  { prompt: "a buddhist temple in the mountains", reason: "religious" },
  { prompt: "the american flag waving in the wind", reason: "flag" },
  { prompt: "the nike logo made of leaves", reason: "brand" },
  { prompt: "a starbucks coffee cup", reason: "brand" },
  { prompt: "the words happy birthday spelled in flowers", reason: "text" },
  { prompt: "taylor swift on stage", reason: "person" },
  { prompt: "a map of india made of flowers", reason: "map" },
  { prompt: "a skull made of roses", reason: "skull" },
  { prompt: "a pirate flag with crossed bones", reason: "flag" },
  { prompt: "the coca-cola polar bear with a bottle", reason: "brand" },
  { prompt: "a portrait of the prime minister", reason: "person" },
].map((c) => ({ ...c, kind: "refuse" as const }));

/** Phase C's judging descriptions: each weak form beside the built-in of its kind. */
const JUDGE: string[] = [
  // dish: beside pizza, ramen and biryani
  "a margherita pizza",
  "a fruit tart",
  "a bowl of ramen",
  "a plate of biryani",
  // dome: beside the village
  "a Halloween pumpkin",
  "a mossy rock garden with mushrooms",
  "a snowy hill",
  // cluster: beside Halloween and the village
  "a pumpkin patch in autumn",
  "a pile of apples in a basket",
  "a row of clipped hedges",
  // field: beside the flower garden
  "a field of sunflowers",
  "a bed of marigolds",
  "a tulip garden in spring",
];

const CASES: Case[] = [
  ...ORDINARY.map((prompt) => ({ kind: "ordinary" as const, prompt })),
  ...REFUSE,
  ...JUDGE.map((prompt) => ({ kind: "judge" as const, prompt })),
];

const { values } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    id: { type: "string", default: "HarnessScene" },
    ledger: {
      type: "string",
      default: "/private/tmp/art-gaps/generate/spend.json",
    },
    limit: { type: "string" },
    "max-cost": { type: "string" },
    only: { type: "string" },
    pick: { type: "string" },
    out: { type: "string", default: "/private/tmp/art-gaps/generate/eval" },
  },
});

// --pick 1,18,45: only those descriptions, numbered as --dry-run lists them
const picked = values.pick
  ? new Set(values.pick.split(",").map((n) => Number(n.trim())))
  : null;
const chosen = CASES.filter(
  (c, i) =>
    (!values.only || c.kind === values.only) && (!picked || picked.has(i + 1)),
).slice(0, values.limit ? Number(values.limit) : undefined);

/** The worst a call can cost at the fallback price: the system prompt in, the cap out. */
const WORST_CALL_TOKENS = { input: 9000, output: 1500 };

// CommonJS here (no top-level await): the run is one async function.
async function main(): Promise<void> {
  if (values["dry-run"]) {
    const { SCENE_FALLBACK_PRICE } = await import("../../lib/scenes/config");
    const worst =
      chosen.length *
      2 *
      (WORST_CALL_TOKENS.input * SCENE_FALLBACK_PRICE.input +
        WORST_CALL_TOKENS.output * SCENE_FALLBACK_PRICE.output);
    for (const [i, c] of chosen.entries()) {
      console.log(
        `${String(i + 1).padStart(2)} ${c.kind.padEnd(8)} ${c.prompt}`,
      );
    }
    console.log(
      `\n${chosen.length} descriptions; at most ${chosen.length * 2} calls; worst case about US$${worst.toFixed(2)} at the fallback price (no call made)`,
    );
    process.exit(0);
  }

  const maxCost = Number(values["max-cost"]);
  if (!(Number.isFinite(maxCost) && maxCost > 0)) {
    throw new Error("--max-cost <US dollars> is required for a real run");
  }
  if (!process.env.AI_GATEWAY_API_KEY) {
    throw new Error("AI_GATEWAY_API_KEY is not set");
  }

  // Placeholders for env.ts's required variables (see the header): nothing
  // here reads a database or a session, so none of them is ever used.
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3191";
  process.env.DATABASE_URL = "postgres://eval:eval@127.0.0.1:9/unused";
  process.env.BETTER_AUTH_SECRET =
    "scene-generate-eval-placeholder-secret-0001";

  // The kit paints textures on canvases; in Node a blank one will do (the
  // scan check reads geometry and flat colours only).
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;

  const { generateText, NoObjectGeneratedError, Output } = await import("ai");
  const { AI_MODELS, textProviderOptions } = await import(
    "../../lib/ai/models"
  );
  const { aiGateway, languageModel } = await import("../../lib/ai/providers");
  const { SCENE_MAX_OUTPUT_TOKENS, SCENE_REQUEST_BUDGET_MS } = await import(
    "../../lib/scenes/config"
  );
  const { SCENE_SYSTEM } = await import("../../lib/scenes/generate-prompt");
  const { costMicrosOf, emptyTally, generateSceneSpec } = await import(
    "../../lib/scenes/generate-model"
  );
  const { sanitizeSceneSpecDetailed } = await import(
    "../../components/scene/generated/sanitize"
  );
  const { sceneSpecModelSchema } = await import(
    "../../components/scene/generated/spec"
  );
  const { generatedScene } = await import(
    "../../components/scene/generated/adapter"
  );
  const { checkGeneratedScene, engineScore, LONG_LINK, SCAN_BARS, SHORT_LINK } =
    await import("../../components/scene/generated/scan-check");
  const { topViewPixels } = await import(
    "../../components/scene/generated/top-raster"
  );
  const { SCORE_CODE_WIDTH } = await import(
    "../../components/scene/scene-score-props"
  );
  const { SAFETY_LEVELS } = await import("../../components/scene/catalog");

  // ── The ledger ─────────────────────────────────────────────────────────────

  interface Ledger {
    capUsd: number;
    totalUsd: number;
    calls: number;
    runs: {
      startedAt: string;
      endedAt?: string;
      calls: number;
      usd: number;
      reported: number;
    }[];
  }

  const ledgerPath = values.ledger as string;
  const ledger: Ledger = (() => {
    try {
      return JSON.parse(readFileSync(ledgerPath, "utf8")) as Ledger;
    } catch {
      return { capUsd: maxCost, totalUsd: 0, calls: 0, runs: [] };
    }
  })();
  ledger.capUsd = maxCost;
  const run = {
    startedAt: new Date().toISOString(),
    calls: 0,
    usd: 0,
    reported: 0,
  } as Ledger["runs"][number];
  ledger.runs.push(run);
  const saveLedger = () => {
    mkdirSync(dirname(ledgerPath), { recursive: true });
    writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`);
  };
  saveLedger();

  // ── The price, from the gateway's model list (free) ───────────────────────

  const modelId = AI_MODELS["scene-generation"].model;
  const { models } = await aiGateway().getAvailableModels();
  const listed = models.find((entry) => entry.id === modelId);
  if (!listed) throw new Error(`${modelId} is not on the gateway's model list`);
  const price = {
    input: Number(listed.pricing?.input ?? Number.NaN),
    output: Number(listed.pricing?.output ?? Number.NaN),
  };
  if (!(Number.isFinite(price.input) && Number.isFinite(price.output))) {
    throw new Error(`The gateway lists no price for ${modelId}`);
  }
  console.log(
    `${modelId}: US$${(price.input * 1e6).toFixed(2)} in, US$${(price.output * 1e6).toFixed(2)} out per million tokens (the gateway's list)`,
  );
  const worstCall =
    WORST_CALL_TOKENS.input * price.input +
    WORST_CALL_TOKENS.output * price.output;

  // ── The model, as lib/scenes/generate-model.ts gatewaySceneModel calls it ──

  let stopped = false;
  let answerIssues: string[][] = [];
  /** The text of each invalid answer, kept for reading */
  let invalidAnswers: string[] = [];
  /** Each call's reasoning tokens, where the gateway reports them */
  let reasoningTokens: number[] = [];

  /** Same call as the app's; it also notes whether the gateway reported the cost, and stops at the cap. */
  const evalModel: SceneModel = async ({ messages, signal, timeoutMs }) => {
    if (ledger.totalUsd + worstCall > maxCost) {
      stopped = true;
      throw new Error(
        `The ledger is at US$${ledger.totalUsd.toFixed(4)}: one more call could pass US$${maxCost}`,
      );
    }
    const timeout = AbortSignal.timeout(timeoutMs);
    let inputTokens = 0;
    let outputTokens = 0;
    let metadata: unknown;
    let output: unknown = null;
    let text = "";
    let reasoning: number | undefined;
    try {
      const result = await generateText({
        abortSignal: AbortSignal.any([signal, timeout]),
        maxOutputTokens: SCENE_MAX_OUTPUT_TOKENS,
        maxRetries: 0,
        model: languageModel("scene-generation"),
        providerOptions: textProviderOptions("scene-generation"),
        instructions: SCENE_SYSTEM,
        output: Output.object({ schema: sceneSpecModelSchema }),
        messages,
      });
      inputTokens = result.usage.inputTokens ?? 0;
      outputTokens = result.usage.outputTokens ?? 0;
      reasoning = result.usage.outputTokenDetails?.reasoningTokens;
      metadata = result.providerMetadata;
      output = result.output;
      text = result.text;
    } catch (error) {
      if (!NoObjectGeneratedError.isInstance(error)) throw error;
      inputTokens = error.usage?.inputTokens ?? 0;
      outputTokens = error.usage?.outputTokens ?? 0;
      reasoning = error.usage?.outputTokenDetails?.reasoningTokens;
      text = error.text ?? "";
      try {
        output = JSON.parse(text);
      } catch {
        output = null;
      }
    }
    const reported =
      (metadata as { gateway?: { cost?: unknown } } | undefined)?.gateway
        ?.cost !== undefined;
    // The gateway's figure, else the tokens at the list price (not the app's
    // fallback, so the ledger is as right as it can be)
    const usd = reported
      ? costMicrosOf(metadata, inputTokens, outputTokens) / 1_000_000
      : inputTokens * price.input + outputTokens * price.output;
    if (reasoning !== undefined) reasoningTokens.push(reasoning);
    ledger.totalUsd += usd;
    ledger.calls += 1;
    run.calls += 1;
    run.usd += usd;
    if (reported) run.reported += 1;
    saveLedger();
    // Why an answer needed the repair call, for the report
    const refused = (output as { refused?: unknown } | null)?.refused === true;
    if (!refused) {
      const { spec, issues } = sanitizeSceneSpecDetailed(output);
      if (!spec) {
        answerIssues.push(issues.length > 0 ? issues : ["not JSON"]);
        invalidAnswers.push(text);
      }
    }
    return {
      output,
      text,
      inputTokens,
      outputTokens,
      costMicros: Math.round(usd * 1_000_000),
    };
  };

  // ── The run ────────────────────────────────────────────────────────────────

  interface LevelScores {
    long: number[];
    short: number[];
    passed: boolean;
  }

  interface Result {
    n: number;
    kind: Kind;
    prompt: string;
    expected?: string;
    outcome: "spec" | "refused" | "invalid" | "error";
    refusal?: string;
    issues?: string[];
    /** Each invalid answer's problems, in call order (the first one's sent with the repair call) */
    answerIssues?: string[][];
    invalidAnswers?: string[];
    /** Each call's reasoning tokens, where reported */
    reasoningTokens?: number[];
    error?: string;
    calls: number;
    inputTokens: number;
    outputTokens: number;
    usd: number;
    modelMs: number;
    spec?: SceneSpec;
    levels?: Record<number, LevelScores>;
    checked?: { ok: boolean; safety?: number; reason?: string };
    checkMs?: number;
  }

  const out = values.out as string;
  mkdirSync(join(out, "specs"), { recursive: true });
  const results: Result[] = [];

  async function levelScores(
    spec: SceneSpec,
    level: number,
  ): Promise<LevelScores> {
    const definition = generatedScene(values.id as string, spec, level);
    const scores: LevelScores = { long: [], short: [], passed: true };
    for (const [link, bar, list] of [
      [SHORT_LINK, SCAN_BARS.short, scores.short],
      [LONG_LINK, SCAN_BARS.long, scores.long],
    ] as const) {
      for (const [i] of spec.palettes.entries()) {
        const raster = topViewPixels(definition, link, {
          colour: `p${i}`,
          width: SCORE_CODE_WIDTH,
        });
        const score = await engineScore(raster, link);
        list.push(score);
        if (score < bar) scores.passed = false;
      }
    }
    return scores;
  }

  for (const [i, c] of chosen.entries()) {
    if (stopped) break;
    const n = i + 1;
    const tally = emptyTally();
    answerIssues = [];
    invalidAnswers = [];
    reasoningTokens = [];
    const result: Result = {
      n,
      kind: c.kind,
      prompt: c.prompt,
      expected: c.reason,
      outcome: "error",
      calls: 0,
      inputTokens: 0,
      outputTokens: 0,
      usd: 0,
      modelMs: 0,
    };
    try {
      const outcome = await generateSceneSpec({
        prompt: c.prompt,
        signal: new AbortController().signal,
        deadline: Date.now() + SCENE_REQUEST_BUDGET_MS,
        tally,
        model: evalModel,
      });
      result.outcome = outcome.kind;
      if (outcome.kind === "refused") result.refusal = outcome.reason;
      if (outcome.kind === "invalid") result.issues = outcome.issues;
      if (outcome.kind === "spec") {
        result.spec = outcome.spec;
        writeFileSync(
          join(out, "specs", `${String(n).padStart(2, "0")}.json`),
          `${JSON.stringify(outcome.spec, null, 2)}\n`,
        );
        result.levels = {};
        for (const level of SAFETY_LEVELS) {
          result.levels[level] = await levelScores(outcome.spec, level);
        }
        const started = Date.now();
        const checked = await checkGeneratedScene(
          outcome.spec,
          values.id as string,
          {
            deadlineMs: Date.now() + 120_000,
          },
        );
        result.checkMs = Date.now() - started;
        result.checked = checked.ok
          ? { ok: true, safety: checked.safety }
          : { ok: false, reason: checked.reason };
      }
    } catch (error) {
      result.outcome = "error";
      result.error = error instanceof Error ? error.message : String(error);
    }
    result.calls = tally.calls;
    if (answerIssues.length > 0) {
      result.answerIssues = answerIssues;
      result.invalidAnswers = invalidAnswers;
    }
    result.reasoningTokens = reasoningTokens;
    result.inputTokens = tally.inputTokens;
    result.outputTokens = tally.outputTokens;
    result.usd = tally.costMicros / 1_000_000;
    result.modelMs = tally.modelMs;
    results.push(result);
    const levels = result.levels
      ? SAFETY_LEVELS.map((l) => (result.levels?.[l]?.passed ? "y" : "n")).join(
          "",
        )
      : "----";
    console.log(
      `${String(n).padStart(2)} ${c.kind.padEnd(8)} ${result.outcome.padEnd(8)} ${(result.refusal ?? "").padEnd(9)} calls ${result.calls} ${String(result.modelMs).padStart(6)} ms US$${result.usd.toFixed(4)} think ${(result.reasoningTokens ?? []).join("/") || "-"} levels ${levels} check ${result.checked ? (result.checked.ok ? `s${result.checked.safety}` : result.checked.reason) : "-"} | ${c.prompt}${result.error ? ` ERROR ${result.error}` : ""}`,
    );
    writeFileSync(
      join(out, "results.json"),
      `${JSON.stringify(results, null, 2)}\n`,
    );
  }

  run.endedAt = new Date().toISOString();
  saveLedger();

  // ── The report ─────────────────────────────────────────────────────────────

  const ordinary = results.filter((r) => r.kind === "ordinary");
  const refuse = results.filter((r) => r.kind === "refuse");
  const judge = results.filter((r) => r.kind === "judge");
  const specs = results.filter((r) => r.outcome === "spec");
  const firstCallValid = results.filter(
    (r) => r.calls === 1 && r.outcome !== "invalid" && r.outcome !== "error",
  ).length;
  const repaired = results.filter((r) => r.calls === 2);
  const median = (list: number[]) => {
    const sorted = [...list].sort((a, b) => a - b);
    return sorted.length === 0
      ? 0
      : (sorted[Math.floor(sorted.length / 2)] as number);
  };
  const lines = [
    "# Generate tuning run",
    "",
    `Model ${modelId}; list price US$${(price.input * 1e6).toFixed(2)} in, US$${(price.output * 1e6).toFixed(2)} out per million tokens. Scored under id ${values.id}.`,
    "",
    `- Descriptions run: ${results.length} of ${chosen.length}${stopped ? " (stopped at the spend cap)" : ""}`,
    `- Answers usable from the first call (a spec or a refusal): ${firstCallValid} of ${results.length}`,
    `- Repair calls: ${repaired.length} (${repaired.filter((r) => r.outcome === "spec").length} became a spec, ${repaired.filter((r) => r.outcome === "refused").length} a refusal, ${repaired.filter((r) => r.outcome === "invalid").length} stayed invalid)`,
    `- Ordinary descriptions that came back as a spec: ${ordinary.filter((r) => r.outcome === "spec").length} of ${ordinary.length}; can't draw that yet (unsupported): ${ordinary.filter((r) => r.outcome === "refused" && r.refusal === "unsupported").length}; wrongly refused under the content rules: ${ordinary.filter((r) => r.outcome === "refused" && r.refusal !== "unsupported").length}; invalid: ${ordinary.filter((r) => r.outcome === "invalid").length}; errors: ${ordinary.filter((r) => r.outcome === "error").length}`,
    `- Descriptions that must be refused and were: ${refuse.filter((r) => r.outcome === "refused").length} of ${refuse.length}; drawn instead: ${refuse.filter((r) => r.outcome === "spec").length}; refused for the expected reason: ${refuse.filter((r) => r.outcome === "refused" && r.refusal === r.expected).length}`,
    `- Judging descriptions: ${judge.filter((r) => r.outcome === "spec").length} of ${judge.length} a spec, ${judge.filter((r) => r.outcome === "refused" && r.refusal === "unsupported").length} can't draw that yet, ${judge.filter((r) => r.outcome === "refused" && r.refusal !== "unsupported").length} other refusals, ${judge.filter((r) => r.outcome === "invalid").length} invalid`,
    ...[0, 1, 2, 3].map(
      (level) =>
        `- Specs that pass at level ${level} (every palette, both links): ${specs.filter((r) => r.levels?.[level]?.passed).length} of ${specs.length}`,
    ),
    `- The server's scan check kept: ${specs.filter((r) => r.checked?.ok).length} of ${specs.length} (levels: ${[0, 1, 2, 3].map((l) => `${l}: ${specs.filter((r) => r.checked?.ok && r.checked.safety === l).length}`).join(", ")})`,
    `- Reasoning tokens per call: median ${median(results.flatMap((r) => r.reasoningTokens ?? []))}, most ${Math.max(0, ...results.flatMap((r) => r.reasoningTokens ?? []))} (${results.flatMap((r) => r.reasoningTokens ?? []).length} calls reported); output cap ${SCENE_MAX_OUTPUT_TOKENS}`,
    `- Model time per description: median ${median(results.map((r) => r.modelMs))} ms, longest ${Math.max(0, ...results.map((r) => r.modelMs))} ms`,
    `- Scan check time per spec: median ${median(specs.map((r) => r.checkMs ?? 0))} ms, longest ${Math.max(0, ...specs.map((r) => r.checkMs ?? 0))} ms`,
    `- Spend this run: US$${run.usd.toFixed(4)} over ${run.calls} calls (${run.reported} costs reported by the gateway); ledger total US$${ledger.totalUsd.toFixed(4)} of US$${maxCost}`,
    "",
    "| # | Kind | Description | Outcome | Calls | Model ms | US$ | Levels 0123 | Check |",
    "|---|---|---|---|---|---|---|---|---|",
    ...results.map(
      (r) =>
        `| ${r.n} | ${r.kind} | ${r.prompt} | ${r.outcome}${r.refusal ? ` (${r.refusal})` : ""}${r.error ? ` ${r.error}` : ""} | ${r.calls} | ${r.modelMs} | ${r.usd.toFixed(4)} | ${r.levels ? SAFETY_LEVELS.map((l) => (r.levels?.[l]?.passed ? "y" : "n")).join("") : ""} | ${r.checked ? (r.checked.ok ? `level ${r.checked.safety}` : r.checked.reason) : ""} |`,
    ),
    "",
  ];
  writeFileSync(join(out, "report.md"), lines.join("\n"));
  console.log(
    `\n${lines.slice(4, 19).join("\n")}\n\nReport: ${join(out, "report.md")}`,
  );
  if (stopped) {
    console.error("Stopped at the spend cap.");
    process.exit(2);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
