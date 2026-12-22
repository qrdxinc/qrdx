import {
  colourChroma,
  colourHue,
  HEX_PATTERN,
  LABEL_PATTERN,
  LINE_PATTERN,
  MODEL_FORMS,
  paletteCounts,
  SCENE_SPEC_VERSION,
  type SceneSpec,
  SPEC_AMBIENCE,
  SPEC_EYE_PIECES,
  SPEC_LIMITS,
  SPEC_MATERIALS,
  SPEC_MOTIFS,
  SPEC_SHAPES,
  SPEC_THINGS,
  SPEC_TONES,
  SPEC_TOPPERS,
  SPEC_ZONES,
  type SpecEyePiece,
  type SpecForm,
  type SpecPalette,
  sceneSpecSchema,
} from "./spec";

// The model's answer made into a strict scene spec (./spec.ts), the way the
// theme designer's answer goes through sanitizeDesignStyle: every number is
// clamped into range, a scalar the lists don't know takes its default, a
// shape or thing the lists don't know is dropped (a default would draw
// something nobody asked for), arrays are cut to their maximums, hex is
// lower-cased, and each palette's family is made one calm hue (greys tinted,
// stray hues turned toward the first colour). Labels are never rewritten
// beyond spaces and length: one with digits, a link, @ or an emoji makes the
// whole answer unfixable, and the caller asks the model once more with the
// issues (lib/scenes/generate-model.ts).
//
// Pure: client- and server-safe, no randomness.

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function clamp(
  value: unknown,
  [min, max]: readonly [number, number],
  fallback: number,
  integer = false,
): number {
  const n = typeof value === "number" ? value : Number(value);
  if (typeof value === "boolean" || value === null || !Number.isFinite(n)) {
    return fallback;
  }
  const v = integer ? Math.round(n) : n;
  return Math.min(max, Math.max(min, v));
}

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function known<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  return allowed.includes(value as T) ? (value as T) : null;
}

/**
 * "#ABC", "#AABBCC" or "aabbcc" as "#aabbcc"; null for anything else. A
 * colour followed by its name ("#1a3c1a Forest", which the model sometimes
 * writes in a palette) keeps the colour.
 */
export function normaliseHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let text = value.trim().toLowerCase();
  const named = /^(#?[0-9a-f]{3}(?:[0-9a-f]{3})?)\s+\S/.exec(text);
  if (named) text = named[1] as string;
  if (!text.startsWith("#")) text = `#${text}`;
  if (/^#[0-9a-f]{3}$/.test(text)) {
    text = `#${[...text.slice(1)].map((c) => c + c).join("")}`;
  }
  return HEX_PATTERN.test(text) ? text : null;
}

/** A "#" and the six digits after it, wherever it is in a string. */
const WRITTEN_COLOUR = /#([0-9a-f]{6})/gu;

/**
 * The colours one string of a palette gives. Each "#" and the six digits
 * after it count, as the model doesn't always write a colour alone: it
 * runs a list into one string ("#1d3d12','#2b5a1b'"), puts words after a
 * colour ("#4d1126Regular", "#1a3c1a Forest", "#5a1008Code #7a1d14") or
 * an alpha ("#1e3d1000"). A string without one is a single colour or
 * nothing ("#abc", "aabbcc", "red").
 */
function coloursIn(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const written = [...value.toLowerCase().matchAll(WRITTEN_COLOUR)].map(
    (match) => `#${match[1]}`,
  );
  if (written.length > 0) return written;
  const one = normaliseHex(value);
  return one ? [one] : [];
}

/** A palette list's colours, in order (./coloursIn for each string). */
function colourList(value: unknown): string[] {
  return list(value).flatMap(coloursIn);
}

/** Spaces collapsed, cut at a word to `max`, trailing joiners dropped. */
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

// ── Colours ────────────────────────────────────────────────────────────────

function toHsl(hexColour: string): [number, number, number] {
  const value = Number.parseInt(hexColour.slice(1), 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [colourHue(hexColour), s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x];
  const m = l - c / 2;
  const byte = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v + m)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${byte(r1)}${byte(g1)}${byte(b1)}`;
}

/** The chroma a tinted grey gets: clear of the 0.12 line after rounding. */
const TINT_CHROMA = 0.14;
/** Hue a family takes when even its first colour is a pure grey (a slate). */
const SLATE_HUE = 215;
/** How far from the first colour a narrowed hue may sit (under the 60° rule). */
const NARROW_TO = 50;

/** `hexColour` at `hue` with chroma `chroma`, its lightness kept where it can be. */
function tinted(hexColour: string, hue: number, chroma: number): string {
  const [, , l] = toHsl(hexColour);
  // A chroma of C needs 1 − |2L − 1| ≥ C: nudge near-black and near-white in.
  const lit = Math.min(1 - chroma / 2, Math.max(chroma / 2, l));
  const s = Math.min(1, chroma / (1 - Math.abs(2 * lit - 1)));
  return fromHsl(hue, s, lit);
}

/** `hexColour` turned to `hue`, saturation and lightness kept. */
function turned(hexColour: string, hue: number): string {
  const [, s, l] = toHsl(hexColour);
  return fromHsl(hue, s, l);
}

/**
 * One calm hue family: near-greys take the first colour's hue (a slate when
 * that is grey too), then every colour more than 50° from the first is
 * turned to 50° from it, on its own side.
 */
export function calmFamily(
  family: readonly [string, string, string],
): [string, string, string] {
  const [first] = family;
  const firstHue = colourChroma(first) > 0 ? colourHue(first) : SLATE_HUE;
  const tint = (c: string) =>
    colourChroma(c) < SPEC_LIMITS.greyChroma
      ? tinted(c, firstHue, TINT_CHROMA)
      : c;
  const out = family.map(tint) as [string, string, string];
  const anchor = colourHue(out[0]);
  for (let i = 1; i < out.length; i++) {
    const colour = out[i] as string;
    const delta = ((colourHue(colour) - anchor + 540) % 360) - 180;
    if (Math.abs(delta) > NARROW_TO) {
      out[i] = turned(colour, anchor + Math.sign(delta) * NARROW_TO);
    }
  }
  return out;
}

function sanitizePalette(raw: unknown): SpecPalette | null {
  if (!isObject(raw)) return null;
  const name = fitText(raw.name, SPEC_LIMITS.paletteNameMax);
  if (name.length < 2 || !LABEL_PATTERN.test(name)) return null;
  const family = colourList(raw.family);
  if (family.length < 3) return null;
  const accents = colourList(raw.accents).slice(0, SPEC_LIMITS.accents);
  const pale = colourList(raw.pale).slice(0, SPEC_LIMITS.pale);
  if (accents.length === 0 || pale.length === 0) return null;
  const calm = calmFamily(family.slice(0, 3) as [string, string, string]);
  return {
    name,
    family: calm,
    accents,
    pale,
    // The finder rings default to the family's deepest colour.
    eye: coloursIn(raw.eye)[0] ?? calm[0],
  };
}

// ── The rest of the spec ───────────────────────────────────────────────────

/** The finder-eye piece a form gets when the answer names none the list knows. */
const EYE_FOR_FORM: Record<SpecForm, SpecEyePiece> = {
  cone: "gift",
  tiers: "cupcake",
  dome: "stones",
  crown: "topiary",
  dish: "tea-cup",
  field: "stones",
  cluster: "stones",
};

const L = SPEC_LIMITS;

export type SanitizeResult =
  | { spec: SceneSpec; issues: [] }
  | { spec: null; issues: string[] };

/**
 * The model's answer as a strict spec, with `issues` (paths and messages, for
 * the repair call) when it can't be made one. `refused` and `refusal` are the
 * caller's to read; they are not part of a spec.
 */
export function sanitizeSceneSpecDetailed(raw: unknown): SanitizeResult {
  if (!isObject(raw)) {
    return { spec: null, issues: ["The answer is not a JSON object"] };
  }
  const subjectRaw = isObject(raw.subject) ? raw.subject : {};
  // The forms the model may write; anything else is a tree
  const form = pick(subjectRaw.form, MODEL_FORMS, "crown");

  const palettes = list(raw.palettes)
    .map(sanitizePalette)
    .filter((p): p is SpecPalette => p !== null)
    .slice(0, L.palettes);
  // Indexes must fit every palette; with none there is nothing to fit.
  const counts =
    palettes.length > 0 ? paletteCounts(palettes) : { accents: 1, pale: 1 };

  const shapes = list(raw.shapes)
    .flatMap((item) => {
      if (!isObject(item)) return [];
      const shape = known(item.shape, SPEC_SHAPES);
      if (!shape) return [];
      const offsetRaw = list(item.offset);
      const offset: [number, number] = [
        clamp(offsetRaw[0], L.shapeOffset, 0),
        clamp(offsetRaw[1], L.shapeOffset, 0),
      ];
      let size = clamp(item.size, L.shapeSize, 0.2);
      // Nothing leaves the subject, so nothing nears the finder eyes.
      size = Math.min(size, 1 - Math.hypot(offset[0], offset[1]));
      let points = clamp(item.points, L.shapePoints, 5, true);
      if (shape === "star" && size > L.largeStar) {
        points = Math.max(points, L.starMinPoints);
      }
      const onDarkRaw = clamp(item.onDark, [-1, 3], -1, true);
      const onLightRaw = clamp(item.onLight, [-1, 1], -1, true);
      const onDark = onDarkRaw < 0 ? -1 : onDarkRaw % counts.accents;
      const onLight = onLightRaw < 0 ? -1 : onLightRaw % counts.pale;
      if (onDark === -1 && onLight === -1) return [];
      return [
        {
          shape,
          points,
          size,
          offset,
          onDark,
          onLight,
          raised: clamp(item.raised, [0, 1], 0),
        },
      ];
    })
    .slice(0, L.shapes);

  const things = list(raw.things)
    .flatMap((item) => {
      if (!isObject(item)) return [];
      const thing = known(item.thing, SPEC_THINGS);
      if (!thing) return [];
      const on = pick(item.on, ["dark", "light"] as const, "dark");
      const kind = pick(item.kind, ["accent", "counted"] as const, "accent");
      const counted = kind === "counted";
      const colour =
        clamp(item.colour, [0, 3], 0, true) %
        (on === "dark" ? counts.accents : counts.pale);
      return [
        {
          thing,
          on,
          where: pick(item.where, ["inside", "outside", "any"] as const, "any"),
          zone: known(item.zone, SPEC_ZONES),
          kind,
          amount: clamp(item.amount, [0, 1], 0.3),
          span: (counted && clamp(item.span, [1, 2], 1, true) === 2 ? 2 : 1) as
            | 1
            | 2,
          rise: counted ? clamp(item.rise, L.rise, 0) : 0,
          colour,
        },
      ];
    })
    .slice(0, L.things);

  const zones = list(raw.zones)
    .flatMap((item) =>
      isObject(item)
        ? [
            {
              zone: pick(item.zone, SPEC_ZONES, "body"),
              t: clamp(item.t, [0, 1], 0.5),
              v: clamp(item.v, L.zoneValue, 0.75),
            },
          ]
        : [],
    )
    .slice(0, L.zones);

  const candidate = {
    version: SCENE_SPEC_VERSION,
    name: fitText(raw.name, L.nameMax),
    line: fitText(raw.line, L.lineMax),
    subject: {
      form,
      reach: clamp(subjectRaw.reach, L.reach, 0.6),
      height: clamp(subjectRaw.height, L.height, 0.25),
      tiers: clamp(subjectRaw.tiers, L.tiers, 1, true),
      lobes: clamp(subjectRaw.lobes, L.lobes, 0, true),
      trunk: clamp(subjectRaw.trunk, L.trunk, 0),
      rim: clamp(subjectRaw.rim, L.rim, 0),
      lift: clamp(subjectRaw.lift, [0, 1], 0.3),
      tone: pick(subjectRaw.tone, SPEC_TONES, "even"),
      // A dish is drawn as a crust only (plates and bowls are not there yet)
      wall:
        form === "dish"
          ? "crust"
          : pick(subjectRaw.wall, SPEC_MATERIALS, "family"),
    },
    zones,
    shapes,
    things,
    eyePiece: pick(raw.eyePiece, SPEC_EYE_PIECES, EYE_FOR_FORM[form]),
    topper: pick(raw.topper, SPEC_TOPPERS, "none"),
    motif: pick(raw.motif, SPEC_MOTIFS, "dot"),
    ambience: pick(raw.ambience, SPEC_AMBIENCE, "none"),
    palettes,
    safety: 0,
  };

  const issues: string[] = [];
  if (!LABEL_PATTERN.test(candidate.name) || candidate.name.length < 2) {
    issues.push(
      "name: 2 to 40 letters, spaces and light punctuation only (no digits, links, @ or emoji)",
    );
  }
  if (!LINE_PATTERN.test(candidate.line) || candidate.line.length < L.lineMin) {
    issues.push(
      "line: one plain sentence of 8 to 140 characters (no digits, links, @ or emoji)",
    );
  }
  if (palettes.length === 0) {
    issues.push(
      "palettes: at least one palette with a name of letters only, three family colours, one to four accents and one or two pale colours, all #rrggbb",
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
export function sanitizeSceneSpec(raw: unknown): SceneSpec | null {
  return sanitizeSceneSpecDetailed(raw).spec;
}
