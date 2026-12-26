// Generate (a 3D scene from a description) switched back off: the rollback,
// SCENE_GENERATE_RELEASED = false in packages/availability/releases.ts.
// Generate is released, so these tests force the switch off (vi.mock below)
// and hold that turning it off still closes everything, while it's off:
// - no deployment offers it, whatever its variables say;
// - every route under app/api/scenes answers 404 before it reads the
//   session, the body, the rate limits, the database or the model;
// - a share link to a generated scene (?gen=…) opens a built-in scene, and
//   the page asks the server nothing about one;
// - the account export doesn't read generated scenes.
// tests/scenes/generate-on.test.ts holds the real switch, on; Generate's own
// tests force it on and test the feature itself.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const touched = vi.hoisted(() => {
  // A server where Generate would otherwise run: the gateway key is set
  process.env.AI_GATEWAY_API_KEY = "test-gateway-key";
  process.env.SCENE_GENERATE_ENABLED = "1";
  return {
    database: [] as string[],
    scope: 0,
    session: 0,
    limits: 0,
    check: 0,
  };
});

// The rollback: the switch off, whatever the code ships with
vi.mock("@repo/availability/releases", () => ({
  SCENE_GENERATE_RELEASED: false,
}));
vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
// The database: every read of it is recorded (and passed to the in-memory
// stand-in, so code that only builds queries still can)
vi.mock("@repo/database", async () => {
  const { repoDatabase } = await import("../support/fake-db");
  const real = repoDatabase.database as Record<string | symbol, unknown>;
  return {
    ...repoDatabase,
    database: new Proxy(real, {
      get(target, key) {
        touched.database.push(String(key));
        return target[key];
      },
    }),
  };
});
vi.mock("@repo/auth/server", () => ({
  auth: {
    api: {
      getSession: async () => {
        touched.session++;
        return null;
      },
    },
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/scope", () => {
  const scope = () => {
    touched.scope++;
    return { userId: "u1", organizationId: "ws-a", role: "owner" };
  };
  return {
    getActiveScope: async () => scope(),
    getActiveWorkspace: async () => ({
      scope: scope(),
      workspace: { id: "ws-a", name: "Acme", role: "owner" },
      user: { id: "u1", name: "Ana", email: "ana@example.com" },
      sessionWorkspaceId: null,
    }),
  };
});
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => {
      touched.limits++;
      return {
        success: true,
        limit: 10,
        remaining: 9,
        reset: Date.now() + 60_000,
        pending: Promise.resolve(),
      };
    },
  }),
}));
vi.mock("@/lib/scenes/scene-check", () => ({
  loadServerSceneCheck: async () => {
    touched.check++;
    return null;
  },
}));

const { SCENE_GENERATE_RELEASED } = await import("@repo/availability/releases");
const availability = await import("@repo/availability");
const { decodeSceneQuery } = await import("@/lib/scene-link");
const { DEFAULT_HERO, defaultChoice, RELEASED_SCENES } = await import(
  "@/components/scene/catalog"
);
const { loadGeneratedScene } = await import(
  "@/components/scene/generate/generated-scenes"
);

/** Next's notFound(): a 404, served like a route that doesn't exist. */
const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";

const ID = "a1B2c3D4e5F6";
const url = (path: string) => `http://localhost:3000${path}`;

let fetches: string[] = [];

beforeEach(() => {
  touched.database = [];
  touched.scope = 0;
  touched.session = 0;
  touched.limits = 0;
  touched.check = 0;
  fetches = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    fetches.push(String(input instanceof Request ? input.url : input));
    return Promise.reject(new Error("no network in this test"));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the switch", () => {
  it("is off here, in one place the rules read too", () => {
    expect(SCENE_GENERATE_RELEASED).toBe(false);
    expect(availability.SCENE_GENERATE_RELEASED).toBe(false);
  });
});

describe("availability", () => {
  const ctx = (env: Record<string, string>) => ({
    env,
    onVercel: true,
    production: true,
  });

  it("offers it on no deployment, whatever its variables say", () => {
    const envs: Record<string, string>[] = [
      { AI_GATEWAY_API_KEY: "x" },
      { AI_GATEWAY_API_KEY: "x", SCENE_GENERATE_ENABLED: "1" },
      { AI_GATEWAY_API_KEY: "x", SCENE_GENERATE_ENABLED: "true" },
    ];
    for (const env of envs) {
      const features = availability.computeFeatures(
        ctx(env) as Parameters<typeof availability.computeFeatures>[0],
      );
      expect(features.sceneGenerate, JSON.stringify(env)).toBe(false);
      expect(availability.toPublicAvailability(features).unavailable).toContain(
        "sceneGenerate",
      );
    }
  });

  it("tells an admin why: not released yet", () => {
    const reason = availability.featureUnusableReason(
      "sceneGenerate",
      ctx({ AI_GATEWAY_API_KEY: "x" }) as Parameters<
        typeof availability.featureUnusableReason
      >[1],
    );
    expect(reason).toContain("until it's released");
    expect(reason).toContain("SCENE_GENERATE_RELEASED");
  });
});

describe("Generate's routes", () => {
  const params = { params: Promise.resolve({ id: ID }) };

  /** What a call ends with: Next's 404, or what else it threw or answered. */
  const ending = async (call: () => Promise<Response>) => {
    try {
      const response = await call();
      return `answered ${response.status}`;
    } catch (error) {
      return (error as { digest?: string }).digest ?? String(error);
    }
  };

  const expectUntouched = () => {
    expect(touched.database).toEqual([]);
    expect(touched.session).toBe(0);
    expect(touched.scope).toBe(0);
    expect(touched.limits).toBe(0);
    expect(touched.check).toBe(0);
    expect(fetches).toEqual([]);
  };

  it("GET /api/scenes/{id} (a share link's scene) is a 404, before the rate limit and the database", async () => {
    const { GET } = await import("@/app/api/scenes/[id]/route");
    expect(
      await ending(() =>
        GET(new NextRequest(url(`/api/scenes/${ID}`)), params),
      ),
    ).toBe(NOT_FOUND);
    expectUntouched();
  });

  it("DELETE /api/scenes/{id} is a 404, before the session and the database", async () => {
    const { DELETE } = await import("@/app/api/scenes/[id]/route");
    expect(
      await ending(() =>
        DELETE(
          new NextRequest(url(`/api/scenes/${ID}`), { method: "DELETE" }),
          params,
        ),
      ),
    ).toBe(NOT_FOUND);
    expectUntouched();
  });

  it("GET /api/scenes/allowance is a 404, before the availability check, the session and the database", async () => {
    const { GET } = await import("@/app/api/scenes/allowance/route");
    expect(
      await ending(() => GET(new NextRequest(url("/api/scenes/allowance")))),
    ).toBe(NOT_FOUND);
    expectUntouched();
  });

  it("POST /api/scenes/generate is a 404, before the session, the body, the database and the model", async () => {
    const { POST } = await import("@/app/api/scenes/generate/route");
    expect(
      await ending(() =>
        POST(
          new NextRequest(url("/api/scenes/generate"), {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ prompt: "a fir in the snow" }),
          }),
        ),
      ),
    ).toBe(NOT_FOUND);
    expectUntouched();
  });

  it("GET /api/scenes/mine is a 404, before the session and the database", async () => {
    const { GET } = await import("@/app/api/scenes/mine/route");
    expect(
      await ending(() => GET(new NextRequest(url("/api/scenes/mine")))),
    ).toBe(NOT_FOUND);
    expectUntouched();
  });
});

describe("a generated scene's share link", () => {
  it("opens a built-in scene: the gen is ignored", () => {
    const opened = decodeSceneQuery(`?gen=${ID}&s=2&colour=p1&backdrop=sage`);
    expect(opened.gen).toBeUndefined();
    expect(opened.safety).toBeUndefined();
    expect(opened).toEqual({ ...defaultChoice(), backdrop: "sage" });
    // With a released scene beside it, that scene
    const other = RELEASED_SCENES.at(-1) ?? DEFAULT_HERO;
    expect(decodeSceneQuery(`?scene=${other}&gen=${ID}`)).toEqual(
      defaultChoice(other),
    );
  });

  it("asks the server nothing: a generated scene reads as missing", async () => {
    expect(await loadGeneratedScene(ID)).toEqual({ status: "missing" });
    expect(fetches).toEqual([]);
  });
});

describe("the account export", () => {
  it("doesn't read generated scenes", async () => {
    const { exportEntries } = await import("@/lib/account/export/entries");
    const entries = exportEntries("u1");
    expect(entries.length).toBeGreaterThan(0);
    const paths = entries.map((entry) => entry.path);
    expect(paths).not.toContain("generated-scenes.json");
    for (const entry of entries) {
      expect(`${entry.title} ${entry.description}`).not.toMatch(
        /generated 3D scene|generated_scene/i,
      );
    }
  });
});
