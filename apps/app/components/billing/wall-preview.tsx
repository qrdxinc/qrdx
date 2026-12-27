"use client";

import type { ComponentProps, ReactNode } from "react";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { CheckoutButtons, useGateCheckout } from "./checkout-buttons";
import { ProPreviewButton } from "./pro-preview-button";
import { offersProPreview } from "./pro-preview-offer";

/**
 * What to offer where the server has just refused one more dynamic code
 * (LIMIT_REACHED) and there is no limit card to ask
 * (components/limits/limit-card.tsx has the plan's caps; the editor and the
 * code builder don't). By the Get Pro dialog's rule for who
 * (components/get-pro-dialog.tsx), read again from GET /api/subscription
 * when this mounts: `checkout`, their purchase lifts the workspace, so the
 * buttons that open checkout show (`waiting` until that's confirmed);
 * `preview`, they may also start the no-card Pro preview. Dynamic codes
 * aren't an AI allowance, so a preview lifts them. Mount it only at that
 * refusal: POST /api/pro-preview checks again that a workspace they pay for
 * is at its limit, and refuses otherwise.
 */
export function useWallOffer(): {
  checkout: boolean;
  waiting: boolean;
  preview: boolean;
} {
  const shellCanUpgrade = useGetProDialogStore(
    (state) => state.shellCanUpgrade,
  );
  const { buttons, waiting, canLift } = useGateCheckout({
    open: true,
    plan: "pro",
    payer: "workspace",
    shellCanUpgrade,
  });
  const { subscriptionStatus } = useSubscription();
  return {
    checkout: buttons,
    waiting,
    preview:
      buttons &&
      offersProPreview({
        preview: subscriptionStatus?.proPreview,
        canLift,
        plan: "pro",
      }),
  };
}

/**
 * Pro at the dynamic-code limit: the buttons that open checkout first, then
 * "Try Pro free" as the no-card preview, at its own width with its note, for
 * someone who may have it. `upgrade` (a button that opens the Get Pro
 * dialog) shows instead where checkout can't open from here. `onStarted`:
 * the preview is on and the limit no longer applies.
 */
export function WallOffer({
  upgrade,
  onStarted,
  source = "inline_limit",
}: Pick<ComponentProps<typeof ProPreviewButton>, "onStarted"> & {
  upgrade: ReactNode;
  source?: KnownCheckoutSurface;
}) {
  const { checkout, waiting, preview } = useWallOffer();
  if (!checkout) return upgrade;
  return (
    <>
      <CheckoutButtons
        fallback={upgrade}
        size="sm"
        surface={source}
        waiting={waiting}
      />
      {preview && (
        <ProPreviewButton
          className="items-start pt-1"
          offer="preview"
          onStarted={onStarted}
          source={source}
        />
      )}
    </>
  );
}
