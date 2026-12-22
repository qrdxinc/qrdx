// The generated scene contract (components/scene/generated/spec.ts) and the
// sanitiser that makes a model's answer into it (sanitize.ts): valid answers
// parse, every number is clamped, unknown words take defaults or are
// dropped, arrays are cut, hex is lower-cased, a family is made one calm
// hue, large stars get six points, labels with digits, links, @ or emoji
// are refused, and an answer that can't be fixed gives null.
import { describe, expect, it } from "vitest";
import {
  calmFamily,
  normaliseHex,
  sanitizeSceneSpec,
  sanitizeSceneSpecDetailed,
} from "@/components/scene/generated/sanitize";
import {
  colourChroma,
  familyHasGrey,
  familyHueSpread,
  isGeneratedSceneId,
  MODEL_FORMS,
  type SceneSpec,
  SPEC_FORMS,
  SPEC_LIMITS,
  sceneSpecModelSchema,
  sceneSpecSchema,
} from "@/components/scene/generated/spec";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";

const [FIR] = SCENE_EXAMPLES;
if (!FIR) throw new Error("no examples");
const base = FIR.answer;

/** The fir example with `patch` over it. */
const answer = (patch: Record<string, unknown>) => ({ ...base, ...patch });
const kept = (raw: unknown): SceneSpec => {
  const spec = sanitizeSceneSpec(raw);
  if (!spec) {
    throw new Error(
      `expected a spec: ${sanitizeSceneSpecDetailed(raw).issues.join("; ")}`,
    );
  }
  return spec;
};

describe("the prompt's examples", () => {
  it.each(SCENE_EXAMPLES.map((example) => [example.description, example]))(
    "%s is a model answer the sanitiser keeps as written",
    (_description, example) => {
      expect(sceneSpecModelSchema.safeParse(example.answer).success).toBe(true);
      const spec = kept(example.answer);
      expect(sceneSpecSchema.safeParse(spec).success).toBe(true);
      expect(spec.name).toBe(example.answer.name);
      expect(spec.line).toBe(example.answer.line);
      expect(spec.version).toBe(1);
      expect(spec.safety).toBe(0);
      // Its families were already calm: nothing was turned.
      expect(spec.palettes.map((p) => p.family)).toEqual(
        example.answer.palettes.map((p) =>
          p.family.map((c) => c.toLowerCase()),
        ),
      );
    },
  );
});

describe("sceneSpecSchema", () => {
  const spec = kept(base);

  it("refuses a grey family, a wide hue spread and a large star with few points", () => {
    const grey = structuredClone(spec);
    grey.palettes[0]!.family = ["#555555", "#777777", "#999999"];
    expect(sceneSpecSchema.safeParse(grey).success).toBe(false);

    const wide = structuredClone(spec);
    wide.palettes[0]!.family = ["#1f6b3a", "#2f8a4a", "#3a4fb0"];
    expect(familyHueSpread(wide.palettes[0]!.family)).toBeGreaterThan(60);
    expect(sceneSpecSchema.safeParse(wide).success).toBe(false);

    const star = structuredClone(spec);
    star.shapes = [
      {
        shape: "star",
        points: 5,
        size: 0.3,
        offset: [0, 0],
        onDark: 0,
        onLight: -1,
        raised: 0,
      },
    ];
    expect(sceneSpecSchema.safeParse(star).success).toBe(false);
    star.shapes[0]!.points = 6;
    expect(sceneSpecSchema.safeParse(star).success).toBe(true);
  });

  it("refuses an accent thing that rises and a colour index past the shortest palette", () => {
    const rising = structuredClone(spec);
    rising.things = [{ ...rising.things[0]!, kind: "accent", rise: 0.1 }];
    expect(sceneSpecSchema.safeParse(rising).success).toBe(false);

    const index = structuredClone(spec);
    index.things = [
      {
        ...index.things[0]!,
        on: "dark",
        colour: spec.palettes[0]!.accents.length,
      },
    ];
    expect(sceneSpecSchema.safeParse(index).success).toBe(false);
  });
});

describe("sanitizeSceneSpec", () => {
  it("clamps every number into its range", () => {
    const spec = kept(
      answer({
        subject: {
          ...base.subject,
          reach: 3,
          height: -1,
          tiers: 40,
          lobes: -3,
          trunk: 9,
          rim: 9,
          lift: 7,
        },
        zones: [{ zone: "edge", t: 4, v: 0.1 }],
        shapes: [
          {
            shape: "disc",
            points: 99,
            size: 5,
            offset: [3, 0],
            onDark: 0,
            onLight: -1,
            raised: 4,
          },
        ],
        things: [{ ...base.things[0], amount: 9, rise: 1, span: 7 }],
      }),
    );
    expect(spec.subject).toMatchObject({
      reach: 0.72,
      height: 0.06,
      tiers: 5,
      lobes: 0,
      trunk: 0.1,
      rim: 0.18,
      lift: 1,
    });
    expect(spec.zones[0]).toEqual({ zone: "edge", t: 1, v: 0.45 });
    const [shape] = spec.shapes;
    expect(shape?.points).toBe(12);
    expect(shape?.offset).toEqual([0.5, 0]);
    // Never past the subject's edge: at most 1 − |offset|.
    expect(shape?.size).toBe(0.5);
    expect(shape?.raised).toBe(1);
    expect(spec.things[0]).toMatchObject({ amount: 1, rise: 0, span: 1 });
  });

  it("gives unknown scalar words their defaults and drops unknown shapes and things", () => {
    const spec = kept(
      answer({
        subject: {
          ...base.subject,
          form: "pyramid",
          tone: "plaid",
          wall: "gold",
        },
        eyePiece: "crown-jewel",
        topper: "trident",
        motif: "zigzag-ish",
        ambience: "thunder",
        zones: [{ zone: "nowhere", t: 0.5, v: 0.8 }],
        shapes: [
          {
            shape: "skull",
            points: 5,
            size: 0.2,
            offset: [0, 0],
            onDark: 0,
            onLight: -1,
            raised: 0,
          },
          {
            shape: "heart",
            points: 5,
            size: 0.2,
            offset: [0, 0],
            onDark: 0,
            onLight: -1,
            raised: 0,
          },
        ],
        things: [
          { ...base.things[0], thing: "dragon" },
          {
            ...base.things[0],
            thing: "ornament",
            where: "everywhere",
            on: "sky",
          },
        ],
      }),
    );
    expect(spec.subject).toMatchObject({
      form: "crown",
      tone: "even",
      wall: "family",
    });
    // The tree's own eye piece
    expect(spec.eyePiece).toBe("topiary");
    expect(spec).toMatchObject({
      topper: "none",
      motif: "dot",
      ambience: "none",
    });
    expect(spec.zones).toEqual([{ zone: "body", t: 0.5, v: 0.8 }]);
    expect(spec.shapes.map((s) => s.shape)).toEqual(["heart"]);
    expect(spec.things).toHaveLength(1);
    expect(spec.things[0]).toMatchObject({
      thing: "ornament",
      where: "any",
      on: "dark",
    });
  });

  it("never makes a dome from the model's answer, and draws every dish as a crust", () => {
    const hill = kept(
      answer({ subject: { ...base.subject, form: "dome", wall: "stone" } }),
    );
    expect(hill.subject.form).toBe("crown");
    expect(MODEL_FORMS).not.toContain("dome");
    for (const wall of ["clay", "stone", "cream", "family"]) {
      const dish = kept(
        answer({ subject: { ...base.subject, form: "dish", wall } }),
      );
      expect(dish.subject.wall, wall).toBe("crust");
    }
    // A stored dome still parses and draws
    expect(SPEC_FORMS).toContain("dome");
  });

  it("cuts arrays to their maximums", () => {
    const palette = base.palettes[0]!;
    const spec = kept(
      answer({
        palettes: [palette, palette, palette, palette, palette],
        zones: Array.from({ length: 9 }, () => ({
          zone: "body",
          t: 0.5,
          v: 0.8,
        })),
        things: Array.from({ length: 9 }, () => base.things[0]),
        shapes: Array.from({ length: 9 }, () => ({
          shape: "disc",
          points: 5,
          size: 0.1,
          offset: [0, 0],
          onDark: 0,
          onLight: -1,
          raised: 0,
        })),
      }),
    );
    expect(spec.palettes).toHaveLength(SPEC_LIMITS.palettes);
    expect(spec.zones).toHaveLength(SPEC_LIMITS.zones);
    expect(spec.things).toHaveLength(SPEC_LIMITS.things);
    expect(spec.shapes).toHaveLength(SPEC_LIMITS.shapes);
  });

  it("lower-cases hex and expands the short form", () => {
    expect(normaliseHex("#ABC")).toBe("#aabbcc");
    expect(normaliseHex("1F6B3A")).toBe("#1f6b3a");
    expect(normaliseHex("#12345")).toBeNull();
    expect(normaliseHex("red")).toBeNull();
    // A colour with its name after it, as the model sometimes writes one
    expect(normaliseHex("#1A3C1A Haut-Brion")).toBe("#1a3c1a");
    expect(normaliseHex("#2d5a27 Forest green")).toBe("#2d5a27");
    expect(normaliseHex("#12345 Forest")).toBeNull();
    expect(normaliseHex("Forest #2d5a27")).toBeNull();
    const palette = base.palettes[0]!;
    const spec = kept(
      answer({
        palettes: [
          {
            ...palette,
            family: palette.family.map((c) => c.toUpperCase()),
            eye: palette.eye.toUpperCase(),
          },
        ],
      }),
    );
    for (const colour of [...spec.palettes[0]!.family, spec.palettes[0]!.eye]) {
      expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("reads the colours the model writes oddly in a palette", () => {
    const palette = base.palettes[0]!;
    const [a, b, c] = palette.family;
    const familyOf = (family: unknown[], eye: unknown = palette.eye) =>
      kept(answer({ palettes: [{ ...palette, family, eye }] })).palettes[0]!;
    // As the tuning runs saw them: a list run into one string, words or an
    // alpha after a colour, colours with words between them
    for (const family of [
      [[a, b, c].join("','")],
      [`${a}Regular `, `${b}Regular `, c],
      [`${a}Code ${b}Code ${c}`],
      [`${a}00`, b, c],
      [`${a} and ${b} and ${c}`],
    ]) {
      expect(familyOf(family).family, String(family)).toEqual(
        calmFamily([a, b, c] as [string, string, string]),
      );
    }
    expect(familyOf([a, b, c], `${palette.eye} Deep`).eye).toBe(palette.eye);
    // Short and bare forms still read as one colour each; words alone don't
    expect(familyOf(["#ABC", "1F6B3A", c]).family).toHaveLength(3);
    const worded = sanitizeSceneSpec(
      answer({ palettes: [{ ...palette, family: ["forest", "moss", c] }] }),
    );
    expect(worded).toBeNull();
  });

  it("tints a near-grey family to one hue, and a pure grey one to slate", () => {
    const fir = base.palettes[0]!;
    const tinted = calmFamily([fir.family[0]!, "#808080", "#c8c8c8"]);
    expect(familyHasGrey(tinted)).toBe(false);
    expect(familyHueSpread(tinted)).toBeLessThan(SPEC_LIMITS.familyHueSpread);
    for (const colour of tinted) {
      expect(colourChroma(colour)).toBeGreaterThanOrEqual(
        SPEC_LIMITS.greyChroma,
      );
    }
    const slate = calmFamily(["#333333", "#777777", "#bbbbbb"]);
    expect(familyHasGrey(slate)).toBe(false);
    expect(familyHueSpread(slate)).toBeLessThan(SPEC_LIMITS.familyHueSpread);

    const spec = kept(
      answer({
        palettes: [{ ...fir, family: ["#333333", "#777777", "#bbbbbb"] }],
      }),
    );
    expect(familyHasGrey(spec.palettes[0]!.family)).toBe(false);
  });

  it("narrows a family whose hues spread past 60°", () => {
    const wide: [string, string, string] = ["#1f6b3a", "#2f8a4a", "#3a4fb0"];
    expect(familyHueSpread(wide)).toBeGreaterThan(60);
    const calm = calmFamily(wide);
    expect(calm[0]).toBe("#1f6b3a");
    expect(familyHueSpread(calm)).toBeLessThan(SPEC_LIMITS.familyHueSpread);
  });

  it("gives a large star six points, and leaves a small one alone", () => {
    const star = (size: number) => ({
      shape: "star",
      points: 4,
      size,
      offset: [0, 0],
      onDark: 0,
      onLight: -1,
      raised: 0,
    });
    const spec = kept(answer({ shapes: [star(0.4), star(0.1)] }));
    expect(spec.shapes.map((s) => s.points)).toEqual([6, 4]);
  });

  it("drops a shape with no colour on either side, and wraps colour indexes", () => {
    const spec = kept(
      answer({
        shapes: [
          {
            shape: "disc",
            points: 5,
            size: 0.2,
            offset: [0, 0],
            onDark: -1,
            onLight: -1,
            raised: 0,
          },
          {
            shape: "ring",
            points: 5,
            size: 0.2,
            offset: [0, 0],
            onDark: 3,
            onLight: 1,
            raised: 0,
          },
        ],
      }),
    );
    expect(spec.shapes).toHaveLength(1);
    const accents = Math.min(...spec.palettes.map((p) => p.accents.length));
    const pale = Math.min(...spec.palettes.map((p) => p.pale.length));
    expect(spec.shapes[0]!.onDark).toBe(3 % accents);
    expect(spec.shapes[0]!.onLight).toBe(1 % pale);
  });

  it.each([
    ["digits in the name", { name: "Fir 2000" }],
    ["a link in the line", { line: "See https://example.org for more trees." }],
    ["an @ in the name", { name: "Fir @home" }],
    ["an emoji in the line", { line: "A happy fir tree 🎄 in the snow." }],
    ["a name too short", { name: "F" }],
    ["a line too short", { line: "Fir." }],
  ])("refuses %s", (_name, patch) => {
    const { spec, issues } = sanitizeSceneSpecDetailed(answer(patch));
    expect(spec).toBeNull();
    expect(issues.length).toBeGreaterThan(0);
  });

  it("collapses spaces and cuts long labels at a word", () => {
    const spec = kept(
      answer({
        name: "  Snowy   Fir  ",
        line: `A calm fir ${"under fresh snow ".repeat(12)}at dusk.`,
      }),
    );
    expect(spec.name).toBe("Snowy Fir");
    expect(spec.line.length).toBeLessThanOrEqual(SPEC_LIMITS.lineMax);
    expect(spec.line).not.toMatch(/\s$/);
  });

  it("keeps labels in any script", () => {
    const spec = kept(
      answer({ name: "बर्फ़ीला देवदार", line: "बर्फ़ से ढका एक शांत देवदार" }),
    );
    expect(spec.name).toBe("बर्फ़ीला देवदार");
    expect(spec.line).toBe("बर्फ़ से ढका एक शांत देवदार");
  });

  it("returns null with issues when nothing can be made of it", () => {
    for (const raw of [null, "a fir", 42, [], { name: "Fir" }]) {
      const { spec, issues } = sanitizeSceneSpecDetailed(raw);
      expect(spec).toBeNull();
      expect(issues.length).toBeGreaterThan(0);
    }
    // Palettes with too few colours are dropped; none left is unfixable.
    const { spec, issues } = sanitizeSceneSpecDetailed(
      answer({
        palettes: [{ ...base.palettes[0], family: ["#1f6b3a", "#2f8a4a"] }],
      }),
    );
    expect(spec).toBeNull();
    expect(issues.join(" ")).toContain("palettes");
  });

  it("is deterministic", () => {
    expect(sanitizeSceneSpec(base)).toEqual(sanitizeSceneSpec(base));
  });
});

describe("isGeneratedSceneId", () => {
  it("accepts 12 base62 characters only", () => {
    expect(isGeneratedSceneId("Abc123XYZ789")).toBe(true);
    expect(isGeneratedSceneId("Abc123XYZ78")).toBe(false);
    expect(isGeneratedSceneId("Abc123XYZ7890")).toBe(false);
    expect(isGeneratedSceneId("Abc123XYZ78-")).toBe(false);
    expect(isGeneratedSceneId("../../etc/pa")).toBe(false);
  });
});
