// Where "Try Pro free" (./pro-preview-button.tsx) is offered, and which of
// its two offers it is there, by the Pro preview's eligibility
// (lib/pro-preview.ts). Pure and client-safe, so the rule is tested without
// a browser.

import type { ProPreviewSummary } from "@/types/subscription";

/**
 * What "Try Pro free" starts: "preview", the free, no-card Pro preview
 * (POST /api/pro-preview); "trial", Pro's free trial through Polar's
 * checkout, which takes a card.
 */
export type ProOffer = "preview" | "trial";

/**
 * Whether to offer "Try Pro free" at a gate: the person may start one
 * (ProPreviewSummary.eligible), their plan is the one that lifts the gate
 * (`canLift`: their own workspace, or one they own or pay for), and Pro is
 * the plan the gate needs. AI allowances never: a trial or a preview leaves
 * them at Free's (lib/plans.ts getAiPlan).
 */
export function offersProPreview({
  preview,
  canLift,
  plan,
  ai = false,
}: {
  preview: ProPreviewSummary | null | undefined;
  canLift: boolean;
  /** The plan that lifts the gate */
  plan: string | null | undefined;
  /** The gate is an AI allowance (AI art images, AI chat requests) */
  ai?: boolean;
}): boolean {
  return preview?.eligible === true && canLift && plan === "pro" && !ai;
}

/**
 * The dynamic-code limit, reached: "the wall". A meter that is dynamic
 * codes, capped, with as many codes as the cap or more. At 90% the card
 * only warns: that isn't the wall yet.
 */
export function isDynamicCodeWall(meter: {
  id: string;
  used: number;
  limit: number | null;
}): boolean {
  return (
    meter.id === "dynamicCodes" &&
    meter.limit !== null &&
    meter.limit > 0 &&
    meter.used >= meter.limit
  );
}

/**
 * Which "Try Pro free" a gate offers, or null for none (offersProPreview's
 * rule). Every eligible gate offers the frictionless no-card Pro preview
 * (POST /api/pro-preview).
 */
export function proOfferAt({
  wall: _wall,
  ...gate
}: Parameters<typeof offersProPreview>[0] & {
  /** Kept for callers that pass the wall state; all eligible gates offer preview. */
  wall?: boolean;
}): ProOffer | null {
  if (!offersProPreview(gate)) return null;
  return "preview";
}
