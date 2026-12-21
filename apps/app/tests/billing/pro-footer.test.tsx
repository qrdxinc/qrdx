// The "Made with QRdx" footer on hosted pages shows on Free only
// (21 Dec 2026). Pro and Business pages hide it, including a Pro preview,
// which counts as Pro while it runs. lib/plans.ts getHostedPageFooter
// decides; /p pages and the editor read it.
//
// The database is the in-memory fake (tests/support/fake-db.ts); nothing
// connects anywhere.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  // lib/pricing.ts reads the Business products when it loads; any other
  // product counts as Pro.
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "prod_business_m";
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

const { fakeDb } = await import("../support/fake-db");
const { renderIntl } = await import("../support/intl");
const { PRO_FOOTER_CUTOFF } = await import("@/lib/pro-footer-cutoff");
const { getHostedPageFooter, getPlanForScope, PLAN_LIMITS } = await import(
  "@/lib/plans"
);
const { BrandingSection } = await import(
  "@/components/landing/editor/branding-section"
);
const { AvailabilityProvider } = await import(
  "@/components/availability-provider"
);
const { loadPublicPage } = await import("@/app/(app)/p/_lib/public-page");
const { buildTemplateContent } = await import("@/lib/landing/templates");

const DAY = 24 * 60 * 60 * 1000;
const BEFORE = new Date(PRO_FOOTER_CUTOFF.getTime() - 30 * DAY);
const AFTER = new Date(PRO_FOOTER_CUTOFF.getTime() + DAY);

function seedSubscription(
  userId: string,
  createdAt: Date,
  {
    status = "active",
    productId = "prod_pro_m",
  }: { status?: string; productId?: string } = {},
) {
  fakeDb.seed("subscription", [
    {
      id: `sub_${userId}_${createdAt.getTime()}`,
      userId,
      status,
      productId,
      pastDueSince: null,
      createdAt,
    },
  ]);
}

function seedPreview(userId: string) {
  const now = Date.now();
  fakeDb.seed("proPreview", [
    {
      userId,
      startedAt: new Date(now - DAY),
      endsAt: new Date(now + 13 * DAY),
      source: "limit_dialog",
    },
  ]);
}

function seedMember(userId: string, organizationId: string, role: string) {
  fakeDb.seed("member", [
    { id: `m_${userId}_${organizationId}`, userId, organizationId, role },
  ]);
}

/** The scope's plan and footer, as /p and the editor read them. */
async function footerFor(scope: {
  userId: string;
  organizationId: string | null;
}) {
  const plan = await getPlanForScope(scope);
  return { plan, ...(await getHostedPageFooter(scope, plan)) };
}

const personal = (userId: string) => ({ userId, organizationId: null });

beforeEach(() => {
  fakeDb.reset();
});

describe("the plans", () => {
  it("show the footer on Free, not on Pro or Business", () => {
    expect(PLAN_LIMITS.free.landingPageBadge).toBe(true);
    expect(PLAN_LIMITS.pro.landingPageBadge).toBe(false);
    expect(PLAN_LIMITS.business.landingPageBadge).toBe(false);
  });
});

describe("a personal scope", () => {
  it("Free: the footer", async () => {
    expect(await footerFor(personal("u_free"))).toEqual({
      plan: "free",
      badge: true,
      grandfathered: false,
    });
  });

  it("Pro bought from the cutoff on: no footer", async () => {
    seedSubscription("u_new", AFTER);
    expect(await footerFor(personal("u_new"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("Pro bought at the cutoff itself: no footer", async () => {
    seedSubscription("u_edge", PRO_FOOTER_CUTOFF);
    expect(await footerFor(personal("u_edge"))).toMatchObject({
      plan: "pro",
      badge: false,
    });
  });

  it("Pro bought before the cutoff: no footer", async () => {
    seedSubscription("u_old", BEFORE);
    expect(await footerFor(personal("u_old"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("an old Pro subscription that ended: Free, so the footer", async () => {
    seedSubscription("u_gone", BEFORE, { status: "canceled" });
    expect(await footerFor(personal("u_gone"))).toEqual({
      plan: "free",
      badge: true,
      grandfathered: false,
    });
  });

  it("an old subscription ended, a new Pro one bought after: no footer", async () => {
    seedSubscription("u_back", BEFORE, { status: "canceled" });
    seedSubscription("u_back", AFTER);
    expect(await footerFor(personal("u_back"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("an old Pro subscription in its failed-payment grace: still none", async () => {
    fakeDb.seed("subscription", [
      {
        id: "sub_late",
        userId: "u_late",
        status: "past_due",
        productId: "prod_pro_m",
        pastDueSince: new Date(Date.now() - DAY),
        createdAt: BEFORE,
      },
    ]);
    expect(await footerFor(personal("u_late"))).toMatchObject({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("a Pro preview: Pro, with no footer", async () => {
    seedPreview("u_preview");
    expect(await footerFor(personal("u_preview"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("Business, old or new: no footer, as before", async () => {
    seedSubscription("u_biz_new", AFTER, { productId: "prod_business_m" });
    seedSubscription("u_biz_old", BEFORE, { productId: "prod_business_m" });
    for (const userId of ["u_biz_new", "u_biz_old"]) {
      expect(await footerFor(personal(userId))).toEqual({
        plan: "business",
        badge: false,
        grandfathered: false,
      });
    }
  });
});

describe("a workspace", () => {
  const ORG = "org_cafe";
  const workspace = (userId: string) => ({ userId, organizationId: ORG });

  it("on an old Pro owner's plan: no footer, for every member's pages", async () => {
    seedMember("u_owner", ORG, "owner");
    seedMember("u_editor", ORG, "member");
    seedSubscription("u_owner", BEFORE);
    expect(await footerFor(workspace("u_editor"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("on a billing member's old Pro: no footer", async () => {
    seedMember("u_owner", ORG, "owner");
    seedMember("u_billing", ORG, "billing");
    seedSubscription("u_billing", BEFORE);
    expect(await footerFor(workspace("u_owner"))).toMatchObject({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("on a new Pro owner's plan: no footer", async () => {
    seedMember("u_owner", ORG, "owner");
    seedSubscription("u_owner", AFTER);
    expect(await footerFor(workspace("u_owner"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("on an owner's Pro preview: no footer", async () => {
    seedMember("u_owner", ORG, "owner");
    seedPreview("u_owner");
    expect(await footerFor(workspace("u_owner"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("a member who doesn't pay for it brings no old Pro with them", async () => {
    // The workspace gets its payers' plan: an editor's own old Pro is theirs.
    seedMember("u_owner", ORG, "owner");
    seedMember("u_editor", ORG, "member");
    seedSubscription("u_owner", AFTER);
    seedSubscription("u_editor", BEFORE);
    expect(await footerFor(workspace("u_editor"))).toEqual({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("with an old Pro payer and a new one: no footer", async () => {
    seedMember("u_owner", ORG, "owner");
    seedMember("u_co_owner", ORG, "owner");
    seedSubscription("u_owner", AFTER);
    seedSubscription("u_co_owner", BEFORE);
    expect(await footerFor(workspace("u_owner"))).toMatchObject({
      plan: "pro",
      badge: false,
      grandfathered: false,
    });
  });

  it("on Business: no footer", async () => {
    seedMember("u_owner", ORG, "owner");
    seedSubscription("u_owner", AFTER, { productId: "prod_business_m" });
    expect(await footerFor(workspace("u_owner"))).toEqual({
      plan: "business",
      badge: false,
      grandfathered: false,
    });
  });

  it("with nobody paying: Free, the footer", async () => {
    seedMember("u_owner", ORG, "owner");
    expect(await footerFor(workspace("u_owner"))).toEqual({
      plan: "free",
      badge: true,
      grandfathered: false,
    });
  });
});

describe("the hosted page (/p)", () => {
  /** A published links page of `userId`'s, at /p/Luna123. */
  function seedPage(userId: string) {
    const content = buildTemplateContent("links");
    fakeDb.seed("landingPage", [
      {
        id: "page_1",
        userId,
        organizationId: null,
        type: "links",
        title: "Café Luna",
        content,
        version: 2,
        gtin: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    fakeDb.seed("qrCode", [
      {
        id: "code_1",
        userId,
        organizationId: null,
        slug: "Luna123",
        slugScope: "",
        kind: "page",
        pageId: "page_1",
        destinationUrl: null,
        domainId: null,
        isActive: true,
        archivedAt: null,
        deletedAt: null,
        scanCount: 0,
        passwordHash: null,
        startsAt: null,
        expiresAt: null,
        scanLimit: null,
        pausedAt: null,
        fallbackUrl: null,
        routing: null,
        utm: null,
        pixels: null,
        createdAt: new Date(),
      },
    ]);
  }
  const served = async () =>
    (await loadPublicPage({ slug: "Luna123" }, null))?.branding.badge;

  it("shows the footer on Free", async () => {
    seedPage("u_free");
    expect(await served()).toBe(true);
  });

  it("hides the footer for a new Pro subscriber", async () => {
    seedPage("u_new");
    seedSubscription("u_new", AFTER);
    expect(await served()).toBe(false);
  });

  it("leaves it off for an old Pro subscriber", async () => {
    seedPage("u_old");
    seedSubscription("u_old", BEFORE);
    expect(await served()).toBe(false);
  });

  it("follows the page owner's account, not a teammate's plan", async () => {
    seedPage("u_free");
    seedMember("u_owner", "org_cafe", "owner");
    seedMember("u_free", "org_cafe", "member");
    seedSubscription("u_owner", AFTER);
    expect(await served()).toBe(true);
  });
});

describe("the editor's Branding section", () => {
  const render = (branding: {
    badge: boolean;
    grandfathered: boolean;
    whiteLabel: boolean;
  }) =>
    renderIntl(
      <AvailabilityProvider
        value={{ unavailable: [], hiddenPaths: [], hiddenIntegrations: [] }}
      >
        <BrandingSection {...branding} />
      </AvailabilityProvider>,
    );

  it("on Free: the footer, and Pro removes it", () => {
    const html = render({
      badge: true,
      grandfathered: false,
      whiteLabel: false,
    });
    expect(html).toContain("No QRdx footer (Pro and Business)");
    expect(html).toContain("Free pages show a small");
    expect(html).toContain("Remove the footer with Pro");
  });

  it("on an old Pro: no footer, and says why", () => {
    const html = render({
      badge: false,
      grandfathered: true,
      whiteLabel: false,
    });
    expect(html).toContain(
      "Kept on your Pro plan: your subscription started before this became part of Business.",
    );
    expect(html).not.toContain("Remove the footer");
    expect(html).toContain("White-label with Business");
  });

  it("on Business: no footer, nothing to buy", () => {
    const html = render({
      badge: false,
      grandfathered: false,
      whiteLabel: true,
    });
    expect(html).toContain("Your page has no QRdx footer.");
    expect(html).not.toContain("Remove the footer");
    expect(html).not.toContain("White-label with Business");
  });
});
