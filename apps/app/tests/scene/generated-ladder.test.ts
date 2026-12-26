// The server's scan check of a generated scene (components/scene/generated/
// scan-check.ts) walking the safety ladder, with a stand-in kit adapter and
// a stand-in raster, so the check's own order, its stops, its deadline and
// its signal are held apart from any picture, and that it builds the scene
// as the page does (id gen:<id>, a key per level). The real adapter's
// pictures are held by generated-adapter.test.ts and generated-fuzz.test.ts,
// and the check's raster against the page's own build by
// generated-picture.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import type { SceneSpec } from "@/components/scene/generated/spec";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";

const record = vi.hoisted(() => ({
  built: [] as number[],
  faced: [] as { colour: string; key: string; link: string }[],
  drawn: new WeakMap<
    object,
    {
      colour: string;
      id: string;
      key: string;
      light: string;
      link: string;
      width: number;
    }
  >(),
}));

vi.mock("@/components/scene/generated/kit-adapter", () => ({
  sceneKitAdapter: (_spec: unknown, safety: number) => {
    record.built.push(safety);
    return { id: "stub", name: "Stub", safety };
  },
}));

type StubGroup = {
  userData: {
    colour: string;
    id: string;
    key: string;
    light: string;
    link: string;
  };
};

vi.mock("@/components/scene/generated/top-raster", () => ({
  buildFacedScene: (
    definition: { id: string; key: string },
    link: string,
    { colour }: { colour: string },
  ) => {
    record.faced.push({ colour, key: definition.key, link });
    const group: StubGroup = {
      userData: {
        colour,
        id: definition.id,
        key: definition.key,
        light: "day",
        link,
      },
    };
    return { group, size: 21 };
  },
  faceAndColour: (group: StubGroup, colour: string, light: string) => {
    group.userData.colour = colour;
    group.userData.light = light;
  },
  rasterTopView: (
    group: StubGroup,
    _size: number,
    { width }: { width: number },
  ) => {
    const raster = {
      data: new Uint8ClampedArray(4),
      height: 1,
      quiet: 4,
      width: 1,
    };
    record.drawn.set(raster, { ...group.userData, width });
    return raster;
  },
}));

const { checkGeneratedScene, LONG_LINK, SCAN_BARS, SCAN_LIGHTS, SHORT_LINK } =
  await import("@/components/scene/generated/scan-check");
const { generatedScene, generatedScenesBuilt } = await import(
  "@/components/scene/generated/adapter"
);
const { SCORE_CODE_WIDTH } = await import(
  "@/components/scene/scene-score-props"
);

const ID = "Piz0Example1";
const SPEC: SceneSpec = (() => {
  const spec = sanitizeSceneSpec(SCENE_EXAMPLES[0]!.answer);
  if (!spec) throw new Error("The first prompt example no longer sanitises");
  return spec;
})();
const PALETTES = SPEC.palettes.map((_, index) => `p${index}`);
const far = () => Date.now() + 60_000;

type Drawn = {
  colour: string;
  key: string;
  light: string;
  link: string;
  safety: number;
};

/** Every palette in every light, in the check's order, for one link. */
const everyLight = (link: string) =>
  PALETTES.flatMap((p) => SCAN_LIGHTS.map((light) => [link, p, light]));

/** A scorer that answers `scoreAt(drawn)` and keeps what it was asked. */
function scorer(scoreAt: (drawn: Drawn) => number) {
  const asked: Drawn[] = [];
  const score = (raster: object, link: string) => {
    const drawn = record.drawn.get(raster);
    if (!drawn) throw new Error("A raster the check didn't draw");
    expect(drawn.link).toBe(link);
    const entry = {
      colour: drawn.colour,
      key: drawn.key,
      light: drawn.light,
      link,
      safety: Number(drawn.key.slice(drawn.key.lastIndexOf(":s") + 2)),
    };
    asked.push(entry);
    return scoreAt(entry);
  };
  return { asked, score };
}

beforeEach(() => {
  record.built = [];
  record.faced = [];
});

describe("the safety ladder", () => {
  it("has more than one palette to check in the example spec", () => {
    expect(PALETTES.length).toBeGreaterThan(1);
    expect(generatedScenesBuilt()).toBe(true);
  });

  it("settles on level 0 when everything passes there, short link first, every palette in every light", async () => {
    const { asked, score } = scorer(() => 100);
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result).toEqual({
      ok: true,
      safety: 0,
      scores: {
        short: everyLight(SHORT_LINK).map(() => 100),
        long: everyLight(LONG_LINK).map(() => 100),
      },
    });
    expect(asked.map((a) => [a.link, a.colour, a.light])).toEqual([
      ...everyLight(SHORT_LINK),
      ...everyLight(LONG_LINK),
    ]);
    expect(record.built).toEqual([0]);
    // Each palette is built once a link and recoloured for each light
    expect(record.faced.map((f) => [f.link, f.colour])).toEqual([
      ...PALETTES.map((p) => [SHORT_LINK, p]),
      ...PALETTES.map((p) => [LONG_LINK, p]),
    ]);
  });

  it("checks the lights the page offers: day, golden and night", () => {
    expect([...SCAN_LIGHTS]).toEqual(["day", "golden", "night"]);
  });

  it("goes up a level when only the night fails, on the long link's last palette", async () => {
    const lastPalette = PALETTES.at(-1);
    const { asked, score } = scorer(({ colour, light, link, safety }) =>
      safety === 0 &&
      link === LONG_LINK &&
      colour === lastPalette &&
      light === "night"
        ? SCAN_BARS.long - 1
        : 100,
    );
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result.ok && result.safety).toBe(1);
    const levelZero = asked.filter((a) => a.safety === 0);
    expect(levelZero).toHaveLength(
      everyLight(SHORT_LINK).length + everyLight(LONG_LINK).length,
    );
    expect(levelZero.at(-1)).toMatchObject({
      colour: lastPalette,
      light: "night",
      link: LONG_LINK,
    });
  });

  it("goes up to level 2 when 0 and 1 fail", async () => {
    const { score } = scorer(({ safety }) => (safety < 2 ? 40 : 100));
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result.ok).toBe(true);
    expect(result.ok && result.safety).toBe(2);
    expect(record.built).toEqual([0, 1, 2]);
  });

  it("holds each link to its own bar: the long link's is enough there, not on the short one", async () => {
    const { score } = scorer(({ link, safety }) =>
      link === LONG_LINK
        ? SCAN_BARS.long
        : safety === 0
          ? SCAN_BARS.short - 1
          : SCAN_BARS.short,
    );
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result.ok && result.safety).toBe(1);
  });

  it("answers not scannable with the last level's scores when every level fails, and logs level 3", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const { score } = scorer(() => 10);
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result).toEqual({
      ok: false,
      reason: "not-scannable",
      scores: { short: [10], long: [] },
    });
    expect(record.built).toEqual([0, 1, 2, 3]);
    expect(errors).toHaveBeenCalledTimes(1);
    expect(String(errors.mock.calls[0]?.[0])).toContain(
      "scene_generate.level3_failed",
    );
    errors.mockRestore();
  });

  it("stops a level at its first score under the bar", async () => {
    // Level 0: the second palette at golden on the short link fails
    const { asked, score } = scorer(({ colour, light, safety }) =>
      safety === 0 && colour === "p1" && light === "golden" ? 50 : 100,
    );
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score,
    });
    expect(result.ok && result.safety).toBe(1);
    const levelZero = asked.filter((a) => a.safety === 0);
    expect(levelZero.map((a) => [a.colour, a.light])).toEqual([
      ...SCAN_LIGHTS.map((light) => ["p0", light]),
      ["p1", "day"],
      ["p1", "golden"],
    ]);
  });

  it("answers timeout once the deadline has passed, before or between scores", async () => {
    expect(
      await checkGeneratedScene(SPEC, ID, {
        deadlineMs: Date.now() - 1,
        score: () => 100,
      }),
    ).toEqual({ ok: false, reason: "timeout" });

    // The clock passes the deadline during the first score
    const deadlineMs = Date.now() + 1000;
    let now = deadlineMs - 1000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    const { asked, score } = scorer(() => {
      now = deadlineMs + 1;
      return 100;
    });
    try {
      const result = await checkGeneratedScene(SPEC, ID, { deadlineMs, score });
      expect(result).toEqual({ ok: false, reason: "timeout" });
      expect(asked).toHaveLength(1);
    } finally {
      clock.mockRestore();
    }
  });

  it("stops on the request's signal with its reason", async () => {
    const controller = new AbortController();
    const reason = new Error("the person went away");
    controller.abort(reason);
    await expect(
      checkGeneratedScene(SPEC, ID, {
        deadlineMs: far(),
        score: () => 100,
        signal: controller.signal,
      }),
    ).rejects.toBe(reason);

    const later = new AbortController();
    const { asked, score } = scorer(() => {
      later.abort(reason);
      return 100;
    });
    await expect(
      checkGeneratedScene(SPEC, ID, {
        deadlineMs: far(),
        score,
        signal: later.signal,
      }),
    ).rejects.toBe(reason);
    expect(asked).toHaveLength(1);
  });

  it("builds the scene as the page does: id gen:<id>, a key per level, at the score pill's width", async () => {
    const { score } = scorer(({ safety }) => (safety < 3 ? 0 : 100));
    const keys = new Set<string>();
    const ids = new Set<string>();
    const widths = new Set<number>();
    const scoreAll = (raster: object, link: string) => {
      const drawn = record.drawn.get(raster);
      if (drawn) {
        keys.add(drawn.key);
        ids.add(drawn.id);
        widths.add(drawn.width);
      }
      return score(raster, link);
    };
    const result = await checkGeneratedScene(SPEC, ID, {
      deadlineMs: far(),
      score: scoreAll,
    });
    expect(result.ok && result.safety).toBe(3);
    expect([...ids]).toEqual([`gen:${ID}`]);
    expect([...keys]).toEqual([0, 1, 2, 3].map((s) => `gen:${ID}:s${s}`));
    expect([...widths]).toEqual([SCORE_CODE_WIDTH]);
    // The page's build for the same id and level is the same definition
    for (const safety of [0, 1, 2, 3] as const) {
      expect(generatedScene(ID, SPEC, safety)).toMatchObject({
        id: `gen:${ID}`,
        key: `gen:${ID}:s${safety}`,
      });
    }
  });
});
