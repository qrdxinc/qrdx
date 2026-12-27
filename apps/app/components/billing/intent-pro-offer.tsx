"use client";

// POWER10-WAIVER: Rule 5 — React render and hooks; who sees it is checked by
// accountMayUpgrade, and a missing offer returns the fallback.

import { authClient } from "@repo/auth/client";
import type { ReactNode } from "react";
import { useAvailability } from "@/components/availability-provider";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";
import type { Plan } from "@/lib/pricing";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { CheckoutButtons, useGateCheckout } from "./checkout-buttons";

/**
 * Whether the signed-in account may be offered Pro here: it is on Free and
 * this deployment sells plans. Plans sit on the user account, so this reads
 * GET /api/subscription (their own plan), not the open workspace's.
 */
export function accountMayUpgrade({
  signedIn,
  billing,
  plan,
}: {
  signedIn: boolean;
  billing: boolean;
  plan: Plan | null;
}): boolean {
  if (typeof signedIn !== "boolean" || typeof billing !== "boolean") {
    return false;
  }
  return signedIn && billing && plan === "free";
}

/**
 * Whether a Free account at `used` dynamic codes should see the Pro offer:
 * the 2nd or 3rd code, or a count that has reached the cap.
 */
export function intentOfferAtCount(used: number, limit: number): boolean {
  if (!(Number.isFinite(used) && Number.isFinite(limit))) return false;
  if (used < 1 || limit <= 0) return false;
  return used === 2 || used === 3 || used >= limit;
}

/**
 * The same for a Free account that just created a dynamic code.
 * `usedBefore` is the count before this create.
 */
export function intentOfferAfterCreate(
  usedBefore: number,
  limit: number,
): boolean {
  if (!(Number.isFinite(usedBefore) && Number.isFinite(limit))) return false;
  if (usedBefore < 0 || limit <= 0) return false;
  return intentOfferAtCount(usedBefore + 1, limit);
}

/**
 * Pro at a high-intent moment, for a signed-in Free account: one line and
 * the buttons that open checkout. Only where their purchase lifts the open
 * workspace's plan (the Get Pro dialog's rule); `fallback` otherwise.
 */
export function IntentProOffer({
  wanted,
  source,
  body,
  fallback = null,
}: {
  wanted: boolean;
  /** Recorded on the payment (lib/checkout-surface.ts) */
  source: KnownCheckoutSurface;
  body: string;
  fallback?: ReactNode;
}) {
  const { has } = useAvailability();
  const { data: session } = authClient.useSession();
  const { subscriptionStatus } = useSubscription();
  const shellCanUpgrade = useGetProDialogStore(
    (state) => state.shellCanUpgrade,
  );
  const mayUpgrade = accountMayUpgrade({
    signedIn: Boolean(session?.user),
    billing: has("billing"),
    plan: subscriptionStatus?.plan ?? null,
  });
  const { buttons, waiting } = useGateCheckout({
    open: wanted && mayUpgrade,
    plan: "pro",
    payer: "workspace",
    shellCanUpgrade,
  });
  if (!(wanted && body)) return null;
  if (!(mayUpgrade && buttons)) return fallback;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm text-pretty">{body}</p>
      <CheckoutButtons size="sm" surface={source} waiting={waiting} />
    </div>
  );
}
