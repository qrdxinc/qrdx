// A generated scene's public view (GET /api/scenes/{id}), its delete
// (DELETE /api/scenes/{id}) and the workspace's list (GET /api/scenes/mine).
// The public view is what share links and embeds load: a ready scene's
// spec, never its prompt, workspace, person, scores or cost. Works with
// Generate switched off. In-memory tables, no database.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => {
  // Generate off on this server: viewing must not need it.
  delete process.env.AI_GATEWAY_API_KEY;
  return {
    signedIn: true,
    role: "owner",
    workspace: "ws-a",
    blocked: [] as string[],
    checked: [] as string[],
  };
});

// Generate as built, with its release switch on (packages/availability/
// releases.ts SCENE_GENERATE_RELEASED, on since its release), forced so these
// tests hold either way; tests/scenes/generate-off.test.ts holds it off
vi.mock("@repo/availability/releases", () => ({
  SCENE_GENERATE_RELEASED: true,
}));
vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/scope", async () => {
  const { UnauthorizedError } = await import("@/types/errors");
  return {
    getActiveScope: async () => {
      if (!state.signedIn) throw new UnauthorizedError();
      return {
        userId: "u1",
        organizationId: state.workspace,
        role: state.role,
      };
    },
  };
});
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async (key: string) => {
      state.checked.push(key);
      const blocked = state.blocked.some((prefix) => key.startsWith(prefix));
      return {
        success: !blocked,
        limit: 120,
        remaining: blocked ? 0 : 119,
        reset: Date.now() + 60_000,
        pending: Promise.resolve(),
      };
    },
  }),
}));

vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => "pro",
  getPaidPlanForScope: async () => "pro",
}));

const sceneRoute = await import("@/app/api/scenes/[id]/route");
const mineRoute = await import("@/app/api/scenes/mine/route");
const { EXAMPLE_SPEC, sceneRow, useSceneTable } = await import("./fixtures");

const IP = "198.51.100.4";
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const view = (id: string) =>
  sceneRoute.GET(
    new NextRequest(`http://localhost/api/scenes/${id}`, {
      headers: { "x-real-ip": IP },
    }),
    params(id),
  );
const remove = (id: string) =>
  sceneRoute.DELETE(
    new NextRequest(`http://localhost/api/scenes/${id}`, { method: "DELETE" }),
    params(id),
  );
const mine = async (cursor?: string) =>
  mineRoute.GET(
    new NextRequest(
      `http://localhost/api/scenes/mine${cursor ? `?cursor=${cursor}` : ""}`,
    ),
  );
const rows = () => fakeDb.rows("generatedScene") as Record<string, unknown>[];

beforeEach(() => {
  fakeDb.resetAll();
  useSceneTable();
  state.signedIn = true;
  state.role = "owner";
  state.workspace = "ws-a";
  state.blocked = [];
  state.checked = [];
});

describe("GET /api/scenes/{id}", () => {
  it("gives a ready scene's spec, name and line, cached, with nothing private", async () => {
    const createdAt = new Date("2026-12-10T08:00:00Z");
    fakeDb.seed("generatedScene", [
      sceneRow({ publicId: "Abc123XYZ789", createdAt }),
    ]);
    const response = await view("Abc123XYZ789");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=300, s-maxage=3600",
    );
    const body = await response.json();
    expect(body).toEqual({
      id: "Abc123XYZ789",
      name: EXAMPLE_SPEC.name,
      line: EXAMPLE_SPEC.line,
      spec: EXAMPLE_SPEC,
      createdAt: "2026-12-10T08:00:00.000Z",
    });
    const text = JSON.stringify(body);
    for (const secret of [
      "a pepperoni pizza",
      "ws-a",
      "u1",
      "costMicros",
      "scores",
      "prompt",
      "organizationId",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(state.checked).toEqual([`scene-view:ip:${IP}`]);
  });

  it.each([
    ["pending", { status: "pending", spec: null, name: null }],
    ["failed", { status: "failed", failure: "timeout", spec: null }],
    ["refused", { status: "refused", failure: "refused:flag", spec: null }],
    ["rejected", { status: "rejected", failure: "not-scannable", spec: null }],
    ["deleted", { status: "deleted", spec: null, name: null, prompt: "" }],
  ])("answers 404 for a %s scene", async (_status, patch) => {
    fakeDb.seed("generatedScene", [
      sceneRow({ publicId: "Abc123XYZ789", ...patch }),
    ]);
    const response = await view("Abc123XYZ789");
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("NOT_FOUND");
  });

  it("answers 404 for an unknown id or one that isn't an id, without reading the table for the latter", async () => {
    expect((await view("Zzz999Zzz999")).status).toBe(404);
    fakeDb.missing("generatedScene");
    expect((await view("../../etc")).status).toBe(404);
    expect((await view("short")).status).toBe(404);
  });

  it("answers 404 before the table exists", async () => {
    fakeDb.missing("generatedScene");
    expect((await view("Abc123XYZ789")).status).toBe(404);
  });

  it("answers 404 when a stored spec no longer parses", async () => {
    fakeDb.seed("generatedScene", [
      sceneRow({ publicId: "Abc123XYZ789", spec: { version: 1, name: "x" } }),
    ]);
    expect((await view("Abc123XYZ789")).status).toBe(404);
  });

  it("is rate limited per IP", async () => {
    state.blocked = ["scene-view:ip:"];
    const response = await view("Abc123XYZ789");
    expect(response.status).toBe(429);
  });
});

describe("DELETE /api/scenes/{id}", () => {
  it("deletes the workspace's scene: 204, its spec, name and prompt cleared, and it still counts", async () => {
    fakeDb.seed("generatedScene", [sceneRow({ publicId: "Abc123XYZ789" })]);
    const response = await remove("Abc123XYZ789");
    expect(response.status).toBe(204);
    expect(rows()[0]).toMatchObject({
      status: "deleted",
      spec: null,
      name: null,
      prompt: "",
      // What it cost stays recorded.
      costMicros: 4100,
    });
    // Old links show the plain code: the view is gone.
    expect((await view("Abc123XYZ789")).status).toBe(404);

    const { getSceneAllowance } = await import("@/lib/scenes/allowance");
    expect(
      await getSceneAllowance({ userId: "u1", organizationId: "ws-a" }),
    ).toMatchObject({ used: 1 });
  });

  it("answers 404 for another workspace's scene and leaves it alone", async () => {
    fakeDb.seed("generatedScene", [
      sceneRow({ publicId: "Abc123XYZ789", organizationId: "ws-b" }),
    ]);
    expect((await remove("Abc123XYZ789")).status).toBe(404);
    expect(rows()[0]).toMatchObject({ status: "ready" });
  });

  it("answers 404 for a scene already deleted or never kept", async () => {
    fakeDb.seed("generatedScene", [
      sceneRow({ publicId: "Abc123XYZ789", status: "deleted", spec: null }),
      sceneRow({ publicId: "Def456UVW012", status: "failed", spec: null }),
    ]);
    expect((await remove("Abc123XYZ789")).status).toBe(404);
    expect((await remove("Def456UVW012")).status).toBe(404);
  });

  it("answers 401 signed out and 403 to a viewer", async () => {
    fakeDb.seed("generatedScene", [sceneRow({ publicId: "Abc123XYZ789" })]);
    state.signedIn = false;
    expect((await remove("Abc123XYZ789")).status).toBe(401);
    state.signedIn = true;
    state.role = "viewer";
    expect((await remove("Abc123XYZ789")).status).toBe(403);
    expect(rows()[0]).toMatchObject({ status: "ready" });
  });
});

describe("GET /api/scenes/mine", () => {
  it("lists the workspace's ready scenes, newest first, 24 a page, with the first palette as a swatch", async () => {
    const base = Date.parse("2026-12-01T00:00:00Z");
    fakeDb.seed("generatedScene", [
      ...Array.from({ length: 30 }, (_, i) =>
        sceneRow({
          publicId: `Scene${String(i).padStart(7, "0")}`,
          createdAt: new Date(base + i * 60_000),
        }),
      ),
      sceneRow({ publicId: "OtherWs00001", organizationId: "ws-b" }),
      sceneRow({ publicId: "Deleted00001", status: "deleted", spec: null }),
      sceneRow({ publicId: "Pending00001", status: "pending", spec: null }),
    ]);
    const first = await mine();
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("private, no-store");
    const page1 = await first.json();
    expect(page1.items).toHaveLength(24);
    expect(page1.items[0]).toEqual({
      id: "Scene0000029",
      name: EXAMPLE_SPEC.name,
      swatch: EXAMPLE_SPEC.palettes[0]?.family,
      createdAt: new Date(base + 29 * 60_000).toISOString(),
    });
    expect(page1.nextCursor).toEqual(expect.any(String));

    const page2 = await (await mine(page1.nextCursor)).json();
    expect(page2.items.map((item: { id: string }) => item.id)).toEqual(
      Array.from(
        { length: 6 },
        (_, i) => `Scene${String(5 - i).padStart(7, "0")}`,
      ),
    );
    expect(page2.nextCursor).toBeNull();
  });

  it("breaks ties on the same moment by id, so no scene is skipped or repeated", async () => {
    const at = new Date("2026-12-05T10:00:00Z");
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 30 }, (_, i) =>
        sceneRow({
          publicId: `Tie${String(i).padStart(9, "0")}`,
          createdAt: at,
        }),
      ),
    );
    const page1 = await (await mine()).json();
    const page2 = await (await mine(page1.nextCursor)).json();
    const ids = [...page1.items, ...page2.items].map(
      (item: { id: string }) => item.id,
    );
    expect(new Set(ids).size).toBe(30);
  });

  it("starts over on a cursor that isn't one, is empty before the table exists, and needs a session", async () => {
    fakeDb.seed("generatedScene", [sceneRow({ publicId: "Abc123XYZ789" })]);
    expect((await (await mine("garbage")).json()).items).toHaveLength(1);
    fakeDb.missing("generatedScene");
    expect(await (await mine()).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    state.signedIn = false;
    expect((await mine()).status).toBe(401);
  });
});
