// The owner's two decisions (29 Nov 2026) on codes frozen over a Free
// limit: a code that leaves the kept set by the owner's change can't be
// kept again for 7 days (the set the system picks never starts one;
// upgrading clears it), and a workspace that was on Free and over the
// limit before the effective date keeps the codes it had then for good,
// even after a later paid plan ends, while codes made later follow the
// limit. Both columns may not exist yet: reads and writes tolerate that.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const { fakeDb } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT, KEPT_COOLDOWN_DAYS } = await import(
  "@/lib/freeze/rule"
);
const { chooseKeptCodes, listKeepableCodes, syncFreeze } = await import(
  "@/lib/freeze/server"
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
    })),
  );
}

const frozenIds = () =>
  (fakeDb.rows("qrCode") as { id: string; frozenAt: Date | null }[])
    .filter((r) => r.frozenAt)
    .map((r) => r.id)
    .sort();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.plan = "free";
});
afterEach(() => vi.useRealTimers());

describe("the 7-day cooldown", () => {
  async function swapOut() {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    // The owner keeps the two least scanned instead of the two most scanned.
    await chooseKeptCodes(scope, {
      keep: ["code_0", "code_1"],
      drop: ["code_4", "code_3"],
    });
    expect(frozenIds()).toEqual(["code_3", "code_4"]);
  }

  it("a code that left the kept set can't rejoin on day 6, and can on day 7", async () => {
    await swapOut();
    const refused = `can't be kept again for ${KEPT_COOLDOWN_DAYS} days`;
    await expect(
      chooseKeptCodes(scope, { keep: ["code_4"], drop: ["code_0"] }),
    ).rejects.toThrow(refused);
    vi.setSystemTime(new Date(NOW.getTime() + 6 * DAY));
    await expect(
      chooseKeptCodes(scope, { keep: ["code_4"], drop: ["code_0"] }),
    ).rejects.toThrow(refused);
    const listed = await listKeepableCodes(scope);
    expect(listed.codes.find((c) => c.id === "code_4")?.canKeepAgainAt).toBe(
      new Date(NOW.getTime() + KEPT_COOLDOWN_DAYS * DAY).toISOString(),
    );
    vi.setSystemTime(new Date(NOW.getTime() + 7 * DAY));
    await chooseKeptCodes(scope, { keep: ["code_4"], drop: ["code_0"] });
    // code_10's cooldown ended the same day, so it takes a slot again too.
    expect(frozenIds()).toEqual(["code_0", "code_2"]);
  });

  it("the set the system picks never starts one, and a kept code can always be dropped", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    // code_0 was frozen by the system: it may be kept right away.
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_2"] });
    expect(frozenIds()).toEqual(["code_1", "code_2"]);
    // Dropping a kept code is always allowed; it takes no slot back for a week.
    await chooseKeptCodes(scope, { keep: [], drop: ["code_0"] });
    // code_2 is still cooling down, so code_1 takes the slot code_0 left.
    expect(frozenIds()).toEqual(["code_0", "code_2"]);
    expect(frozenIds()).not.toContain("code_1");
  });

  it("stops the script that rotates every code through the kept set", async () => {
    await swapOut();
    // Round two of the rotation: the codes that just left can't come back.
    await expect(
      chooseKeptCodes(scope, {
        keep: ["code_3", "code_4"],
        drop: ["code_0", "code_1"],
      }),
    ).rejects.toThrow("can't be kept again");
    expect(frozenIds()).toEqual(["code_3", "code_4"]);
  });

  it("a code in its cooldown takes no slot from the system's pick either", async () => {
    await swapOut();
    // Archiving a kept code frees a slot: it goes to the next by scans that
    // isn't cooling down, not to code_11.
    (
      fakeDb.find("qrCode", { id: "code_0" }) as { archivedAt: Date | null }
    ).archivedAt = NOW;
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_3", "code_4"]);
  });

  it("upgrading clears the cooldowns and the choices", async () => {
    await swapOut();
    state.plan = "pro";
    await syncFreeze(scope);
    expect(frozenIds()).toEqual([]);
    const rows = fakeDb.rows("qrCode") as {
      keptLeftAt: Date | null;
      keptOnFreeAt: Date | null;
    }[];
    expect(
      rows.every((r) => r.keptLeftAt === null && r.keptOnFreeAt === null),
    ).toBe(true);
  });

  it("works, without a cooldown, while the column doesn't exist yet", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    fakeDb.missingColumn("qrCode", "keptLeftAt");
    await syncFreeze(scope);
    // Without the column a drop can't take a code out of the system's pick.
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_4"] });
    expect(frozenIds()).toEqual(["code_1", "code_2"]);
    await chooseKeptCodes(scope, { keep: ["code_4"], drop: ["code_0"] });
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });
});

describe("a workspace on Free and over the limit before the date", () => {
  const since2025 = new Date("2025-03-01T00:00:00Z");
  const january = new Date("2027-01-10T00:00:00Z");

  it("stays exempt after a paid plan it took and left after the date", async () => {
    // Free since 2025 with 50 codes; the owner's statement marked it on the
    // date; Pro on 20 December; cancelled in January.
    seedWorkspace(january, FREEZE_EFFECTIVE_AT);
    seedCodes(50, { createdAt: since2025 });
    vi.setSystemTime(new Date(january.getTime() + DAY));
    const status = await syncFreeze(scope);
    expect(status.frozen).toBe(0);
    expect(frozenIds()).toEqual([]);
  });

  it("keeps those codes, while the codes it made on Pro follow the limit", async () => {
    seedWorkspace(january, FREEZE_EFFECTIVE_AT);
    seedCodes(50, { createdAt: since2025, scans: 1000 });
    seedCodes(30, {
      prefix: "new",
      createdAt: new Date("2026-12-22T00:00:00Z"),
    });
    vi.setSystemTime(new Date(january.getTime() + DAY));
    const status = await syncFreeze(scope);
    expect(status.frozen).toBe(30 - LIMIT);
    const frozen = frozenIds();
    expect(frozen.every((id) => id.startsWith("new_"))).toBe(true);
    expect(frozen).toEqual(
      Array.from({ length: 30 - LIMIT }, (_, i) => `new_${i}`).sort(),
    );
  });

  it("is not exempt without the marker, even if its codes are old", async () => {
    seedWorkspace(january, null);
    seedCodes(50, { createdAt: since2025 });
    vi.setSystemTime(new Date(january.getTime() + DAY));
    expect((await syncFreeze(scope)).frozen).toBe(50 - LIMIT);
  });

  it("reads as not exempt while the column doesn't exist yet", async () => {
    seedWorkspace(january, FREEZE_EFFECTIVE_AT);
    seedCodes(50, { createdAt: since2025 });
    fakeDb.missingColumn("organization", "freezeExemptAt");
    vi.setSystemTime(new Date(january.getTime() + DAY));
    expect((await syncFreeze(scope)).frozen).toBe(50 - LIMIT);
  });
});
