// Provider routing: new checkouts follow BILLING_PROVIDER, stored rows
// follow subscription.provider, and the Dodo portal opens only for a Dodo
// customer.
import { describe, expect, it, vi } from "vitest";
import { resolveDodoPortalRedirect } from "@/app/(app)/settings/portal/_lib/dodo-portal";
import {
  NO_CUSTOMER_PATH,
  PORTAL_UNAVAILABLE_PATH,
  SIGNED_OUT_PATH,
} from "@/app/(app)/settings/portal/_lib/portal";
import { storedBillingProvider } from "@/lib/billing-provider";

describe("storedBillingProvider", () => {
  it("treats a missing or Polar value as Polar, and dodo as Dodo", () => {
    expect(storedBillingProvider(undefined)).toBe("polar");
    expect(storedBillingProvider(null)).toBe("polar");
    expect(storedBillingProvider("polar")).toBe("polar");
    expect(storedBillingProvider("dodo")).toBe("dodo");
    expect(storedBillingProvider("other")).toBe("polar");
  });
});

describe("resolveDodoPortalRedirect", () => {
  const PORTAL = "https://customer.dodopayments.com/session/abc";

  it("opens the Dodo portal for a customer", async () => {
    const create = vi.fn(async () => ({ link: PORTAL }));
    const url = await resolveDodoPortalRedirect({
      client: { customers: { customerPortal: { create } } },
      getUserId: async () => "user_1",
      getCustomerId: async () => "cus_dodo_1",
      returnUrl: "http://localhost:3000/settings/usage",
    });
    expect(url).toBe(PORTAL);
    expect(create).toHaveBeenCalledWith("cus_dodo_1", {
      return_url: "http://localhost:3000/settings/usage",
    });
  });

  it("sends signed-out visitors to sign in", async () => {
    const url = await resolveDodoPortalRedirect({
      client: {
        customers: {
          customerPortal: { create: vi.fn(async () => ({ link: PORTAL })) },
        },
      },
      getUserId: async () => null,
      getCustomerId: async () => "cus_dodo_1",
    });
    expect(url).toBe(SIGNED_OUT_PATH);
  });

  it("sends users without a Dodo customer to pricing", async () => {
    const url = await resolveDodoPortalRedirect({
      client: {
        customers: {
          customerPortal: { create: vi.fn(async () => ({ link: PORTAL })) },
        },
      },
      getUserId: async () => "user_1",
      getCustomerId: async () => null,
    });
    expect(url).toBe(NO_CUSTOMER_PATH);
  });

  it("sends users to the usage notice when Dodo isn't configured", async () => {
    const onFailure = vi.fn();
    const url = await resolveDodoPortalRedirect({
      client: null,
      getUserId: async () => "user_1",
      getCustomerId: async () => "cus_dodo_1",
      onFailure,
    });
    expect(url).toBe(PORTAL_UNAVAILABLE_PATH);
    expect(onFailure).toHaveBeenCalledWith({
      stage: "config",
      error: "DODO_PAYMENTS_API_KEY not set",
    });
  });
});
