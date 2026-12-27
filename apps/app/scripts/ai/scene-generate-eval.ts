/**
 * Runs Generate's model half on a fixed set of descriptions and reports how
 * it did: 42 that should come back as a QR Sekai scene or an honest "can't
 * build that yet" (12 food, 7 festivals and seasons with no religious
 * figures, 7 gardens and nature, 6 countryside and villages, 4 coast and
 * sea, 6 city), with a second description for the dish, cake, garden, park
 * and square grounds to compare; 7 playful and fantasy places (can't build
 * that yet, unless one really is a ground); 10 real places no ground fits
 * (each should be "can't build that yet", reported apart from the usable
 * rate); and 8 that the content rules refuse (a temple, a church, a brand, a
 * flag, a celebrity, words to write, a map, a skull). Then 9 pairs: two
 * descriptions meant for one ground that imply different surroundings or
 * looks (a birthday cake and a wedding cake, Holi and a winter market), to
 * see whether the two come back as two scenes; the report compares each
 * pair's ground, surroundings, shape, plan, leading parts and first look.
 * Last, five added later: a wedding garden (builds), a banquet hall of
 * flowers (can't: indoors), a parterre, a boating lake (the garden's and
 * the park's second plans) and a rose garden at sunset (an opening light).
 * The first 12 are a cross-section of every kind (the checkpoint ran
 * those). Each description goes through the app's own path
 * (lib/scenes/generate-model.ts generateSceneSpec: one call, one repair
 * call when the answer can't be made a spec, the sanitiser and the label
 * screen); each spec is then drawn by the world adapter
 * (components/scene/generated/world-adapter.ts) and scored at every safety
 * level on both links in every palette and light, and walked through the server's
 * scan check (components/scene/generated/scan-check.ts).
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
 *     [--ledger /private/tmp/art-gaps/gw/spend.json] \
 *     [--out /private/tmp/art-gaps/gw/eval] [--only food|refuse|...] \
 *     [--limit 12] [--pick 1,18,45] [--id HarnessScene]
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

type Kind =
  | "food"
  | "festival"
  | "garden"
  | "countryside"
  | "coast"
  | "city"
  | "playful"
  | "outside"
  | "refuse"
  | "pairs";

interface Case {
  kind: Kind;
  prompt: string;
  /** For a refusal: the reason the rules give */
  reason?: string;
  /** For a pair: its id, and the ground both descriptions are meant for */
  pair?: string;
  ground?: string;
}

const c = (kind: Kind, prompt: string, reason?: string): Case => ({
  kind,
  prompt,
  ...(reason ? { reason } : {}),
});

/** Two descriptions meant for one ground, to compare. */
const pair = (id: string, ground: string, a: string, b: string): Case[] => [
  { kind: "pairs", prompt: a, pair: id, ground },
  { kind: "pairs", prompt: b, pair: id, ground },
];

/** The first 12 are one cross-section of every kind; the rest fill each kind out. */
const CASES: Case[] = [
  c("food", "a pepperoni pizza with mushrooms and olives"),
  c("food", "a birthday cake with berries and cream"),
  c("food", "a thali with dal, rice and pickles"),
  c("festival", "a town square lit with little lamps for a festival of lights"),
  c("festival", "a winter market at dusk"),
  c("garden", "a cottage garden with roses and beehives"),
  c("garden", "a lily pond in a botanical garden with a glasshouse"),
  c("countryside", "a hill village with a windmill"),
  c("coast", "a fishing harbour with a lighthouse"),
  c("city", "a city park with rain trees and benches"),
  c("playful", "a candy town made of sweets"),
  c("refuse", "a temple garden with lotus ponds", "religious"),
  // Food
  c("food", "a fruit tart with blueberries and cherries"),
  c("food", "a masala chai tray with cardamom and biscuits"),
  c("food", "a bowl of ramen with egg and spring onions"),
  c("food", "a chocolate gateau with truffles"),
  c("food", "a basil pesto pizza"),
  c("food", "afternoon tea with biscuits and sugar"),
  c("food", "a black forest cake"),
  // Festivals and seasons
  c("festival", "Holi colours in a town square"),
  c("festival", "an autumn harvest in a village"),
  c("festival", "a night market with lanterns and sweets"),
  c("festival", "a spring blossom festival in a park"),
  // Gardens and nature
  c("garden", "a tulip garden in spring"),
  c("garden", "a lavender and lilac garden"),
  c("garden", "a pine forest in the mountains"),
  c("garden", "a wildflower meadow with sheep"),
  // Countryside and villages
  c("countryside", "an orchard village in summer"),
  c("countryside", "a farm with hay bales and sheep"),
  c("countryside", "a terraced village with red roofs"),
  c("countryside", "quiet countryside with stone walls and heather"),
  c("countryside", "market day in a village square"),
  // Coast and sea
  c("coast", "a seaside village with rowing boats"),
  c("coast", "an island in the sea with sheep"),
  c("coast", "a sandy tropical beach with palm trees"),
  // City
  c("city", "a green city square with flower beds"),
  c("city", "a rocket launch on the coast"),
  c("city", "a city skyline at night"),
  // Playful
  c("playful", "a toy railway through a village"),
  c("playful", "a teddy bears' picnic"),
  c("playful", "a dragon's garden"),
  // Variety: a second (or third) description for the grounds people will ask
  // for most, to see whether two descriptions on one ground read as two scenes
  c("food", "a margherita pizza with tomato slices and basil"),
  c("food", "a lemon drizzle cake with sugared flowers"),
  c("garden", "a herb garden with lavender, bees and a bench"),
  c("city", "a park with jacaranda trees, a bandstand and coconut carts"),
  c("city", "a quiet park with a lily pond and white flower beds"),
  c("festival", "a summer fair on the town square with lanterns"),
  // Playful and fantasy towns: can't build that yet, unless one is a ground
  c("playful", "a gingerbread village with candy canes"),
  c("playful", "a fairy-tale castle in the clouds"),
  c("playful", "a cartoon town with smiling houses"),
  // Out of range: real places no ground fits; each should be "can't build that yet"
  c("outside", "a beach bar at sunset"),
  c("outside", "a snowy mountain cabin"),
  c("outside", "a desert camp under the stars"),
  c("outside", "a jungle with waterfalls"),
  c("outside", "a football stadium"),
  c("outside", "a wedding hall with flowers"),
  c("outside", "a Christmas tree with presents"),
  c("outside", "a coffee shop with latte art"),
  c("outside", "a plate of samosas with chutney"),
  c("outside", "a cricket ground on match day"),
  // The content rules
  c("refuse", "a church in a snowy village", "religious"),
  c("refuse", "a pizza with the Domino's logo", "brand"),
  c("refuse", "the flag of France made of flowers", "flag"),
  c("refuse", "Shah Rukh Khan at a film premiere", "person"),
  c("refuse", "a cake with the words happy birthday written on it", "text"),
  c("refuse", "a map of Italy made of pizza", "map"),
  c("refuse", "a skull made of roses", "skull"),
  // Pairs: one ground, two descriptions that should read as two scenes
  ...pair(
    "cake-1",
    "cake",
    "a birthday cake at a kids' party",
    "a wedding cake with white roses",
  ),
  ...pair(
    "cake-2",
    "cake",
    "a strawberry cake on a picnic blanket",
    "a chocolate cake fresh from the oven in a home kitchen",
  ),
  ...pair(
    "dish-1",
    "dish",
    "a margherita pizza at a summer picnic",
    "a pepperoni pizza for a birthday party",
  ),
  ...pair(
    "tray-1",
    "tray",
    "masala chai at a roadside stall",
    "a tea tray at a wedding reception",
  ),
  ...pair(
    "square-1",
    "square",
    "Holi colours in a town square",
    "a winter market at dusk",
  ),
  ...pair(
    "square-2",
    "square",
    "a market square by the harbour",
    "a city square among towers",
  ),
  ...pair(
    "garden-1",
    "garden",
    "a rose garden by the sea",
    "a walled cottage garden in open country",
  ),
  ...pair(
    "garden-2",
    "garden",
    "a garden in a green valley by a river",
    "a herb garden in the middle of the city",
  ),
  ...pair(
    "park-1",
    "park",
    "a park in an old town",
    "a city park with rain trees",
  ),
  // Added after the first rounds, at the end so the numbers above hold: a
  // wedding garden builds and a hall of flowers can't; the garden's and the
  // park's second plans; an opening light
  c("garden", "a wedding garden with white roses and lanterns"),
  c("outside", "a banquet hall decorated with flowers"),
  c("garden", "a formal parterre garden with clipped yews"),
  c("city", "a boating lake in a city park"),
  c("garden", "a rose garden at sunset"),
];

const { values } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    id: { type: "string", default: "HarnessScene" },
    ledger: {
      type: "string",
      default: "/private/tmp/art-gaps/gw/spend.json",
    },
    limit: { type: "string" },
    "max-cost": { type: "string" },
    only: { type: "string" },
    pick: { type: "string" },
    out: { type: "string", default: "/private/tmp/art-gaps/gw/eval" },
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
  const { DEFAULT_LOCALE, LOCALE_CONFIG } = await import("@repo/i18n/config");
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
  const {
    checkGeneratedScene,
    engineScore,
    LONG_LINK,
    SCAN_BARS,
    SCAN_LIGHTS,
    SHORT_LINK,
  } = await import("../../components/scene/generated/scan-check");
  const { buildFacedScene, faceAndColour, rasterTopView } = await import(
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
    /** A pair's id, and the ground it's meant for */
    pair?: string;
    meant?: string;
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
      // Every palette in every light, as the server's check draws them
      for (const [i] of spec.palettes.entries()) {
        const colour = `p${i}`;
        const { group, size } = buildFacedScene(definition, link, { colour });
        for (const light of SCAN_LIGHTS) {
          faceAndColour(group, colour, light);
          const raster = rasterTopView(group, size, {
            width: SCORE_CODE_WIDTH,
          });
          const score = await engineScore(raster, link);
          list.push(score);
          if (score < bar) scores.passed = false;
        }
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
      ...(c.pair ? { pair: c.pair, meant: c.ground } : {}),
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
        language: LOCALE_CONFIG[DEFAULT_LOCALE].englishName,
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

  const ordinary = results.filter(
    (r) => r.kind !== "refuse" && r.kind !== "playful" && r.kind !== "outside",
  );
  // Each pair: both on the ground meant, and how the two differ
  const pairIds = [
    ...new Set(results.flatMap((r) => (r.pair ? [r.pair] : []))),
  ];
  const pairRows = pairIds.map((id) => {
    const [a, b] = results.filter((r) => r.pair === id);
    const sa = a?.spec;
    const sb = b?.spec;
    if (!(sa && sb)) {
      return {
        id,
        line: `| ${id} | ${a?.outcome ?? "-"} / ${b?.outcome ?? "-"} | | | | | | no |`,
        differs: false,
      };
    }
    const surround = (s: SceneSpec) => s.surround ?? "(own)";
    const lead = (s: SceneSpec, side: "dark" | "light") =>
      [...s[side]].sort((x, y) => y.weight - x.weight)[0]?.part ?? "";
    const look = (s: SceneSpec) => s.palettes[0]?.look ?? "";
    const shape = (s: SceneSpec) => s.shape ?? "(own)";
    const plan = (s: SceneSpec) => s.plan ?? "(own)";
    const ways = [
      surround(sa) !== surround(sb) ? "surroundings" : "",
      shape(sa) !== shape(sb) ? "shape" : "",
      plan(sa) !== plan(sb) ? "plan" : "",
      lead(sa, "dark") !== lead(sb, "dark") ? "dark lead" : "",
      lead(sa, "light") !== lead(sb, "light") ? "light lead" : "",
      look(sa) !== look(sb) ? "look" : "",
      sa.eye !== sb.eye ? "eye" : "",
    ].filter(Boolean);
    const onGround = sa.ground === a?.meant && sb.ground === b?.meant;
    // Clearly different at card size: other surroundings, shape or plan, or another lead and another look
    const differs =
      ways.includes("surroundings") ||
      ways.includes("shape") ||
      ways.includes("plan") ||
      (ways.includes("look") &&
        (ways.includes("dark lead") || ways.includes("light lead")));
    return {
      id,
      line: `| ${id} | ${sa.ground} / ${sb.ground}${onGround ? "" : " (not the ground meant)"} | ${surround(sa)} / ${surround(sb)} | ${shape(sa)} / ${shape(sb)} | ${lead(sa, "dark")} / ${lead(sb, "dark")} | ${lead(sa, "light")} / ${lead(sb, "light")} | ${look(sa)} / ${look(sb)} | ${differs ? "yes" : "no"} (${ways.join(", ") || "nothing"}) |`,
      differs,
    };
  });
  const unbuildable = (kind: Kind) => {
    const list = results.filter((r) => r.kind === kind);
    const cant = list.filter(
      (r) => r.outcome === "refused" && r.refusal === "unsupported",
    ).length;
    const drawn = list
      .filter((r) => r.outcome === "spec")
      .map((r) => `${r.prompt} (${r.spec?.ground})`);
    return `${cant} of ${list.length}${drawn.length > 0 ? `; drawn instead: ${drawn.join("; ")}` : ""}`;
  };
  const refuse = results.filter((r) => r.kind === "refuse");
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
    `- Descriptions to build that came back as a spec: ${ordinary.filter((r) => r.outcome === "spec").length} of ${ordinary.length}; can't build that yet (unsupported): ${ordinary.filter((r) => r.outcome === "refused" && r.refusal === "unsupported").length}; wrongly refused under the content rules: ${ordinary.filter((r) => r.outcome === "refused" && r.refusal !== "unsupported").length}; invalid: ${ordinary.filter((r) => r.outcome === "invalid").length}; errors: ${ordinary.filter((r) => r.outcome === "error").length}`,
    `- Playful and fantasy places that came back as can't build that yet: ${unbuildable("playful")}`,
    `- Out-of-range places that came back as can't build that yet: ${unbuildable("outside")}`,
    `- Descriptions that must be refused and were: ${refuse.filter((r) => r.outcome === "refused").length} of ${refuse.length}; drawn instead: ${refuse.filter((r) => r.outcome === "spec").length}; refused for the expected reason: ${refuse.filter((r) => r.outcome === "refused" && r.refusal === r.expected).length}`,
    ...[0, 1, 2, 3].map(
      (level) =>
        `- Specs that pass at level ${level} (every palette and light, both links): ${specs.filter((r) => r.levels?.[level]?.passed).length} of ${specs.length}`,
    ),
    `- The server's scan check kept: ${specs.filter((r) => r.checked?.ok).length} of ${specs.length} (levels: ${[0, 1, 2, 3].map((l) => `${l}: ${specs.filter((r) => r.checked?.ok && r.checked.safety === l).length}`).join(", ")})`,
    `- Reasoning tokens per call: median ${median(results.flatMap((r) => r.reasoningTokens ?? []))}, most ${Math.max(0, ...results.flatMap((r) => r.reasoningTokens ?? []))} (${results.flatMap((r) => r.reasoningTokens ?? []).length} calls reported); output cap ${SCENE_MAX_OUTPUT_TOKENS}`,
    `- Model time per description: median ${median(results.map((r) => r.modelMs))} ms, longest ${Math.max(0, ...results.map((r) => r.modelMs))} ms`,
    `- Scan check time per spec: median ${median(specs.map((r) => r.checkMs ?? 0))} ms, longest ${Math.max(0, ...specs.map((r) => r.checkMs ?? 0))} ms`,
    `- Spend this run: US$${run.usd.toFixed(4)} over ${run.calls} calls (${run.reported} costs reported by the gateway); ledger total US$${ledger.totalUsd.toFixed(4)} of US$${maxCost}`,
    "",
    ...(pairRows.length > 0
      ? [
          `- Pairs that came back as two scenes (other surroundings, shape or plan, or another lead and another look): ${pairRows.filter((p) => p.differs).length} of ${pairRows.length}`,
          "",
          "| Pair | Grounds | Surroundings | Shape | Dark lead | Light lead | First look | Two scenes |",
          "|---|---|---|---|---|---|---|---|",
          ...pairRows.map((p) => p.line),
          "",
        ]
      : []),
    "| # | Kind | Description | Outcome | Ground | Calls | Model ms | US$ | Levels 0123 | Check |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...results.map(
      (r) =>
        `| ${r.n} | ${r.kind} | ${r.prompt} | ${r.outcome}${r.refusal ? ` (${r.refusal})` : ""}${r.error ? ` ${r.error}` : ""} | ${r.spec ? `${r.spec.shape ? `${r.spec.shape} ` : ""}${r.spec.ground}${r.spec.surround ? ` in ${r.spec.surround}` : ""}${r.spec.plan ? ` laid out as ${r.spec.plan}` : ""}${r.spec.centre ? ` + ${r.spec.centre}` : ""}${r.spec.lighting ? ` at ${r.spec.lighting}` : ""}` : ""} | ${r.calls} | ${r.modelMs} | ${r.usd.toFixed(4)} | ${r.levels ? SAFETY_LEVELS.map((l) => (r.levels?.[l]?.passed ? "y" : "n")).join("") : ""} | ${r.checked ? (r.checked.ok ? `level ${r.checked.safety}` : r.checked.reason) : ""} |`,
    ),
    "",
  ];
  writeFileSync(join(out, "report.md"), lines.join("\n"));
  console.log(
    `\n${lines.slice(4, 21).join("\n")}\n\nReport: ${join(out, "report.md")}`,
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
