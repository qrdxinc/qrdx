"use client";

import { DEFAULT_QR_LOGO } from "@/lib/constants";
import { designQRProps } from "@/lib/qr-design/props";
import { getScanScoreOffPage } from "@/lib/scan-score/off-page";
import type { ThemeStyles } from "@/types/theme";
import { scanScoreDecision, styleGuardrailIssues } from "./rules";
import { EMPTY_BRAND_POLICY, type WorkspaceBrandPolicy } from "./types";

const POLICY_TTL_MS = 15_000;
const MAX_POLICY_LOADS = 8;

let cached: { at: number; policy: WorkspaceBrandPolicy } | null = null;
let loads = 0;

async function policyNow(): Promise<WorkspaceBrandPolicy> {
  const now = Date.now();
  if (cached && now - cached.at < POLICY_TTL_MS) return cached.policy;
  if (loads >= MAX_POLICY_LOADS && cached) return cached.policy;
  loads += 1;
  try {
    const { getWorkspaceBrandPolicy } = await import("@/actions/brand-kit");
    const policy = await getWorkspaceBrandPolicy();
    cached = { at: now, policy };
    return policy;
  } catch {
    return cached?.policy ?? EMPTY_BRAND_POLICY;
  }
}

export interface ExportGuardCopy {
  locked: string;
  blocked: (score: number, min: number) => string;
  warn: (score: number, min: number) => string;
}

export interface ExportGuardResult {
  ok: boolean;
  override: boolean;
  message?: string;
}

/**
 * Client check before save or download: locked styles, then the workspace
 * minimum scan score. Warn mode asks `confirm`; block mode refuses.
 */
export async function guardExport(
  style: ThemeStyles | null | undefined,
  value: string,
  copy: ExportGuardCopy,
  confirmWarn: (message: string) => boolean = (message) =>
    window.confirm(message),
): Promise<ExportGuardResult> {
  const policy = await policyNow();
  if (style) {
    const issues = styleGuardrailIssues(style, policy, policy.locked);
    if (issues.length > 0) {
      return {
        ok: false,
        override: false,
        message: issues[0]?.message ?? copy.locked,
      };
    }
  }
  if (policy.minScanScore === null || !style) {
    return { ok: true, override: false };
  }
  let score = 0;
  try {
    const result = await getScanScoreOffPage(
      designQRProps(
        value.trim() || "https://qrdx.dev",
        style,
        style.customLogo ?? DEFAULT_QR_LOGO,
      ),
    );
    score = result.score;
  } catch {
    return {
      ok: false,
      override: false,
      message: copy.blocked(0, policy.minScanScore),
    };
  }
  const decision = scanScoreDecision(score, policy, false);
  if (decision.ok) return { ok: true, override: false };
  if (decision.reason === "warn") {
    const allowed = confirmWarn(copy.warn(decision.score, decision.min));
    return allowed
      ? { ok: true, override: true }
      : {
          ok: false,
          override: false,
          message: copy.warn(decision.score, decision.min),
        };
  }
  return {
    ok: false,
    override: false,
    message: copy.blocked(decision.score, decision.min),
  };
}

/** Clears the cached policy (tests, after saving the kit). */
export function resetExportGuardCache(): void {
  cached = null;
  loads = 0;
}
