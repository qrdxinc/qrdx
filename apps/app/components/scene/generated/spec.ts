import { z } from "zod";
import {
  CENTRE_IDS,
  CENTRES,
  DARK_PART_IDS,
  EYE_IDS,
  eyeFits,
  GROUND_IDS,
  GROUNDS,
  LIGHT_PART_IDS,
  LOOK_IDS,
  looksOf,
  PART_IDS,
  PLAN_IDS,
  PLANS,
  partFits,
  partVocab,
  SHAPE_IDS,
  SURROUND_IDS,
  SURROUNDS,
  shapesFor,
  surroundFits,
  WORLD_KINDS,
  WORLD_SETTINGS,
} from "./world-vocab";

// A generated scene's spec, version 2: what the AI writes for Generate on
// the scenes page (/sekai) from a few words. It picks a ground (a live QR
// Sekai scene's island: a pizza's board, a cake's stand, a chai tray, a town
// square, a flower garden, a hill village, a headland, a city park, a launch
// site), the parts that fill its dark and light rectangles with weights, an
// eye, a landmark for the middle when the description names one, festival
// dressing for a town, and up to three of the ground's palettes. Every id is
// a piece a live scene draws (./world-vocab.ts, ./world-parts.ts). There is
// no free geometry and no field drawn as text: only `name`, `line` and the
// palette names are free text, shown as labels, never drawn.
//
// Version 1 (the organic look) was never stored, so nothing reads it: this
// replaces it.
//
// Pure, client- and server-safe. `sceneSpecSchema` is the strict shape the
// server stores and the page draws; `sceneSpecModelSchema` is the looser one
// the model is given, which ./sanitize.ts turns into a strict spec.

export const SCENE_SPEC_VERSION = 2;

/** Why the model refused a description (the content rules, lib/scenes/generate-prompt.ts). */
export const SPEC_REFUSALS = [
  "religious",
  "flag",
  "brand",
  "text",
  "person",
  "map",
  "skull",
  "unsupported", // a subject no ground can draw well: "can't build that yet"
  "other",
] as const;
export type SpecRefusal = (typeof SPEC_REFUSALS)[number];

/**
 * The lights a generated scene can open in (catalog.ts `LIGHT_IDS`, which a
 * test holds equal; this module stays free of the catalog).
 */
export const SPEC_LIGHTS = ["day", "golden", "night"] as const;
export type SpecLight = (typeof SPEC_LIGHTS)[number];

/** Lower-case #rrggbb. */
export const HEX_PATTERN = /^#[0-9a-f]{6}$/;
const hex = z.string().regex(HEX_PATTERN);

/** Labels in any script: letters, marks, spaces and light punctuation; no digits, links, @ or emoji. */
export const LABEL_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\p{Zs}'’,&-]*$/u;
/** The line: one plain sentence in any script, no digits, links, @ or emoji. */
export const LINE_PATTERN = /^[\p{L}\p{M}\p{Zs}'’,.&;:()-]+$/u;
const label = (max: number) =>
  z.string().trim().min(2).max(max).regex(LABEL_PATTERN);

/** Bounds the schema holds, shared with the sanitiser so the two never drift. */
export const SPEC_LIMITS = {
  nameMax: 40,
  paletteNameMax: 16,
  lineMin: 8,
  lineMax: 140,
  palettes: 3,
  /** Parts on each side */
  parts: 6,
  weight: [0.2, 5],
  safety: [0, 3],
} as const;

export const specPaletteSchema = z.object({
  name: label(SPEC_LIMITS.paletteNameMax),
  /** One of the ground's three looks (its live scene's palettes) */
  look: z.enum(LOOK_IDS),
  /** The look's swatch, for the page (a dark top, the light floor, an accent; the sanitiser fills it) */
  family: z.tuple([hex, hex, hex]),
  /** The accent the page frames a fallback picture in (the sanitiser fills it) */
  eye: hex,
});
export type SpecPalette = z.infer<typeof specPaletteSchema>;

const weighted = z.object({
  part: z.enum(PART_IDS),
  weight: z.number().min(SPEC_LIMITS.weight[0]).max(SPEC_LIMITS.weight[1]),
});

const sceneSpecShape = z.object({
  version: z.literal(SCENE_SPEC_VERSION),
  name: label(SPEC_LIMITS.nameMax),
  /** One plain sentence: what it is from above, what stands at an angle */
  line: z
    .string()
    .trim()
    .min(SPEC_LIMITS.lineMin)
    .max(SPEC_LIMITS.lineMax)
    .regex(LINE_PATTERN),
  /** The live scene's island it stands on */
  ground: z.enum(GROUND_IDS),
  /** The ground's: food or a place */
  kind: z.enum(WORLD_KINDS),
  /** Where it stands (never the sky): its surroundings' setting */
  setting: z.enum(WORLD_SETTINGS),
  /**
   * What stands round the code; left out, the ground's own (the live
   * scene's). Specs stored before surroundings could be chosen have none
   */
  surround: z.enum(SURROUND_IDS).optional(),
  /** A shape of Generate's own the ground can take (a round cake, a tart); left out, the live scene's */
  shape: z.enum(SHAPE_IDS).optional(),
  /** A plan of Generate's own for the ground (a parterre, a park round a lake); left out, the live scene's */
  plan: z.enum(PLAN_IDS).optional(),
  /**
   * The light the page opens it in when its link names none (the person can
   * change it; the scan check holds every light); left out, day, so specs
   * stored before it open as they did
   */
  lighting: z.enum(SPEC_LIGHTS).optional(),
  /** Dark rectangles' parts, each with a weight */
  dark: z.array(weighted).min(1).max(SPEC_LIMITS.parts),
  /** Light rectangles' parts, each with a weight */
  light: z.array(weighted).min(1).max(SPEC_LIMITS.parts),
  eye: z.enum(EYE_IDS),
  /** The one landmark, in the middle; null for none */
  centre: z.enum(CENTRE_IDS).nullable(),
  /** A town dressed for a festival: garlands, strings of lights, fireworks past the code */
  festive: z.boolean(),
  palettes: z.array(specPaletteSchema).min(1).max(SPEC_LIMITS.palettes),
  /** Set by the scan check (server, then the page), never by the model: 0 as specified … 3 plainest */
  safety: z.number().int().min(0).max(3),
});

export type SceneSpec = z.infer<typeof sceneSpecShape>;

/** The strict spec: every id fits the ground, and nothing repeats. */
export const sceneSpecSchema = sceneSpecShape.superRefine((spec, ctx) => {
  const ground = GROUNDS[spec.ground];
  if (spec.kind !== ground.kind) {
    ctx.addIssue({
      code: "custom",
      path: ["kind"],
      message: `the ${spec.ground} is ${ground.kind}`,
    });
  }
  const surround = spec.surround ?? ground.surround;
  if (!surroundFits(surround, spec.ground)) {
    ctx.addIssue({
      code: "custom",
      path: ["surround"],
      message: `the ${spec.ground} doesn't stand in the ${surround}`,
    });
  }
  if (spec.setting !== SURROUNDS[surround].setting) {
    ctx.addIssue({
      code: "custom",
      path: ["setting"],
      message: `the ${surround} is a ${SURROUNDS[surround].setting} setting`,
    });
  }
  if (spec.shape && !shapesFor(spec.ground).includes(spec.shape)) {
    ctx.addIssue({
      code: "custom",
      path: ["shape"],
      message: `the ${spec.ground} can't be ${spec.shape}`,
    });
  }
  const plan = spec.plan ? PLANS[spec.plan] : null;
  if (plan && (plan.ground !== spec.ground || plan.own)) {
    ctx.addIssue({
      code: "custom",
      path: ["plan"],
      message: plan.own
        ? `the ${spec.plan} plan is the ${spec.ground}'s own: leave it out`
        : `the ${spec.plan} plan isn't the ${spec.ground}'s`,
    });
  }
  if (plan?.eye && spec.centre === null && spec.eye !== plan.eye) {
    ctx.addIssue({
      code: "custom",
      path: ["eye"],
      message: `the ${spec.plan} plan draws the ${plan.eye} eye`,
    });
  }
  for (const side of ["dark", "light"] as const) {
    const seen = new Set<string>();
    for (const [index, entry] of spec[side].entries()) {
      const vocab = partVocab(entry.part);
      if (!vocab || vocab.side !== side || !partFits(vocab, spec.ground)) {
        ctx.addIssue({
          code: "custom",
          path: [side, index, "part"],
          message: `${entry.part} isn't a ${side} part of the ${spec.ground}`,
        });
      }
      if (seen.has(entry.part)) {
        ctx.addIssue({
          code: "custom",
          path: [side, index, "part"],
          message: `${entry.part} is listed twice`,
        });
      }
      seen.add(entry.part);
    }
  }
  if (!eyeFits(spec.eye, spec.ground, spec.centre !== null, spec.plan)) {
    ctx.addIssue({
      code: "custom",
      path: ["eye"],
      message: `the ${spec.eye} eye isn't drawn on the ${spec.ground} ${spec.centre ? "with" : "without"} a landmark`,
    });
  }
  if (spec.centre && CENTRES[spec.centre].ground !== spec.ground) {
    ctx.addIssue({
      code: "custom",
      path: ["centre"],
      message: `the ${spec.centre} stands only on the ${CENTRES[spec.centre].ground}`,
    });
  }
  if (ground.needs && spec.centre !== ground.needs) {
    ctx.addIssue({
      code: "custom",
      path: ["centre"],
      message: `the ${spec.ground} always carries its ${ground.needs}`,
    });
  }
  if (spec.festive && !(ground.festive && SURROUNDS[surround].festive)) {
    ctx.addIssue({
      code: "custom",
      path: ["festive"],
      message: `the ${spec.ground} in the ${surround} isn't dressed for festivals`,
    });
  }
  const looks = new Set<string>();
  for (const [index, palette] of spec.palettes.entries()) {
    if (!looksOf(spec.ground).includes(palette.look)) {
      ctx.addIssue({
        code: "custom",
        path: ["palettes", index, "look"],
        message: `${palette.look} isn't one of the ${spec.ground}'s looks`,
      });
    }
    if (looks.has(palette.look)) {
      ctx.addIssue({
        code: "custom",
        path: ["palettes", index, "look"],
        message: `${palette.look} is used twice`,
      });
    }
    looks.add(palette.look);
  }
});

// ── What the model is given ────────────────────────────────────────────────

// The choices without `version`, `kind`, `setting` (the ground's), the
// swatches and `safety`, numbers without bounds (structured output reads
// bounds poorly; the sanitiser clamps them and drops what doesn't fit),
// plus the refusal. Each part list holds only its own side's parts: one
// list of all 120 in both arrays was more branching than the model's
// structured output serves (the gateway refused the schema, 26 Dec).
export const sceneSpecModelSchema = z.object({
  refused: z.boolean(),
  refusal: z.enum(SPEC_REFUSALS).nullable(),
  name: z.string(),
  line: z.string(),
  ground: z.enum(GROUND_IDS),
  dark: z.array(z.object({ part: z.enum(DARK_PART_IDS), weight: z.number() })),
  light: z.array(
    z.object({ part: z.enum(LIGHT_PART_IDS), weight: z.number() }),
  ),
  /** Null when the description implies none: the sanitiser picks one by the description */
  surround: z.enum(SURROUND_IDS).nullable(),
  shape: z.enum(SHAPE_IDS).nullable(),
  /** Null when the description implies none: the sanitiser picks one by the description */
  plan: z.enum(PLAN_IDS).nullable(),
  /** Null when the description names no time of day (it opens in day) */
  lighting: z.enum(SPEC_LIGHTS).nullable(),
  eye: z.enum(EYE_IDS),
  centre: z.enum(CENTRE_IDS).nullable(),
  festive: z.boolean(),
  palettes: z.array(z.object({ name: z.string(), look: z.enum(LOOK_IDS) })),
});

export type SceneSpecModelOutput = z.infer<typeof sceneSpecModelSchema>;

/** A public scene id: 12 base62 characters (share links carry it as ?gen=). */
export const GENERATED_SCENE_ID_PATTERN = /^[0-9A-Za-z]{12}$/;

export function isGeneratedSceneId(value: unknown): value is string {
  return typeof value === "string" && GENERATED_SCENE_ID_PATTERN.test(value);
}
