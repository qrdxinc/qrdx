import "server-only";

import { isMissingProPreviewTable } from "@repo/auth/pro-preview";
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { database as db, proPreview, subscription } from "@repo/database";
import { eq } from "drizzle-orm";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import type { StartProPreviewResult } from "@/lib/pro-preview-client";
import type { ProPreviewSummary } from "@/types/subscription";

export type {
  ProPreviewRefusal,
  StartProPreviewResult,
} from "@/lib/pro-preview-client";

// The Pro preview (owner decision, 29 Nov 2026): a free, no-card taste of
// Pro for PRO_PREVIEW_DAYS (packages/config/limits.ts). It isn't a Polar
// trial: no checkout, no card, nothing is ever charged. Someone who never
// had a subscription (no subscription row, any status) and never had a
// preview starts it once, by pressing a button (POST /api/pro-preview);
// never automatically.
//
// While it runs their own plan counts as Pro for limits and features, and
// so do the workspaces they own or pay for (lib/plans.ts getPlan,
// packages/auth/pro-preview.ts). AI art images and AI chat requests stay at
// Free's allowance (getPaidPlanForScope, lib/subscription.ts). When it ends
// every code keeps redirecting, and, like a Pro subscription ending, the
// end counts as a move to Free: from the freeze's effective date, codes
// over Free's limit are frozen until the workspace upgrades or chooses
// which to keep (lib/freeze; the copy where the preview is offered, shown
// and announced says so). There is no expiry job: the row simply stops
// counting after ends_at. Buying Pro works as before; the paid
// plan always wins.
//
// Only where this deployment sells Pro (lib/checkout-availability.ts): a
// preview of a plan nobody can buy here would only be a free plan change.

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a preview started at `startedAt` ends. */
export function proPreviewEndsAt(startedAt: Date): Date {
  return new Date(startedAt.getTime() + PRO_PREVIEW_DAYS * DAY_MS);
}

export type ProPreviewState =
  /** May start one now */
  | { status: "eligible" }
  /** Running until `endsAt` */
  | { status: "active"; startedAt: Date; endsAt: Date }
  /** Had one; it's over (once per person) */
  | { status: "ended"; startedAt: Date; endsAt: Date }
  /** Has, or had, a subscription */
  | { status: "subscribed" }
  /** Not offered here (Pro isn't sold, or the table isn't there yet) */
  | { status: "unavailable" };

/** The state from what was read. Pure. */
export function proPreviewStatus({
  preview,
  hadSubscription,
  sellsPro,
  now,
}: {
  preview: { startedAt: Date; endsAt: Date } | null;
  hadSubscription: boolean;
  sellsPro: boolean;
  now: Date;
}): ProPreviewState {
  if (preview) {
    return {
      status: preview.endsAt > now ? "active" : "ended",
      startedAt: preview.startedAt,
      endsAt: preview.endsAt,
    };
  }
  if (hadSubscription) return { status: "subscribed" };
  return sellsPro ? { status: "eligible" } : { status: "unavailable" };
}

/** A person's Pro preview: eligible, running, used, or not for them. */
export async function getProPreviewState(
  userId: string,
  now: Date = new Date(),
): Promise<ProPreviewState> {
  try {
    const [[preview], [paid]] = await Promise.all([
      db
        .select({
          startedAt: proPreview.startedAt,
          endsAt: proPreview.endsAt,
        })
        .from(proPreview)
        .where(eq(proPreview.userId, userId))
        .limit(1),
      // Any subscription row, whatever its status: a past customer doesn't
      // get a preview.
      db
        .select({ id: subscription.id })
        .from(subscription)
        .where(eq(subscription.userId, userId))
        .limit(1),
    ]);
    return proPreviewStatus({
      preview: preview ?? null,
      hadSubscription: Boolean(paid),
      sellsPro: getCheckoutOpen().pro,
      now,
    });
  } catch (error) {
    // packages/auth/pro-preview.ts logs the missing table once.
    if (isMissingProPreviewTable(error)) return { status: "unavailable" };
    throw error;
  }
}

/** What the browser needs (ShellLimits, GET /api/subscription). */
export function summarizeProPreview(state: ProPreviewState): ProPreviewSummary {
  return {
    eligible: state.status === "eligible",
    endsAt: state.status === "active" ? state.endsAt.toISOString() : null,
  };
}

/** The summary for a person; not eligible when it can't be read. */
export async function getProPreviewSummary(
  userId: string,
): Promise<ProPreviewSummary> {
  return summarizeProPreview(await getProPreviewState(userId));
}

const LONG_DAY = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** Why a preview can't start for someone in `state` (not eligible). */
function refusal(
  state: Exclude<ProPreviewState, { status: "eligible" }>,
): Extract<StartProPreviewResult, { ok: false }> {
  switch (state.status) {
    case "active":
      return {
        ok: false,
        code: "ALREADY_USED",
        error: `Your Pro preview has already started. It ends on ${LONG_DAY.format(state.endsAt)}.`,
      };
    case "ended":
      return {
        ok: false,
        code: "ALREADY_USED",
        error: "You've already had your Pro preview.",
      };
    case "subscribed":
      return {
        ok: false,
        code: "NOT_ELIGIBLE",
        error:
          "The Pro preview is for accounts that haven't had a subscription.",
      };
    case "unavailable":
      return {
        ok: false,
        code: "UNAVAILABLE",
        error: "The Pro preview isn't offered here.",
      };
  }
}

/**
 * Starts a person's Pro preview, once. The primary key makes it safe
 * against two starts at once: one row goes in, the other start reads it
 * back and is refused as already used.
 */
export async function startProPreview(
  userId: string,
  { source, now = new Date() }: { source: string; now?: Date },
): Promise<StartProPreviewResult> {
  const state = await getProPreviewState(userId, now);
  if (state.status !== "eligible") return refusal(state);

  const [row] = await db
    .insert(proPreview)
    .values({ userId, startedAt: now, endsAt: proPreviewEndsAt(now), source })
    .onConflictDoNothing()
    .returning({ endsAt: proPreview.endsAt });
  if (row) return { ok: true, endsAt: row.endsAt.toISOString() };

  const after = await getProPreviewState(userId, now);
  return after.status === "eligible"
    ? // Nothing went in and nothing is there: shouldn't happen.
      { ok: false, code: "UNAVAILABLE", error: "The Pro preview didn't start." }
    : refusal(after);
}
