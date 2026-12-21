import "server-only";

import { database as db, notificationSetting } from "@repo/database";
import { and, eq } from "drizzle-orm";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { DEFAULT_EMAIL_EVENTS } from "@/lib/events/types";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { can } from "@/lib/permissions";
import { getPlanLimits, type Plan } from "@/lib/plans";
import {
  displayPlanAmount,
  formatPrice,
  type PricingCurrency,
} from "@/lib/pricing";
import type { ActiveScope } from "@/lib/scope";
import { type CodeLiveCard, codeLiveCard } from "./pro-moments-rules";

function proPriceLabels(currency: PricingCurrency, locale: string) {
  const month = displayPlanAmount("pro", "month", currency);
  const year = displayPlanAmount("pro", "year", currency);
  return {
    month: formatPrice(month.list, currency, locale),
    year: formatPrice(year.list, currency, locale),
    saleMonth:
      month.sale === null ? null : formatPrice(month.sale, currency, locale),
    saleYear:
      year.sale === null ? null : formatPrice(year.sale, currency, locale),
  };
}

/**
 * Whether the person gets scan emails (first scans and milestones) from the
 * workspace: its plan has email alerts, this server sends email, and they
 * kept the default (no email row: the codes they make) or chose scan
 * milestones (every code). For /success, which says so after an upgrade.
 */
export async function ownerScanEmailsOn({
  userId,
  organizationId,
  plan,
}: {
  userId: string;
  organizationId: string;
  plan: Plan;
}): Promise<boolean> {
  if (!(getPlanLimits(plan).emailAlerts && isFeatureAvailable("email"))) {
    return false;
  }
  const [row] = await db
    .select({ events: notificationSetting.events })
    .from(notificationSetting)
    .where(
      and(
        eq(notificationSetting.userId, userId),
        eq(notificationSetting.organizationId, organizationId),
        eq(notificationSetting.channel, "email"),
      ),
    )
    .limit(1);
  const events: unknown[] = row
    ? Array.isArray(row.events)
      ? row.events
      : []
    : [...DEFAULT_EMAIL_EVENTS];
  return events.includes("scan.milestone");
}

export interface HomeProMoments {
  /** "Your code is live", with Pro's price in the visitor's currency */
  codeLive:
    | (CodeLiveCard & {
        month: string;
        year: string;
        saleMonth: string | null;
        saleYear: string | null;
      })
    | null;
}

/**
 * Home's plan moments for the open workspace. Never throws: Home works
 * without them.
 */
export async function getHomeProMoments(
  scope: ActiveScope,
  {
    plan,
    codesUsed,
    totalScans = 0,
    currency,
    locale,
  }: {
    plan: Plan;
    codesUsed: number;
    totalScans?: number;
    currency: PricingCurrency;
    locale: string;
  },
): Promise<HomeProMoments> {
  const canManage = can(scope.role, "billing.manage");
  const card = codeLiveCard({
    plan,
    codesUsed,
    totalScans,
    canUpgrade: canManage,
    checkoutOpen: getCheckoutOpen().pro,
    free: getPlanLimits("free"),
    pro: getPlanLimits("pro"),
    available: {
      customDomains: isFeatureAvailable("customDomains"),
      email: isFeatureAvailable("email"),
    },
  });
  return {
    codeLive: card && {
      ...card,
      ...proPriceLabels(currency, locale),
    },
  };
}
