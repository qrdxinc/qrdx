import { Webhooks } from "@dodopayments/nextjs";
import { database as db, subscription } from "@repo/database";
import { eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import {
  plansBeforeBillingChange,
  recordPlanChanges,
} from "@/ee/audit-log/plan-change";
import { env } from "@/env";
import { handleAffiliateWebhook } from "@/lib/affiliates/commissions";
import { trackSubscriptionEvent } from "@/lib/analytics/subscription-events";
import { dodoAffiliateEvent } from "@/lib/dodo-affiliates";
import {
  type DodoSubscriptionLike,
  isDodoSubscriptionEvent,
  mapDodoSubscription,
  polarAnalyticsType,
} from "@/lib/dodo-webhook";
import { sendBillingNotes } from "@/lib/email/billing-notes";
import {
  applyFreezeAfterBilling,
  freezeSnapshotBefore,
} from "@/lib/freeze/billing";

type WebhooksConfig = Parameters<typeof Webhooks>[0];

async function storeDodoSubscription(
  type: string,
  data: DodoSubscriptionLike,
  eventAt: string | Date | null | undefined,
): Promise<void> {
  const id = data.subscription_id;
  if (!id) return;

  const [before] = await db
    .select({
      status: subscription.status,
      pastDueSince: subscription.pastDueSince,
      userId: subscription.userId,
    })
    .from(subscription)
    .where(eq(subscription.id, id))
    .limit(1);

  const mapped = mapDodoSubscription(data, {
    before: before ?? null,
    eventAt,
  });
  if (!mapped) return;

  // subscription.user_id is the paying account, as Polar's webhook writes it.
  // Later Dodo events may omit checkout metadata; keep the stored account.
  const userId = mapped.userId ?? before?.userId ?? null;
  const row = { ...mapped, userId };
  const plansBefore = await plansBeforeBillingChange(userId);
  const freezeBefore = await freezeSnapshotBefore(userId);
  const [stored] = await db
    .insert(subscription)
    .values(row)
    .onConflictDoUpdate({
      target: subscription.id,
      setWhere: sql`coalesce(excluded.modified_at, excluded.created_at) >= coalesce(${subscription.modifiedAt}, ${subscription.createdAt})`,
      set: {
        modifiedAt: mapped.modifiedAt,
        amount: mapped.amount,
        currency: mapped.currency,
        recurringInterval: mapped.recurringInterval,
        status: mapped.status,
        currentPeriodStart: mapped.currentPeriodStart,
        currentPeriodEnd: mapped.currentPeriodEnd,
        cancelAtPeriodEnd: mapped.cancelAtPeriodEnd,
        canceledAt: mapped.canceledAt,
        startedAt: mapped.startedAt,
        endsAt: mapped.endsAt,
        endedAt: mapped.endedAt,
        customerId: mapped.customerId,
        productId: mapped.productId,
        discountId: mapped.discountId,
        checkoutId: mapped.checkoutId,
        customerCancellationReason: mapped.customerCancellationReason,
        customerCancellationComment: mapped.customerCancellationComment,
        metadata: mapped.metadata,
        customFieldData: mapped.customFieldData,
        userId: sql`coalesce(excluded.user_id, ${subscription.userId})`,
        pastDueSince: mapped.pastDueSince,
        provider: mapped.provider,
      },
    })
    .returning({
      userId: subscription.userId,
      productId: subscription.productId,
      status: subscription.status,
      pastDueSince: subscription.pastDueSince,
      startedAt: subscription.startedAt,
    });

  await recordPlanChanges(userId, plansBefore);
  if (stored) sendBillingNotes(before, { id: mapped.id, ...stored });

  const analyticsType = polarAnalyticsType(type, mapped.status);
  if (analyticsType) {
    trackSubscriptionEvent(analyticsType, {
      id: mapped.id,
      product_id: mapped.productId,
      status: mapped.status,
      amount: mapped.amount,
      currency: mapped.currency,
      recurring_interval: mapped.recurringInterval,
      canceled_at: mapped.canceledAt,
      started_at: mapped.startedAt,
      metadata: data.metadata ?? null,
      customer: { external_id: userId },
    });
  }

  if (stored) {
    await applyFreezeAfterBilling(userId, freezeBefore, {
      endedAt: mapped.endedAt,
      modifiedAt: mapped.modifiedAt,
      pastDueSinceBefore: before?.pastDueSince ?? null,
    });
  }

  console.log("Processed Dodo webhook:", {
    type,
    subscriptionId: mapped.id,
    status: mapped.status,
  });
}

const onPayload: WebhooksConfig["onPayload"] = async (payload) => {
  const type = payload.type;
  if (isDodoSubscriptionEvent(type)) {
    try {
      await storeDodoSubscription(
        type,
        payload.data as DodoSubscriptionLike,
        payload.timestamp ?? null,
      );
    } catch (error) {
      console.error("Error processing Dodo subscription webhook:", error);
      throw error;
    }
  }

  try {
    const affiliate = dodoAffiliateEvent({
      type,
      timestamp: payload.timestamp ?? null,
      data: payload.data,
    });
    if (affiliate) await handleAffiliateWebhook(affiliate);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "affiliates.webhook_failed",
        type,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
};

const handleWebhook = env.DODO_PAYMENTS_WEBHOOK_SECRET
  ? Webhooks({
      webhookKey: env.DODO_PAYMENTS_WEBHOOK_SECRET,
      onPayload,
    })
  : null;

export async function POST(request: NextRequest) {
  if (!handleWebhook) {
    return NextResponse.json(
      { error: "Billing is not configured" },
      { status: 503 },
    );
  }
  return handleWebhook(request);
}
