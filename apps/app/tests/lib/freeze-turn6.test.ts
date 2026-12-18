// What the first real render of the freeze showed (the badge itself is
// rendered in freeze-turn6-badge.test.tsx) (freeze-render-result.md):
// frozen rows carry a "Frozen" badge in every layout, a frozen code offers
// no control the server refuses, a paused or expired frozen code says both
// things and can be resumed, the keep page uses one date format and shows
// the drop budget before anything was dropped, a page whose only opener is
// frozen gets a message about the page, an exempt workspace's two counts are
// both explained, and the ending email's preview shows its extra sentence.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({ plan: "free" as "free" | "pro" }));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock(
  "@repo/database/schema",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 30,
      remaining: 29,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => state.plan,
}));
vi.mock("@/app/(app)/dashboard/domains/_lib/domains", () => ({
  getDomainRefs: async () => new Map(),
  assertBindableDomains: async () => {},
}));
vi.mock("@/app/(app)/dashboard/themes/_lib/queries", () => ({
  getDefaultThemeStyle: async () => null,
}));
vi.mock("@/lib/events/emit", () => ({
  emitCodesCreated: () => {},
  emitCodeUpdated: () => {},
}));
vi.mock("@/ee/audit-log/record", () => ({ recordAuditEvent: () => {} }));

const { fakeDb } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT, FROZEN_PAGE_MESSAGE, KEPT_COOLDOWN_DAYS } =
  await import("@/lib/freeze/rule");
const { assertPageNotFrozen, chooseKeptCodes, keptChangeBudget, syncFreeze } =
  await import("@/lib/freeze/server");
const { getCode } = await import("@/app/(app)/dashboard/codes/_lib/qr-codes");
const { endedReason } = await import("@/lib/redirect/lifecycle");
const { codeMenuState, needsStatusBadge } = await import(
  "@/app/(app)/dashboard/codes/_components/row-state"
);
const { formatDate } = await import(
  "@/app/(app)/dashboard/codes/_components/format"
);
const { ProPreviewEndingEmail } = await import(
  "@repo/email/templates/pro-preview-ending"
);

const USER = "u_alice";
const ORG = ownWorkspaceId(USER);
const scope = { userId: USER, organizationId: ORG, role: "owner" } as never;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(FREEZE_EFFECTIVE_AT.getTime() + 5 * DAY);
const AFTER = new Date(FREEZE_EFFECTIVE_AT.getTime() + DAY);
const LIMIT = 3;

function seedWorkspace(
  movedToFreeAt: Date | null,
  freezeExemptAt: Date | null = null,
) {
  fakeDb.seed("organization", [
    {
      id: ORG,
      name: "Alice",
      slug: "alice",
      logo: null,
      createdAt: new Date("2025-01-01T00:00:00Z"),
      metadata: null,
      movedToFreeAt,
      freezeExemptAt,
    },
  ]);
}

function seedCodes(
  count: number,
  {
    prefix = "code",
    createdAt = new Date("2026-11-01T00:00:00Z"),
    scans = 0,
    patch = {} as Record<string, unknown>,
  } = {},
) {
  fakeDb.seed(
    "qrCode",
    Array.from({ length: count }, (_, i) => ({
      id: `${prefix}_${i}`,
      userId: USER,
      organizationId: ORG,
      slug: `${prefix}${i}abcde`,
      slugScope: "",
      destinationUrl: `https://example.com/${prefix}/${i}`,
      title: null,
      contentType: "url",
      style: null,
      domainId: null,
      isActive: true,
      archivedAt: null,
      scanCount: scans + i,
      lastScannedAt: null,
      kind: "redirect",
      pageId: null,
      folderId: null,
      notes: null,
      isFavorite: false,
      passwordHash: null,
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      pausedAt: null,
      fallbackUrl: null,
      routing: null,
      utm: null,
      pixels: null,
      deletedAt: null,
      webRiskRecheckAt: null,
      createdVia: "dashboard",
      frozenAt: null,
      keptOnFreeAt: null,
      keptLeftAt: null,
      createdAt: new Date(createdAt.getTime() + i * 3_600_000),
      updatedAt: createdAt,
      ...patch,
    })),
  );
}

type Row = { id: string; expiresAt: Date | null; pageId: string | null };
const row = (id: string) => fakeDb.find("qrCode", { id }) as Row;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.plan = "free";
});
afterEach(() => vi.useRealTimers());

const view = (over: Record<string, unknown> = {}) =>
  ({
    id: "code_x",
    status: "active",
    frozen: false,
    paused: false,
    ended: null,
    pausedAt: null,
    archivedAt: null,
    deletedAt: null,
    heldForReview: false,
    ...over,
  }) as never;

describe("1: a frozen row needs its badge, in every layout", () => {
  it("and so do paused and ended rows; a plain active row doesn't", () => {
    expect(needsStatusBadge(view({ frozen: true }))).toBe(true);
    expect(needsStatusBadge(view({ pausedAt: NOW }))).toBe(true);
    expect(needsStatusBadge(view({ ended: "expired" }))).toBe(true);
    expect(needsStatusBadge(view())).toBe(false);
  });
});

describe("2 and 3: what a frozen code's menu offers", () => {
  it("hides the controls the server refuses and keeps pause, archive and the rest", () => {
    const frozen = codeMenuState(view({ frozen: true }), true);
    expect(frozen).toMatchObject({
      frozen: true,
      editable: false,
      pausable: true,
      paused: false,
    });
    const plain = codeMenuState(view(), true);
    expect(plain).toMatchObject({ frozen: false, editable: true });
    const viewer = codeMenuState(view(), false);
    expect(viewer).toMatchObject({ editable: false, pausable: false });
  });

  it("knows a paused code from the code page's view and from a list row", () => {
    expect(codeMenuState(view({ paused: true }), true).paused).toBe(true);
    expect(codeMenuState(view({ pausedAt: NOW, tags: [] }), true).paused).toBe(
      true,
    );
  });
});

describe("10: an expired code reads as expired", () => {
  it("in the lifecycle's pure reason and in the code's view", async () => {
    const base = {
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      scanCount: 3,
      pausedAt: null,
    };
    expect(endedReason(base, { now: NOW })).toBeNull();
    expect(
      endedReason(
        { ...base, expiresAt: new Date(NOW.getTime() - 1) },
        { now: NOW },
      ),
    ).toBe("expired");
    expect(endedReason({ ...base, scanLimit: 3 }, { now: NOW })).toBe(
      "scan-limit",
    );
    expect(
      endedReason(
        { ...base, startsAt: new Date(NOW.getTime() + DAY) },
        { now: NOW },
      ),
    ).toBe("not-started");
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    row("code_0").expiresAt = new Date(NOW.getTime() - DAY);
    await syncFreeze(scope);
    const code = await getCode(scope, "code_0");
    expect(code.frozen).toBe(true);
    expect(code.ended).toBe("expired");
    expect((await getCode(scope, "code_2")).ended).toBeNull();
  });
});

describe("4 and 5: the keep page's dates and budget", () => {
  it("shows the whole budget before anything was dropped", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(await keptChangeBudget(scope, LIMIT)).toEqual({
      dropsLeft: LIMIT,
      resetAt: null,
    });
  });

  it("writes dates the way the rest of the app does", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_4"] });
    const again = formatDate(
      new Date(NOW.getTime() + KEPT_COOLDOWN_DAYS * DAY),
    );
    expect(again).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    await expect(
      chooseKeptCodes(scope, { keep: ["code_4"], drop: ["code_0"] }),
    ).rejects.toThrow(again);
    // The nine other kept codes leave too: the week's budget is used up.
    await chooseKeptCodes(scope, {
      keep: [],
      drop: Array.from({ length: LIMIT - 1 }, (_, i) => `code_${i + 2}`),
    });
    await expect(
      chooseKeptCodes(scope, { keep: [], drop: ["code_0"] }),
    ).rejects.toThrow(again);
  });
});

describe("8: publishing a page whose only opener is frozen", () => {
  it("answers a message about the page", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2, { patch: { kind: "page" } });
    row("code_0").pageId = "page_frozen";
    await syncFreeze(scope);
    await expect(
      assertPageNotFrozen(scope, "page_frozen"),
    ).rejects.toMatchObject({
      status: 402,
      code: "CODE_FROZEN",
      message: FROZEN_PAGE_MESSAGE,
    });
    expect(FROZEN_PAGE_MESSAGE).toMatch(/page/);
    expect(FROZEN_PAGE_MESSAGE).not.toMatch(/^This code is frozen/);
  });
});

describe("9: an exempt workspace's two counts", () => {
  it("the status carries both: every active code and the ones that count", async () => {
    seedWorkspace(new Date("2027-01-10T00:00:00Z"), FREEZE_EFFECTIVE_AT);
    seedCodes(50, {
      prefix: "old",
      createdAt: new Date("2025-03-01T00:00:00Z"),
      scans: 1000,
    });
    seedCodes(30, {
      prefix: "new",
      createdAt: new Date("2026-12-22T00:00:00Z"),
    });
    vi.setSystemTime(new Date("2027-01-11T00:00:00Z"));
    const status = await syncFreeze(scope);
    expect(status).toMatchObject({
      exempt: true,
      active: 80,
      counted: 30,
      frozen: 30 - LIMIT,
      limit: LIMIT,
    });
  });
});

describe("7: the ending email's preview", () => {
  it("renders the sentence about codes over the limit", () => {
    const props = ProPreviewEndingEmail.PreviewProps;
    expect(props.codesOverLimitFreeze).toBe(true);
    expect(new Date(props.endsAt).getTime()).toBeGreaterThanOrEqual(
      FREEZE_EFFECTIVE_AT.getTime(),
    );
  });
});

describe("the notice and the keep page's intro", () => {
  // Sentences end in a full stop; the "How it works" link isn't one.
  const sentences = (text: string) =>
    (text.replace(/<link>.*?<\/link>/g, "").match(/[.!?](\s|$)/g) ?? []).length;
  it("are two short sentences with a link to how it works", () => {
    const notice = en.app.dashboard.codes.frozenNotice;
    const keep = en.app.dashboard.codes.keep;
    expect(sentences(notice.body)).toBeLessThanOrEqual(2);
    expect(sentences(keep.intro)).toBeLessThanOrEqual(2);
    expect(notice.howItWorks).toMatch(/How it works/);
    expect(keep.howItWorks).toMatch(/How it works/);
    expect(keep.dropsAll).toMatch(/drop up to/);
    expect(en.app.dashboard.codes.codeActionsMenu.frozen).toMatch(/[Ff]rozen/);
    expect(en.app.dashboard.codes.statusBadge.expired).toBe("Expired");
    expect(en.codeActions.landingPages.frozen).toBe(FROZEN_PAGE_MESSAGE);
  });
});
