"use client";

// POWER10-WAIVER: Rule 5 — React render and hooks; eligibility is checked by
// accountMayPreview, and a missing offer returns null.

import { authClient } from "@repo/auth/client";
import { useAvailability } from "@/components/availability-provider";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";
import type { Plan } from "@/lib/pricing";
import { ProPreviewButton } from "./pro-preview-button";

/**
 * Whether the signed-in account may start the no-card Pro preview.
 * Plans sit on the user account, so this reads GET /api/subscription
 * (their own plan and preview), not the open workspace's plan or role.
 */
export function accountMayPreview({
  signedIn,
  billing,
  plan,
  eligible,
}: {
  signedIn: boolean;
  billing: boolean;
  plan: Plan | null;
  eligible: boolean;
}): boolean {
  if (typeof signedIn !== "boolean" || typeof billing !== "boolean") {
    return false;
  }
  if (typeof eligible !== "boolean") return false;
  if (!signedIn || !billing) return false;
  if (plan !== "free") return false;
  return eligible;
}

/** Account-level preview offer: Free plan, Pro on sale, preview unused. */
export function useAccountPreviewOffer(): boolean {
  const { has } = useAvailability();
  const { data: session } = authClient.useSession();
  const { subscriptionStatus } = useSubscription();
  return accountMayPreview({
    signedIn: Boolean(session?.user),
    billing: has("billing"),
    plan: subscriptionStatus?.plan ?? null,
    eligible: subscriptionStatus?.proPreview?.eligible === true,
  });
}

/**
 * Whether a Free account at `used` dynamic codes should see the no-card
 * Pro preview: the 2nd or 3rd code, or a count that has reached the cap.
 */
export function intentPreviewAtCount(used: number, limit: number): boolean {
  if (!(Number.isFinite(used) && Number.isFinite(limit))) return false;
  if (used < 1 || limit <= 0) return false;
  return used === 2 || used === 3 || used >= limit;
}

/**
 * Whether a Free account that just created a dynamic code should see the
 * no-card Pro preview: the 2nd or 3rd code, or the one that reaches the cap.
 * `usedBefore` is the count before this create.
 */
export function intentPreviewAfterCreate(
  usedBefore: number,
  limit: number,
): boolean {
  if (!(Number.isFinite(usedBefore) && Number.isFinite(limit))) return false;
  if (usedBefore < 0 || limit <= 0) return false;
  const after = usedBefore + 1;
  if (!Number.isFinite(after)) return false;
  return intentPreviewAtCount(after, limit);
}

/**
 * Contextual "Try Pro free" for a signed-in Free account at a high-intent
 * moment. Hidden unless that account may start the no-card preview.
 */
export function IntentProOffer({
  wanted,
  source,
  body,
}: {
  wanted: boolean;
  source: KnownCheckoutSurface;
  body: string;
}) {
  const offered = useAccountPreviewOffer();
  if (!wanted) return null;
  if (!offered) return null;
  if (!body) return null;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm text-pretty">{body}</p>
      <ProPreviewButton offer="preview" source={source} />
    </div>
  );
}
