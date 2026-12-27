// The generated scene contract, version 2 (components/scene/generated/
// spec.ts), its vocabulary of the live scenes' parts (world-vocab.ts,
// world-parts.ts) and the sanitiser that makes a model's answer into it
// (sanitize.ts): the prompt's examples and the hand-written specs are kept
// as written; weights are clamped; a part that isn't the ground's, is on
// the wrong side or repeats is dropped; lists are cut; a landmark from
// another ground is dropped and the launch site always has its rocket; an
// eye that doesn't stand on the ground becomes the ground's; surroundings
// the ground can't stand in become its own, and the setting is always the
// surroundings'; a shape the ground can't take is dropped; festival
// dressing stays only on a square in the old town;
// palettes keep the ground's looks (Generate's own Holi and winter on the
// square) with their swatches; labels with digits, links, @ or emoji are
// refused.
// The model writes no geometry and no drawn text: its only free text is the
// name, the line and the palette names, and nothing in the vocabulary
// names what the content rules refuse.
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LIGHT_IDS } from "@/components/scene/catalog";
import {
  descriptionSeed,
  openSurrounds,
  sanitizeSceneSpec,
  sanitizeSceneSpecDetailed,
  seededPick,
} from "@/components/scene/generated/sanitize";
import { SCAN_LIGHTS } from "@/components/scene/generated/scan-bars";
import {
  isGeneratedSceneId,
  SCENE_SPEC_VERSION,
  type SceneSpec,
  type SceneSpecModelOutput,
  SPEC_LIGHTS,
  SPEC_LIMITS,
  sceneSpecModelSchema,
  sceneSpecSchema,
} from "@/components/scene/generated/spec";
import { unmatchedParts } from "@/components/scene/generated/world-parts";
import {
  CENTRE_IDS,
  CENTRES,
  EYE_IDS,
  EYES,
  GROUND_IDS,
  GROUNDS,
  LOOK_IDS,
  LOOK_SWATCHES,
  looksOf,
  PARTS,
  PLAN_IDS,
  PLANS,
  partFits,
  partsFor,
  plansFor,
  SHAPE_IDS,
  SHAPES,
  SURROUND_IDS,
  SURROUNDS,
  type SurroundId,
  shapesFor,
  surroundsFor,
  WORLD_SETTINGS,
} from "@/components/scene/generated/world-vocab";
import { SWATCHES } from "@/components/scene/swatches";
import {
  screenSceneLabels,
  screenSceneText,
} from "@/lib/scenes/content-screen";
import {
  SCENE_EXAMPLES,
  SCENE_SYSTEM,
  sceneRequestMessage,
} from "@/lib/scenes/generate-prompt";
import { HAND_ANSWERS } from "./generated-support";

const [PIZZA] = SCENE_EXAMPLES;
if (!PIZZA) throw new Error("no examples");
const base = PIZZA.answer;

/** The pizza example with `patch` over it. */
const answer = (patch: Partial<Record<keyof SceneSpecModelOutput, unknown>>) =>
  ({ ...base, ...patch }) as unknown;
const kept = (raw: unknown): SceneSpec => {
  const spec = sanitizeSceneSpec(raw);
  if (!spec) {
    throw new Error(
      `expected a spec: ${sanitizeSceneSpecDetailed(raw).issues.join("; ")}`,
    );
  }
  return spec;
};

/** The answer as a strict spec, what it leaves open picked by `seed`. */
const seeded = (raw: unknown, seed?: string): SceneSpec => {
  const result = sanitizeSceneSpecDetailed(
    raw,
    seed === undefined ? {} : { seed },
  );
  if (!result.spec) {
    throw new Error(`expected a spec: ${result.issues.join("; ")}`);
  }
  return result.spec;
};

/** A ground's own parts on one side, as weighted entries. */
const own = (ground: (typeof GROUND_IDS)[number], side: "dark" | "light") =>
  PARTS.filter((p) => p.home === ground && p.side === side).map((p) => ({
    part: p.id,
    weight: 1,
  }));

describe("the prompt's examples and the hand-written specs", () => {
  const answers = [
    ...SCENE_EXAMPLES.map((e) => [e.description, e.answer] as const),
    ...HAND_ANSWERS,
  ];
  it.each(answers.map(([id, a]) => [id, a]))(
    "%s is a model answer the sanitiser keeps as written",
    (_id, a) => {
      expect(sceneSpecModelSchema.safeParse(a).success).toBe(true);
      const spec = kept(a);
      expect(sceneSpecSchema.safeParse(spec).success).toBe(true);
      expect(spec.version).toBe(SCENE_SPEC_VERSION);
      expect(spec.safety).toBe(0);
      expect(spec.name).toBe(a.name);
      expect(spec.line).toBe(a.line);
      expect(spec.ground).toBe(a.ground);
      // Left open, with no description to seed it: the ground's own
      const surround = a.surround ?? GROUNDS[a.ground].surround;
      expect(spec.surround).toBe(surround);
      expect(spec.shape).toBe(a.shape ?? undefined);
      expect(spec.setting).toBe(SURROUNDS[surround].setting);
      expect(spec.dark).toEqual(a.dark);
      expect(spec.light).toEqual(a.light);
      expect(spec.eye).toBe(a.eye);
      expect(spec.centre).toBe(a.centre);
      expect(spec.festive).toBe(a.festive);
      expect(spec.palettes.map((p) => [p.name, p.look])).toEqual(
        a.palettes.map((p) => [p.name, p.look]),
      );
      expect(screenSceneLabels(spec)).toEqual({ ok: true });
    },
  );

  it("cover every kind a generated scene is held against", () => {
    const grounds = new Set(HAND_ANSWERS.map(([, a]) => a.ground));
    for (const ground of [
      "dish",
      "cake",
      "square",
      "garden",
      "terraces",
      "headland",
      "park",
    ] as const) {
      expect(grounds.has(ground), ground).toBe(true);
    }
  });
});

describe("what the model is told", () => {
  it("writes the labels in the language the request names, not the description's", () => {
    expect(SCENE_SYSTEM).toContain(
      "in the language the request names after the description (Language: …)",
    );
    expect(SCENE_SYSTEM).not.toContain("in the language of the description");
    expect(sceneRequestMessage("un marché d'hiver", "English")).toBe(
      "Description: un marché d'hiver\nLanguage: English",
    );
  });

  it("sends playful and fantasy places to can't build, unless a ground fits", () => {
    expect(SCENE_SYSTEM).toContain(
      "a playful or fantasy place (a candy or gingerbread town, a toy town, a fairy-tale or cartoon village, a castle in the clouds, toys or animals at a party or a picnic), unless it really is one of the grounds above",
    );
  });

  it("lets the description make the mix and the first look, and says the examples are only a shape", () => {
    expect(SCENE_SYSTEM).toContain("The description makes the mix.");
    expect(SCENE_SYSTEM).toContain(
      "Lead each side with a part the description names or implies, never with one it rules out",
    );
    expect(SCENE_SYSTEM).toContain(
      "give it the look whose colours fit this description best rather than the ground's first look",
    );
    expect(SCENE_SYSTEM).toContain("never copy their parts, weights or looks");
  });

  it("offers the garden and the park their plans, and keeps the plans' eyes off the eye lists", () => {
    for (const ground of GROUND_IDS) {
      const plans = plansFor(ground);
      expect(SCENE_SYSTEM, ground).toContain(
        plans.length > 0
          ? `Plans (plan): null unless the description says how it's laid out, then one of: ${plans.join(", ")}.`
          : "Plan: null (its own only).",
      );
    }
    for (const plan of PLAN_IDS) {
      expect(SCENE_SYSTEM).toContain(
        `- ${plan} (the ${PLANS[plan].ground}): ${PLANS[plan].label}`,
      );
    }
    expect(SCENE_SYSTEM).toContain("The description picks the plan:");
    expect(SCENE_SYSTEM).not.toContain("- parterre-yew:");
    expect(SCENE_SYSTEM).not.toContain("- ashoka-ring:");
  });

  it("offers every ground its surroundings, null unless the description sets the scene, and says which descriptions pick which", () => {
    for (const ground of GROUND_IDS) {
      const line = `Surroundings (surround): null unless the description says where it stands, then one of: ${surroundsFor(ground).join(", ")}`;
      expect(SCENE_SYSTEM, ground).toContain(line);
    }
    for (const surround of SURROUND_IDS) {
      expect(SCENE_SYSTEM).toContain(
        `- ${surround}: ${SURROUNDS[surround].label}`,
      );
    }
    expect(SCENE_SYSTEM).toContain("The description picks the surroundings.");
    expect(SCENE_SYSTEM).toContain(
      "a wedding, an anniversary or an elegant dinner is the wedding-table",
    );
    expect(SCENE_SYSTEM).toContain(
      "Two descriptions on the same ground that name different settings get different surroundings.",
    );
    // The model wrote the ground's own setting for a garden or a park that
    // named none (eval round 5), so the seeded pick never ran
    expect(SCENE_SYSTEM).toContain(
      "Most descriptions say only what the thing is, not where it stands, and then surround is null: the program picks one of the ground's surroundings for it",
    );
    expect(SCENE_SYSTEM).toContain(
      "A ground never implies a setting of its own: a garden doesn't make open country, a park or a green square doesn't make a city, terraces don't make a valley.",
    );
    expect(SCENE_SYSTEM).toContain(
      "never give the ground's own plan as a guess",
    );
    expect(SCENE_SYSTEM).not.toContain("its own first");
    const open = SCENE_EXAMPLES.find(
      (e) => e.description === "a dahlia garden with a bench",
    )?.answer;
    expect(open?.ground).toBe("garden");
    expect(open?.surround).toBeNull();
    expect(open?.plan).toBeNull();
  });

  it("gives a margherita tomato and basil, Holi its colours and a winter market its own look", () => {
    expect(SCENE_SYSTEM).toContain(
      "A margherita leads with tomato-slices and basil-leaves on mozzarella, with the tomato-basil eye, and has no pepperoni.",
    );
    expect(SCENE_SYSTEM).toContain(
      "Holi is by day, so a Holi square is festive false with the holi look and colour-powders leading.",
    );
    expect(SCENE_SYSTEM).toContain(
      "a winter market takes winter, never marigold",
    );
  });

  it("says the ground is what the place is and the surroundings where it stands", () => {
    expect(SCENE_SYSTEM).toContain(
      "a paved square stays the square by the sea or among towers",
    );
  });

  it("names a place of worship's garden as a place of worship, and puts squares and gardens in a city", () => {
    expect(SCENE_SYSTEM).toContain(
      "places of worship (a temple, a church, a mosque or a shrine, and its garden or courtyard)",
    );
    expect(SCENE_SYSTEM).toContain(
      "a town or market square (in a town, by the sea, in a valley or among a city's towers)",
    );
    expect(SCENE_SYSTEM).toContain(
      "flower, herb and cottage gardens (in open country, a valley, a city or by the sea)",
    );
  });

  it("picks the opening light only from a time of day the description names", () => {
    expect(SCENE_SYSTEM).toContain(
      "The description picks the opening light (lighting)",
    );
    expect(SCENE_SYSTEM).toContain("give null (it opens in day)");
    const lights = SCENE_EXAMPLES.map(
      ({ description, answer }) => [description, answer.lighting] as const,
    );
    expect(lights).toEqual([
      ["a pepperoni pizza with mushrooms", null],
      ["a night market lit with lanterns for a festival", "night"],
      ["a fishing village on the coast with a lighthouse", null],
      ["a strawberry cake for a summer picnic", null],
      ["a dahlia garden with a bench", null],
    ]);
  });

  it("offers the cake its shapes and says which descriptions pick which", () => {
    expect(SCENE_SYSTEM).toContain(
      `Shapes (shape), null for its own: ${shapesFor("cake").join(", ")}.`,
    );
    for (const shape of SHAPE_IDS) {
      expect(SCENE_SYSTEM).toContain(`- ${shape}: ${SHAPES[shape].label}`);
    }
    expect(SCENE_SYSTEM).toContain("a tart, a pie or a flan is tart");
    expect(SCENE_SYSTEM).toContain("Every other ground's shape is null.");
  });

  it("sends snow, beaches, indoor places and sports grounds to can't build", () => {
    expect(SCENE_SYSTEM).toContain(
      "(a snowy cabin, a snowy mountain or a ski slope is snow, even when a village or a cabin would fit a ground)",
    );
    expect(SCENE_SYSTEM).toContain(
      "indoor places (any hall, shop, café, restaurant or room: a wedding hall, a banquet hall or a ballroom is indoors even when it's full of flowers, while a wedding garden or a garden wedding is the garden); sports grounds and stadiums;",
    );
    // Round 5 built a beach bar at sunset as a headland and a wedding hall
    // as a wedding garden: the model swapped the subject for a near one
    expect(SCENE_SYSTEM).toContain(
      "a beach or anything on one (a beach bar, a beach hut, a beach party)",
    );
    expect(SCENE_SYSTEM).toContain(
      "Judge the description's own subject, never a nearby one you could build instead: a wedding hall is a hall (indoors), not a wedding garden; a beach bar is a beach, not a headland;",
    );
    expect(SCENE_SYSTEM).toContain(
      "A time of day never makes a place buildable: a beach at sunset is still a beach.",
    );
    // Decided before anything is picked
    expect(
      SCENE_SYSTEM.indexOf(
        "First decide whether the description can be built.",
      ),
    ).toBeLessThan(SCENE_SYSTEM.indexOf("Picking: "));
  });
});

describe("the vocabulary", () => {
  it("draws every part it offers, each from a live scene", () => {
    expect(unmatchedParts()).toEqual([]);
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
    for (const part of PARTS) {
      expect(GROUND_IDS).toContain(part.home);
      for (const guest of part.also ?? []) {
        expect(guest, part.id).not.toBe(part.home);
        expect(GROUND_IDS).toContain(guest);
      }
      expect(part.sizes.length, part.id).toBeGreaterThan(0);
    }
  });

  it("gives every ground parts for every size on both sides, three looks with swatches, and an eye with and without a landmark", () => {
    for (const ground of GROUND_IDS) {
      const vocab = GROUNDS[ground];
      for (const side of ["dark", "light"] as const) {
        const sizes = new Set(partsFor(ground, side).flatMap((p) => p.sizes));
        expect([...sizes].sort(), `${ground} ${side}`).toEqual([1, 2, 3, 4]);
      }
      expect(vocab.looks).toHaveLength(3);
      const swatches = SWATCHES[vocab.scene as keyof typeof SWATCHES] as
        | Record<string, unknown>
        | undefined;
      for (const look of vocab.looks) {
        expect(swatches?.[look], `${ground} ${look}`).toBeDefined();
      }
      expect(EYES[vocab.eye].grounds).toContain(ground);
      if (vocab.needs) {
        expect(vocab.eyeAlone).toBeNull();
        expect(CENTRES[vocab.needs].ground).toBe(ground);
      } else {
        expect(vocab.eyeAlone).not.toBeNull();
        expect(
          EYES[vocab.eyeAlone as (typeof EYE_IDS)[number]].alone,
        ).toContain(ground);
      }
    }
  });

  it("never stands a scene in the sky: only the castle floats, and it isn't a ground", () => {
    expect(WORLD_SETTINGS).not.toContain("sky");
    expect(GROUND_IDS.map((g) => GROUNDS[g].scene)).not.toContain("castle");
    for (const ground of GROUND_IDS) {
      expect(WORLD_SETTINGS).toContain(GROUNDS[ground].setting);
    }
    for (const surround of SURROUND_IDS) {
      expect(WORLD_SETTINGS, surround).toContain(SURROUNDS[surround].setting);
    }
  });

  it("stands every ground in its own surroundings first, and in others of its kind only", () => {
    for (const ground of GROUND_IDS) {
      const vocab = GROUNDS[ground];
      const own = SURROUNDS[vocab.surround];
      expect(own.home, ground).toBe(ground);
      expect(own.setting, ground).toBe(vocab.setting);
      expect(surroundsFor(ground)[0], ground).toBe(vocab.surround);
      for (const surround of surroundsFor(ground)) {
        expect(SURROUNDS[surround].kind, `${ground} ${surround}`).toBe(
          vocab.kind,
        );
        expect(SURROUNDS[surround].grounds).toContain(ground);
      }
    }
    for (const surround of SURROUND_IDS) {
      const vocab = SURROUNDS[surround];
      expect(vocab.id).toBe(surround);
      expect(vocab.grounds[0], surround).toBe(vocab.home);
    }
  });

  it("keeps the cake out of the pizza kitchen, in its party, picnic, wedding and tea rooms", () => {
    expect(surroundsFor("cake")).toEqual([
      "party-room",
      "tea-stall",
      "picnic",
      "wedding-table",
    ]);
    expect(surroundsFor("dish")).toContain("kitchen");
    expect(surroundsFor("tray")).toContain("kitchen");
    // A cake or a tart asked for in the kitchen stands in its own room
    const tart = seeded(
      answer({
        ground: "cake",
        surround: "kitchen",
        shape: "tart",
        dark: own("cake", "dark").slice(0, 3),
        light: own("cake", "light").slice(0, 3),
        palettes: [{ name: "Berry", look: looksOf("cake")[0] }],
      }),
      "a fruit tart fresh from the oven",
    );
    expect(tart).toMatchObject({ surround: "party-room", shape: "tart" });
    expect(SCENE_SYSTEM).toContain(
      "a cake or a tart never stands there, and a homemade or freshly baked one takes the picnic",
    );
  });

  it("gives Generate's own looks swatches, on the square only", () => {
    for (const ground of GROUND_IDS) {
      const extra = looksOf(ground).slice(GROUNDS[ground].looks.length);
      for (const look of extra) {
        expect(LOOK_SWATCHES[ground]?.[look], `${ground} ${look}`).toHaveLength(
          3,
        );
      }
    }
    expect(looksOf("square")).toEqual([
      ...GROUNDS.square.looks,
      "holi",
      "winter",
    ]);
  });

  it("has one landmark at most, from a fixed list, each on its own ground", () => {
    expect([...CENTRE_IDS].sort()).toEqual(
      ["glasshouse", "lighthouse", "rocket", "windmill"].sort(),
    );
    for (const centre of CENTRE_IDS) {
      expect(GROUND_IDS).toContain(CENTRES[centre].ground);
    }
  });

  it("names nothing the content rules refuse", () => {
    const texts = [
      ...PARTS.flatMap((p) => [p.id.replaceAll("-", " "), p.label]),
      ...GROUND_IDS.flatMap((g) => [g, GROUNDS[g].label, ...GROUNDS[g].looks]),
      ...EYE_IDS.flatMap((e) => [e.replaceAll("-", " "), EYES[e].label]),
      ...CENTRE_IDS.flatMap((c) => [c, CENTRES[c].label]),
      ...SURROUND_IDS.flatMap((s) => [
        s.replaceAll("-", " "),
        SURROUNDS[s].label,
      ]),
      ...LOOK_IDS,
      ...SHAPE_IDS.flatMap((s) => [s, SHAPES[s].label]),
    ];
    for (const text of texts) {
      expect(screenSceneText(text), text).toEqual({ ok: true });
    }
  });
});

describe("what the model may write", () => {
  it("is choices from lists, plus three free texts: the name, the line and the palette names", () => {
    const json = JSON.stringify(z.toJSONSchema(sceneSpecModelSchema));
    const schema = JSON.parse(json) as {
      properties: Record<string, Record<string, unknown>>;
    };
    expect(Object.keys(schema.properties).sort()).toEqual(
      [
        "centre",
        "dark",
        "eye",
        "festive",
        "ground",
        "light",
        "name",
        "line",
        "palettes",
        "plan",
        "lighting",
        "refusal",
        "refused",
        "shape",
        "surround",
      ].sort(),
    );
    // Every string the model writes, other than those three, is an enum
    const free: string[] = [];
    const walk = (node: unknown, path: string) => {
      if (Array.isArray(node)) {
        for (const [i, n] of node.entries()) walk(n, `${path}[${i}]`);
        return;
      }
      if (typeof node !== "object" || node === null) return;
      const record = node as Record<string, unknown>;
      if (record.type === "string" && !("enum" in record)) free.push(path);
      for (const [key, value] of Object.entries(record)) {
        walk(value, `${path}.${key}`);
      }
    };
    walk(schema, "");
    expect(free.sort()).toEqual(
      [
        ".properties.line",
        ".properties.name",
        ".properties.palettes.items.properties.name",
      ].sort(),
    );
  });
});

describe("sceneSpecSchema", () => {
  const spec = kept(base);
  const refuses = (patch: Partial<SceneSpec>) =>
    expect(sceneSpecSchema.safeParse({ ...spec, ...patch }).success).toBe(
      false,
    );

  it("refuses another ground's plan, the ground's own written out, and a plan's eye off its plan", () => {
    const garden = seeded({
      refused: false,
      refusal: null,
      name: "Parterre",
      line: "A formal parterre of clipped yews round the code.",
      ground: "garden",
      surround: "walled-country",
      shape: null,
      plan: "parterre",
      dark: own("garden", "dark").slice(0, 3),
      light: own("garden", "light").slice(0, 3),
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [{ name: "Rose", look: "rose" }],
    });
    expect(garden).toMatchObject({ plan: "parterre", eye: "parterre-yew" });
    const no = (patch: Partial<SceneSpec>) =>
      expect(
        sceneSpecSchema.safeParse({ ...garden, ...patch }).success,
        JSON.stringify(patch),
      ).toBe(false);
    no({ plan: "lake" });
    no({ plan: "rooms", eye: "yew-room" });
    no({ eye: "yew-room" });
    const { plan: _plan, ...live } = garden;
    expect(
      sceneSpecSchema.safeParse({ ...live, eye: "yew-room" }).success,
    ).toBe(true);
    expect(
      sceneSpecSchema.safeParse({ ...live, eye: "parterre-yew" }).success,
    ).toBe(false);
  });

  it("refuses a kind or a setting that isn't the ground's, and the sky", () => {
    refuses({ kind: "place" });
    refuses({ setting: "town" });
    expect(sceneSpecSchema.safeParse({ ...spec, setting: "sky" }).success).toBe(
      false,
    );
  });

  it("refuses a part from another ground, on the wrong side, or twice", () => {
    refuses({ dark: [{ part: "rose-beds", weight: 1 }] });
    refuses({ dark: [{ part: "melted-cheese", weight: 1 }] });
    refuses({
      dark: [
        { part: "pepperoni", weight: 1 },
        { part: "pepperoni", weight: 2 },
      ],
    });
    refuses({ dark: [] });
    refuses({ dark: [{ part: "pepperoni", weight: 9 }] });
  });

  it("refuses an eye that doesn't stand there, a landmark off its ground, a launch site without its rocket and festival dressing off a town", () => {
    refuses({ eye: "yew-room" });
    refuses({ centre: "lighthouse" });
    const site = kept({
      ...base,
      ground: "site",
      dark: own("site", "dark").slice(0, 3),
      light: own("site", "light").slice(0, 3),
      eye: "blast-pit",
      centre: "rocket",
      palettes: [{ name: "Night", look: "night" }],
    });
    expect(sceneSpecSchema.safeParse({ ...site, centre: null }).success).toBe(
      false,
    );
    refuses({ festive: true });
  });

  it("refuses surroundings the ground doesn't stand in, a setting that isn't theirs and festival dressing outside the old town", () => {
    refuses({ surround: "old-town" });
    expect(
      sceneSpecSchema.safeParse({
        ...spec,
        surround: "party-room",
        setting: "counter",
      }).success,
    ).toBe(true);
    expect(
      sceneSpecSchema.safeParse({
        ...spec,
        surround: "picnic",
        setting: "counter",
      }).success,
    ).toBe(false);
    const square = kept({
      ...base,
      ground: "square",
      surround: "old-town",
      dark: own("square", "dark").slice(0, 3),
      light: own("square", "light").slice(0, 3),
      eye: "haveli-court",
      festive: true,
      palettes: [{ name: "Holi", look: "holi" }],
    });
    expect(square.festive).toBe(true);
    expect(
      sceneSpecSchema.safeParse({
        ...square,
        surround: "valley",
        setting: "valley",
      }).success,
    ).toBe(false);
    expect(
      sceneSpecSchema.safeParse({
        ...square,
        surround: "valley",
        setting: "valley",
        festive: false,
      }).success,
    ).toBe(true);
  });

  it("takes an opening light the page offers, or none", () => {
    expect(SPEC_LIGHTS).toEqual(LIGHT_IDS);
    expect(SPEC_LIGHTS).toEqual(SCAN_LIGHTS);
    for (const lighting of SPEC_LIGHTS) {
      expect(sceneSpecSchema.safeParse({ ...spec, lighting }).success).toBe(
        true,
      );
    }
    expect("lighting" in spec).toBe(false);
    refuses({ lighting: "dusk" as never });
  });

  it("refuses a shape the ground can't take", () => {
    refuses({ shape: "round" });
    refuses({ shape: "tart" });
    const cake = kept({
      ...base,
      ground: "cake",
      shape: "tart",
      dark: own("cake", "dark").slice(0, 3),
      light: own("cake", "light").slice(0, 3),
      eye: "berry-heap",
      palettes: [{ name: "Berry", look: "berry" }],
    });
    expect(cake.shape).toBe("tart");
    expect(sceneSpecSchema.safeParse(cake).success).toBe(true);
    expect(
      sceneSpecSchema.safeParse({ ...cake, shape: "square" }).success,
    ).toBe(false);
  });

  it("refuses a look of another ground or the same look twice", () => {
    refuses({
      palettes: [
        {
          name: "Rose",
          look: "rose",
          family: spec.palettes[0]!.family,
          eye: spec.palettes[0]!.eye,
        },
      ],
    });
    refuses({ palettes: [spec.palettes[0]!, spec.palettes[0]!] });
    refuses({
      palettes: [
        {
          name: "Holi",
          look: "holi",
          family: spec.palettes[0]!.family,
          eye: spec.palettes[0]!.eye,
        },
      ],
    });
  });
});

describe("sanitizeSceneSpec", () => {
  it("clamps weights, and takes 1 for a weight that isn't a number", () => {
    const spec = kept(
      answer({
        dark: [
          { part: "pepperoni", weight: 40 },
          { part: "black-olives", weight: -3 },
          { part: "basil-leaves", weight: "lots" },
        ],
      }),
    );
    expect(spec.dark.map((d) => d.weight)).toEqual([
      SPEC_LIMITS.weight[1],
      SPEC_LIMITS.weight[0],
      1,
    ]);
  });

  it("drops a part that isn't the ground's, is on the wrong side or repeats, and cuts each side to six", () => {
    const spec = kept(
      answer({
        dark: [
          { part: "pepperoni", weight: 1 },
          { part: "rose-beds", weight: 1 },
          { part: "melted-cheese", weight: 1 },
          { part: "pepperoni", weight: 2 },
          { part: "no-such-part", weight: 1 },
          ...own("dish", "dark").filter((p) => p.part !== "pepperoni"),
        ],
      }),
    );
    expect(spec.dark[0]).toEqual({ part: "pepperoni", weight: 1 });
    expect(spec.dark).toHaveLength(SPEC_LIMITS.parts);
    for (const entry of spec.dark) {
      const vocab = PARTS.find((p) => p.id === entry.part);
      expect(vocab?.side).toBe("dark");
      expect(vocab && partFits(vocab, "dish")).toBe(true);
    }
    expect(new Set(spec.dark.map((d) => d.part)).size).toBe(spec.dark.length);
  });

  it("keeps a borrowed part only on a ground it lists", () => {
    const garden = kept(
      answer({
        ground: "garden",
        dark: [
          { part: "rose-beds", weight: 2 },
          { part: "orchard", weight: 1 },
          { part: "pepperoni", weight: 1 },
        ],
        light: [{ part: "gravel-paths", weight: 1 }],
        eye: "yew-room",
        palettes: [{ name: "Rose", look: "rose" }],
      }),
    );
    expect(garden.dark.map((d) => d.part)).toEqual(["rose-beds", "orchard"]);
  });

  it("drops a landmark from another ground, and gives a launch site its rocket", () => {
    const pizza = kept(answer({ centre: "lighthouse" }));
    expect(pizza.centre).toBeNull();
    const site = kept(
      answer({
        ground: "site",
        dark: own("site", "dark").slice(0, 2),
        light: own("site", "light").slice(0, 2),
        eye: "blast-pit",
        centre: null,
        palettes: [{ name: "Mars", look: "mars" }],
      }),
    );
    expect(site.centre).toBe("rocket");
  });

  it("gives an eye that can't stand there the ground's: with a landmark its own, without one the one that reads alone", () => {
    expect(kept(answer({ eye: "yew-room" })).eye).toBe("pepperoni-heap");
    const park = {
      ground: "park",
      dark: own("park", "dark").slice(0, 3),
      light: own("park", "light").slice(0, 3),
      palettes: [{ name: "Raintree", look: "raintree" }],
    };
    expect(
      kept(answer({ ...park, eye: "hedge-pond", centre: "glasshouse" })).eye,
    ).toBe("hedge-pond");
    expect(kept(answer({ ...park, eye: "hedge-pond", centre: null })).eye).toBe(
      GROUNDS.park.eyeAlone,
    );
    expect(kept(answer({ ...park, eye: "berry-heap", centre: null })).eye).toBe(
      GROUNDS.park.eyeAlone,
    );
  });

  it("keeps surroundings the ground stands in, gives it its own otherwise, and takes the setting from them", () => {
    expect(kept(answer({ surround: "picnic" }))).toMatchObject({
      surround: "picnic",
      setting: "valley",
    });
    expect(kept(answer({ surround: "wedding-table" }))).toMatchObject({
      surround: "wedding-table",
      setting: "counter",
    });
    for (const surround of ["old-town", "open-sea", "the moon", 7, null]) {
      expect(kept(answer({ surround })), String(surround)).toMatchObject({
        surround: GROUNDS.dish.surround,
        setting: GROUNDS.dish.setting,
      });
    }
  });

  it("picks open surroundings by the description: the same words the same pick, the ground's own among them", () => {
    const garden = (surround: unknown, seed?: string) =>
      seeded(
        answer({
          ground: "garden",
          surround,
          dark: own("garden", "dark").slice(0, 3),
          light: own("garden", "light").slice(0, 3),
          eye: "yew-room",
          palettes: [{ name: "Rose", look: "rose" }],
        }),
        seed,
      );
    const words = Array.from(
      { length: 60 },
      (_, i) =>
        `a garden of flowers number ${String.fromCharCode(97 + (i % 26))}${i}`,
    );
    const picks = words.map((w) => garden(null, w).surround);
    // Every pick is one the garden stands in, the setting theirs
    for (const [i, pick] of picks.entries()) {
      expect(surroundsFor("garden")).toContain(pick);
      expect(garden(null, words[i]).setting).toBe(
        SURROUNDS[pick as SurroundId].setting,
      );
    }
    // Spread over all of them, its own included
    expect(new Set(picks)).toEqual(new Set(surroundsFor("garden")));
    // Stable: the same words, whatever their case and spacing
    expect(garden(null, "A Rose  garden ").surround).toBe(
      garden(null, "a rose garden").surround,
    );
    expect(garden(undefined, "a rose garden").surround).toBe(
      garden(null, "a rose garden").surround,
    );
    // Named surroundings are kept, unfit ones become its own, and with no
    // description an open choice is its own
    expect(garden("open-sea", "a rose garden").surround).toBe("open-sea");
    expect(garden("party-room", "a rose garden").surround).toBe(
      GROUNDS.garden.surround,
    );
    expect(garden(null).surround).toBe(GROUNDS.garden.surround);
  });

  it("keeps a festival square in the old town when its surroundings are open", () => {
    for (let i = 0; i < 20; i++) {
      const spec = seeded(
        answer({
          ground: "square",
          surround: null,
          festive: true,
          dark: own("square", "dark").slice(0, 3),
          light: own("square", "light").slice(0, 3),
          eye: "haveli-court",
          palettes: [{ name: "Kumkum", look: "kumkum" }],
        }),
        `a festival of lights ${i}`,
      );
      expect(spec).toMatchObject({ surround: "old-town", festive: true });
    }
    expect(openSurrounds("square", true)).toEqual(["old-town"]);
    expect(openSurrounds("square", false)).toEqual(surroundsFor("square"));
    expect(openSurrounds("site", false)).toEqual(["launch-coast"]);
  });

  it("seeds each pick apart and spreads small pools evenly", () => {
    expect(descriptionSeed("a rose garden", "surround:garden")).toBe(
      descriptionSeed("  A ROSE garden", "surround:garden"),
    );
    expect(descriptionSeed("a rose garden", "surround:garden")).not.toBe(
      descriptionSeed("a rose garden", "plan:garden"),
    );
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) {
      const pick = seededPick([0, 1, 2, 3, 4], `description ${i}`, "test");
      counts[pick] = (counts[pick] ?? 0) + 1;
    }
    for (const count of counts) expect(count).toBeGreaterThan(150);
  });

  it("keeps a plan of the ground's, leaves its own out, drops another's, and draws the plan's eye alone", () => {
    const garden = (plan: unknown, extra: Record<string, unknown> = {}) =>
      seeded(
        answer({
          ground: "garden",
          surround: "walled-country",
          plan,
          dark: own("garden", "dark").slice(0, 3),
          light: own("garden", "light").slice(0, 3),
          eye: "yew-room",
          palettes: [{ name: "Rose", look: "rose" }],
          ...extra,
        }),
      );
    expect(garden("parterre")).toMatchObject({
      plan: "parterre",
      eye: PLANS.parterre.eye,
    });
    expect(garden("rooms").plan).toBeUndefined();
    expect(garden("rooms").eye).toBe("yew-room");
    expect(garden("lake").plan).toBeUndefined();
    expect(garden("a maze").plan).toBeUndefined();
    // A plan's eye without its plan becomes the ground's
    expect(garden(null, { eye: "parterre-yew" }).eye).toBe(
      GROUNDS.garden.eyeAlone,
    );
    const park = (plan: unknown, centre: unknown) =>
      seeded(
        answer({
          ground: "park",
          surround: "city-blocks",
          plan,
          centre,
          dark: own("park", "dark").slice(0, 3),
          light: own("park", "light").slice(0, 3),
          eye: "hedge-pond",
          palettes: [{ name: "Raintree", look: "raintree" }],
        }),
      );
    expect(park("lake", null)).toMatchObject({
      plan: "lake",
      eye: "ashoka-ring",
    });
    // With the glasshouse in the middle the eyes stay low, the plan stays
    expect(park("lake", "glasshouse")).toMatchObject({
      plan: "lake",
      eye: "hedge-pond",
      centre: "glasshouse",
    });
    expect(park("parterre", null).plan).toBeUndefined();
  });

  it("picks an open plan by the description, the ground's own among them", () => {
    const garden = (seed: string) =>
      seeded(
        answer({
          ground: "garden",
          surround: "walled-country",
          plan: null,
          lighting: null,
          dark: own("garden", "dark").slice(0, 3),
          light: own("garden", "light").slice(0, 3),
          eye: "yew-room",
          palettes: [{ name: "Rose", look: "rose" }],
        }),
        seed,
      );
    const plans = Array.from(
      { length: 30 },
      (_, i) => garden(`a garden of flowers ${i}`).plan ?? "rooms",
    );
    expect(new Set(plans)).toEqual(new Set(plansFor("garden")));
    for (let i = 0; i < 30; i++) {
      const spec = garden(`a garden of flowers ${i}`);
      expect(spec.eye).toBe(spec.plan ? PLANS[spec.plan].eye : "yew-room");
      expect(garden(`A garden of  flowers ${i}`).plan).toBe(spec.plan);
    }
    expect(plansFor("garden")).toEqual(["rooms", "parterre"]);
    expect(plansFor("park")).toEqual(["lawns", "lake"]);
    for (const ground of GROUND_IDS) {
      if (ground !== "garden" && ground !== "park") {
        expect(plansFor(ground), ground).toEqual([]);
      }
    }
  });

  it("keeps golden and night as the opening light, and leaves day and anything else out", () => {
    const pizza = (lighting: unknown) =>
      seeded({ ...PIZZA.answer, lighting }, PIZZA.description);
    expect(pizza("night").lighting).toBe("night");
    expect(pizza("golden").lighting).toBe("golden");
    for (const lighting of ["day", null, undefined, "dusk", 3]) {
      expect("lighting" in pizza(lighting), String(lighting)).toBe(false);
    }
    // The light never changes what's drawn
    const { lighting: _lighting, ...asDay } = pizza("night");
    expect(asDay).toEqual(pizza(null));
  });

  it("keeps a shape only on a ground that can take it", () => {
    expect(kept(answer({ shape: "round" })).shape).toBeUndefined();
    expect(kept(answer({ shape: "hexagon" })).shape).toBeUndefined();
    const cake = (shape: unknown) =>
      kept(
        answer({
          ground: "cake",
          shape,
          dark: own("cake", "dark").slice(0, 3),
          light: own("cake", "light").slice(0, 3),
          eye: "berry-heap",
          palettes: [{ name: "Berry", look: "berry" }],
        }),
      ).shape;
    expect(cake("round")).toBe("round");
    expect(cake("tart")).toBe("tart");
    expect(cake(null)).toBeUndefined();
    expect(cake("square")).toBeUndefined();
  });

  it("keeps festival dressing only on a town square", () => {
    expect(kept(answer({ festive: true })).festive).toBe(false);
    const square = kept(
      answer({
        ground: "square",
        dark: own("square", "dark").slice(0, 3),
        light: own("square", "light").slice(0, 3),
        eye: "yew-room",
        festive: true,
        palettes: [{ name: "Kumkum", look: "kumkum" }],
      }),
    );
    expect(square.festive).toBe(true);
    const inValley = kept(
      answer({
        ground: "square",
        surround: "valley",
        dark: own("square", "dark").slice(0, 3),
        light: own("square", "light").slice(0, 3),
        eye: "yew-room",
        festive: true,
        palettes: [{ name: "Winter", look: "winter" }],
      }),
    );
    expect(inValley).toMatchObject({
      surround: "valley",
      setting: "valley",
      festive: false,
    });
  });

  it("keeps Holi and winter on a square with their swatches, and drops them elsewhere", () => {
    const square = kept(
      answer({
        ground: "square",
        surround: "old-town",
        dark: own("square", "dark").slice(0, 3),
        light: own("square", "light").slice(0, 3),
        eye: "haveli-court",
        palettes: [
          { name: "Holi", look: "holi" },
          { name: "Winter", look: "winter" },
        ],
      }),
    );
    expect(square.palettes.map((p) => p.look)).toEqual(["holi", "winter"]);
    for (const palette of square.palettes) {
      const swatch = LOOK_SWATCHES.square?.[palette.look];
      expect(palette.family).toEqual(swatch);
      expect(palette.eye).toBe(swatch?.[2]);
    }
    expect(
      kept(answer({ palettes: [{ name: "Holi", look: "holi" }] })).palettes.map(
        (p) => p.look,
      ),
    ).toEqual([GROUNDS.dish.looks[0]]);
  });

  it("keeps the ground's looks once each, at most three, with the live scene's swatches, and names a palette by its look when its name won't do", () => {
    const spec = kept(
      answer({
        palettes: [
          { name: "Basil 2", look: "basil" },
          { name: "Rose", look: "rose" },
          { name: "Basil again", look: "basil" },
          { name: "Truffle", look: "truffle" },
          { name: "Tomato", look: "tomato" },
        ],
      }),
    );
    expect(spec.palettes.map((p) => [p.name, p.look])).toEqual([
      ["Basil", "basil"],
      ["Truffle", "truffle"],
      ["Tomato", "tomato"],
    ]);
    for (const palette of spec.palettes) {
      const swatch = SWATCHES.pizza[palette.look]!;
      expect(palette.family).toEqual([swatch[0], swatch[1], swatch[2]]);
      expect(palette.eye).toBe(swatch[2]);
    }
    expect(LOOK_IDS).toContain(spec.palettes[0]!.look);
  });

  it("gives a spec with no usable palette the ground's first look", () => {
    const spec = kept(answer({ palettes: [{ name: "Rose", look: "rose" }] }));
    expect(spec.palettes.map((p) => p.look)).toEqual([GROUNDS.dish.looks[0]]);
  });

  it("refuses a name or a line with digits, a link, @ or an emoji, and says why", () => {
    for (const name of ["Pizza 2", "pizza.com", "@pizza", "Pizza 🍕"]) {
      const result = sanitizeSceneSpecDetailed(answer({ name }));
      expect(result.spec, name).toBeNull();
      expect(result.issues.join(" "), name).toContain("name:");
    }
    const line = sanitizeSceneSpecDetailed(answer({ line: "Visit 12 pizzas" }));
    expect(line.issues.join(" ")).toContain("line:");
  });

  it("says what's missing when a side has no part that fits, or the ground is unknown", () => {
    const empty = sanitizeSceneSpecDetailed(
      answer({ dark: [{ part: "rose-beds", weight: 1 }] }),
    );
    expect(empty.spec).toBeNull();
    expect(empty.issues.join(" ")).toContain("dark:");
    const ground = sanitizeSceneSpecDetailed(answer({ ground: "sky" }));
    expect(ground.spec).toBeNull();
    expect(ground.issues.join(" ")).toContain("ground:");
    expect(sanitizeSceneSpecDetailed("pizza").spec).toBeNull();
  });

  it("cuts long labels at a word", () => {
    const spec = kept(
      answer({
        name: "A very long pizza name that goes on and on past its end",
      }),
    );
    expect(spec.name.length).toBeLessThanOrEqual(SPEC_LIMITS.nameMax);
    expect(spec.name.endsWith(" ")).toBe(false);
  });
});

describe("isGeneratedSceneId", () => {
  it("takes 12 base62 characters and nothing else", () => {
    expect(isGeneratedSceneId("Abc123Def456")).toBe(true);
    expect(isGeneratedSceneId("Abc123Def45")).toBe(false);
    expect(isGeneratedSceneId("Abc123Def45!")).toBe(false);
    expect(isGeneratedSceneId(12)).toBe(false);
  });
});
