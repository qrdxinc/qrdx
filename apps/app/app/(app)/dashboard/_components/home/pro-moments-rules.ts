// When Home shows what a plan includes at the moment it matters: on Free,
// once a code exists, what Pro adds for a printed code. (Scan emails need no
// offer: plans with email alerts send them by default, lib/events/types.ts
// DEFAULT_EMAIL_EVENTS.) Pure, so the tests cover every case; the limits
// come in from lib/plans.ts (server-only).

import { SCAN_MILESTONES } from "@/lib/events/types";
import type { PlanLimits } from "@/lib/plans";
import type { Plan } from "@/lib/pricing";
import { scanHistoryMonths } from "@/lib/scan-history";

export type CodeLiveFeature =
  | "customDomain"
  | "customSlug"
  | "scanEmails"
  | "linkControls"
  | "fullHistory";

export interface CodeLiveCardInput {
  plan: Plan;
  /** Active dynamic codes in the workspace */
  codesUsed: number;
  /** All-time scans across the workspace's codes */
  totalScans?: number;
  /** May change the workspace's plan (billing.manage) */
  canUpgrade: boolean;
  /** Checkout can sell Pro here (lib/checkout-availability.ts) */
  checkoutOpen: boolean;
  free: PlanLimits;
  pro: PlanLimits;
  /** Features that need setup on this deployment */
  available: { customDomains: boolean; email: boolean };
}

export interface CodeLiveCard {
  features: CodeLiveFeature[];
  /** Calendar months of scan history Free shows (for "fullHistory") */
  freeHistoryMonths: number;
  /** Highest scan milestone (>= 10) reached by the workspace, or null */
  milestoneReached?: number | null;
}

/**
 * The "Your code is live" card: Free workspaces with at least one dynamic
 * code, for people who can upgrade, while checkout sells Pro. It lists only
 * what Pro adds over Free here; with nothing to list there's no card.
 */
/** Highest scan milestone (>= 10) reached for contextual Pro upgrade copy. */
export function reachedScanMilestone(totalScans: number): number | null {
  let highest: number | null = null;
  for (const milestone of SCAN_MILESTONES) {
    if (milestone >= 10 && totalScans >= milestone) highest = milestone;
  }
  return highest;
}

export function codeLiveCard({
  plan,
  codesUsed,
  totalScans = 0,
  canUpgrade,
  checkoutOpen,
  free,
  pro,
  available,
}: CodeLiveCardInput): CodeLiveCard | null {
  if (plan !== "free" || codesUsed < 1 || !canUpgrade || !checkoutOpen) {
    return null;
  }
  const features: CodeLiveFeature[] = [];
  if (available.customDomains && pro.customDomains > free.customDomains) {
    features.push("customDomain");
  }
  if (pro.customSlugs && !free.customSlugs) features.push("customSlug");
  if (available.email && pro.emailAlerts && !free.emailAlerts) {
    features.push("scanEmails");
  }
  if (pro.linkControls && !free.linkControls) features.push("linkControls");
  const freeHistoryMonths = scanHistoryMonths(free.analyticsRetentionDays);
  if (!Number.isFinite(pro.analyticsRetentionDays) && freeHistoryMonths) {
    features.push("fullHistory");
  }
  const milestoneReached = reachedScanMilestone(totalScans);
  return features.length > 0
    ? {
        features,
        freeHistoryMonths: freeHistoryMonths ?? 0,
        ...(milestoneReached !== null && { milestoneReached }),
      }
    : null;
}
