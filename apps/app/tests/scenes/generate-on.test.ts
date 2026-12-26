// Generate as released: the real switch (SCENE_GENERATE_RELEASED in
// packages/availability/releases.ts), not forced either way. It's on, in the
// one place the rules read too, so a deployment with the gateway key offers
// it unless SCENE_GENERATE_ENABLED switches it off; a generated scene's share
// link opens that scene; the page sends Generate's copy; the account export
// includes generated scenes. tests/scenes/generate-off.test.ts and its
// neighbours hold what switching it back off does.
import { describe, expect, it, vi } from "vitest";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);

const { SCENE_GENERATE_RELEASED } = await import("@repo/availability/releases");
const availability = await import("@repo/availability");
const { decodeSceneQuery } = await import("@/lib/scene-link");
const { SCENES_PAGE_MESSAGES } = await import(
  "@/components/scene/page-messages"
);

const ID = "a1B2c3D4e5F6";

const ctx = (env: Record<string, string>) =>
  ({ env, onVercel: true, production: true }) as Parameters<
    typeof availability.computeFeatures
  >[0];

describe("the switch", () => {
  it("is on, in one place the rules read too", () => {
    expect(SCENE_GENERATE_RELEASED).toBe(true);
    expect(availability.SCENE_GENERATE_RELEASED).toBe(true);
  });
});

describe("availability", () => {
  it("is offered where the gateway key is set, unless switched off", () => {
    const on = (env: Record<string, string>) =>
      availability.computeFeatures(ctx(env)).sceneGenerate;
    expect(on({ AI_GATEWAY_API_KEY: "x" })).toBe(true);
    expect(on({ AI_GATEWAY_API_KEY: "x", SCENE_GENERATE_ENABLED: "1" })).toBe(
      true,
    );
    expect(on({ AI_GATEWAY_API_KEY: "x", SCENE_GENERATE_ENABLED: "0" })).toBe(
      false,
    );
    expect(
      on({ AI_GATEWAY_API_KEY: "x", SCENE_GENERATE_ENABLED: "false" }),
    ).toBe(false);
    expect(on({})).toBe(false);
  });

  it("tells the browser it's there where it's offered", () => {
    const features = availability.computeFeatures(
      ctx({ AI_GATEWAY_API_KEY: "x" }),
    );
    expect(
      availability.toPublicAvailability(features).unavailable,
    ).not.toContain("sceneGenerate");
  });
});

describe("a generated scene's share link", () => {
  it("opens that scene", () => {
    const opened = decodeSceneQuery(`?gen=${ID}&s=2`);
    expect(opened.gen).toBe(ID);
    expect(opened.safety).toBe(2);
  });
});

describe("the scenes page", () => {
  it("sends Generate's copy", () => {
    expect(SCENES_PAGE_MESSAGES).toContain("qrScenes.generate");
  });
});

describe("the account export", () => {
  it("includes generated scenes", async () => {
    const { exportEntries } = await import("@/lib/account/export/entries");
    const paths = exportEntries("u1").map((entry) => entry.path);
    expect(paths).toContain("generated-scenes.json");
  });
});
