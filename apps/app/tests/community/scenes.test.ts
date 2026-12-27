// QR Sekai scenes in the community (type "scene"): what an item may hold
// (lib/community/scene-items.ts), publishing one (lib/community/
// scene-publish.ts: who may, duplicates, the official looks, the scan check,
// what a copy of a generated scene keeps private), a remix's credit, and
// the use count (lib/community/scene-uses.ts). In-memory tables; the scan
// checks are fakes (the real ones are tested in tests/scene).
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/log-error", () => ({ logError: vi.fn() }));
vi.mock("@repo/rate-limit", () => ({
  createRateLimiter: () => ({ limit: async () => ({ success: true }) }),
  slidingWindow: () => null,
}));

import {
  defaultChoice,
  HERO_CHOICES,
  isReleasedScene,
  LIGHT_BACKDROPS,
  LIGHT_IDS,
  RELEASED_SCENES,
} from "@/components/scene/catalog";
import type { GeneratedSceneCheck } from "@/components/scene/generated/check-types";
import { PublishError } from "@/lib/community/publish";
import { getItem, listScenes, sitemapItems } from "@/lib/community/queries";
import {
  COMMUNITY_SCENE_LINE,
  isOfficialLook,
  officialScenePayload,
  readScenePayload,
  type ScenePayload,
  sceneChoiceOf,
  sceneDuplicateKey,
  sceneHref,
} from "@/lib/community/scene-items";
import {
  type PublishSceneInput,
  publishScene,
  SceneAccessError,
} from "@/lib/community/scene-publish";
import { recordSceneUse } from "@/lib/community/scene-uses";
import { decodeCommunityQuery, encodeSceneQuery } from "@/lib/scene-link";
import { EXAMPLE_SPEC, sceneRow, useSceneTable } from "../scenes/fixtures";
import { fakeDb } from "../support/fake-db";

const HIDDEN = Object.keys(HERO_CHOICES).find((id) => !isReleasedScene(id));

/** The castle in its rose palette: a look of a member's own. */
const ROSE = {
  colour: "rose",
  light: "golden",
  backdrop: LIGHT_BACKDROPS.golden,
} as const;

/** A generated scene check that passes at `safety`, counting its calls. */
function generatedCheck(
  answer: Awaited<ReturnType<GeneratedSceneCheck>> = {
    ok: true,
    safety: 1,
    scores: { short: [100, 98], long: [88, 80] },
  },
) {
  return vi.fn<GeneratedSceneCheck>(async () => answer);
}

function person(id: string) {
  return {
    id,
    name: id.replace("u_", ""),
    email: `${id}@example.com`,
    image: null,
    banned: false,
    banExpires: null,
  };
}

const builtIn = (
  patch: Partial<PublishSceneInput> = {},
): PublishSceneInput => ({
  userId: "u_ana",
  source: { kind: "built-in", id: "castle" },
  look: ROSE,
  details: { name: "Rose castle" },
  scope: async () => ({ organizationId: "ws-a", role: "member" }),
  check: null,
  ...patch,
});

beforeEach(() => {
  fakeDb.resetAll();
  fakeDb.unique("communityProfile", "handle");
  fakeDb.unique("communityItem", "type", "slug");
  fakeDb.unique("communityUse", "itemId", "userId", "kind", "day");
  fakeDb.defaults("communityProfile", {
    handle: null,
    bio: null,
    avatarUrl: null,
    verifiedAt: null,
    status: "active",
    workspaceId: null,
  });
  fakeDb.defaults("communityItem", {
    likeCount: 0,
    saveCount: 0,
    useCount: 0,
    remixCount: 0,
    featuredAt: null,
    remixedFromLabel: null,
    removedAt: null,
  });
  fakeDb.seed("user", [person("u_ana"), person("u_bob"), person("u_cy")]);
  useSceneTable();
});

describe("a scene item's payload", () => {
  it("is a released scene in one of its own palettes, a light and a backdrop", () => {
    expect(
      readScenePayload({ scene: { kind: "built-in", id: "castle" }, ...ROSE }),
    ).not.toBeNull();
    // Another scene's palette, a scene that isn't released, an extra key
    expect(
      readScenePayload({
        scene: { kind: "built-in", id: "castle" },
        ...ROSE,
        colour: "mars",
      }),
    ).toBeNull();
    expect(HIDDEN).toBeTruthy();
    expect(
      readScenePayload({ scene: { kind: "built-in", id: HIDDEN }, ...ROSE }),
    ).toBeNull();
    expect(
      readScenePayload({
        scene: { kind: "built-in", id: "castle" },
        ...ROSE,
        link: "https://example.com",
      }),
    ).toBeNull();
    expect(
      readScenePayload({
        scene: { kind: "built-in", id: "castle" },
        ...ROSE,
        light: "dusk",
      }),
    ).toBeNull();
  });

  it("is a copy of a generated scene under a seed of its own, in one of its palettes", () => {
    const copy = {
      scene: {
        kind: "generated",
        seed: "Ab3dEf6hIj9k",
        safety: 1,
        spec: EXAMPLE_SPEC,
      },
      colour: "p1",
      light: "night",
      backdrop: LIGHT_BACKDROPS.night,
    };
    expect(readScenePayload(copy)).not.toBeNull();
    expect(
      readScenePayload({ ...copy, colour: `p${EXAMPLE_SPEC.palettes.length}` }),
    ).toBeNull();
    expect(
      readScenePayload({ ...copy, scene: { ...copy.scene, seed: "short" } }),
    ).toBeNull();
    expect(
      readScenePayload({ ...copy, scene: { ...copy.scene, safety: 4 } }),
    ).toBeNull();
    expect(
      readScenePayload({
        ...copy,
        scene: { ...copy.scene, spec: { ...EXAMPLE_SPEC, palettes: [] } },
      }),
    ).toBeNull();
  });

  it("is a duplicate of another by what's drawn: not its seed, level or words", () => {
    const a = readScenePayload({
      scene: {
        kind: "generated",
        seed: "Ab3dEf6hIj9k",
        safety: 1,
        spec: EXAMPLE_SPEC,
      },
      colour: "p0",
      light: "day",
      backdrop: LIGHT_BACKDROPS.day,
    }) as ScenePayload;
    const b = readScenePayload({
      scene: {
        kind: "generated",
        seed: "Zz9yXx8wVv7u",
        safety: 2,
        spec: {
          ...EXAMPLE_SPEC,
          name: "Another name",
          line: "Another line for the same scene.",
          palettes: EXAMPLE_SPEC.palettes.map((palette) => ({
            ...palette,
            name: "Renamed",
          })),
        },
      },
      colour: "p0",
      light: "day",
      backdrop: LIGHT_BACKDROPS.day,
    }) as ScenePayload;
    expect(sceneDuplicateKey(a)).toEqual(sceneDuplicateKey(b));
    expect(sceneDuplicateKey(a)).not.toEqual(
      sceneDuplicateKey({ ...a, light: "night" }),
    );
  });

  it("opens /sekai on its look: a built-in by its query, a copy by its item", () => {
    const own = officialScenePayload("castle");
    expect(isOfficialLook(own)).toBe(true);
    expect(sceneHref(own, "castle", true)).toBe(
      `/sekai${encodeSceneQuery(defaultChoice("castle"))}`,
    );
    const rose = readScenePayload({
      scene: { kind: "built-in", id: "castle" },
      ...ROSE,
    }) as ScenePayload;
    expect(isOfficialLook(rose)).toBe(false);
    expect(sceneHref(rose, "rose-castle", false)).toMatch(
      /^\/sekai\?scene=castle&.*colour=rose.*&from=rose-castle$/,
    );
    const copy = readScenePayload({
      scene: {
        kind: "generated",
        seed: "Ab3dEf6hIj9k",
        safety: 2,
        spec: EXAMPLE_SPEC,
      },
      colour: "p1",
      light: "night",
      backdrop: LIGHT_BACKDROPS.night,
    }) as ScenePayload;
    const href = sceneHref(copy, "night-pizza", false);
    expect(href).not.toContain("gen=");
    expect(decodeCommunityQuery(href.slice("/sekai".length))).toEqual({
      slug: "night-pizza",
      safety: 2,
      colour: "p1",
      light: "night",
      backdrop: LIGHT_BACKDROPS.night,
    });
    expect(sceneChoiceOf(copy)).toMatchObject({
      gen: "Ab3dEf6hIj9k",
      colour: "p1",
      safety: 2,
    });
  });
});

describe("publishing a built-in scene", () => {
  it("goes in as a released look, in the member's look, with no scan run", async () => {
    // A generated scene's check, there to show it isn't asked
    const check = generatedCheck();
    const item = await publishScene(builtIn({ check }));
    expect(check).not.toHaveBeenCalled();
    const row = fakeDb.find("communityItem", { id: item.id });
    expect(row).toMatchObject({
      type: "scene",
      name: "Rose castle",
      status: "published",
      payload: { scene: { kind: "built-in", id: "castle" }, ...ROSE },
      facets: { releasedLook: true },
      scanScore: null,
    });
    expect(item).toMatchObject({ seed: null, safety: null });
  });

  it("accepts every released look of every released scene (all checked in the browser at release)", async () => {
    let looks = 0;
    let published = 0;
    for (const id of RELEASED_SCENES) {
      for (const colour of HERO_CHOICES[id].colours) {
        for (const light of LIGHT_IDS) {
          looks++;
          const look = { colour, light, backdrop: LIGHT_BACKDROPS[light] };
          const attempt = publishScene(
            builtIn({
              source: { kind: "built-in", id },
              look,
              details: { name: `${id} ${colour} ${light}` },
            }),
          );
          if (isOfficialLook({ scene: { kind: "built-in", id }, ...look })) {
            // The scene's own look is its official item already
            await expect(attempt).rejects.toMatchObject({
              code: "ALREADY_PUBLISHED",
            });
          } else {
            await expect(attempt).resolves.toMatchObject({ type: "scene" });
            published++;
          }
        }
      }
    }
    // Every look but each scene's own (its official item) went in
    expect(looks).toBeGreaterThan(RELEASED_SCENES.length);
    expect(published).toBeGreaterThanOrEqual(looks - RELEASED_SCENES.length);
    // The two looks a raster in Node scores under Chrome's 92 go in too
    const bengaluru = fakeDb
      .rows("communityItem")
      .map((row) => row.payload as ScenePayload)
      .filter(
        (payload) =>
          payload.scene.kind === "built-in" &&
          payload.scene.id === "bengaluru" &&
          payload.colour === "jacaranda",
      )
      .map((payload) => payload.light);
    expect(bengaluru).toEqual(expect.arrayContaining(["day", "golden"]));
  });

  it("is refused in the scene's own look, which is already its official item", async () => {
    const own = officialScenePayload("castle");
    await expect(
      publishScene(
        builtIn({
          look: {
            colour: own.colour,
            light: own.light,
            backdrop: own.backdrop,
          },
        }),
      ),
    ).rejects.toMatchObject({ code: "ALREADY_PUBLISHED", slug: "castle" });
    expect(fakeDb.rows("communityItem")).toHaveLength(0);
  });

  it("is refused twice in the same look", async () => {
    const first = await publishScene(builtIn());
    const again = publishScene(
      builtIn({ userId: "u_bob", details: { name: "My castle" } }),
    );
    await expect(again).rejects.toMatchObject({
      code: "ALREADY_PUBLISHED",
      slug: first.slug,
    });
    expect(fakeDb.rows("communityItem")).toHaveLength(1);
  });

  it("refuses a hidden scene, another scene's palette and a made-up light", async () => {
    for (const patch of [
      { source: { kind: "built-in" as const, id: HIDDEN as string } },
      { look: { ...ROSE, colour: "mars" } },
      { look: { ...ROSE, light: "dusk" } },
    ]) {
      await expect(publishScene(builtIn(patch))).rejects.toBeInstanceOf(
        PublishError,
      );
    }
    expect(fakeDb.rows("communityItem")).toHaveLength(0);
  });

  it("credits the member's item it came from, while it's the same scene", async () => {
    const bobs = await publishScene(
      builtIn({ userId: "u_bob", details: { name: "Bob's castle" } }),
    );
    const mine = await publishScene(
      builtIn({
        source: { kind: "built-in", id: "castle", from: bobs.slug },
        look: { ...ROSE, light: "night", backdrop: LIGHT_BACKDROPS.night },
        details: { name: "Castle at night" },
      }),
    );
    expect(fakeDb.find("communityItem", { id: mine.id })).toMatchObject({
      remixedFromItemId: bobs.id,
      remixedFromLabel: "Bob's castle by bob",
    });
    const other = await publishScene(
      builtIn({
        source: { kind: "built-in", id: "rocket", from: bobs.slug },
        look: { colour: "mars", light: "day", backdrop: LIGHT_BACKDROPS.day },
        details: { name: "Red rocket" },
      }),
    );
    expect(
      fakeDb.find("communityItem", { id: other.id })?.remixedFromItemId ?? null,
    ).toBeNull();
  });
});

describe("publishing a generated scene", () => {
  const SEED = "Cop1ed5eed00";
  const generated = (patch: Partial<PublishSceneInput> = {}) =>
    ({
      userId: "u_ana",
      source: { kind: "generated", id: "Pub000000001", seed: SEED },
      look: { colour: "p1", light: "night", backdrop: LIGHT_BACKDROPS.night },
      details: { name: "Night pizza", description: "For a pizza place" },
      scope: async () => ({ organizationId: "ws-a", role: "member" }),
      check: generatedCheck(),
      ...patch,
    }) satisfies PublishSceneInput;

  beforeEach(() => {
    fakeDb.seed("generatedScene", [
      sceneRow({
        id: "row_scene",
        publicId: "Pub000000001",
        organizationId: "ws-a",
        prompt: "a private description of my own restaurant",
      }),
    ]);
  });

  it("goes in as a copy under its own seed, checked on every palette and light", async () => {
    const check = generatedCheck();
    const item = await publishScene(generated({ check }));
    expect(check).toHaveBeenCalledTimes(1);
    const [spec, seed] = check.mock.calls[0] ?? [];
    expect(seed).toBe(SEED);
    expect(spec).toMatchObject({ palettes: EXAMPLE_SPEC.palettes });
    expect(item).toMatchObject({ seed: SEED, safety: 1 });
    const row = fakeDb.find("communityItem", { id: item.id });
    expect(row).toMatchObject({
      type: "scene",
      sourceKind: "generated_scene",
      sourceId: "row_scene",
      payload: {
        scene: { kind: "generated", seed: SEED, safety: 1 },
        colour: "p1",
        light: "night",
      },
      facets: { scores: { short: 98, long: 80 } },
    });
    const payload = readScenePayload(row?.payload) as ScenePayload;
    expect(
      payload.scene.kind === "generated" && payload.scene.spec,
    ).toMatchObject({
      name: "Night pizza",
      line: COMMUNITY_SCENE_LINE,
      safety: 1,
    });
  });

  it("still needs the full scene check: with none on this server it isn't published", async () => {
    await expect(
      publishScene(generated({ check: null })),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(fakeDb.rows("communityItem")).toHaveLength(0);
  });

  it("never stores or shows what the workspace wrote: its description, its line, its public id", async () => {
    const item = await publishScene(generated());
    const stored = JSON.stringify(
      fakeDb.find("communityItem", { id: item.id }),
    );
    expect(stored).not.toContain("private description");
    expect(stored).not.toContain(EXAMPLE_SPEC.line);
    expect(stored).not.toContain("Pub000000001");
    const page = await getItem("scene", item.slug, null);
    expect(JSON.stringify(page)).not.toContain(EXAMPLE_SPEC.line);
    expect(page?.scene).toMatchObject({ kind: "generated", base: null });
  });

  it("may be published only by members of the workspace that made it", async () => {
    for (const scope of [
      { organizationId: "ws-b", role: "owner" as const },
      { organizationId: "ws-a", role: "viewer" as const },
    ]) {
      const check = generatedCheck();
      await expect(
        publishScene(generated({ scope: async () => scope, check })),
      ).rejects.toBeInstanceOf(SceneAccessError);
      expect(check).not.toHaveBeenCalled();
    }
    for (const role of ["owner", "admin", "member"] as const) {
      fakeDb.rows("communityItem").length = 0;
      await expect(
        publishScene(
          generated({
            scope: async () => ({ organizationId: "ws-a", role }),
          }),
        ),
      ).resolves.toMatchObject({ seed: SEED });
    }
  });

  it("is refused when it doesn't scan, or the check runs out of time", async () => {
    await expect(
      publishScene(
        generated({
          check: generatedCheck({
            ok: false,
            reason: "not-scannable",
            scores: null,
          }),
        }),
      ),
    ).rejects.toMatchObject({ code: "SCAN_GATE" });
    const timeout = publishScene(
      generated({ check: generatedCheck({ ok: false, reason: "timeout" }) }),
    );
    await expect(timeout).rejects.toMatchObject({ code: "SCAN_GATE" });
    await expect(timeout).rejects.toSatisfy(
      (error: PublishError) =>
        error.messageIn({ sceneCheckTimeout: "timeout" } as never) ===
        "timeout",
    );
    expect(fakeDb.rows("communityItem")).toHaveLength(0);
  });

  it("is refused under a seed that's taken, or one that is the scene's public id", async () => {
    await publishScene(generated());
    for (const seed of [SEED, "Pub000000001", "not-a-seed"]) {
      await expect(
        publishScene(
          generated({
            source: { kind: "generated", id: "Pub000000001", seed },
            look: { colour: "p0", light: "day", backdrop: LIGHT_BACKDROPS.day },
          }),
        ),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    }
  });

  it("is refused a second time in the same look, whatever its seed", async () => {
    await publishScene(generated());
    const check = generatedCheck();
    await expect(
      publishScene(
        generated({
          source: {
            kind: "generated",
            id: "Pub000000001",
            seed: "An0therSeed1",
          },
          details: { name: "Same pizza" },
          check,
        }),
      ),
    ).rejects.toMatchObject({ code: "ALREADY_PUBLISHED" });
    expect(check).not.toHaveBeenCalled();
  });

  it("goes again from the community as a remix: the original's seed, credited", async () => {
    const original = await publishScene(generated());
    const check = generatedCheck({
      ok: true,
      safety: 2,
      scores: { short: [99], long: [77] },
    });
    const remix = await publishScene(
      generated({
        userId: "u_cy",
        source: { kind: "community", slug: original.slug },
        look: { colour: "p0", light: "day", backdrop: LIGHT_BACKDROPS.day },
        details: { name: "Day pizza" },
        // Anyone may remix a member's scene: no workspace asked
        scope: async () => {
          throw new Error("no workspace for a remix");
        },
        check,
      }),
    );
    expect(remix).toMatchObject({ seed: SEED, safety: 2 });
    expect(fakeDb.find("communityItem", { id: remix.id })).toMatchObject({
      remixedFromItemId: original.id,
      remixedFromLabel: "Night pizza by ana",
    });
  });
});

describe("the QR Sekai tab", () => {
  it("lists the released scenes from code, then members' scenes", async () => {
    await publishScene(builtIn());
    const cards = await listScenes({ limit: 48 });
    const official = cards.filter((card) => card.isOfficial);
    expect(official.map((card) => card.slug)).toEqual([...RELEASED_SCENES]);
    expect(official.every((card) => card.scene?.picture)).toBe(true);
    expect(cards.find((card) => !card.isOfficial)).toMatchObject({
      type: "scene",
      name: "Rose castle",
      scene: { kind: "built-in", base: "castle", colour: "rose" },
    });
    expect(await getItem("scene", "castle", null)).toMatchObject({
      isOfficial: true,
      scene: { href: `/sekai${encodeSceneQuery(defaultChoice("castle"))}` },
    });
  });

  it("puts members' scenes in the community's sitemap, and takes a removed one out", async () => {
    const kept = await publishScene(builtIn());
    const removed = await publishScene(
      builtIn({
        look: { ...ROSE, light: "night", backdrop: LIGHT_BACKDROPS.night },
        details: { name: "Castle at night" },
      }),
    );
    const row = fakeDb.find("communityItem", { id: removed.id });
    if (row) row.status = "removed";
    const listed = (await sitemapItems()).filter(
      (entry) => entry.type === "scene",
    );
    expect(listed.map((entry) => entry.slug)).toEqual([kept.slug]);
  });
});

describe("a scene's use count", () => {
  it("counts a signed-in person once a day, an address once a day signed out", async () => {
    const item = await publishScene(builtIn());
    const now = new Date("2026-12-27T10:00:00Z");
    expect(
      await recordSceneUse({ slug: item.slug, userId: "u_bob", now }),
    ).toBe(true);
    expect(
      await recordSceneUse({ slug: item.slug, userId: "u_bob", now }),
    ).toBe(false);
    expect(
      await recordSceneUse({
        slug: item.slug,
        userId: null,
        seenToday: async () => false,
        now,
      }),
    ).toBe(true);
    expect(
      await recordSceneUse({
        slug: item.slug,
        userId: null,
        seenToday: async () => true,
        now,
      }),
    ).toBe(false);
    const tomorrow = new Date("2026-12-28T10:00:00Z");
    expect(
      await recordSceneUse({ slug: item.slug, userId: "u_bob", now: tomorrow }),
    ).toBe(true);
    expect(fakeDb.find("communityItem", { id: item.id })?.useCount).toBe(3);
  });

  it("counts nothing for an official scene or one taken out of the community", async () => {
    expect(await recordSceneUse({ slug: "castle", userId: "u_bob" })).toBe(
      false,
    );
    const item = await publishScene(builtIn());
    const row = fakeDb.find("communityItem", { id: item.id });
    if (row) row.status = "removed";
    expect(await recordSceneUse({ slug: item.slug, userId: "u_bob" })).toBe(
      false,
    );
    expect(fakeDb.rows("communityUse")).toHaveLength(0);
  });
});

describe("/sekai's reads (app/api/sekai/community)", () => {
  const get = async (slug: string) => {
    const { GET } = await import("@/app/api/sekai/community/[slug]/route");
    return GET(
      new NextRequest(`http://localhost/api/sekai/community/${slug}`),
      { params: Promise.resolve({ slug }) },
    );
  };

  it("give a member's scene by its slug, and 404 once it's out of the community", async () => {
    const item = await publishScene(builtIn());
    const found = await get(item.slug);
    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({
      slug: item.slug,
      name: "Rose castle",
      by: "ana",
      payload: { scene: { kind: "built-in", id: "castle" }, ...ROSE },
    });
    const row = fakeDb.find("communityItem", { id: item.id });
    if (row) row.status = "removed";
    // The page says so and shows the castle with the person's link
    expect((await get(item.slug)).status).toBe(404);
    expect((await get("castle")).status).toBe(404);
    expect((await get("Not A Slug")).status).toBe(404);
  });

  it("put members' scenes on the shelf, not the official ones", async () => {
    const item = await publishScene(builtIn());
    const { GET } = await import("@/app/api/sekai/community/route");
    const response = await GET(
      new NextRequest("http://localhost/api/sekai/community"),
    );
    const body = (await response.json()) as { items: { slug: string }[] };
    expect(body.items.map((entry) => entry.slug)).toEqual([item.slug]);
  });
});
