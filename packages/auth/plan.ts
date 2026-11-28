import "server-only";
import { database } from "@repo/database";
import {
  type AuthPlanLimits,
  type PlanTier,
  planLimitsFor,
} from "./plan-limits";
import { activeProPreviewUserIds } from "./pro-preview";
import {
  ENTITLED_SUBSCRIPTION_STATUSES,
  graceCutoff,
} from "./subscription-access";
import { rolesInField } from "./workspace-role-rules";

// Which subscriptions grant their plan (active, trialing, or past_due for
// the first days after a failed payment): ./subscription-access.ts, shared
// with apps/app/lib/subscription.ts.

export type WorkspacePlanTier = PlanTier;

// Business products are the env ids; any other entitled product counts as Pro
// (apps/app/lib/plans.ts planForSubscriptionProduct).
const BUSINESS_PRODUCT_IDS = new Set(
  [
    process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID,
    process.env.NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID,
  ].filter(Boolean)
);

// The roles that pay for a workspace (PLAN_ROLES in apps/app/lib/permissions.ts).
const PLAN_ROLES = new Set(["owner", "billing"]);

/**
 * The best plan among these people's entitled subscriptions; Pro when none
 * has one but one of them has a Pro preview running (./pro-preview.ts),
 * like getPlan in apps/app/lib/plans.ts.
 */
async function bestPlanOf(userIds: string[]): Promise<WorkspacePlanTier> {
  if (userIds.length === 0) return "free";
  const subscriptions = await database.query.subscription.findMany({
    columns: { productId: true },
    where: (table, { and, eq, gt, inArray, or }) =>
      and(
        inArray(table.userId, userIds),
        or(
          inArray(table.status, ENTITLED_SUBSCRIPTION_STATUSES),
          and(
            eq(table.status, "past_due"),
            gt(table.pastDueSince, graceCutoff())
          )
        )
      ),
  });
  if (subscriptions.length === 0) {
    return (await activeProPreviewUserIds(userIds)).size > 0 ? "pro" : "free";
  }
  return subscriptions.some((s) => BUSINESS_PRODUCT_IDS.has(s.productId))
    ? "business"
    : "pro";
}

/**
 * A workspace's plan: the best entitled subscription among its owners and
 * billing members (or Pro while one of them has a Pro preview), like
 * getOwnerPlanForOrganization in apps/app/lib/plans.ts.
 */
export async function workspacePlanTier(
  organizationId: string
): Promise<WorkspacePlanTier> {
  const payers = await database.query.member.findMany({
    columns: { userId: true, role: true },
    where: (table, { and, eq, like, or }) =>
      and(
        eq(table.organizationId, organizationId),
        or(like(table.role, "%owner%"), like(table.role, "%billing%"))
      ),
  });
  const payerIds = payers
    .filter((m) => rolesInField(m.role).some((role) => PLAN_ROLES.has(role)))
    .map((m) => m.userId);
  return bestPlanOf(payerIds);
}

/**
 * The limits of a workspace's plan (./plan-limits.ts): seats (./server.ts),
 * workspace SSO (./ee/sso.ts) and required two-step verification
 * (./workspace-two-factor.ts) are decided by them.
 */
export async function workspacePlanLimits(
  organizationId: string
): Promise<AuthPlanLimits> {
  return planLimitsFor(await workspacePlanTier(organizationId));
}

/**
 * The limits of a person's own plan, from their entitled subscriptions or
 * a Pro preview. Whether they may create more workspaces (`teams`) is
 * decided by it.
 */
export async function userPlanLimits(userId: string): Promise<AuthPlanLimits> {
  return planLimitsFor(await bestPlanOf([userId]));
}
