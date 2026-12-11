// A record page for an id that doesn't exist answers 404. The page reads the
// record before it renders anything, and no loading.tsx sits above it: one
// would stream a 200 before notFound() ran, so the 404 would be lost (the
// lists that have one sit in a route group beside their records). The guard
// and the readers are mocked; nothing touches a database.
import { existsSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  admin: {
    id: "u_admin",
    email: "admin@example.com",
    name: "Admin",
  } as null | {
    id: string;
    email: string;
    name: string;
  },
}));

vi.mock("@/app/(app)/admin/_lib/guard", () => ({
  getAdminUser: vi.fn(async () => state.admin),
  requireAdmin: vi.fn(async () => {
    if (!state.admin) notFound();
    return state.admin;
  }),
  assertAdmin: vi.fn(async () => {
    if (!state.admin) throw new Error("Not found");
    return state.admin;
  }),
}));
vi.mock("@/app/(app)/admin/_lib/user-360", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadProfile: vi.fn(async () => null),
}));
vi.mock("@/lib/affiliates/program", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadAffiliateForAdmin: vi.fn(async () => ({ ready: true, value: null })),
}));

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const ADMIN_DIR = path.resolve(import.meta.dirname, "../../app/(app)/admin");

beforeEach(() => {
  state.admin = { id: "u_admin", email: "admin@example.com", name: "Admin" };
});

describe("record pages for unknown ids", () => {
  it("answers 404 for a user that doesn't exist, whatever the tab", async () => {
    const { default: Page } = await import(
      "@/app/(app)/admin/users/[userId]/page"
    );
    for (const tab of [undefined, "connections"]) {
      await expect(
        Page({
          params: Promise.resolve({ userId: "no_such_user" }),
          searchParams: Promise.resolve(tab ? { tab } : {}),
        }),
      ).rejects.toMatchObject({ digest: NOT_FOUND });
    }
  });

  it("answers 404 for an affiliate that doesn't exist", async () => {
    const { default: Page } = await import(
      "@/app/(app)/admin/affiliates/[affiliateId]/page"
    );
    await expect(
      Page({
        params: Promise.resolve({ affiliateId: "no_such" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toMatchObject({ digest: NOT_FOUND });
  });

  it("has no loading.tsx above a record page", () => {
    for (const dir of [
      "",
      "users",
      "affiliates",
      "users/[userId]",
      "affiliates/[affiliateId]",
    ]) {
      expect(existsSync(path.join(ADMIN_DIR, dir, "loading.tsx")), dir).toBe(
        false,
      );
    }
    // The lists keep theirs, beside their records rather than above them.
    expect(existsSync(path.join(ADMIN_DIR, "users/(list)/loading.tsx"))).toBe(
      true,
    );
    expect(
      existsSync(path.join(ADMIN_DIR, "affiliates/(list)/loading.tsx")),
    ).toBe(true);
  });
});
