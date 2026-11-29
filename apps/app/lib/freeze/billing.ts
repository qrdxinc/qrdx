import "server-only";

import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { activeProPreviewUserIds } from "@repo/auth/pro-preview";
import {
  ENTITLED_SUBSCRIPTION_STATUSES,
  graceEndsAt,
  grantsPlan,
} from "@repo/auth/subscription-access";
import {
  database as db,
  member,
  organization,
  subscription,
} from "@repo/database";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { logError } from "@/lib/log-error";
import { holdsPlanRole } from "@/lib/permissions";
import {
  highestPlan,
  type Plan,
  planForSubscriptionProduct,
} from "@/lib/plans";
import { clearFreezeChoices, syncFreeze } from "./server";

// The billing webhook (app/api/webhook/polar) is where a workspace's paid
// plan ends: it stamps organization.moved_to_free_at with the exact time
// and brings the codes in line (./server.ts syncFreeze). A person's
// subscription sets the plan of their own workspace and of every workspace
// they pay for (lib/plans.ts getOwnerPlanForOrganization), so the webhook
// takes a snapshot of those workspaces' plans before it saves the
// subscription and compares after. Plans are read fresh here, never through
// React's per-request cache: both snapshots happen in one request.
//
// Two exact times:
// - A subscription that granted its plan until this event (a cancellation
//   taking effect, a refund's revoke): the plan ended at Polar's ended_at,
//   else modified_at, else now.
// - A failed payment whose grace (packages/auth/subscription-access.ts)
//   ran out before this event: the plan ended when the grace did, which
//   this event is the first chance to write down. ./server.ts movedToFreeAt
//   reads that time from the subscription row until then.
// A workspace that was already on Free before the event isn't stamped.
//
// Stamping and freezing never fail the webhook (errors are logged). A thaw
// that fails does: a workspace that pays and stays frozen is the one
// outcome that can't wait, so the webhook answers 5xx and Polar retries.
//
// A team's plan can also end with no billing event: its paying owner hands
// it to a free owner and leaves, or drops to admin (packages/auth's
// organization hooks, the leave action and account deletion call
// packages/auth/workspace-plan-change.ts around the change). The plan is
// snapshotted before the change (freezeSnapshotBeforeMemberChange) and,
// when it went from paid to Free, the workspace is stamped with the time
// of the change and brought in line (applyFreezeAfterMemberChange), exactly
// as after a cancellation.

interface WorkspacePlans {
  /** Granting now (the grace of a failed payment counted by the clock) */
  plan: Plan;
  /** As if a payer's failed payment were still within its grace */
  planIgnoringGrace: Plan;
}

export type FreezeSnapshot = Map<string, WorkspacePlans>;

/** The workspaces `userId` pays for: their own, and teams where they hold a plan role. */
async function paidWorkspacesOf(userId: string): Promise<string[]> {
  const rows = await db
    .select({ organizationId: member.organizationId, role: member.role })
    .from(member)
    .where(eq(member.userId, userId));
  const ids = new Set<string>([ownWorkspaceId(userId)]);
  for (const row of rows) {
    if (holdsPlanRole(row.role)) ids.add(row.organizationId);
  }
  return [...ids];
}

/** Who pays for each of these workspaces (owners and billing members). */
async function payersOf(
  organizationIds: string[],
): Promise<Map<string, string[]>> {
  const payers = new Map<string, string[]>(
    organizationIds.map((id) => [id, []]),
  );
  if (organizationIds.length === 0) return payers;
  const rows = await db
    .select({
      organizationId: member.organizationId,
      userId: member.userId,
      role: member.role,
    })
    .from(member)
    .where(
      and(
        inArray(member.organizationId, organizationIds),
        or(like(member.role, "%owner%"), like(member.role, "%billing%")),
      ),
    );
  for (const row of rows) {
    if (holdsPlanRole(row.role)) {
      payers.get(row.organizationId)?.push(row.userId);
    }
  }
  return payers;
}

/** Each payer's plan now, and as if their failed payment were still in grace. */
async function plansOfPayers(
  userIds: string[],
  now: Date,
): Promise<Map<string, WorkspacePlans>> {
  const plans = new Map<string, WorkspacePlans>();
  if (userIds.length === 0) return plans;
  const rows = await db
    .select({
      userId: subscription.userId,
      productId: subscription.productId,
      status: subscription.status,
      pastDueSince: subscription.pastDueSince,
    })
    .from(subscription)
    .where(
      and(
        inArray(subscription.userId, userIds),
        or(
          inArray(subscription.status, ENTITLED_SUBSCRIPTION_STATUSES),
          eq(subscription.status, "past_due"),
        ),
      ),
    );
  // A running Pro preview counts as Pro, as lib/plans.ts getPlan counts it.
  const previews = await activeProPreviewUserIds(userIds, now);
  for (const userId of userIds) {
    const own = rows.filter((row) => row.userId === userId);
    const granting = own.filter((row) => grantsPlan(row, now));
    const lapsedToo = own.filter(
      (row) =>
        grantsPlan(row, now) ||
        (row.status === "past_due" && row.pastDueSince !== null),
    );
    const preview: Plan[] = previews.has(userId) ? ["pro"] : [];
    plans.set(userId, {
      plan: highestPlan([
        ...granting.map((row) => planForSubscriptionProduct(row.productId)),
        ...preview,
      ]),
      planIgnoringGrace: highestPlan([
        ...lapsedToo.map((row) => planForSubscriptionProduct(row.productId)),
        ...preview,
      ]),
    });
  }
  return plans;
}

async function workspacePlans(
  userId: string,
  now: Date,
): Promise<FreezeSnapshot> {
  const workspaces = await paidWorkspacesOf(userId);
  const payers = await payersOf(workspaces);
  // The person's own workspace may not have its member row yet (it's made
  // on the first dashboard visit): their own subscription still sets it.
  const own = ownWorkspaceId(userId);
  if (!payers.get(own)?.includes(userId)) payers.get(own)?.push(userId);
  const personal = await plansOfPayers(
    [...new Set([...payers.values()].flat())],
    now,
  );
  const snapshot: FreezeSnapshot = new Map();
  const onFree: WorkspacePlans = { plan: "free", planIgnoringGrace: "free" };
  for (const organizationId of workspaces) {
    const people = (payers.get(organizationId) ?? []).map(
      (id) => personal.get(id) ?? onFree,
    );
    snapshot.set(organizationId, {
      plan: highestPlan(people.map((person) => person.plan)),
      planIgnoringGrace: highestPlan(
        people.map((person) => person.planIgnoringGrace),
      ),
    });
  }
  return snapshot;
}

/**
 * Before the webhook saves a subscription: the plans of the workspaces its
 * owner pays for. Null when there's no user or the lookup failed.
 */
export async function freezeSnapshotBefore(
  userId: string | null | undefined,
  now = new Date(),
): Promise<FreezeSnapshot | null> {
  if (!userId) return null;
  try {
    return await workspacePlans(userId, now);
  } catch (error) {
    logError(error as Error, { action: "freeze.snapshot" });
    return null;
  }
}

/** Keeps the later of the stamp and `at`: the latest move to Free wins. */
async function stampMovedToFree(organizationId: string, at: Date) {
  const [row] = await db
    .select({ movedToFreeAt: organization.movedToFreeAt })
    .from(organization)
    .where(eq(organization.id, organizationId))
    .limit(1);
  if (!row) return;
  if (row.movedToFreeAt && row.movedToFreeAt >= at) return;
  await db
    .update(organization)
    .set({ movedToFreeAt: at })
    .where(eq(organization.id, organizationId));
}

const earliest = (a: Date, b: Date) => (a < b ? a : b);

/**
 * After the webhook saved the subscription: stamps each workspace whose
 * plan ended with the exact time, and brings every workspace's codes in
 * line. `event` is what the webhook stored: Polar's times for this
 * subscription and the past_due_since the row had before, for a grace that
 * ran out unseen. Throws only when a workspace on a paid plan couldn't be
 * thawed (see the top of the file).
 */
export async function applyFreezeAfterBilling(
  userId: string | null | undefined,
  before: FreezeSnapshot | null,
  event: {
    endedAt: Date | null;
    modifiedAt: Date | null;
    pastDueSinceBefore: Date | null;
  },
  now = new Date(),
): Promise<void> {
  if (!userId) return;
  let after: FreezeSnapshot;
  try {
    after = await workspacePlans(userId, now);
  } catch (error) {
    logError(error as Error, { action: "freeze.billing" });
    return;
  }
  const eventAt = event.endedAt ?? event.modifiedAt ?? now;
  for (const [organizationId, plans] of after) {
    const scope = { userId, organizationId };
    if (plans.plan !== "free") {
      // Loud: a paid workspace must never stay frozen. Paying again also
      // clears the choices and cooldowns set while on Free.
      await syncFreeze(scope, { plan: plans.plan, now });
      await clearFreezeChoices(scope);
      continue;
    }
    try {
      const was = before?.get(organizationId);
      let endedAt: Date | null = null;
      if (was && was.plan !== "free") {
        endedAt = eventAt;
      } else if (
        was &&
        was.planIgnoringGrace !== "free" &&
        event.pastDueSinceBefore
      ) {
        endedAt = earliest(graceEndsAt(event.pastDueSinceBefore), eventAt);
      }
      if (endedAt) await stampMovedToFree(organizationId, endedAt);
      await syncFreeze(scope, { plan: "free", now });
    } catch (error) {
      logError(error as Error, { action: "freeze.billing", organizationId });
    }
  }
}

/** The plan a workspace resolves to now, read fresh (lib/plans.ts getOwnerPlanForOrganization, uncached). */
async function workspacePlanNow(
  organizationId: string,
  now: Date,
): Promise<Plan> {
  const people = (await payersOf([organizationId])).get(organizationId) ?? [];
  const plans = await plansOfPayers(people, now);
  return highestPlan(people.map((id) => plans.get(id)?.plan ?? "free"));
}

/** Plans snapshotted before a member change, by workspace; read once after it. */
const memberChangeSnapshots = new Map<string, { plan: Plan; at: number }>();
/** A snapshot older than this (the change never finished) is ignored. */
const SNAPSHOT_TTL_MS = 10 * 60 * 1000;

/** Before a member change in `organizationId`: remembers the plan it resolves to now. Never throws. */
export async function freezeSnapshotBeforeMemberChange(
  organizationId: string,
  now = new Date(),
): Promise<void> {
  try {
    const plan = await workspacePlanNow(organizationId, now);
    memberChangeSnapshots.set(organizationId, { plan, at: now.getTime() });
  } catch (error) {
    logError(error as Error, {
      action: "freeze.member_change.snapshot",
      organizationId,
    });
  }
}

/**
 * After a member change in `organizationId`: when its plan went from paid
 * to Free, stamps the move with the time of the change, then brings the
 * codes in line. With no snapshot nothing is stamped (an older path), but
 * the rows are still brought in line. Never throws.
 */
export async function applyFreezeAfterMemberChange(
  organizationId: string,
  now = new Date(),
): Promise<void> {
  const before = memberChangeSnapshots.get(organizationId);
  memberChangeSnapshots.delete(organizationId);
  const scope = { userId: "", organizationId };
  try {
    const plan = await workspacePlanNow(organizationId, now);
    const fresh = before && now.getTime() - before.at < SNAPSHOT_TTL_MS;
    if (fresh && before.plan !== "free" && plan === "free") {
      await stampMovedToFree(organizationId, now);
    }
    await syncFreeze(scope, { plan, now });
  } catch (error) {
    logError(error as Error, {
      action: "freeze.member_change",
      organizationId,
    });
  }
}
