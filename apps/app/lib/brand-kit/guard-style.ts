"use client";

import { toast } from "@repo/design-system";
import type { ThemeStyles } from "@/types/theme";
import { styleGuardrailIssues } from "./rules";
import type { WorkspaceBrandPolicy } from "./types";

/** True when a locked member may apply `style`. Shows the first issue. */
export function allowBrandStyle(
  style: ThemeStyles | Partial<ThemeStyles> | null | undefined,
  policy: WorkspaceBrandPolicy,
  lockedMessage: string,
): boolean {
  if (!policy.locked || !style) return true;
  const issues = styleGuardrailIssues(style as ThemeStyles, policy, true);
  if (issues.length === 0) return true;
  toast.error(issues[0]?.message ?? lockedMessage);
  return false;
}
