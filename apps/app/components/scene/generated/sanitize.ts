import { SWATCHES } from "../swatches";
import {
  LABEL_PATTERN,
  LINE_PATTERN,
  SCENE_SPEC_VERSION,
  type SceneSpec,
  SPEC_LIGHTS,
  SPEC_LIMITS,
  type SpecPalette,
  sceneSpecSchema,
} from "./spec";
import {
  CENTRE_IDS,
  CENTRES,
  type CentreId,
  EYE_IDS,
  type EyeId,
  eyeFits,
  GROUND_IDS,
  GROUNDS,
  type GroundId,
  LOOK_SWATCHES,
  looksOf,
  PLAN_IDS,
  PLANS,
  type PlanId,
  partFits,
  partVocab,
  plansFor,
  SHAPE_IDS,
  SURROUND_IDS,
  SURROUNDS,
  type SurroundId,
  shapesFor,
  surroundFits,
  surroundsFor,
} from "./world-vocab";

// The model's answer made into a strict scene spec (./spec.ts), the way the
// theme designer's answer goes through sanitizeDesignStyle: weights are
// clamped, a part that isn't one of the ground's (or is on the wrong side,
// or repeats) is dropped (a default would draw something nobody asked for),
// lists are cut to their maximums, a landmark from another ground is
// dropped (a launch site always has its rocket), an eye that doesn't stand
// on the ground with or without its landmark becomes the ground's,
// surroundings it can't stand in become its own (the setting is always
// theirs), a shape it can't take is dropped, festival dressing stays only
// on a square in the old town, and each palette keeps a look of the
// ground's, its swatch filled in from the live scene's (or Generate's own). Labels are never
// rewritten beyond spaces and length: a name or line with digits, a link, @
// or an emoji makes the whole answer unfixable, and the caller asks the
// model once more with the issues (lib/scenes/generate-model.ts); a palette
// name that won't do becomes its look's.
//
// When the answer leaves the surroundings open (null: the description
// implies none), they're picked among those the ground may stand in, its own
// included, seeded from the description: the same words always get the same
// pick, and descriptions with no setting don't all stand in one place. A
// ground with plans of Generate's own (a garden's parterre, a park round a
// lake) gets its plan the same way; a plan of its own brings its own eye
// when no landmark stands in the middle.
//
// Pure: client- and server-safe, no randomness (a pick is the description's hash).

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function clamp(
  value: unknown,
  [min, max]: readonly [number, number],
  fallback: number,
): number {
  const n = typeof value === "number" ? value : Number(value);
  if (typeof value === "boolean" || value === null || !Number.isFinite(n)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, n));
}

function known<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  return allowed.includes(value as T) ? (value as T) : null;
}

/** Spaces made single, cut at a word to `max`, trailing punctuation dropped. */
function fitText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  let text = value.replace(/\s+/gu, " ").trim();
  if (text.length > max) {
    const cut = text.slice(0, max + 1);
    const space = cut.lastIndexOf(" ");
    text = (space >= Math.floor(max / 2) ? cut.slice(0, space) : cut).slice(
      0,
      max,
    );
  }
  return text.replace(/[\s,&;:'’-]+$/u, "").trim();
}

/** A look's own name as a palette name ("raintree" → "Raintree"). */
const lookName = (look: string) => look.charAt(0).toUpperCase() + look.slice(1);

/** A ground's palettes, looks of its own, each with the live scene's swatch. */
function sanitizePalettes(raw: unknown, ground: GroundId): SpecPalette[] {
  const { scene } = GROUNDS[ground];
  const looks = looksOf(ground);
  const swatches: Record<string, readonly string[]> | undefined = {
    ...SWATCHES[scene as keyof typeof SWATCHES],
    ...LOOK_SWATCHES[ground],
  };
  const seen = new Set<string>();
  const out: SpecPalette[] = [];
  for (const item of list(raw)) {
    if (!isObject(item)) continue;
    const look = known(item.look, looks);
    if (!look || seen.has(look)) continue;
    const swatch = swatches?.[look];
    if (!swatch) continue;
    seen.add(look);
    const name = fitText(item.name, SPEC_LIMITS.paletteNameMax);
    out.push({
      name:
        name.length >= 2 && LABEL_PATTERN.test(name) ? name : lookName(look),
      look,
      family: [swatch[0], swatch[1], swatch[2]],
      eye: swatch[2],
    });
    if (out.length >= SPEC_LIMITS.palettes) break;
  }
  if (out.length === 0) {
    const look = looks[0];
    const swatch = swatches?.[look];
    if (swatch) {
      out.push({
        name: lookName(look),
        look,
        family: [swatch[0], swatch[1], swatch[2]],
        eye: swatch[2],
      });
    }
  }
  return out;
}

/** One side's parts: the ground's, on that side, once each, weights clamped. */
function sanitizeParts(
  raw: unknown,
  ground: GroundId,
  side: "dark" | "light",
): SceneSpec["dark"] {
  const seen = new Set<string>();
  const out: SceneSpec["dark"] = [];
  for (const item of list(raw)) {
    if (!isObject(item) || typeof item.part !== "string") continue;
    const vocab = partVocab(item.part);
    if (!vocab || vocab.side !== side || !partFits(vocab, ground)) continue;
    if (seen.has(vocab.id)) continue;
    seen.add(vocab.id);
    out.push({
      part: vocab.id as SceneSpec["dark"][number]["part"],
      weight: clamp(item.weight, SPEC_LIMITS.weight, 1),
    });
    if (out.length >= SPEC_LIMITS.parts) break;
  }
  return out;
}

export type SanitizeResult =
  | { spec: SceneSpec; issues: [] }
  | { spec: null; issues: string[] };

export interface SanitizeOptions {
  /**
   * The description the answer is for: seeds what the answer leaves open
   * (null surroundings). Without it, an open choice is the ground's own.
   */
  seed?: string;
}

/**
 * A stable number from a description and what it picks (FNV-1a, then a
 * final mix so the low bits spread): the same words, whatever their case or
 * spacing, always give the same number.
 */
export function descriptionSeed(description: string, what: string): number {
  const text = `${what}|${description.normalize("NFC").trim().toLowerCase().replace(/\s+/gu, " ")}`;
  let h = 0x81_1c_9d_c5;
  for (const char of text) {
    h ^= char.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01_00_01_93);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85_eb_ca_6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2_b2_ae_35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** One of `pool`, picked by the description (`what` keeps one pick apart from another). */
export function seededPick<T>(
  pool: readonly T[],
  description: string,
  what: string,
): T {
  return pool[descriptionSeed(description, what) % pool.length] as T;
}

/**
 * The surroundings a description that implies none may get: every one the
 * ground stands in, its own included; a square dressed for a festival keeps
 * to those that can be (the old town).
 */
export function openSurrounds(
  ground: GroundId,
  festive: boolean,
): SurroundId[] {
  const all = surroundsFor(ground);
  const pool = festive ? all.filter((s) => SURROUNDS[s].festive) : all;
  return pool.length > 0 ? pool : [GROUNDS[ground].surround];
}

/**
 * The model's answer as a strict spec, with `issues` (paths and messages, for
 * the repair call) when it can't be made one. `refused` and `refusal` are the
 * caller's to read; they are not part of a spec.
 */
export function sanitizeSceneSpecDetailed(
  raw: unknown,
  options: SanitizeOptions = {},
): SanitizeResult {
  if (!isObject(raw)) {
    return { spec: null, issues: ["The answer is not a JSON object"] };
  }
  const groundId = known(raw.ground, GROUND_IDS);
  if (!groundId) {
    return {
      spec: null,
      issues: [`ground: one of ${GROUND_IDS.join(", ")}`],
    };
  }
  const ground = GROUNDS[groundId];
  const festiveAsked = raw.festive === true && ground.festive;
  // Surroundings that don't stand round this ground become its own; left
  // open (null), they're picked by the description among those it may have
  const surroundRaw = known(raw.surround, SURROUND_IDS);
  const open = raw.surround === null || raw.surround === undefined;
  const surround: SurroundId =
    surroundRaw && surroundFits(surroundRaw, groundId)
      ? surroundRaw
      : open && options.seed
        ? seededPick(
            openSurrounds(groundId, festiveAsked),
            options.seed,
            `surround:${groundId}`,
          )
        : ground.surround;
  // A shape the ground can't take is dropped (the live scene's)
  const shapeRaw = known(raw.shape, SHAPE_IDS);
  const shape =
    shapeRaw && shapesFor(groundId).includes(shapeRaw) ? shapeRaw : null;
  // A plan of another ground's is dropped (the live scene's); left open,
  // it's picked by the description among the ground's own and Generate's
  const planRaw = known(raw.plan, PLAN_IDS);
  const plans = plansFor(groundId);
  const planOpen = raw.plan === null || raw.plan === undefined;
  const planPick: PlanId | null =
    planRaw && PLANS[planRaw].ground === groundId
      ? planRaw
      : planOpen && options.seed && plans.length > 1
        ? seededPick(plans, options.seed, `plan:${groundId}`)
        : null;
  const plan = planPick && !PLANS[planPick].own ? planPick : null;
  // The opening light only when it isn't day (left out, it opens in day)
  const lightingRaw = known(raw.lighting, SPEC_LIGHTS);
  const lighting = lightingRaw && lightingRaw !== "day" ? lightingRaw : null;
  const dark = sanitizeParts(raw.dark, groundId, "dark");
  const light = sanitizeParts(raw.light, groundId, "light");
  const centreRaw = known(raw.centre, CENTRE_IDS);
  // A launch site always carries its rocket; elsewhere a landmark from
  // another ground is dropped
  const centre: CentreId | null =
    ground.needs ??
    (centreRaw && CENTRES[centreRaw].ground === groundId ? centreRaw : null);
  const landmark = centre !== null;
  const eyeRaw = known(raw.eye, EYE_IDS);
  const planEye = plan && !landmark ? PLANS[plan].eye : undefined;
  const eye: EyeId =
    planEye ??
    (eyeRaw && eyeFits(eyeRaw, groundId, landmark, plan)
      ? eyeRaw
      : landmark
        ? ground.eye
        : (ground.eyeAlone ?? ground.eye));

  const candidate = {
    version: SCENE_SPEC_VERSION,
    name: fitText(raw.name, SPEC_LIMITS.nameMax),
    line: fitText(raw.line, SPEC_LIMITS.lineMax),
    ground: groundId,
    kind: ground.kind,
    setting: SURROUNDS[surround].setting,
    surround,
    ...(shape ? { shape } : {}),
    ...(plan ? { plan } : {}),
    ...(lighting ? { lighting } : {}),
    dark,
    light,
    eye,
    centre,
    festive: festiveAsked && SURROUNDS[surround].festive === true,
    palettes: sanitizePalettes(raw.palettes, groundId),
    safety: 0,
  };

  const issues: string[] = [];
  if (!LABEL_PATTERN.test(candidate.name) || candidate.name.length < 2) {
    issues.push(
      "name: 2 to 40 letters, spaces and light punctuation only (no digits, links, @ or emoji)",
    );
  }
  if (
    !LINE_PATTERN.test(candidate.line) ||
    candidate.line.length < SPEC_LIMITS.lineMin
  ) {
    issues.push(
      "line: one plain sentence of 8 to 140 characters (no digits, links, @ or emoji)",
    );
  }
  if (dark.length === 0) {
    issues.push(
      `dark: at least one dark part the ${groundId} may use (its own, or one that lists it)`,
    );
  }
  if (light.length === 0) {
    issues.push(
      `light: at least one light part the ${groundId} may use (its own, or one that lists it)`,
    );
  }
  if (issues.length > 0) return { spec: null, issues };

  const parsed = sceneSpecSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      spec: null,
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "spec"}: ${issue.message}`,
      ),
    };
  }
  return { spec: parsed.data, issues: [] };
}

/** The model's answer as a strict spec, or null when it can't be made one. */
export function sanitizeSceneSpec(
  raw: unknown,
  options: SanitizeOptions = {},
): SceneSpec | null {
  return sanitizeSceneSpecDetailed(raw, options).spec;
}
