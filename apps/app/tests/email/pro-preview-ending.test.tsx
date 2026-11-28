// The note shortly before a Pro preview ends (lib/email/pro-preview-ending.tsx,
// from the daily run of the webhooks cron): previews ending within two days,
// once per person, from the personal sender with the team-notes opt-out, and
// never to someone who bought a plan since. Tables in memory and sendEmail
// captured: nothing is sent or stored.
import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  env: {
    EMAIL_FROM: "QRdx <hello@qrdx.dev>",
    EMAIL_FROM_PERSONAL: "Ritesh from QRdx <support@qrdx.dev>",
  } as Record<string, string | undefined>,
  features: { teamNotes: true } as Record<string, boolean>,
  sendResult: { sent: true, id: "em_1" } as
    | { sent: true; id: string }
    | { sent: false; reason: "failed"; error: string },
  sent: [] as {
    to: string;
    from?: string;
    subject: string;
    react: ReactElement;
    unsubscribeUrl?: string;
    idempotencyKey?: string;
  }[],
}));

vi.mock("@/env", async (importOriginal) => {
  const { env } = await importOriginal<typeof import("@/env")>();
  return {
    env: new Proxy(env, {
      get: (target, key) =>
        typeof key === "string" && Object.hasOwn(state.env, key)
          ? state.env[key]
          : Reflect.get(target, key),
    }),
  };
});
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
vi.mock("@/lib/feature-availability", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/feature-availability")>()),
  isFeatureAvailable: (id: string) => state.features[id] === true,
}));
vi.mock("@/lib/email/send", () => ({
  isEmailConfigured: true,
  sendEmail: vi.fn(async (options: (typeof state.sent)[number]) => {
    state.sent.push(options);
    return state.sendResult;
  }),
}));

const { sendProPreviewReminders } = await import(
  "@/lib/email/pro-preview-ending"
);

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-11T04:00:00Z");
const inDays = (days: number) => new Date(NOW.getTime() + days * DAY);

const person = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: "Sam Lee",
  email: `${id}@mail.example.org.uk`,
  banned: false,
  banExpires: null,
  locale: null,
  teamNotes: true,
  ...extra,
});

const previewEnding = (userId: string, days: number) => ({
  userId,
  startedAt: inDays(days - 14),
  endsAt: inDays(days),
  source: "plan_usage",
});

beforeEach(() => {
  fakeDb.resetAll();
  fakeDb.unique("lifecycleEmail", "kind", "subject");
  state.sent.length = 0;
  state.sendResult = { sent: true, id: "em_1" };
  state.env.EMAIL_FROM_PERSONAL = "Ritesh from QRdx <support@qrdx.dev>";
  state.features = { teamNotes: true };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  fakeDb.seed("portalClient", []);
  fakeDb.seed("user", [
    person("u_due"),
    person("u_later"),
    person("u_over"),
    person("u_off", { teamNotes: false }),
    person("u_bought"),
  ]);
  fakeDb.seed("proPreview", [
    previewEnding("u_due", 1.5),
    previewEnding("u_later", 5),
    previewEnding("u_over", -1),
    previewEnding("u_off", 1),
    previewEnding("u_bought", 1),
  ]);
  fakeDb.seed("subscription", [
    {
      id: "sub_1",
      userId: "u_bought",
      status: "active",
      productId: "prod_pro_m",
      pastDueSince: null,
      createdAt: inDays(-2),
    },
  ]);
});

describe("sendProPreviewReminders", () => {
  it("emails previews ending within two days, once, from the personal sender", async () => {
    const summary = await sendProPreviewReminders({ now: NOW });
    expect(summary).toEqual({ sent: 1, skipped: 1, failed: 0, left: 0 });
    expect(state.sent).toHaveLength(1);
    const [email] = state.sent;
    expect(email).toMatchObject({
      to: "u_due@mail.example.org.uk",
      from: "Ritesh from QRdx <support@qrdx.dev>",
      subject: "Your QRdx Pro preview ends on December 12, 2026",
      idempotencyKey: "pro-preview-ending:u_due",
    });
    expect(email?.unsubscribeUrl).toContain("/api/email/unsubscribe");
    const text = await render(email?.react as ReactElement, {
      plainText: true,
    });
    expect(text).toContain("Hi Sam,");
    expect(text).toContain("Nothing is charged.");
    expect(text).toContain("/pricing?interval=month&from=pro_preview_email");

    // The next day's run sends nothing more.
    expect(await sendProPreviewReminders({ now: inDays(1) })).toMatchObject({
      sent: 0,
    });
    expect(state.sent).toHaveLength(1);
  });

  it("skips someone who bought a plan since, and remembers it", async () => {
    await sendProPreviewReminders({ now: NOW });
    expect(state.sent.map((email) => email.to)).not.toContain(
      "u_bought@mail.example.org.uk",
    );
    expect(
      fakeDb.find("lifecycleEmail", {
        kind: "pro-preview-ending",
        subject: "u_bought",
      }),
    ).toBeDefined();
  });

  it("tries again on the next daily run when the send fails", async () => {
    state.sendResult = { sent: false, reason: "failed", error: "down" };
    expect(await sendProPreviewReminders({ now: NOW })).toMatchObject({
      sent: 0,
      failed: 1,
    });
    expect(fakeDb.find("lifecycleEmail", { subject: "u_due" })).toBeUndefined();
    state.sendResult = { sent: true, id: "em_2" };
    expect(await sendProPreviewReminders({ now: NOW })).toMatchObject({
      sent: 1,
    });
  });

  it("sends nothing before the tables exist, or without notes from the team", async () => {
    fakeDb.missing("proPreview");
    expect(await sendProPreviewReminders({ now: NOW })).toMatchObject({
      off: "unavailable",
    });
    fakeDb.reset();
    state.features.teamNotes = false;
    expect(await sendProPreviewReminders({ now: NOW })).toMatchObject({
      off: "off",
    });
    expect(state.sent).toHaveLength(0);
  });
});
