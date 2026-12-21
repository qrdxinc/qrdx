// Where /settings/portal sends a Dodo customer: the hosted portal when it
// opens, otherwise a page on this site. No server-only imports, so every
// outcome is unit tested directly.

import {
  NO_CUSTOMER_PATH,
  PORTAL_UNAVAILABLE_PATH,
  SIGNED_OUT_PATH,
} from "./portal";

export interface DodoPortalClient {
  customers: {
    customerPortal: {
      create(
        customerId: string,
        query?: { return_url?: string },
      ): Promise<{ link: string }>;
    };
  };
}

export interface ResolveDodoPortalOptions {
  client: DodoPortalClient | null;
  getUserId: () => Promise<string | null | undefined>;
  /** Dodo customer id for this account, if known. */
  getCustomerId: (userId: string) => Promise<string | null>;
  returnUrl?: string;
  onFailure?: (failure: {
    stage: "config" | "customer" | "session";
    error?: string;
    status?: number;
  }) => void;
}

const statusOf = (error: unknown): number | undefined => {
  const status = (error as { status?: unknown; statusCode?: unknown } | null)
    ?.status;
  if (typeof status === "number") return status;
  const code = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof code === "number" ? code : undefined;
};

const nameOf = (error: unknown): string =>
  error instanceof Error ? error.name : typeof error;

export async function resolveDodoPortalRedirect({
  client,
  getUserId,
  getCustomerId,
  returnUrl,
  onFailure,
}: ResolveDodoPortalOptions): Promise<string> {
  let userId: string | null | undefined;
  try {
    userId = await getUserId();
  } catch {
    userId = null;
  }
  if (!userId) return SIGNED_OUT_PATH;

  if (!client) {
    onFailure?.({ stage: "config", error: "DODO_PAYMENTS_API_KEY not set" });
    return PORTAL_UNAVAILABLE_PATH;
  }

  let customerId: string | null;
  try {
    customerId = await getCustomerId(userId);
  } catch (error) {
    onFailure?.({
      stage: "customer",
      error: nameOf(error),
      status: statusOf(error),
    });
    return PORTAL_UNAVAILABLE_PATH;
  }
  if (!customerId) return NO_CUSTOMER_PATH;

  try {
    const { link } = await client.customers.customerPortal.create(customerId, {
      return_url: returnUrl,
    });
    if (!link) throw new Error("No portal link");
    return link;
  } catch (error) {
    onFailure?.({
      stage: "session",
      error: nameOf(error),
      status: statusOf(error),
    });
    return PORTAL_UNAVAILABLE_PATH;
  }
}
