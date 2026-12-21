// The hosted-page editor's plain Free/Pro line (components/landing/editor/
// page-plan-line.tsx): what Free includes for pages and what Pro changes.
// Pure; the limits come in from lib/plans.ts (server-only), never typed.

import type { PlanLimits } from "@/lib/plans";
import type { Plan } from "@/lib/pricing";

export interface PagePlanLine {
  /** Hosted pages on Free */
  freePages: number;
  /** Largest upload on Free and on Pro, in bytes */
  freeFileBytes: number;
  proFileBytes: number;
}

/**
 * The line for a page on `plan` (the signed-in account's plan): only on
 * Free, only when checkout sells Pro for that account, and only where Pro
 * does what the line says (removes the page cap, takes bigger files). The
 * line leaves the "Made with QRdx" footer out: Pro removes it. A server
 * with other limits (self-hosted) gets no line rather than a wrong one.
 */
export function pagePlanLine(
  plan: Plan,
  { free, pro }: { free: PlanLimits; pro: PlanLimits },
  { canBuyPro }: { canBuyPro: boolean },
): PagePlanLine | null {
  if (plan !== "free" || !canBuyPro) return null;
  const proLiftsAll =
    Number.isFinite(free.landingPages) &&
    !Number.isFinite(pro.landingPages) &&
    pro.maxFileBytes > free.maxFileBytes;
  if (!proLiftsAll) return null;
  return {
    freePages: free.landingPages,
    freeFileBytes: free.maxFileBytes,
    proFileBytes: pro.maxFileBytes,
  };
}
