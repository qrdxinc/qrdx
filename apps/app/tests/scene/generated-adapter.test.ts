// The world adapter (components/scene/generated/world-adapter.ts), the kit
// adapter behind every generated scene: a spec drawn as a QR Sekai island
// from the live scenes' parts. Every hand-written spec, at every safety
// level, on both links, passes the island kit's own picture checks (tests/
// scene/island.test.ts: footprints in their rectangles, dark tops dark and
// light tops light from straight above in every palette and light, movers
// off the code, eyes clear, a landmark clear of the code) with no colour
// missing from any palette; the ladder takes away what it says; a landmark
// stands only when the spec names one; nothing stands in the sky; the turn
// is the camera's alone; and the build is pure (seeded, no Math.random).
import type * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { generatedScene } from "@/components/scene/generated/adapter";
import { LONG_LINK, SHORT_LINK } from "@/components/scene/generated/scan-check";
import type { SceneSpec } from "@/components/scene/generated/spec";
import {
  type TopViewPixels,
  topViewPixels,
} from "@/components/scene/generated/top-raster";
import { partDraw } from "@/components/scene/generated/world-parts";
import {
  GROUND_IDS,
  GROUNDS,
  PARTS,
} from "@/components/scene/generated/world-vocab";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import * as T from "@/components/scene/scenes/chai";
import type { IslandData } from "@/components/scene/scenes/island-kit";
import { HAND_SPECS, missingColours, strict } from "./generated-support";
import { islandProblems } from "./island-checks";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const LIGHTS = ["day", "golden", "night"] as const;
const RASTER = { supersample: 1, width: 240 } as const;

/** A public id for a hand spec (12 base62 characters). */
const idOf = (name: string) =>
  `Adp${name.replace(/[^a-z]/g, "")}`.slice(0, 12).padEnd(12, "0");

/** The scene built as the page builds it, motion on, in its first palette. */
function build(
  spec: SceneSpec,
  safety: number,
  link: string,
  id = "Adp000000000",
) {
  const definition = generatedScene(id, spec, safety);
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
  return { definition, dark, group, size };
}

/** Every palette and light applied in turn: how many missing colours showed. */
function missingAcross(group: THREE.Object3D, colours: readonly string[]) {
  const apply = group.userData.applyOptions as (options: {
    colour: string;
    light: string;
  }) => void;
  let missing = 0;
  for (const colour of colours) {
    for (const light of LIGHTS) {
      apply({ colour, light });
      missing += missingColours(group);
    }
  }
  return missing;
}

function differing(a: TopViewPixels, b: TopViewPixels): number {
  expect(a.width).toBe(b.width);
  let count = 0;
  for (let i = 0; i < a.data.length; i++) {
    if (a.data[i] !== b.data[i]) count += 1;
  }
  return count;
}

describe("the world adapter, held to the island kit's picture checks", () => {
  for (const [name, spec] of HAND_SPECS) {
    for (const link of [SHORT_LINK, LONG_LINK]) {
      it(`${name}: every level passes the kit's checks in every palette and light, with no colour missing (${link.length} chars)`, () => {
        const colours = spec.palettes.map((_, i) => `p${i}`);
        for (const safety of [0, 1, 2, 3] as const) {
          const { dark, group, size } = build(spec, safety, link, idOf(name));
          // Levels 1 and 2 change only the tables: day in every palette is enough
          const lights =
            safety === 0 || safety === 3 ? LIGHTS : (["day"] as const);
          expect(
            islandProblems(group, dark, size, colours, lights),
            `${name} level ${safety}`,
          ).toEqual([]);
          expect(missingAcross(group, colours), `${name} level ${safety}`).toBe(
            0,
          );
        }
      }, 600_000);
    }
  }
});

describe("the world adapter's safety ladder", () => {
  /** The spec on the same ground with other parts, eye, landmark and dressing. */
  function other(spec: SceneSpec): SceneSpec {
    const ground = GROUNDS[spec.ground];
    const parts = (side: "dark" | "light") =>
      PARTS.filter((p) => p.home === spec.ground && p.side === side)
        .reverse()
        .slice(0, 4)
        .map((p) => ({ part: p.id, weight: 1.5 }));
    return strict({
      refused: false,
      refusal: null,
      name: "Other",
      line: "The same ground with other parts.",
      ground: spec.ground,
      surround: spec.surround ?? ground.surround,
      shape: spec.shape ?? null,
      plan: null,
      lighting: null,
      dark: parts("dark"),
      light: parts("light"),
      eye: ground.eyeAlone ?? ground.eye,
      centre: ground.needs ?? null,
      festive: !spec.festive && ground.festive,
      palettes: spec.palettes.map((p) => ({ name: p.name, look: p.look })),
    });
  }

  const pixels = (spec: SceneSpec, safety: number, colour = "p0") =>
    topViewPixels(generatedScene("Ladder000000", spec, safety), SHORT_LINK, {
      colour,
      ...RASTER,
    });

  it("draws the plainest from the ground and the palettes alone: the live scene's island, its own eye, no landmark, no borrowed parts, no dressing", () => {
    for (const [name, spec] of HAND_SPECS) {
      const alt = other(spec);
      expect(alt.dark).not.toEqual(spec.dark);
      expect(differing(pixels(spec, 3), pixels(alt, 3)), name).toBe(0);
      // and it's a different picture from the spec's own
      expect(differing(pixels(spec, 0), pixels(spec, 3)), name).toBeGreaterThan(
        0,
      );
    }
  }, 300_000);

  it("keeps the eye, the landmark and the dressing at level 2, and draws no part the spec chose", () => {
    for (const [name, spec] of HAND_SPECS) {
      const swapped = {
        ...other(spec),
        eye: spec.eye,
        centre: spec.centre,
        festive: spec.festive,
      };
      expect(differing(pixels(spec, 2), pixels(swapped, 2)), name).toBe(0);
    }
  }, 300_000);

  it("keeps the dark parts at level 1 and none of the light ones", () => {
    for (const [name, spec] of HAND_SPECS) {
      const swapped = { ...spec, light: other(spec).light };
      expect(differing(pixels(spec, 1), pixels(swapped, 1)), name).toBe(0);
      expect(
        differing(pixels(spec, 0), pixels(swapped, 0)),
        name,
      ).toBeGreaterThan(0);
    }
  }, 300_000);

  it("stands a landmark only when the spec names one, never at the plainest, except the launch site's rocket", () => {
    for (const [name, spec] of HAND_SPECS) {
      for (const safety of [0, 3] as const) {
        const data = build(spec, safety, SHORT_LINK).group.userData
          .island as IslandData;
        const expected = safety === 0 && spec.centre !== null;
        expect(data.centre !== undefined, `${name} level ${safety}`).toBe(
          expected,
        );
      }
    }
    const site = strict({
      refused: false,
      refusal: null,
      name: "Launch day",
      line: "A launch site on the coast, its rocket on the pad.",
      ground: "site",
      surround: "launch-coast",
      shape: null,
      plan: null,
      lighting: null,
      dark: [{ part: "fuel-tanks", weight: 1 }],
      light: [{ part: "launch-pad", weight: 1 }],
      eye: "blast-pit",
      centre: "rocket",
      festive: false,
      palettes: [{ name: "Night", look: "night" }],
    });
    for (const safety of [0, 3] as const) {
      const data = build(site, safety, SHORT_LINK).group.userData
        .island as IslandData;
      expect(data.centre, `site level ${safety}`).toBeDefined();
    }
  }, 120_000);
});

describe("the world adapter's setting and turn", () => {
  it("stands every ground where its live scene stands, never in the sky, and turns only the camera", () => {
    for (const ground of GROUND_IDS) {
      const vocab = GROUNDS[ground];
      const dark = PARTS.filter((p) => p.home === ground && p.side === "dark");
      const light = PARTS.filter(
        (p) => p.home === ground && p.side === "light",
      );
      const spec = strict({
        refused: false,
        refusal: null,
        name: "Setting",
        line: "Where the ground stands.",
        ground,
        surround: vocab.surround,
        shape: null,
        plan: null,
        lighting: null,
        dark: dark.slice(0, 2).map((p) => ({ part: p.id, weight: 1 })),
        light: light.slice(0, 2).map((p) => ({ part: p.id, weight: 1 })),
        eye: vocab.eyeAlone ?? vocab.eye,
        centre: vocab.needs ?? null,
        festive: false,
        palettes: [{ name: "One", look: vocab.looks[0] }],
      });
      const { definition, group } = build(spec, 0, SHORT_LINK);
      expect(definition.island?.setting, ground).toBe(vocab.setting);
      expect(definition.island?.setting, ground).not.toBe("sky");
      expect((group.userData.island as IslandData).setting).toBe(vocab.setting);
      // No hero: an island's turn moves the camera, never the scene
      expect(definition.hero, ground).toBeUndefined();
      expect(group.userData.onTurn, ground).toBeUndefined();
    }
  }, 120_000);
});

describe("the world adapter's build", () => {
  it("is pure: seeded by the id and the link, the same picture twice, whatever Math.random says", () => {
    for (const [name, spec] of HAND_SPECS.slice(0, 3)) {
      vi.spyOn(Math, "random").mockReturnValue(0.123);
      const a = pixels(spec);
      vi.spyOn(Math, "random").mockReturnValue(0.987);
      const b = pixels(spec);
      vi.restoreAllMocks();
      expect(differing(a, b), name).toBe(0);
    }

    function pixels(spec: SceneSpec) {
      return topViewPixels(generatedScene("Pure00000000", spec, 0), LONG_LINK, {
        colour: "p0",
        ...RASTER,
      });
    }
  }, 120_000);
});

/** Triangles drawn once (an instanced mesh's per instance), as the kit builds them. */
function triangles(group: THREE.Object3D): number {
  let total = 0;
  group.traverse((object) => {
    const mesh = object as THREE.InstancedMesh;
    if (!(mesh.isMesh && mesh.visible)) return;
    const geometry = mesh.geometry;
    const count =
      (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
    total += count * (mesh.isInstancedMesh ? mesh.count : 1);
  });
  return total;
}

describe("the world adapter's triangle budget", () => {
  // The page draws a frame at the angle about four times over (the shadow,
  // the depth and the colour passes): Chrome on Metal counted 2.49 M at the
  // angle on the long link for this mix on another cake whose count here
  // was 631k (26 Dec; the live cake 2.25 M). The bound leaves 3% of room;
  // without the shares, the eval's
  // first birthday cake counted 3.35 M (2.28 M with them).
  it("keeps a cake of its heaviest parts under the long link's budget: blackberries, rosettes and meringues fill at most their share", () => {
    const tart = HAND_SPECS.find(([id]) => id === "berry-tart")?.[1];
    if (!tart) throw new Error("no berry-tart hand spec");
    const heavy: SceneSpec = {
      ...tart,
      dark: [
        { part: "blueberries", weight: 5 },
        { part: "mixed-fruit", weight: 5 },
        { part: "blackberries", weight: 5 },
      ],
      light: [
        { part: "sugar-pearls", weight: 5 },
        { part: "cream-rosettes", weight: 5 },
        { part: "meringues", weight: 5 },
      ],
    };
    const { group } = build(heavy, 0, LONG_LINK);
    expect(triangles(group)).toBeLessThan(650_000);
    const onlyHeavy: SceneSpec = {
      ...tart,
      dark: [{ part: "blackberries", weight: 5 }],
      light: [{ part: "cream-rosettes", weight: 5 }],
    };
    expect(triangles(build(onlyHeavy, 0, LONG_LINK).group)).toBeLessThan(
      600_000,
    );
  }, 120_000);

  // A square draws diwali's town only to TOWN_REACH (world-parts.ts): Chrome
  // on Metal counted 2.40 M at the angle on the long link for an eval
  // square whose count here is 652k (27 Dec; 2.89 M with the live town).
  it("keeps a square under the budget in its lighter town, heaps of colour powder included", () => {
    const square = HAND_SPECS.find(([id]) => id === "holi-square")?.[1];
    if (!square) throw new Error("no holi-square hand spec");
    const heavy: SceneSpec = {
      ...square,
      dark: [
        { part: "colour-powders", weight: 5 },
        { part: "clay-lamps", weight: 5 },
        { part: "brass-bowls", weight: 5 },
      ],
      light: [
        { part: "pale-lamps", weight: 5 },
        { part: "sweets", weight: 5 },
        { part: "rangoli", weight: 5 },
      ],
    };
    expect(triangles(build(heavy, 0, LONG_LINK).group)).toBeLessThan(690_000);
    expect(triangles(build(square, 0, LONG_LINK).group)).toBeLessThan(600_000);
  }, 120_000);

  // Chrome on Metal counted 2.33 M at the angle on the long link for this
  // tray (an eval answer) at the tea stall, whose count here was 614k, and
  // 2.30 M in the party room (27 Dec; 2.88 M there before cloves, star
  // anise, biscuits and milk cups had their shares). Generate draws the
  // chai's pieces lean (chai.ts `lean`: fewer sides, cracks, holes, cloves
  // and star-anise seeds), so its heaviest mix, 2.98 M at the tea stall
  // with the live pieces, counted 2.12 M (540k here) and 2.10 M in the
  // party room (27 Dec).
  it("keeps a tray of chai under the budget: its heavy parts fill at most their share, in lean pieces", () => {
    const tray = strict({
      refused: false,
      refusal: null,
      name: "Masala chai tray",
      line: "A tea tray of masala chai, cardamom and crisp biscuits.",
      ground: "tray",
      surround: "tea-stall",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "tea-glasses", weight: 4 },
        { part: "cloves", weight: 2 },
        { part: "jaggery", weight: 1.5 },
        { part: "cinnamon", weight: 1.5 },
      ],
      light: [
        { part: "biscuits", weight: 3.5 },
        { part: "bare-enamel", weight: 2 },
        { part: "sugar-cubes", weight: 2 },
        { part: "milk-cups", weight: 1.5 },
      ],
      eye: "tea-tray",
      centre: null,
      festive: false,
      palettes: [{ name: "Elaichi", look: "elaichi" }],
    });
    const heaviest: SceneSpec = {
      ...tray,
      dark: [
        { part: "cloves", weight: 3 },
        { part: "star-anise", weight: 3 },
        { part: "tea-glasses", weight: 2 },
      ],
      light: [
        { part: "biscuits", weight: 3 },
        { part: "milk-cups", weight: 3 },
      ],
    };
    for (const surround of ["tea-stall", "party-room"] as const) {
      const spec = { ...tray, surround };
      expect(triangles(build(spec, 0, LONG_LINK).group), surround).toBeLessThan(
        520_000,
      );
      expect(
        triangles(build({ ...heaviest, surround }, 0, LONG_LINK).group),
        `the heaviest mix in the ${surround}`,
      ).toBeLessThan(600_000);
    }
  }, 120_000);

  // The walled garden's own surroundings (the live flowers' wall, orchard,
  // glasshouse and countryside) cost about 78k here over the open sea, so
  // its pale beds and beehives fill at most their share: Chrome on Metal
  // counted 2.54 M at the angle on the long link for an eval cottage garden
  // (beehives, white roses) before, 2.41 M after (613k here), and 2.39 M
  // for every pale bed at once (27 Dec).
  it("keeps a walled garden of its heaviest beds under the budget: pale beds and beehives fill at most their share", () => {
    const garden = strict({
      refused: false,
      refusal: null,
      name: "Pale borders",
      line: "A walled garden of roses, dahlias and tulips with pale borders.",
      ground: "garden",
      surround: "walled-country",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "rose-beds", weight: 3 },
        { part: "dahlia-beds", weight: 3 },
        { part: "tulip-beds", weight: 3 },
      ],
      light: [
        { part: "white-roses", weight: 3 },
        { part: "cream-tulips", weight: 3 },
        { part: "cosmos", weight: 3 },
        { part: "babys-breath", weight: 3 },
      ],
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [{ name: "Rose", look: "rose" }],
    });
    const cottage: SceneSpec = {
      ...garden,
      dark: [
        { part: "rose-beds", weight: 5 },
        { part: "mixed-beds", weight: 2 },
        { part: "dahlia-beds", weight: 1 },
      ],
      light: [
        { part: "beehives", weight: 4 },
        { part: "gravel-paths", weight: 3 },
        { part: "white-roses", weight: 2 },
        { part: "garden-benches", weight: 1 },
      ],
    };
    for (const spec of [
      garden,
      cottage,
      { ...cottage, plan: "parterre" as const, eye: "parterre-yew" as const },
    ]) {
      expect(
        triangles(build(spec, 0, LONG_LINK).group),
        `${spec.name} ${spec.plan ?? ""}`,
      ).toBeLessThan(630_000);
    }
  }, 120_000);

  // Sheep are among the heaviest light parts (two wool balls, a head and
  // four legs on most modules): eval round 6's sheep answers counted 3.03 M
  // (a wildflower meadow, 770k here), 2.71 M (an island, 736k) and 2.67 M
  // (a farm with hay bales, 700k) in Chrome on Metal at the angle on the
  // long link. Sheep fill at most 15% of their side and hay bales 40%:
  // 2.43 M, 2.19 M and 2.25 M now (612k, 617k and 592k here; 27 Dec).
  it("keeps sheep and hay bales under the budget: they fill at most their share", () => {
    const meadow = strict({
      refused: false,
      refusal: null,
      name: "Wildflower meadow",
      line: "A meadow of mixed flower beds and gravel paths where sheep graze.",
      ground: "garden",
      surround: "walled-country",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "mixed-beds", weight: 4 },
        { part: "rose-beds", weight: 1.5 },
        { part: "salvia-beds", weight: 1 },
      ],
      light: [
        { part: "sheep", weight: 5 },
        { part: "gravel-paths", weight: 3 },
        { part: "cosmos", weight: 2 },
        { part: "babys-breath", weight: 1.5 },
      ],
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [{ name: "Sunset", look: "sunset" }],
    });
    const island = strict({
      refused: false,
      refusal: null,
      name: "Sheep island",
      line: "A granite headland in the sea with sheep among heather and cottages.",
      ground: "headland",
      surround: "open-sea",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "heather", weight: 4 },
        { part: "slate-cottages", weight: 2 },
        { part: "granite-tors", weight: 1.5 },
        { part: "gorse", weight: 1 },
      ],
      light: [
        { part: "sheep", weight: 4 },
        { part: "flagstones", weight: 2 },
        { part: "thrift", weight: 1.5 },
        { part: "rowing-boats", weight: 1 },
      ],
      eye: "granite-yard",
      centre: null,
      festive: false,
      palettes: [{ name: "Classic", look: "classic" }],
    });
    const farm = strict({
      refused: false,
      refusal: null,
      name: "Farmland harvest",
      line: "A hillside farm of vegetable rows and hay bales, sheep by the cottages.",
      ground: "terraces",
      surround: "walled-country",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "vegetable-rows", weight: 4 },
        { part: "cottages", weight: 2 },
        { part: "orchard", weight: 1.5 },
      ],
      light: [
        { part: "hay-bales", weight: 5 },
        { part: "sheep", weight: 3 },
        { part: "cobbles", weight: 1.5 },
        { part: "wells", weight: 1 },
      ],
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [{ name: "Terracotta", look: "terracotta" }],
    });
    for (const spec of [meadow, island, farm]) {
      expect(
        triangles(build(spec, 0, LONG_LINK).group),
        spec.name,
      ).toBeLessThan(630_000);
    }
  }, 120_000);

  it("draws Generate's tray in the chai's lean pieces, never the live scene's", () => {
    expect(partDraw("tea-glasses")).toBe(T.lean.tumblers);
    expect(partDraw("cloves")).toBe(T.lean.clovePiles);
    expect(partDraw("star-anise")).toBe(T.lean.aniseHeaps);
    expect(partDraw("sugar-cubes")).toBe(T.lean.sugarStacks);
    expect(partDraw("milk-cups")).toBe(T.lean.milkCups);
    expect(partDraw("biscuits")).toBe(T.lean.biscuitStacks);
    expect(partDraw("sugar-bowls")).toBe(T.lean.sugarBowls);
    expect(partDraw("rusks")).toBe(T.lean.ruskStacks);
    const live = new Set<unknown>([
      T.tumblers,
      T.clovePiles,
      T.aniseHeaps,
      T.sugarStacks,
      T.milkCups,
      T.biscuitStacks,
      T.sugarBowls,
      T.ruskStacks,
    ]);
    for (const { id } of PARTS) expect(live.has(partDraw(id)), id).toBe(false);
  });
});
