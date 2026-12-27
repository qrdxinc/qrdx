"use client";

import { track } from "@repo/analytics";
import { useCallback } from "react";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import type { PaidPlan } from "@/lib/pricing";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { usePlanLimits } from "./plan-limits-provider";

/**
 * For an option the workspace's plan doesn't include (routing, passwords,
 * a custom domain): opens the Get Pro dialog, where checkout starts, and
 * counts it as limit_gate_shown with the limit "pro_feature".
 */
export function useProFeatureGate() {
  const openUpgradeDialog = useGetProDialogStore((s) => s.openUpgradeDialog);
  const current = usePlanLimits()?.plan ?? "unknown";
  return useCallback(
    (plan: PaidPlan, { surface }: { surface: KnownCheckoutSurface }) => {
      track("limit_gate_shown", { limit: "pro_feature", plan: current });
      openUpgradeDialog(plan, { surface });
    },
    [openUpgradeDialog, current],
  );
}
