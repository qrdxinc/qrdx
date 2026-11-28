"use server";

import type { Plan } from "@/lib/plans";
import { getPaidPlan } from "@/lib/plans";
import { getCurrentUserId } from "@/lib/shared";

/**
 * The signed-in user's paid plan, for PostHog's person properties (a Pro
 * preview counts as Free there: it isn't a payment). Only asked for after
 * the visitor allowed analytics; null when signed out.
 */
export async function getAnalyticsPlan(): Promise<Plan | null> {
  try {
    return await getPaidPlan(await getCurrentUserId());
  } catch {
    return null;
  }
}
