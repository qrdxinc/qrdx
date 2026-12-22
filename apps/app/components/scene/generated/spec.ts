import { z } from "zod";

// A generated scene's spec: what the AI writes for Generate on the scenes
// page (/sekai) from a few words. It picks a form, sizes, tones,
// a few shapes and things from fixed lists, a finder-eye piece and up to
// three palettes. It has no free geometry and no field that is drawn as text:
// only `name`, `line` and the palette names are free text, and they are shown
// as labels, never drawn. An adapter turns the spec into a scene with the
// organic kit (components/scene/generated/organic-adapter.ts), so the kit's
// scan rules hold for every spec. Every id in these lists is drawn by a maker
// the organic scenes use or by a small piece made the same way
// (./organic-pieces.ts); an id nothing draws honestly is not in a list.
//
// Pure, client- and server-safe. `sceneSpecSchema` is the strict shape the
// server stores and the page draws; `sceneSpecModelSchema` is the looser one
// the model is given, which ./sanitize.ts turns into a strict spec.

export const SCENE_SPEC_VERSION = 1;

/** The subject's overall form. Every kit must draw every form. */
export const SPEC_FORMS = [
  "cone", // one pointed hero rising to a tip (a fir, a tent)
  "tiers", // stacked rings, each narrower (a tiered cake)
  "dome", // one rounded mass (a hill); stored specs only: the model no longer writes it
  "crown", // a rounded canopy on a trunk (a broadleaf tree)
  "dish", // a round flat thing with a raised rim (a pie, a plate)
  "field", // low ground with things standing in it (a pond, a meadow)
  "cluster", // several small mounds (a bunch of balloons, a pile of fruit)
] as const;

/**
 * The forms the model may write. A dome (a bare hill) didn't reach the
 * built-in scenes' bar, so the model no longer writes one; stored domes
 * still draw.
 */
export const MODEL_FORMS = [
  "cone",
  "tiers",
  "crown",
  "dish",
  "field",
  "cluster",
] as const;

/** Outlines for large flat shapes inlaid in the subject's top: parametric, never free points. */
export const SPEC_SHAPES = [
  "disc",
  "ring",
  "star",
  "petals",
  "leaf",
  "heart",
  "drop",
  "diamond",
  "cloud",
  "wave",
] as const;

/** Parts of the subject that things and tones can be tied to (the adapter decides where each is). */
export const SPEC_ZONES = ["centre", "body", "edge", "rim", "ground"] as const;

/** How the family's tones run across the subject seen from above. */
export const SPEC_TONES = ["rings", "radial", "clumps", "even"] as const;

/** Sides, stems and walls (never seen from above): named materials with fixed colours, never hex. */
export const SPEC_MATERIALS = [
  "family",
  "bark",
  "stone",
  "clay",
  "cream",
  "brass",
  "crust",
] as const;

/** Small things on top. Each id maps to a maker the organic scenes draw (./organic-pieces.ts). */
export const SPEC_THINGS = [
  "ornament", // the winter fir's baubles
  "light-dot", // a small glowing light
  "leaf", // a leaf card
  "wide-leaf", // a broad leaf card (a lily pad, a banana leaf)
  "flower", // a flower card from the flower beds
  "bloom", // a marigold-like ruffled bloom
  "petal", // a blossom card
  "apple",
  "tomato", // the pizza's tomatoes
  "berry", // the cake's blueberries
  "strawberry", // the cake's strawberries
  "rosette", // the cake's piped cream rosettes
  "macaron", // the cake's macarons
  "mushroom",
  "boat", // the monsoon's paper boat
] as const;

/** What stands in each finder eye's middle. Each id maps to an organic eye piece. */
export const SPEC_EYE_PIECES = [
  "gift", // the winter fir's gift boxes
  "wreath", // the winter fir's wreaths round the eye rings
  "topiary", // a clipped round bush in a clay pot
  "potted-cactus",
  "cupcake", // the cake's cupcakes
  "tea-cup",
  "clay-cup", // the tea scene's clay cup
  "bowl",
  "pumpkin",
  "stones", // a few river pebbles
  "bloom", // a heap of ruffled blooms
  "tomato", // a heap of tomatoes
] as const;

/** Small marks on a few modules of the subject. */
export const SPEC_MOTIFS = ["dot", "leaf", "petal"] as const;

/** What stands at the subject's top (tall forms only): the fir's star or a soft outline. */
export const SPEC_TOPPERS = [
  "none",
  "star",
  "heart",
  "petals",
  "leaf",
  "drop",
] as const;

/** Motion in the air at an angle, drawn only with motion on (never in the reduced-motion picture). */
export const SPEC_AMBIENCE = [
  "none",
  "snow",
  "petals",
  "leaves",
  "rain",
  "fireflies",
] as const;

/** Why the model refused a description (the content rules, generate-prompt.ts). */
export const SPEC_REFUSALS = [
  "religious",
  "flag",
  "brand",
  "text",
  "person",
  "map",
  "skull",
  "unsupported", // a subject the forms can't draw yet: "can't draw that yet"
  "other",
] as const;

export type SpecForm = (typeof SPEC_FORMS)[number];
export type SpecShape = (typeof SPEC_SHAPES)[number];
export type SpecThing = (typeof SPEC_THINGS)[number];
export type SpecEyePiece = (typeof SPEC_EYE_PIECES)[number];
export type SpecMotif = (typeof SPEC_MOTIFS)[number];
export type SpecTopper = (typeof SPEC_TOPPERS)[number];
export type SpecAmbience = (typeof SPEC_AMBIENCE)[number];
export type SpecZone = (typeof SPEC_ZONES)[number];
export type SpecRefusal = (typeof SPEC_REFUSALS)[number];

/** Lower-case #rrggbb. */
export const HEX_PATTERN = /^#[0-9a-f]{6}$/;
const hex = z.string().regex(HEX_PATTERN);
const unit = z.number().min(0).max(1);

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
  accents: 4,
  pale: 2,
  zones: 5,
  shapes: 4,
  things: 6,
  reach: [0.4, 0.72],
  height: [0.06, 0.6],
  tiers: [1, 5],
  lobes: [0, 8],
  trunk: [0, 0.1],
  rim: [0, 0.18],
  zoneValue: [0.45, 1],
  shapePoints: [4, 12],
  shapeSize: [0.06, 0.6],
  shapeOffset: [-0.5, 0.5],
  rise: [0, 0.15],
  safety: [0, 3],
  /** A family's hues stay within this of its first colour (the tests allow 90). */
  familyHueSpread: 60,
  /** Below this sRGB chroma ((max − min) / 255) a colour reads as grey. */
  greyChroma: 0.12,
  /** A star shape larger than this share of reach has at least `starMinPoints` points. */
  largeStar: 0.2,
  starMinPoints: 6,
} as const;

export const specPaletteSchema = z.object({
  name: label(SPEC_LIMITS.paletteNameMax),
  /** One hue family, deepest first (the kit deepens the tops further) */
  family: z.tuple([hex, hex, hex]),
  /** Colours of small things and of shapes on dark modules (held by the kit's dark/bright slots) */
  accents: z.array(hex).min(1).max(SPEC_LIMITS.accents),
  /** Colours of shapes and counted things on light modules (held by the kit's pale/light slots) */
  pale: z.array(hex).min(1).max(SPEC_LIMITS.pale),
  /** The finder rings and the eye piece's base */
  eye: hex,
});

export type SpecPalette = z.infer<typeof specPaletteSchema>;

const subjectSchema = z.object({
  form: z.enum(SPEC_FORMS),
  /** Radius as a share of half the code. 0.72 is the measured bound: the pizza at 0.88 scored 92 */
  reach: z.number().min(0.4).max(0.72),
  /** Tallest point as a share of the code's width */
  height: z.number().min(0.06).max(0.6),
  tiers: z.number().int().min(1).max(5),
  /** cluster: how many small mounds (0: the kit's own count); the other forms ignore it */
  lobes: z.number().int().min(0).max(8),
  /** crown: trunk radius as a share of the code's width (0: none) */
  trunk: z.number().min(0).max(0.1),
  /** dish: rim width as a share of reach */
  rim: z.number().min(0).max(0.18),
  /** Kept for stored specs; the organic kit raises no module (light modules stay flat and light) */
  lift: unit,
  tone: z.enum(SPEC_TONES),
  wall: z.enum(SPEC_MATERIALS),
});

const zoneSchema = z.object({
  zone: z.enum(SPEC_ZONES),
  t: unit,
  v: z.number().min(0.45).max(1),
});

const shapeSchema = z.object({
  shape: z.enum(SPEC_SHAPES),
  points: z.number().int().min(4).max(12),
  /** Outer radius as a share of reach */
  size: z.number().min(0.06).max(0.6),
  /** Its middle from the subject's middle, as shares of reach */
  offset: z.tuple([
    z.number().min(-0.5).max(0.5),
    z.number().min(-0.5).max(0.5),
  ]),
  /** Accent index drawn on dark modules (bright slot), or -1 for none */
  onDark: z.number().int().min(-1).max(3),
  /** Pale index drawn on light modules (pale slot), or -1 for none */
  onLight: z.number().int().min(-1).max(1),
  /** Kept for stored specs; the organic kit inlays every shape in the subject's top */
  raised: unit,
});

const thingSchema = z.object({
  thing: z.enum(SPEC_THINGS),
  on: z.enum(["dark", "light"]),
  where: z.enum(["inside", "outside", "any"]),
  zone: z.enum(SPEC_ZONES).nullable(),
  /** accent: one module each, within the 5 % budget; counted: part of the picture */
  kind: z.enum(["accent", "counted"]),
  /** accent: how readily a module takes one; counted: how many, as a share of the code's size */
  amount: unit,
  span: z.union([z.literal(1), z.literal(2)]),
  /** counted only: stands this high on a stem, as a share of the code's size (0: none) */
  rise: z.number().min(0).max(0.15),
  /** Index into the palette's accents (on dark) or pale (on light) */
  colour: z.number().int().min(0).max(3),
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
  subject: subjectSchema,
  zones: z.array(zoneSchema).max(SPEC_LIMITS.zones),
  shapes: z.array(shapeSchema).max(SPEC_LIMITS.shapes),
  things: z.array(thingSchema).max(SPEC_LIMITS.things),
  eyePiece: z.enum(SPEC_EYE_PIECES),
  topper: z.enum(SPEC_TOPPERS),
  motif: z.enum(SPEC_MOTIFS),
  ambience: z.enum(SPEC_AMBIENCE),
  palettes: z.array(specPaletteSchema).min(1).max(SPEC_LIMITS.palettes),
  /** Set by the scan check (server, then the page), never by the model: 0 as specified … 3 plainest */
  safety: z.number().int().min(0).max(3),
});

// ── Colour maths (the scene tests' own: sRGB hexcone hue and chroma) ───────

const channels = (hexColour: string): [number, number, number] => {
  const value = Number.parseInt(hexColour.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
};

/** A colour's sRGB chroma, (max − min) / 255: 0 for a grey, 1 for a pure hue. */
export function colourChroma(hexColour: string): number {
  const [r, g, b] = channels(hexColour);
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}

/** A colour's hexcone hue in degrees (0 to 360), as tests/scene measures it; 0 for a grey. */
export function colourHue(hexColour: string): number {
  const [r, g, b] = channels(hexColour);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h =
    max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** The shorter way round the wheel between two hues, in degrees (0 to 180). */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

/**
 * How far a family's hues stray from its first colour's, in degrees: the
 * measure tests/scene/pixel-picture.test.ts holds under 90.
 */
export function familyHueSpread(family: readonly string[]): number {
  const first = colourHue(family[0] as string);
  return Math.max(0, ...family.map((c) => hueDistance(colourHue(c), first)));
}

/** True when some colour of the family reads as grey (no stable hue). */
export function familyHasGrey(family: readonly string[]): boolean {
  return family.some((c) => colourChroma(c) < SPEC_LIMITS.greyChroma);
}

/** A shape's furthest reach from the subject's middle, as a share of reach. */
export function shapeExtent(shape: {
  size: number;
  offset: readonly [number, number];
}): number {
  return Math.hypot(shape.offset[0], shape.offset[1]) + shape.size;
}

/** The shortest accents and pale lists across palettes (indexes must fit every palette). */
export function paletteCounts(palettes: readonly SpecPalette[]): {
  accents: number;
  pale: number;
} {
  return {
    accents: Math.min(...palettes.map((p) => p.accents.length)),
    pale: Math.min(...palettes.map((p) => p.pale.length)),
  };
}

/**
 * The strict spec. On top of the shape: one calm hue family per palette
 * (within 60° of its first colour, no greys), large stars with at least six
 * points, shapes inside the subject, stems and double spans only on counted
 * things, colour indexes that fit every palette, and no shape that draws
 * nothing. ./sanitize.ts makes the model's answer meet all of it.
 */
export const sceneSpecSchema = sceneSpecShape.superRefine((spec, ctx) => {
  spec.palettes.forEach((palette, index) => {
    if (familyHasGrey(palette.family)) {
      ctx.addIssue({
        code: "custom",
        path: ["palettes", index, "family"],
        message: "A family colour is a near-grey: give it a clear tint",
      });
    }
    if (familyHueSpread(palette.family) >= SPEC_LIMITS.familyHueSpread) {
      ctx.addIssue({
        code: "custom",
        path: ["palettes", index, "family"],
        message: `The family's hues spread ${SPEC_LIMITS.familyHueSpread}° or more: keep one hue family`,
      });
    }
  });
  const counts = paletteCounts(spec.palettes);
  spec.shapes.forEach((shape, index) => {
    if (
      shape.shape === "star" &&
      shape.size > SPEC_LIMITS.largeStar &&
      shape.points < SPEC_LIMITS.starMinPoints
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["shapes", index, "points"],
        message: `A star larger than ${SPEC_LIMITS.largeStar} of reach has at least ${SPEC_LIMITS.starMinPoints} points`,
      });
    }
    if (shapeExtent(shape) > 1 + 1e-9) {
      ctx.addIssue({
        code: "custom",
        path: ["shapes", index, "size"],
        message: "The shape leaves the subject (offset + size over 1)",
      });
    }
    if (shape.onDark === -1 && shape.onLight === -1) {
      ctx.addIssue({
        code: "custom",
        path: ["shapes", index],
        message: "The shape draws nothing (onDark and onLight are both -1)",
      });
    }
    if (shape.onDark >= counts.accents) {
      ctx.addIssue({
        code: "custom",
        path: ["shapes", index, "onDark"],
        message: "onDark is past a palette's accents",
      });
    }
    if (shape.onLight >= counts.pale) {
      ctx.addIssue({
        code: "custom",
        path: ["shapes", index, "onLight"],
        message: "onLight is past a palette's pale colours",
      });
    }
  });
  spec.things.forEach((thing, index) => {
    if (thing.kind === "accent" && (thing.rise > 0 || thing.span === 2)) {
      ctx.addIssue({
        code: "custom",
        path: ["things", index],
        message: "Only counted things stand on a stem or span two modules",
      });
    }
    const length = thing.on === "dark" ? counts.accents : counts.pale;
    if (thing.colour >= length) {
      ctx.addIssue({
        code: "custom",
        path: ["things", index, "colour"],
        message: `colour is past a palette's ${thing.on === "dark" ? "accents" : "pale colours"}`,
      });
    }
  });
});

export type SceneSpec = z.infer<typeof sceneSpecShape>;

// ── What the model is given ────────────────────────────────────────────────

// The same keys without `version` and `safety`, numbers without bounds and
// plain arrays for the tuples (structured output reads bounds and tuples
// poorly; the sanitiser clamps and trims), plus the refusal.
const modelPaletteSchema = z.object({
  name: z.string(),
  family: z.array(z.string()),
  accents: z.array(z.string()),
  pale: z.array(z.string()),
  eye: z.string(),
});

export const sceneSpecModelSchema = z.object({
  refused: z.boolean(),
  refusal: z.enum(SPEC_REFUSALS).nullable(),
  name: z.string(),
  line: z.string(),
  subject: z.object({
    form: z.enum(MODEL_FORMS),
    reach: z.number(),
    height: z.number(),
    tiers: z.number(),
    lobes: z.number(),
    trunk: z.number(),
    rim: z.number(),
    lift: z.number(),
    tone: z.enum(SPEC_TONES),
    wall: z.enum(SPEC_MATERIALS),
  }),
  zones: z.array(
    z.object({ zone: z.enum(SPEC_ZONES), t: z.number(), v: z.number() }),
  ),
  shapes: z.array(
    z.object({
      shape: z.enum(SPEC_SHAPES),
      points: z.number(),
      size: z.number(),
      offset: z.array(z.number()),
      onDark: z.number(),
      onLight: z.number(),
      raised: z.number(),
    }),
  ),
  things: z.array(
    z.object({
      thing: z.enum(SPEC_THINGS),
      on: z.enum(["dark", "light"]),
      where: z.enum(["inside", "outside", "any"]),
      zone: z.enum(SPEC_ZONES).nullable(),
      kind: z.enum(["accent", "counted"]),
      amount: z.number(),
      span: z.number(),
      rise: z.number(),
      colour: z.number(),
    }),
  ),
  eyePiece: z.enum(SPEC_EYE_PIECES),
  topper: z.enum(SPEC_TOPPERS),
  motif: z.enum(SPEC_MOTIFS),
  ambience: z.enum(SPEC_AMBIENCE),
  palettes: z.array(modelPaletteSchema),
});

export type SceneSpecModelOutput = z.infer<typeof sceneSpecModelSchema>;

/** A public scene id: 12 base62 characters (share links carry it as ?gen=). */
export const GENERATED_SCENE_ID_PATTERN = /^[0-9A-Za-z]{12}$/;

export function isGeneratedSceneId(value: unknown): value is string {
  return typeof value === "string" && GENERATED_SCENE_ID_PATTERN.test(value);
}
