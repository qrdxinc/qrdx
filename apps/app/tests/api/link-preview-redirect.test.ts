// Link previews at the short link (/q/<slug>, and /<slug> on a custom
// domain): a chat or social app's link-preview bot gets the owner's card
// (lib/link-preview); people, and bots of codes without a preview, get
// exactly what they got before. Runs the real pipeline against in-memory
// tables, like short-links.test.ts.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  afterQueue: [] as (() => unknown)[],
}));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    state.afterQueue.push(task);
  },
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 120,
      remaining: 119,
      reset: Date.now() + 10_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("@/lib/events/emit", () => ({
  emitScanRecorded: async () => {},
}));

const route = await import("@/app/q/[slug]/route");

const NOW = new Date("2026-12-21T12:00:00Z");
const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const SLACK = "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)";
const APPLE_MESSAGES =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0";
const GOOGLEBOT =
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const PREVIEW = {
  title: "Spring menu",
  description: "Seasonal dishes, served until June",
  image: "https://cafe.example/card.png",
};

function seedCode(overrides: Record<string, unknown> = {}) {
  fakeDb.seed("qrCode", [
    {
      id: "code_1",
      userId: "u_alice",
      organizationId: null,
      slug: "Menu123",
      slugScope: "",
      kind: "redirect",
      destinationUrl: "https://www.cafe.example/menu?table=4",
      domainId: null,
      isActive: true,
      archivedAt: null,
      deletedAt: null,
      scanCount: 0,
      lastScannedAt: null,
      passwordHash: null,
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      pausedAt: null,
      fallbackUrl: null,
      routing: null,
      utm: null,
      pixels: null,
      linkPreview: PREVIEW,
      frozenAt: null,
      title: "Menu",
      updatedAt: new Date("2026-10-01T00:00:00Z"),
      ...overrides,
    },
  ]);
}

async function visit(
  ua: string,
  {
    method = "GET",
    url = "http://localhost:3000/q/Menu123",
    headers = {},
  }: {
    method?: "GET" | "HEAD" | "POST";
    url?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const request = new NextRequest(new URL(url), {
    method,
    headers: { "user-agent": ua, "x-real-ip": "203.0.113.7", ...headers },
  });
  const handler =
    method === "HEAD" ? route.HEAD : method === "POST" ? route.POST : route.GET;
  const response = await handler(request, {
    params: Promise.resolve({ slug: "Menu123" }),
  });
  for (const task of state.afterQueue.splice(0)) await task();
  return response;
}

const scansRecorded = () => fakeDb.rows("qrScan").length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.afterQueue = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a code with a link preview", () => {
  it("shows a link-preview bot the owner's card, and records no scan", async () => {
    seedCode();
    const response = await visit(SLACK);
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBe(null);
    expect(response.headers.get("cache-control")).toBe("private, max-age=300");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    const html = await response.text();
    expect(html).toContain(`<meta property="og:title" content="Spring menu">`);
    expect(html).toContain(
      `<meta property="og:description" content="Seasonal dishes, served until June">`,
    );
    expect(html).toContain(
      `<meta property="og:image" content="https://cafe.example/card.png">`,
    );
    // The link that was shared, so no app re-reads the destination's own tags.
    expect(html).toContain(
      `<meta property="og:url" content="http://localhost:3000/q/Menu123">`,
    );
    expect(html).toContain(
      `<meta property="og:site_name" content="cafe.example">`,
    );
    expect(scansRecorded()).toBe(0);
  });

  it("does the same for Apple Messages' preview fetcher", async () => {
    seedCode();
    const response = await visit(APPLE_MESSAGES);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("og:title");
    expect(scansRecorded()).toBe(0);
  });

  it("answers a bot's HEAD the same way", async () => {
    seedCode();
    const response = await visit(SLACK, { method: "HEAD" });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
  });

  it("still sends people straight to the destination and counts the scan", async () => {
    seedCode();
    const response = await visit(PHONE);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.cafe.example/menu?table=4",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(scansRecorded()).toBe(1);
  });

  it("still redirects search engines", async () => {
    seedCode();
    const response = await visit(GOOGLEBOT);
    expect(response.status).toBe(302);
    expect(scansRecorded()).toBe(0);
  });

  it("names nothing about where a password-protected code goes", async () => {
    seedCode({ passwordHash: "$2a$10$abcdefghijklmnopqrstuv" });
    const response = await visit(SLACK);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<meta property="og:title" content="Spring menu">`);
    expect(html).toContain(
      `<meta property="og:site_name" content="localhost:3000">`,
    );
    expect(html).not.toContain("cafe.example/menu");
    expect(html).not.toContain("www.cafe.example");
    expect(scansRecorded()).toBe(0);
  });

  it("keeps a paused code's answer: no card", async () => {
    seedCode({ pausedAt: new Date("2026-12-01T00:00:00Z") });
    const response = await visit(SLACK);
    expect(response.status).toBe(410);
    expect(await response.text()).not.toContain("og:title");
  });

  it("keeps an expired code's fallback: no card", async () => {
    seedCode({
      expiresAt: new Date("2026-12-01T00:00:00Z"),
      fallbackUrl: "https://cafe.example/closed",
    });
    const response = await visit(SLACK);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://cafe.example/closed",
    );
  });

  it("keeps a code over its scan limit ended: no card", async () => {
    seedCode({ scanLimit: 10, scanCount: 10 });
    const response = await visit(SLACK);
    expect(response.status).toBe(410);
  });

  it("keeps an archived code switched off: no card", async () => {
    seedCode({ archivedAt: new Date("2026-12-01T00:00:00Z") });
    const response = await visit(SLACK);
    expect(response.status).not.toBe(200);
    expect(await response.text()).not.toContain("og:title");
  });

  it("names the hosted page's short link for a page code", async () => {
    seedCode({ kind: "page" });
    const html = await (await visit(SLACK)).text();
    expect(html).toContain(
      `<meta property="og:site_name" content="localhost:3000">`,
    );
  });

  it("uses the custom domain's own link as og:url", async () => {
    seedCode({ domainId: "dom_1", slugScope: "dom_1" });
    const response = await visit(SLACK, {
      url: "https://links.cafe.example/q/Menu123",
      headers: { "x-qrdx-custom-domain": "dom_1" },
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      `<meta property="og:url" content="https://links.cafe.example/Menu123">`,
    );
  });
});

describe("the shared link behind a rewrite", () => {
  it("names the custom domain the visitor asked for, from the forwarded host", async () => {
    seedCode({
      domainId: "dom_1",
      slugScope: "dom_1",
      passwordHash: "$2a$10$abcdefghijklmnopqrstuv",
    });
    const response = await visit(SLACK, {
      url: "http://localhost:3000/q/Menu123",
      headers: {
        "x-qrdx-custom-domain": "dom_1",
        "x-forwarded-host": "links.cafe.example",
        "x-forwarded-proto": "https",
      },
    });
    const html = await response.text();
    expect(html).toContain(
      `<meta property="og:url" content="https://links.cafe.example/Menu123">`,
    );
    expect(html).toContain(
      `<meta property="og:site_name" content="links.cafe.example">`,
    );
  });
});

describe("a code without a link preview", () => {
  it("redirects link-preview bots as before, without a scan", async () => {
    seedCode({ linkPreview: null });
    const response = await visit(SLACK);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.cafe.example/menu?table=4",
    );
    expect(scansRecorded()).toBe(0);
  });

  it("treats a broken stored preview as none", async () => {
    seedCode({ linkPreview: { title: 42 } });
    const response = await visit(SLACK);
    expect(response.status).toBe(302);
  });
});

describe("before the link_preview column exists (the SQL not applied)", () => {
  it("still redirects people and counts the scan: their query never reads it", async () => {
    seedCode();
    fakeDb.missingColumn("qrCode", "linkPreview");
    const response = await visit(PHONE);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.cafe.example/menu?table=4",
    );
    expect(scansRecorded()).toBe(1);
  });

  it("gives a link-preview bot today's redirect instead of failing", async () => {
    seedCode();
    fakeDb.missingColumn("qrCode", "linkPreview");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await visit(SLACK);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.cafe.example/menu?table=4",
    );
    expect(scansRecorded()).toBe(0);
    warn.mockRestore();
  });

  it("keeps the custom-domain short link and the hosted page's code working", async () => {
    seedCode({ domainId: "dom_1", slugScope: "dom_1", kind: "page" });
    fakeDb.missingColumn("qrCode", "linkPreview");
    const response = await visit(PHONE, {
      url: "https://links.cafe.example/q/Menu123",
      headers: { "x-qrdx-custom-domain": "dom_1" },
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/p/Menu123");
  });
});

describe("the query every scan runs", () => {
  it("doesn't select link_preview", async () => {
    const { redirectCodeColumns } = await import("@/lib/redirect/code");
    expect(Object.keys(redirectCodeColumns)).not.toContain("linkPreview");
  });
});
