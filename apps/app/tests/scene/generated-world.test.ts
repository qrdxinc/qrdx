// The vocabulary a generated scene is built from (components/scene/
// generated/world-vocab.ts, world-parts.ts), held to the island kit's own
// picture checks (tests/scene/island.test.ts), so any spec the sanitiser
// keeps can be drawn:
// - every eye on every ground it may stand on, with a landmark and without
//   one, reads as an eye on both links (its core over what's near, its
//   moat and court bare) and leaves a landmark its clear square; an eye
//   that can't stand alone somewhere (world-vocab.ts `alone`) is the one
//   the kit's check fails there;
// - every part on every ground it may stand on (its own, and the grounds it
//   lists) stays in its rectangle, keeps dark tops dark and light ones
//   light, and has its colours in every one of the ground's palettes,
//   Generate's own looks (the square's Holi and winter) included;
// - every ground in every surroundings it may stand in (world-vocab.ts
//   SURROUNDS: the other live scenes' and Generate's picnic and wedding
//   table) passes the same checks on both links, its setting theirs;
// - every shape of Generate's own (SHAPES: a round cake, a tart) does too,
//   on its round island, in every surroundings its ground stands in;
// - every plan of Generate's own (PLANS: the garden's parterre, the park
//   round a lake), with its own eye, in every surroundings its ground
//   stands in, and with the ground's landmark where it has one.
import { beforeAll, describe, expect, it } from "vitest";
import { generatedScene } from "@/components/scene/generated/adapter";
import {
  LONG_LINK,
  SCAN_LIGHTS,
  SHORT_LINK,
} from "@/components/scene/generated/scan-check";
import type { SceneSpec } from "@/components/scene/generated/spec";
import {
  CENTRE_IDS,
  CENTRES,
  type CentreId,
  EYE_IDS,
  EYES,
  type EyeId,
  GROUND_IDS,
  GROUNDS,
  type GroundId,
  looksOf,
  type PartVocab,
  PLAN_IDS,
  PLANS,
  type PlanId,
  partsFor,
  plansFor,
  SHAPES,
  type ShapeId,
  SURROUNDS,
  type SurroundId,
  shapesFor,
  surroundsFor,
} from "@/components/scene/generated/world-vocab";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { missingColours, strict } from "./generated-support";
import { islandProblems } from "./island-checks";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const weighted = (parts: readonly PartVocab[]) =>
  parts.map((p) => ({ part: p.id, weight: 1 }));

/** A spec on `ground` with the given parts, eye and landmark, in all its looks. */
function specOf(
  ground: GroundId,
  {
    dark = partsFor(ground, "dark")
      .filter((p) => p.home === ground)
      .slice(0, 5),
    light = partsFor(ground, "light")
      .filter((p) => p.home === ground)
      .slice(0, 5),
    eye,
    centre,
    surround = GROUNDS[ground].surround,
    shape = null,
    plan = null,
    looks = GROUNDS[ground].looks,
  }: {
    centre: (typeof CENTRE_IDS)[number] | null;
    dark?: readonly PartVocab[];
    eye: EyeId;
    light?: readonly PartVocab[];
    looks?: readonly string[];
    plan?: PlanId | null;
    shape?: ShapeId | null;
    surround?: SurroundId;
  },
): SceneSpec {
  return strict({
    refused: false,
    refusal: null,
    name: "World test",
    line: "A ground drawn for the vocabulary test.",
    ground,
    surround,
    shape,
    plan,
    lighting: null,
    dark: weighted(dark),
    light: weighted(light),
    eye,
    centre,
    festive: GROUNDS[ground].festive && SURROUNDS[surround].festive === true,
    palettes: looks.map((look) => ({ name: "Look", look })),
  });
}

/** The kit's problems with a spec at level 0 on a link, and its missing colours. */
function check(spec: SceneSpec, link: string, lights: readonly string[]) {
  const definition = generatedScene("World0000000", spec, 0);
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const group = definition.build({
    blocks: partitionDark(dark, definition.limits, rand),
    choice: { colour: "p0", frame: "fine", light: "day" },
    dark,
    motion: true,
    rand,
    size,
  });
  const colours = spec.palettes.map((_, i) => `p${i}`);
  const problems = islandProblems(group, dark, size, colours, lights);
  const apply = group.userData.applyOptions as (options: {
    colour: string;
    light: string;
  }) => void;
  let missing = 0;
  for (const colour of colours) {
    for (const light of lights) {
      apply({ colour, light });
      missing += missingColours(group);
    }
  }
  return { missing, problems };
}

/** Every ground an eye may stand on, with or without a landmark there. */
const EYE_CASES: [GroundId, EyeId, (typeof CENTRE_IDS)[number] | null][] = [];
for (const eye of EYE_IDS) {
  for (const ground of GROUND_IDS) {
    const centre = CENTRE_IDS.find((c) => CENTRES[c].ground === ground) ?? null;
    if (EYES[eye].alone.includes(ground) && !GROUNDS[ground].needs) {
      EYE_CASES.push([ground, eye, null]);
    }
    if (EYES[eye].grounds.includes(ground) && centre) {
      EYE_CASES.push([ground, eye, centre]);
    }
  }
}

describe("every eye, on every ground it may stand on", () => {
  it("covers every eye and every ground", () => {
    expect(new Set(EYE_CASES.map(([, eye]) => eye)).size).toBe(EYE_IDS.length);
    expect(new Set(EYE_CASES.map(([ground]) => ground)).size).toBe(
      GROUND_IDS.length,
    );
  });

  for (const [ground, eye, centre] of EYE_CASES) {
    it(`${eye} on the ${ground}${centre ? ` with the ${centre}` : ", alone"}: reads as an eye on both links`, () => {
      // A plan's own eye on its plan
      const spec = specOf(ground, { eye, centre, plan: EYES[eye].plan });
      expect(spec.eye).toBe(eye);
      for (const link of [SHORT_LINK, LONG_LINK]) {
        const { missing, problems } = check(spec, link, SCAN_LIGHTS);
        expect(problems, `${link.length} chars`).toEqual([]);
        expect(missing, `${link.length} chars`).toBe(0);
      }
    }, 300_000);
  }

  it("is refused alone where the kit's eye check fails it: the hedged pond on the park", () => {
    // Why world-vocab.ts keeps the park's hedged pond for a park with its
    // glasshouse: alone, the pond's core is no higher than the trees near it
    const definition = generatedScene(
      "World0000000",
      {
        ...specOf("park", { eye: "hedge-pond", centre: "glasshouse" }),
        centre: null,
      },
      0,
    );
    const { dark, size } = getSceneMatrix(SHORT_LINK);
    const rand = createRandom(seedFrom(`${definition.id}:${SHORT_LINK}`));
    const group = definition.build({
      blocks: partitionDark(dark, definition.limits, rand),
      choice: { colour: "p0", frame: "fine", light: "day" },
      dark,
      motion: true,
      rand,
      size,
    });
    const problems = islandProblems(group, dark, size, ["p0"], ["day"]);
    expect(problems.some((p) => p.includes("eye"))).toBe(true);
  }, 120_000);
});

/** A ground's parts on both sides, six at most a side per spec, every one once. */
function partChunks(ground: GroundId) {
  const dark = partsFor(ground, "dark");
  const light = partsFor(ground, "light");
  const count = Math.max(
    Math.ceil(dark.length / 6),
    Math.ceil(light.length / 6),
  );
  const slice = (list: PartVocab[], i: number) => {
    const per = Math.ceil(list.length / count);
    const part = list.slice(i * per, (i + 1) * per);
    return part.length > 0 ? part : list.slice(0, 1);
  };
  return Array.from({ length: count }, (_, i) => ({
    dark: slice(dark, i),
    light: slice(light, i),
  }));
}

describe("every part, on every ground it may stand on", () => {
  for (const ground of GROUND_IDS) {
    const vocab = GROUNDS[ground];
    // The live looks, then Generate's own (at most three palettes a spec)
    const looks = [vocab.looks, looksOf(ground).slice(vocab.looks.length)];
    it(`the ${ground}: every part that may stand there passes the kit's checks in all its palettes`, () => {
      for (const palettes of looks.filter((l) => l.length > 0)) {
        for (const chunk of partChunks(ground)) {
          const centre = vocab.needs ?? null;
          const spec = specOf(ground, {
            ...chunk,
            eye: centre ? vocab.eye : (vocab.eyeAlone ?? vocab.eye),
            centre,
            looks: palettes,
          });
          const { missing, problems } = check(spec, SHORT_LINK, SCAN_LIGHTS);
          const ids = [...chunk.dark, ...chunk.light]
            .map((p) => p.id)
            .join(", ");
          expect(problems, `${palettes.join(", ")}: ${ids}`).toEqual([]);
          expect(missing, `${palettes.join(", ")}: ${ids}`).toBe(0);
        }
      }
    }, 600_000);
  }
});

/** Every ground in every surroundings it may stand in, other than its own. */
const SURROUND_CASES: [GroundId, SurroundId][] = GROUND_IDS.flatMap((ground) =>
  surroundsFor(ground)
    .filter((surround) => surround !== GROUNDS[ground].surround)
    .map((surround): [GroundId, SurroundId] => [ground, surround]),
);

describe("every ground, in every surroundings it may stand in", () => {
  it("covers every surroundings", () => {
    const covered = new Set(SURROUND_CASES.map(([, s]) => s));
    for (const ground of GROUND_IDS) covered.add(GROUNDS[ground].surround);
    expect(covered.size).toBe(Object.keys(SURROUNDS).length);
  });

  for (const [ground, surround] of SURROUND_CASES) {
    it(`the ${ground} in the ${surround}: passes the kit's checks on both links, in its setting`, () => {
      const vocab = GROUNDS[ground];
      const centre = vocab.needs ?? null;
      const spec = specOf(ground, {
        eye: centre ? vocab.eye : (vocab.eyeAlone ?? vocab.eye),
        centre,
        surround,
      });
      expect(spec.setting).toBe(SURROUNDS[surround].setting);
      const definition = generatedScene("World0000000", spec, 0);
      expect(definition.island?.setting).toBe(SURROUNDS[surround].setting);
      for (const link of [SHORT_LINK, LONG_LINK]) {
        const { missing, problems } = check(spec, link, SCAN_LIGHTS);
        expect(problems, `${link.length} chars`).toEqual([]);
        expect(missing, `${link.length} chars`).toBe(0);
      }
    }, 300_000);
  }
});

/** Every plan of Generate's own, in every surroundings its ground stands in, alone and with the ground's landmark. */
const PLAN_CASES: [GroundId, PlanId, SurroundId, CentreId | null][] =
  GROUND_IDS.flatMap((ground) =>
    plansFor(ground)
      .filter((plan) => !PLANS[plan].own)
      .flatMap((plan) => {
        const centre =
          CENTRE_IDS.find((c) => CENTRES[c].ground === ground) ?? null;
        return surroundsFor(ground).flatMap((surround) => [
          [ground, plan, surround, null] as [
            GroundId,
            PlanId,
            SurroundId,
            CentreId | null,
          ],
          ...(centre && surround === GROUNDS[ground].surround
            ? [
                [ground, plan, surround, centre] as [
                  GroundId,
                  PlanId,
                  SurroundId,
                  CentreId | null,
                ],
              ]
            : []),
        ]);
      }),
  );

describe("every plan of Generate's own, in all its ground's surroundings", () => {
  it("covers every plan, the gardens and the parks", () => {
    expect(new Set(PLAN_CASES.map(([, plan]) => plan))).toEqual(
      new Set(PLAN_IDS.filter((p) => !PLANS[p].own)),
    );
  });

  for (const [ground, plan, surround, centre] of PLAN_CASES) {
    it(`the ${ground} laid out as ${plan} in the ${surround}${centre ? ` with the ${centre}` : ""}: passes the kit's checks on both links`, () => {
      const vocab = GROUNDS[ground];
      const spec = specOf(ground, {
        eye: centre ? vocab.eye : (PLANS[plan].eye ?? vocab.eye),
        centre,
        plan,
        surround,
      });
      expect(spec.plan).toBe(plan);
      expect(spec.eye).toBe(centre ? vocab.eye : PLANS[plan].eye);
      for (const link of [SHORT_LINK, LONG_LINK]) {
        const { missing, problems } = check(spec, link, SCAN_LIGHTS);
        expect(problems, `${link.length} chars`).toEqual([]);
        expect(missing, `${link.length} chars`).toBe(0);
      }
    }, 300_000);
  }
});

/** Every shape on every ground that may take it, in every surroundings that ground stands in. */
const SHAPE_CASES: [GroundId, ShapeId, SurroundId][] = GROUND_IDS.flatMap(
  (ground) =>
    shapesFor(ground).flatMap((shape) =>
      surroundsFor(ground).map((surround): [GroundId, ShapeId, SurroundId] => [
        ground,
        shape,
        surround,
      ]),
    ),
);

describe("every shape, on every ground that may take it, in all its surroundings", () => {
  it("covers every shape", () => {
    expect(new Set(SHAPE_CASES.map(([, shape]) => shape)).size).toBe(
      Object.keys(SHAPES).length,
    );
  });

  for (const [ground, shape, surround] of SHAPE_CASES) {
    it(`a ${shape} ${ground} in the ${surround}: passes the kit's checks on both links, on a round island`, () => {
      const vocab = GROUNDS[ground];
      const spec = specOf(ground, {
        eye: vocab.eyeAlone ?? vocab.eye,
        centre: null,
        shape,
        surround,
      });
      expect(spec.shape).toBe(shape);
      for (const link of [SHORT_LINK, LONG_LINK]) {
        const { missing, problems } = check(spec, link, SCAN_LIGHTS);
        expect(problems, `${link.length} chars`).toEqual([]);
        expect(missing, `${link.length} chars`).toBe(0);
      }
    }, 300_000);
  }
});
