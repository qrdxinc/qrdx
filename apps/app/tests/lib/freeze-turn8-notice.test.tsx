// The frozen notice (codes list, Plan & usage) after the third render
// (freeze-render-3-result.md): each way out is offered only to a role that
// can take it, and the others read who can. Server-rendered with the
// English catalog; nothing is fetched.
import { Writable } from "node:stream";
import type { ReactNode } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { FreezeStatus } from "@/lib/freeze/server";
import type { WorkspaceRole } from "@/lib/permissions";
import en from "@/messages/en.json";

vi.mock(
  "@/lib/i18n/app-locale",
  async () => (await import("../support/intl")).appLocale,
);

const { FrozenNotice } = await import(
  "@/app/(app)/dashboard/codes/_components/frozen-notice"
);

/** The markup of an async server component, once everything resolved. */
const render = (node: ReactNode) =>
  new Promise<string>((resolve, reject) => {
    let html = "";
    const { pipe } = renderToPipeableStream(node, {
      onAllReady() {
        pipe(
          new Writable({
            write(chunk, _encoding, next) {
              html += chunk;
              next();
            },
            final(done) {
              resolve(html);
              done();
            },
          }),
        );
      },
      onError: reject,
    });
  });

const FROZEN: FreezeStatus = {
  affected: true,
  limit: 10,
  active: 20,
  counted: 20,
  frozen: 10,
  exempt: false,
};

const notice = (role: WorkspaceRole, freeze = FROZEN) =>
  render(
    <FrozenNotice
      chooseHref="/dashboard/acme/codes/keep"
      freeze={freeze}
      role={role}
      upgradeHref="/dashboard/acme/settings/usage"
    />,
  );
const links = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map(
    ([, href, text]) => `${text} → ${href}`,
  );
const ASK_UPGRADE = en.app.dashboard.codes.frozenNotice.askUpgrade;
const ASK_CHOOSE = en.app.dashboard.codes.frozenNotice.askChoose;

describe("the frozen notice by role (3)", () => {
  it("offers an owner both ways out and no advice", async () => {
    const html = await notice("owner");
    expect(html).toContain("10 codes are frozen");
    expect(links(html)).toEqual([
      "How it works → /docs/help/account-and-billing/never-hostage",
      "Choose which codes to keep → /dashboard/acme/codes/keep",
      "Upgrade → /dashboard/acme/settings/usage",
    ]);
    expect(html).not.toContain(ASK_UPGRADE);
    expect(html).not.toContain(ASK_CHOOSE);
  });

  it("lets a member choose, and says who upgrades", async () => {
    const html = await notice("member");
    expect(links(html)).toEqual([
      "How it works → /docs/help/account-and-billing/never-hostage",
      "Choose which codes to keep → /dashboard/acme/codes/keep",
    ]);
    expect(html).toContain(ASK_UPGRADE);
    expect(html).not.toContain(ASK_CHOOSE);
  });

  it("lets a billing member upgrade, and says who chooses", async () => {
    const html = await notice("billing");
    expect(links(html)).toEqual([
      "How it works → /docs/help/account-and-billing/never-hostage",
      "Upgrade → /dashboard/acme/settings/usage",
    ]);
    expect(html).toContain(ASK_CHOOSE);
    expect(html).not.toContain(ASK_UPGRADE);
  });

  it("gives a viewer no button, only who can", async () => {
    const html = await notice("viewer");
    expect(links(html)).toEqual([
      "How it works → /docs/help/account-and-billing/never-hostage",
    ]);
    expect(html).toContain(ASK_UPGRADE);
    expect(html).toContain(ASK_CHOOSE);
    expect(html).not.toContain("<button");
  });

  it("shows nothing when nothing is frozen", async () => {
    expect(await notice("owner", { ...FROZEN, frozen: 0 })).toBe("");
  });

  it("the keep page's view-only intro says who can, not to tick", () => {
    const keep = en.app.dashboard.codes.keep;
    expect(keep.introReadOnly).toContain("owner, admin or member");
    expect(keep.introReadOnly).not.toMatch(/[Tt]ick/);
    expect(keep.introReadOnly).toContain("<link>How it works</link>");
    expect(keep.intro).toMatch(/Tick the codes to keep/);
    expect(ASK_UPGRADE).toBe(
      "Ask a workspace owner or billing member to upgrade.",
    );
  });
});
