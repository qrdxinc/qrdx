import { database as db, subscription, user } from "@repo/database";
import { and, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/env";
import {
  isDodoConfigured,
  isPolarConfigured,
  storedBillingProvider,
} from "@/lib/billing-provider";
import { dodo } from "@/lib/dodo";
import { dodoCustomerIdForUser } from "@/lib/dodo-customer";
import { polar } from "@/lib/polar";
import { getCurrentUserId } from "@/lib/shared";
import { resolveDodoPortalRedirect } from "./_lib/dodo-portal";
import { PORTAL_RETURN_PATH, resolvePortalRedirect } from "./_lib/portal";

/** Plans belong to the user account, never a workspace. */
async function latestProvider(userId: string): Promise<"polar" | "dodo"> {
  const [row] = await db
    .select({ provider: subscription.provider })
    .from(subscription)
    .where(eq(subscription.userId, userId))
    .orderBy(desc(subscription.createdAt))
    .limit(1);
  return storedBillingProvider(row?.provider);
}

async function emailOf(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.email ?? null;
}

/** The Dodo customer on this user account's latest Dodo subscription. */
async function dodoCustomerFor(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ customerId: subscription.customerId })
    .from(subscription)
    .where(
      and(eq(subscription.userId, userId), eq(subscription.provider, "dodo")),
    )
    .orderBy(desc(subscription.createdAt))
    .limit(1);
  if (row?.customerId) return row.customerId;
  const email = await emailOf(userId);
  if (!email) return null;
  return dodoCustomerIdForUser({ userId, email });
}

// Opens the billing portal for the provider on the person's latest
// subscription (Polar or Dodo). Every failure ends on a page of this site
// (pricing, or the usage page with a notice), never a raw error response.
export async function GET(request: NextRequest) {
  const returnUrl = new URL(
    PORTAL_RETURN_PATH,
    request.nextUrl.origin,
  ).toString();
  const userId = await getCurrentUserId(request).catch(() => null);
  const provider = userId ? await latestProvider(userId) : "polar";

  if (provider === "dodo") {
    const destination = await resolveDodoPortalRedirect({
      client: isDodoConfigured() ? dodo : null,
      getUserId: async () => userId,
      getCustomerId: dodoCustomerFor,
      returnUrl,
      onFailure: (failure) =>
        console.error("[settings/portal] Dodo billing portal unavailable", {
          ...failure,
          environment: env.DODO_PAYMENTS_ENVIRONMENT ?? "auto",
        }),
    });
    return NextResponse.redirect(new URL(destination, request.url));
  }

  const destination = await resolvePortalRedirect({
    client: isPolarConfigured() ? polar : null,
    getUserId: () => getCurrentUserId(request),
    returnUrl,
    onFailure: (failure) =>
      console.error("[settings/portal] Billing portal unavailable", {
        ...failure,
        server: env.NODE_ENV === "production" ? "production" : "sandbox",
      }),
  });

  return NextResponse.redirect(new URL(destination, request.url));
}
