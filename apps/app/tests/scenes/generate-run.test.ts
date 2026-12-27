// POST /api/scenes/generate and its runner (lib/scenes/generate-run.ts),
// with a fake Vercel AI Gateway behind fetch (the app's real gateway client
// builds each request), a fake scan check in place of the scene side's, and
// in-memory tables. Every status the page handles, what each try records,
// and that only kept scenes count.
import { NextRequest } from "next/server";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";
import type {
  GeneratedSceneCheck,
  GeneratedSceneCheckResult,
} from "@/components/scene/generated/check-types";
import { fakeDb } from "../support/fake-db";
import { gatewayError, installFakeGateway } from "../support/fake-gateway";

const state = vi.hoisted(() => {
  process.env.AI_GATEWAY_API_KEY = "test-gateway-key";
  return {
    signedIn: true,
    role: "owner" as string,
    paid: "pro" as "free" | "pro" | "business",
    plan: null as null | "free" | "pro" | "business",
    /** What a running trial gives (getTrialPlanForScope) */
    trial: "free" as "free" | "pro" | "business",
    /** Rate limit keys that answer "blocked" */
    blocked: [] as string[],
    checked: [] as string[],
    /** The server's scan check (null: this server has none) */
    check: null as null | ((...args: unknown[]) => unknown),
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
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => new Map<string, { value: string }>(),
}));
vi.mock("@/lib/scope", async () => {
  const { UnauthorizedError } = await import("@/types/errors");
  const scope = () => {
    if (!state.signedIn) throw new UnauthorizedError();
    return { userId: "u1", organizationId: "ws-a", role: state.role };
  };
  return {
    getActiveScope: async () => scope(),
    getActiveWorkspace: async () => ({
      scope: scope(),
      workspace: { id: "ws-a", name: "Rosa's Café", role: state.role },
      user: { id: "u1", name: "Rosa", email: "rosa@example.com" },
      sessionWorkspaceId: null,
    }),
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
        limit: 3,
        remaining: blocked ? 0 : 2,
        reset: Date.now() + 60_000,
        pending: Promise.resolve(),
      };
    },
  }),
}));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => state.plan ?? state.paid,
  getPaidPlanForScope: async () => state.paid,
  getTrialPlanForScope: async () => state.trial,
}));
vi.mock("@/lib/scenes/scene-check", () => ({
  loadServerSceneCheck: async () => state.check,
}));

const { POST } = await import("@/app/api/scenes/generate/route");
const allowanceRoute = await import("@/app/api/scenes/allowance/route");
const { runSceneGenerate } = await import("@/lib/scenes/generate-run");
const { handleError } = await import("@/lib/error-response");
const { EXAMPLE_ANSWER, EXAMPLE_SPEC, modelAnswer, sceneRow, useSceneTable } =
  await import("./fixtures");

const gateway = installFakeGateway();
afterAll(() => {
  vi.unstubAllGlobals();
});

const PASSED: GeneratedSceneCheckResult = {
  ok: true,
  safety: 1,
  scores: { short: [100, 100], long: [91, 88] },
};
let check: Mock<GeneratedSceneCheck>;

const rows = () => fakeDb.rows("generatedScene") as Record<string, unknown>[];
const IP = "203.0.113.7";

function generate(
  body: unknown = { prompt: "a pepperoni pizza with mushrooms and olives" },
  signal?: AbortSignal,
) {
  return POST(
    new NextRequest("http://localhost/api/scenes/generate", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": IP },
      body: JSON.stringify(body),
      signal,
    }),
  );
}

async function allowance() {
  const response = await allowanceRoute.GET(
    new NextRequest("http://localhost/api/scenes/allowance"),
  );
  return response.json();
}

/** The runner called directly (for a short time budget), its error as the route would answer it. */
async function runWithBudget(
  left: number,
  signal = new AbortController().signal,
) {
  try {
    const result = await runSceneGenerate({
      scope: { userId: "u1", organizationId: "ws-a", role: "owner" },
      prompt: "a pepperoni pizza",
      req: new Request("http://localhost/api/scenes/generate", {
        headers: { "x-real-ip": IP },
      }),
      signal,
      check,
      // The request's 56 s budget with only `left` of it remaining.
      startedAt: Date.now() - (56_000 - left),
    });
    return Response.json(result);
  } catch (error) {
    return handleError(error);
  }
}

beforeEach(() => {
  fakeDb.resetAll();
  useSceneTable();
  gateway.reset();
  state.signedIn = true;
  state.role = "owner";
  state.paid = "pro";
  state.plan = null;
  state.trial = "free";
  state.blocked = [];
  state.checked = [];
  check = vi.fn<GeneratedSceneCheck>(async () => PASSED);
  state.check = check as never;
});

describe("POST /api/scenes/generate", () => {
  it("keeps a scene: stores the spec, safety, scores, tokens and cost, and uses one of the month's scenes", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    const response = await generate();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();

    const [row] = rows();
    if (!row) throw new Error("expected the try's row");
    expect(body).toEqual({
      scene: {
        id: row.publicId,
        name: EXAMPLE_SPEC.name,
        line: EXAMPLE_SPEC.line,
        spec: { ...EXAMPLE_SPEC, safety: 1 },
        createdAt: (row.createdAt as Date).toISOString(),
      },
      allowance: {
        plan: "pro",
        limit: 5,
        used: 1,
        remaining: 4,
        resetsAt: expect.stringMatching(/^\d{4}-\d{2}-01T00:00:00\.000Z$/),
      },
    });
    expect(body.scene.id).toMatch(/^[0-9A-Za-z]{12}$/);
    expect(rows()).toHaveLength(1);
    expect(row).toMatchObject({
      organizationId: "ws-a",
      userId: "u1",
      status: "ready",
      prompt: "a pepperoni pizza with mushrooms and olives",
      name: EXAMPLE_SPEC.name,
      spec: { ...EXAMPLE_SPEC, safety: 1 },
      safety: 1,
      scores: PASSED.ok ? PASSED.scores : null,
      plan: "pro",
      modelId: "google/gemini-3-flash",
      inputTokens: 1200,
      outputTokens: 600,
      // providerMetadata.gateway.cost "0.0041" (US$) in micro-dollars
      costMicros: 4100,
      failure: null,
    });
    expect(row.finishedAt).toBeInstanceOf(Date);

    // The check scored the same spec, by the public id, inside the budget.
    expect(check).toHaveBeenCalledTimes(1);
    const [spec, id, options] = check.mock.calls[0]!;
    expect(spec).toEqual(EXAMPLE_SPEC);
    expect(id).toBe(row.publicId);
    expect(options.deadlineMs).toBeGreaterThan(Date.now());
    expect(options.deadlineMs).toBeLessThanOrEqual(Date.now() + 25_000);

    expect((await allowance()).allowance).toMatchObject({
      used: 1,
      remaining: 4,
    });
  });

  it("asks the gateway for Google only, no prompt training, minimal thinking, at most 1,500 output tokens, one call", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    expect((await generate()).status).toBe(200);
    expect(gateway.calls).toHaveLength(1);
    const { body, headers } = gateway.calls[0]!;
    expect(body.providerOptions).toEqual({
      gateway: { disallowPromptTraining: true, only: ["google", "vertex"] },
      google: {
        thinkingConfig: { includeThoughts: false, thinkingLevel: "minimal" },
      },
    });
    expect(body.maxOutputTokens).toBe(1500);
    expect(headers["ai-language-model-id"]).toBe("google/gemini-3-flash");
    // The description goes as the user's message, the rules as the system's.
    const sent = JSON.stringify(body.prompt);
    expect(sent).toContain("a pepperoni pizza with mushrooms and olives");
    expect(sent).toContain("refusal");
  });

  it("writes the labels in the page's language, by its English name, and in English without one", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    const sentFor = async (body: Record<string, unknown>) => {
      gateway.calls.length = 0;
      expect(
        (
          await generate({
            prompt: "a pepperoni pizza with mushrooms and olives",
            ...body,
          })
        ).status,
      ).toBe(200);
      return JSON.stringify(gateway.calls[0]?.body.prompt);
    };
    expect(await sentFor({ locale: "fr" })).toContain(
      "Description: a pepperoni pizza with mushrooms and olives\\nLanguage: French",
    );
    expect(await sentFor({ locale: "ja" })).toContain("Language: Japanese");
    // Nothing sent, or a language QRdx doesn't have: the app's rule, here English
    expect(await sentFor({})).toContain("Language: English");
    expect(await sentFor({ locale: "xx" })).toContain("Language: English");
  });

  it("logs one line a try, without the description", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
      expect((await generate()).status).toBe(200);
      const lines = info.mock.calls
        .map(([line]) => String(line))
        .filter((line) => line.includes('"scene_generate.run"'));
      expect(lines).toHaveLength(1);
      const logged = JSON.parse(lines[0]!);
      expect(logged).toMatchObject({
        event: "scene_generate.run",
        outcome: "ready",
        safety: 1,
        costMicros: 4100,
        calls: 1,
      });
      expect(logged.modelMs).toBeGreaterThanOrEqual(0);
      expect(logged.checkMs).toBeGreaterThanOrEqual(0);
      expect(lines[0]).not.toContain("mushrooms and olives");
    } finally {
      info.mockRestore();
    }
  });

  it("answers 401 signed out, before any call or row", async () => {
    state.signedIn = false;
    const response = await generate();
    expect(response.status).toBe(401);
    expect(gateway.calls).toHaveLength(0);
    expect(rows()).toHaveLength(0);
  });

  it("answers 403 to a viewer", async () => {
    state.role = "viewer";
    const response = await generate();
    expect(response.status).toBe(403);
    expect(gateway.calls).toHaveLength(0);
    expect(rows()).toHaveLength(0);
  });

  it("answers 400 to a description under 3 or over 200 characters", async () => {
    expect((await generate({ prompt: "  ab  " })).status).toBe(400);
    expect((await generate({ prompt: "x".repeat(201) })).status).toBe(400);
    expect((await generate({})).status).toBe(400);
    expect(gateway.calls).toHaveLength(0);
  });

  it("rate limits per person and per IP", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    expect((await generate()).status).toBe(200);
    expect(state.checked).toEqual([
      "scene-generate:user:u1",
      `scene-generate:ip:${IP}`,
    ]);
    state.blocked = ["scene-generate:user:"];
    const response = await generate();
    expect(response.status).toBe(429);
    expect((await response.json()).code).toBe("RATE_LIMITED");
    expect(gateway.calls).toHaveLength(1);
  });

  it("answers 402 on Free, with the plan and reset date, before any row", async () => {
    state.paid = "free";
    const response = await generate();
    expect(response.status).toBe(402);
    const body = await response.json();
    expect(body).toMatchObject({
      code: "SUBSCRIPTION_REQUIRED",
      data: { plan: "free", limit: 0, used: 0 },
    });
    expect(body.message).toContain("Pro (5 a month) and Business (20 a month)");
    expect(body.data.resetsAt).toMatch(/-01T00:00:00\.000Z$/);
    expect(rows()).toHaveLength(0);
    expect(gateway.calls).toHaveLength(0);
  });

  it("answers 402 on a Pro trial: it starts with the first payment", async () => {
    state.paid = "free";
    state.plan = "pro";
    state.trial = "pro";
    const response = await generate();
    expect(response.status).toBe(402);
    const { allowance: shown } = await allowance();
    expect(shown).toMatchObject({ plan: "free", limit: 0, unpaidPlan: "pro" });
  });

  it("answers 402 on a Pro preview, which reads as Free: no payment is coming", async () => {
    state.paid = "free";
    state.plan = "pro";
    const response = await generate();
    expect(response.status).toBe(402);
    const { allowance: shown } = await allowance();
    expect(shown).toMatchObject({ plan: "free", limit: 0, unpaidPlan: null });
  });

  it("answers 402 on Pro with the month used up, pointing to Business", async () => {
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 5 }, () => sceneRow()),
    );
    const response = await generate();
    expect(response.status).toBe(402);
    const body = await response.json();
    expect(body).toMatchObject({
      code: "SUBSCRIPTION_REQUIRED",
      data: { plan: "pro", limit: 5, used: 5 },
    });
    expect(body.message).toContain("Business includes 20 a month");
    expect(gateway.calls).toHaveLength(0);
    expect(rows()).toHaveLength(5);
  });

  it("answers 429 on Business with the month used up (no plan above it)", async () => {
    state.paid = "business";
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 20 }, () => sceneRow({ plan: "business" })),
    );
    const response = await generate();
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      code: "SCENE_GENERATE_USED",
      data: { plan: "business", limit: 20, used: 20 },
    });
    expect(gateway.calls).toHaveLength(0);
  });

  it("refuses a description the screen catches with 422, no gateway call and no row", async () => {
    const response = await generate({ prompt: "our national flag on a hill" });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "SCENE_CONTENT_NOT_ALLOWED",
      data: { reason: "flag" },
    });
    expect(gateway.calls).toHaveLength(0);
    expect(rows()).toHaveLength(0);
  });

  it("answers 422 to the model's refusal, records its cost and doesn't count it", async () => {
    gateway.respondWith(() =>
      modelAnswer({ ...EXAMPLE_ANSWER, refused: true, refusal: "brand" }),
    );
    const response = await generate({
      prompt: "a fir in a famous sports team's colours",
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "SCENE_CONTENT_NOT_ALLOWED",
      data: { reason: "brand" },
    });
    expect(gateway.calls).toHaveLength(1);
    expect(rows()[0]).toMatchObject({
      status: "refused",
      failure: "refused:brand",
      costMicros: 4100,
      spec: null,
    });
    expect((await allowance()).allowance).toMatchObject({
      used: 0,
      remaining: 5,
    });
  });

  it("answers 422 'can't build that yet' to a subject no ground builds well, and doesn't count it", async () => {
    gateway.respondWith(() =>
      modelAnswer({ ...EXAMPLE_ANSWER, refused: true, refusal: "unsupported" }),
    );
    const response = await generate({ prompt: "a snowman on a hill" });
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body).toMatchObject({
      code: "SCENE_NOT_DRAWABLE",
      data: { reason: "unsupported" },
    });
    expect(body.message).toContain("We can't build that yet.");
    expect(body.message).toContain("Nothing was used from your allowance.");
    expect(rows()[0]).toMatchObject({
      status: "refused",
      failure: "refused:unsupported",
      spec: null,
    });
    expect((await allowance()).allowance).toMatchObject({
      used: 0,
      remaining: 5,
    });
  });

  it("refuses labels the model wrote that break the rules, like a refusal", async () => {
    gateway.respondWith(() =>
      modelAnswer({ ...EXAMPLE_ANSWER, name: "Temple Pizza" }),
    );
    const response = await generate();
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      data: { reason: "religious" },
    });
    expect(rows()[0]).toMatchObject({ status: "refused" });
  });

  it("repairs an answer once: the second call gets the issues, and both calls' cost is recorded", async () => {
    let call = 0;
    gateway.respondWith(() =>
      ++call === 1 ? modelAnswer("{ not json") : modelAnswer(EXAMPLE_ANSWER),
    );
    const response = await generate();
    expect(response.status).toBe(200);
    expect(gateway.calls).toHaveLength(2);
    const second = JSON.stringify(gateway.calls[1]!.body.prompt);
    expect(second).toContain("{ not json");
    const row = rows()[0]!;
    expect(row).toMatchObject({
      status: "ready",
      inputTokens: 2400,
      outputTokens: 1200,
    });
    // The unparsed answer has no gateway cost: tokens × the fallback price.
    expect(row.costMicros).toBeGreaterThan(4100);
  });

  it("answers 502 when the answer is still invalid after the repair: exactly two calls, not counted", async () => {
    gateway.respondWith(() => modelAnswer("not a scene at all"));
    const response = await generate();
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("SCENE_GENERATE_FAILED");
    expect(gateway.calls).toHaveLength(2);
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "invalid" });
    expect(rows()[0]!.costMicros).toBeGreaterThan(0);
    expect(check).not.toHaveBeenCalled();
    expect((await allowance()).allowance).toMatchObject({ used: 0 });
  });

  it("answers 502 when the gateway fails, without retrying", async () => {
    gateway.respondWith(() =>
      gatewayError(500, "internal_server_error", "upstream exploded"),
    );
    const response = await generate();
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("SCENE_GENERATE_FAILED");
    expect(gateway.calls).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "model" });
  });

  it("answers 422 when no safety level scans, keeps the scores and doesn't count it", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    const scores = { short: [64, 70], long: [40, 52] };
    check.mockResolvedValueOnce({ ok: false, reason: "not-scannable", scores });
    const response = await generate();
    expect(response.status).toBe(422);
    expect((await response.json()).code).toBe("SCENE_NOT_SCANNABLE");
    expect(rows()[0]).toMatchObject({
      status: "rejected",
      failure: "not-scannable",
      scores,
      spec: null,
      costMicros: 4100,
    });
    expect((await allowance()).allowance).toMatchObject({ used: 0 });
  });

  it("answers 504 when the check runs out of time", async () => {
    gateway.respondWith(() => modelAnswer(EXAMPLE_ANSWER));
    check.mockResolvedValueOnce({ ok: false, reason: "timeout" });
    const response = await generate();
    expect(response.status).toBe(504);
    expect((await response.json()).code).toBe("SCENE_GENERATE_TIMEOUT");
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "timeout" });
  });

  it("answers 499 when the person cancels, and marks the try failed", async () => {
    const controller = new AbortController();
    const fetchMock = globalThis.fetch as Mock;
    fetchMock.mockImplementationOnce(
      (_input: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
          controller.abort(new DOMException("Cancelled", "AbortError"));
        }),
    );
    const response = await generate(undefined, controller.signal);
    expect(response.status).toBe(499);
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "aborted" });
    expect(check).not.toHaveBeenCalled();
  });

  it("answers 503 paused once the month's spend cap is near, before any row or call", async () => {
    // US$20 by default; 19.99 spent across every workspace leaves less than one try.
    fakeDb.seed("generatedScene", [
      sceneRow({ organizationId: "ws-other", costMicros: 19_990_000 }),
    ]);
    const response = await generate();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.code).toBe("SCENE_GENERATE_PAUSED");
    expect(body.message).toMatch(/^Generate is paused until /);
    expect(gateway.calls).toHaveLength(0);
    expect(rows()).toHaveLength(1);
    expect(await allowance()).toMatchObject({ available: true, paused: true });
  });

  it("answers 429 after 10 tries in a day, whatever came of them", async () => {
    state.paid = "business";
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 10 }, () =>
        sceneRow({ status: "refused", failure: "refused:flag", spec: null }),
      ),
    );
    const response = await generate();
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      code: "SCENE_GENERATE_ATTEMPTS",
      data: { cap: "daily" },
    });
    expect(gateway.calls).toHaveLength(0);
  });

  it("answers 429 after twice the allowance of tries that kept nothing this month", async () => {
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 10 }, (_, i) =>
        sceneRow({
          userId: `member-${i}`,
          status: "rejected",
          failure: "not-scannable",
          spec: null,
        }),
      ),
    );
    const response = await generate();
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      code: "SCENE_GENERATE_ATTEMPTS",
      data: { cap: "failed" },
    });
  });

  it("answers 503 when this server has no scan check (Generate isn't offered)", async () => {
    state.check = null;
    const response = await generate();
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("AI_NOT_CONFIGURED");
    expect(await allowance()).toEqual({
      available: false,
      paused: false,
      signedIn: false,
      allowance: null,
    });
  });

  it("answers 503 before the table exists, and the allowance says not offered", async () => {
    fakeDb.missing("generatedScene");
    const response = await generate();
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("AI_NOT_CONFIGURED");
    expect((await allowance()).available).toBe(false);
  });
});

describe("the model's time budget", () => {
  it("answers 504 when the model call runs out of time", async () => {
    const fetchMock = globalThis.fetch as Mock;
    fetchMock.mockImplementationOnce(
      (_input: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    // 4.2 s left: 3 s are kept for the check, so the model gets 1.2 s.
    const started = Date.now();
    const response = await runWithBudget(4200);
    expect(response.status).toBe(504);
    expect(Date.now() - started).toBeLessThan(5000);
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "timeout" });
  });

  it("answers 504 without calling the model when too little time is left", async () => {
    const response = await runWithBudget(3500);
    expect(response.status).toBe(504);
    expect(gateway.calls).toHaveLength(0);
    expect(rows()[0]).toMatchObject({ status: "failed", failure: "timeout" });
  });
});

describe("GET /api/scenes/allowance", () => {
  it("never answers 401: signed out is an answer", async () => {
    state.signedIn = false;
    expect(await allowance()).toEqual({
      available: true,
      paused: false,
      signedIn: false,
      allowance: null,
    });
  });

  it("gives the workspace, its allowance and whether the role may generate", async () => {
    fakeDb.seed("generatedScene", [sceneRow()]);
    expect(await allowance()).toEqual({
      available: true,
      paused: false,
      signedIn: true,
      allowance: {
        plan: "pro",
        limit: 5,
        used: 1,
        remaining: 4,
        resetsAt: expect.any(String),
        workspace: { id: "ws-a", name: "Rosa's Café" },
        canGenerate: true,
        unpaidPlan: null,
      },
    });
    state.role = "viewer";
    expect((await allowance()).allowance.canGenerate).toBe(false);
  });
});

describe("switched off", () => {
  /** The routes as a fresh import sees `env`; call `restore` when done. */
  async function freshRoutes(env: Record<string, string | undefined>) {
    const saved = Object.fromEntries(
      Object.keys(env).map((key) => [key, process.env[key]]),
    );
    const apply = (values: Record<string, string | undefined>) => {
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    };
    apply(env);
    vi.resetModules();
    const route = await import("@/app/api/scenes/generate/route");
    const allowanceGet = (await import("@/app/api/scenes/allowance/route")).GET;
    return {
      post: () =>
        route.POST(
          new NextRequest("http://localhost/api/scenes/generate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ prompt: "a snowy fir" }),
          }),
        ),
      allowance: async () =>
        (
          await allowanceGet(
            new NextRequest("http://localhost/api/scenes/allowance"),
          )
        ).json(),
      restore: () => apply(saved),
    };
  }

  it.each([
    ["without AI_GATEWAY_API_KEY", { AI_GATEWAY_API_KEY: undefined }],
    ["with SCENE_GENERATE_ENABLED=0", { SCENE_GENERATE_ENABLED: "0" }],
    ["with SCENE_GENERATE_ENABLED=false", { SCENE_GENERATE_ENABLED: "false" }],
  ])(
    "answers 503 %s, before the session, the body or the gateway",
    async (_name, env) => {
      const routes = await freshRoutes(env);
      try {
        state.signedIn = false;
        const response = await routes.post();
        expect(response.status).toBe(503);
        expect((await response.json()).code).toBe("AI_NOT_CONFIGURED");
        expect(gateway.calls).toHaveLength(0);
        expect(await routes.allowance()).toMatchObject({ available: false });
      } finally {
        routes.restore();
      }
    },
  );
});
