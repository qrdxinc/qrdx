import "server-only";

import {
  ENTITLED_SUBSCRIPTION_STATUSES,
  graceCutoff,
} from "@repo/auth/subscription-access";
import { AI_REQUEST_FREE_TIER_LIMIT } from "@repo/config";
import { aiUsage, database as db } from "@repo/database";
import { subscription } from "@repo/database/schema";
import cuid from "cuid";
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  notInArray,
  or,
} from "drizzle-orm";
import { SubscriptionRequiredError } from "@/types/errors";
import type { SubscriptionCheck } from "@/types/subscription";
import { ART_USAGE_MODEL_IDS } from "./ai/art-models";

/**
 * Subscriptions that grant their plan (packages/auth/subscription-access.ts):
 * Polar keeps one "active" until a cancellation takes effect at period end,
 * and a failed payment ("past_due") keeps paid features for 7 days from when
 * it failed. "canceled", "unpaid" and "incomplete*" never grant it.
 */
const entitledSubscription = (now: Date = new Date()) =>
  or(
    inArray(subscription.status, ENTITLED_SUBSCRIPTION_STATUSES),
    and(
      eq(subscription.status, "past_due"),
      gt(subscription.pastDueSince, graceCutoff(now)),
    ),
  );

/**
 * Free's AI requests are a monthly allowance that refills on the 1st: the
 * calendar month (UTC) `now` falls in, the same window as AI art's credits
 * (lib/ai/art.ts artCreditWindow). Requests from earlier months don't count.
 */
export function aiRequestWindow(now: Date = new Date()): {
  start: Date;
  resetsAt: Date;
} {
  return {
    start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    resetsAt: new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    ),
  };
}

function freeLimitReachedMessage(now: Date = new Date()): string {
  const refills = aiRequestWindow(now).resetsAt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return `You've reached this month's free limit of ${AI_REQUEST_FREE_TIER_LIMIT} AI requests. It refills on ${refills}, or upgrade for unlimited requests.`;
}

// This month's rows only. AI art has its own monthly credits (lib/ai/art.ts),
// so its rows, including those of earlier art models (Nano Banana 2.1,
// fal.ai), don't use up the free AI theme requests.
const freeTierUsage = (userId: string, now: Date = new Date()) =>
  and(
    eq(aiUsage.userId, userId),
    notInArray(aiUsage.modelId, ART_USAGE_MODEL_IDS),
    gte(aiUsage.createdAt, aiRequestWindow(now).start),
  );

async function getMonthRequestCount(userId: string): Promise<number> {
  const result = await db
    .select({ count: count() })
    .from(aiUsage)
    .where(freeTierUsage(userId));
  return result[0]?.count ?? 0;
}

export async function getMyActiveSubscription(
  userId: string,
): Promise<typeof subscription.$inferSelect | null> {
  const sub = await db
    .select()
    .from(subscription)
    .where(and(eq(subscription.userId, userId), entitledSubscription()))
    .orderBy(desc(subscription.createdAt))
    .limit(1);
  return sub[0] ?? null;
}

/**
 * Whether one of `userIds` holds an entitled subscription that Polar created
 * before `before`: Pro's footer-free hosted pages for subscriptions bought
 * while Pro promised them (lib/plans.ts getHostedPageFooter,
 * lib/pro-footer-cutoff.ts).
 */
export async function holdsSubscriptionCreatedBefore(
  userIds: readonly string[],
  before: Date,
): Promise<boolean> {
  if (userIds.length === 0) return false;
  const [row] = await db
    .select({ id: subscription.id })
    .from(subscription)
    .where(
      and(
        inArray(subscription.userId, [...userIds]),
        entitledSubscription(),
        lt(subscription.createdAt, before),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** The free-tier check for `requestsUsed`, with or without a subscription. */
function usageCheck(
  isSubscribed: boolean,
  requestsUsed: number,
): SubscriptionCheck {
  if (isSubscribed) {
    return {
      canProceed: true,
      isSubscribed: true,
      requestsUsed,
      requestsRemaining: Infinity, // Unlimited for subscribers
    };
  }

  const requestsRemaining = Math.max(
    0,
    AI_REQUEST_FREE_TIER_LIMIT - requestsUsed,
  );
  const canProceed = requestsUsed < AI_REQUEST_FREE_TIER_LIMIT;

  if (!canProceed) {
    return {
      canProceed: false,
      isSubscribed: false,
      requestsUsed,
      requestsRemaining: 0,
      error: freeLimitReachedMessage(),
    };
  }

  return {
    canProceed: true,
    isSubscribed: false,
    requestsUsed,
    requestsRemaining,
  };
}

/**
 * validateSubscriptionAndUsage's check, and the entitled subscription it
 * read (one read each), for callers that also need the plan
 * (GET /api/subscription: lib/plans.ts planForSubscription).
 */
export async function subscriptionAndUsage(userId: string): Promise<{
  check: SubscriptionCheck;
  subscription: typeof subscription.$inferSelect | null;
}> {
  try {
    const [activeSubscription, requestsUsed] = await Promise.all([
      getMyActiveSubscription(userId),
      getMonthRequestCount(userId),
    ]);
    return {
      check: usageCheck(Boolean(activeSubscription), requestsUsed),
      subscription: activeSubscription,
    };
  } catch (error) {
    console.error("Error validating subscription:", error);
    throw error;
  }
}

export async function validateSubscriptionAndUsage(
  userId: string,
): Promise<SubscriptionCheck> {
  return (await subscriptionAndUsage(userId)).check;
}

/**
 * Records one AI request up front and returns its usage row id.
 * Free users are counted *after* the insert, so parallel requests can never
 * exceed the free quota (the losers are rolled back and rejected).
 */
export async function reserveAIRequest(
  userId: string,
  modelId: string,
): Promise<string> {
  const activeSubscription = await getMyActiveSubscription(userId);
  const usageId = cuid();

  await db.insert(aiUsage).values({
    id: usageId,
    userId,
    modelId,
    daysSinceEpoch: Math.floor(Date.now() / (24 * 60 * 60 * 1000)).toString(),
    createdAt: new Date(),
  });

  if (activeSubscription) {
    return usageId;
  }

  const [result] = await db
    .select({ count: count() })
    .from(aiUsage)
    .where(freeTierUsage(userId));

  if ((result?.count ?? 0) > AI_REQUEST_FREE_TIER_LIMIT) {
    await releaseAIRequest(usageId);
    throw new SubscriptionRequiredError(freeLimitReachedMessage(), {
      requestsRemaining: 0,
    });
  }

  return usageId;
}

export async function finalizeAIRequest(
  usageId: string,
  usage: { inputTokens?: number; outputTokens?: number },
): Promise<void> {
  await db
    .update(aiUsage)
    .set({
      promptTokens: String(usage.inputTokens ?? 0),
      completionTokens: String(usage.outputTokens ?? 0),
    })
    .where(eq(aiUsage.id, usageId));
}

/** Refunds a reserved request (e.g. the model call failed). */
export async function releaseAIRequest(usageId: string): Promise<void> {
  await db.delete(aiUsage).where(eq(aiUsage.id, usageId));
}
