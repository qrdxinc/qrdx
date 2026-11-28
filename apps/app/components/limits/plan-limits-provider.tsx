"use client";

import { createContext, type ReactNode, useContext, useEffect } from "react";
import type {
  CheckoutOpen,
  MeterCaps,
} from "@/app/(app)/settings/usage/_lib/meters";
import type { Plan } from "@/lib/pricing";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import type { ProPreviewSummary } from "@/types/subscription";

/** What limit cards need to know about the open workspace's plan. */
export interface ShellLimits {
  plan: Plan;
  /** May change the workspace's plan (its owners) */
  canUpgrade: boolean;
  /** Paid plans checkout can sell right now */
  checkoutOpen: CheckoutOpen;
  /** Each meter's cap on this plan and the plan that lifts it */
  caps: MeterCaps;
  /** Someone else's workspace (its plan is its owners') */
  isTeam: boolean;
  /** Plan & usage of the open workspace */
  usageHref: string;
  /**
   * Inviting a friend would raise this workspace's dynamic-code limit: the
   * person's own workspace on a capped plan, while their invites can still
   * earn codes (lib/invites). The dynamic-code limit card adds one line.
   */
  inviteOffer?: boolean;
  /**
   * The signed-in person's Pro preview (lib/pro-preview.ts): limit cards
   * offer it to someone eligible whose plan lifts this workspace.
   */
  proPreview?: ProPreviewSummary;
}

const PlanLimitsContext = createContext<ShellLimits | null>(null);

/** Set by the app shell; absent elsewhere (playground, marketing pages). */
export function PlanLimitsProvider({
  value,
  children,
}: {
  value: ShellLimits | null;
  children: ReactNode;
}) {
  // The upgrade dialog sits above the shell (app/providers.tsx): it learns
  // here whether this person's purchase lifts the open workspace's plan.
  const canUpgrade = value?.canUpgrade ?? null;
  useEffect(() => {
    const { setShellCanUpgrade } = useGetProDialogStore.getState();
    setShellCanUpgrade(canUpgrade);
    return () => setShellCanUpgrade(null);
  }, [canUpgrade]);
  return (
    <PlanLimitsContext.Provider value={value}>
      {children}
    </PlanLimitsContext.Provider>
  );
}

/** The open workspace's plan and caps; null outside the app shell. */
export function usePlanLimits(): ShellLimits | null {
  return useContext(PlanLimitsContext);
}
