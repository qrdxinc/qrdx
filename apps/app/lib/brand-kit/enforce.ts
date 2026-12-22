import "server-only";

import { HttpError } from "@/lib/error-response";
import { can } from "@/lib/permissions";
import { scoreDesign } from "@/lib/qr-design/score";
import type { ActiveScope } from "@/lib/scope";
import type { ThemeStyles } from "@/types/theme";
import { scanScoreDecision, styleGuardrailIssues } from "./rules";
import { loadBrandKit } from "./store";
import type { WorkspaceBrandKit, WorkspaceBrandPolicy } from "./types";

const SCORE_VALUE_FALLBACK = "https://qrdx.dev";

export function policyOf(
  kit: WorkspaceBrandKit,
  role: ActiveScope["role"] | null | undefined,
): WorkspaceBrandPolicy {
  const canManage = can(role, "brandKit.manage");
  return {
    ...kit,
    canManage,
    locked: kit.lockDesign && !canManage,
  };
}

export async function loadBrandPolicy(
  scope: Pick<ActiveScope, "organizationId" | "role">,
): Promise<WorkspaceBrandPolicy> {
  const kit = await loadBrandKit(scope.organizationId);
  return policyOf(kit, scope.role);
}

function guardrailError(
  issues: { path: string; message: string }[],
): HttpError {
  const first = issues[0];
  return new HttpError(
    403,
    "FORBIDDEN",
    first ? first.message : "This design is outside the workspace Brand Kit.",
    undefined,
    undefined,
    { details: issues },
  );
}

/** Throws when a locked member's style is outside the Brand Kit. */
export async function assertStyleAllowed(
  scope: Pick<ActiveScope, "organizationId" | "role">,
  style: ThemeStyles | null | undefined,
): Promise<WorkspaceBrandPolicy> {
  const policy = await loadBrandPolicy(scope);
  const issues = styleGuardrailIssues(style, policy, policy.locked);
  if (issues.length > 0) throw guardrailError(issues);
  return policy;
}

/**
 * Throws when the design's scan score is below the workspace minimum.
 * `override` is honoured only in warn mode. Scoring failures block.
 */
export async function assertScanScoreAllowed(
  policy: WorkspaceBrandKit,
  value: string,
  style: ThemeStyles | null | undefined,
  override = false,
): Promise<void> {
  if (policy.minScanScore === null) return;
  if (!style) return;
  const payload = value.trim() || SCORE_VALUE_FALLBACK;
  let score = 0;
  try {
    const result = await scoreDesign(payload, style);
    score = result.score;
  } catch {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      `This design's scan score couldn't be checked. The workspace requires at least ${policy.minScanScore}.`,
    );
  }
  const decision = scanScoreDecision(score, policy, override);
  if (decision.ok) return;
  // Warn mode is a UI override: the app asks, then retries with override.
  // Without that confirmation the save still stops, so a pipeline can't
  // skip the threshold by accident.
  throw new HttpError(
    400,
    "VALIDATION_ERROR",
    `This design's scan score is ${decision.score}. The workspace requires at least ${decision.min}.`,
    undefined,
    undefined,
    {
      scanScore: decision.score,
      minScanScore: decision.min,
      scanScoreMode: decision.reason,
    },
  );
}

/** Guardrails plus scan score, for saving or publishing a design. */
export async function assertDesignAllowed(
  scope: Pick<ActiveScope, "organizationId" | "role">,
  style: ThemeStyles | null | undefined,
  value: string,
  override = false,
): Promise<void> {
  const policy = await assertStyleAllowed(scope, style);
  await assertScanScoreAllowed(policy, value, style, override);
}
