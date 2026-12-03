import "server-only";

import { unstable_rethrow } from "next/navigation";
import { countUnarchived } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getMeterIntl } from "@/app/(app)/settings/usage/_lib/meter-intl";
import {
  attentionMeters,
  type Meter,
  withCodeBonus,
} from "@/app/(app)/settings/usage/_lib/meters";
import {
  getUsageMeters,
  meterCapsFor,
} from "@/app/(app)/settings/usage/_lib/plan-usage";
import type { ShellLimits } from "@/components/limits/plan-limits-provider";
import { getChangelogSeen } from "@/lib/changelog-feed-server";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { dynamicCodeLimit } from "@/lib/code-limit";
import { canStillEarnFromInvites } from "@/lib/invites/bonus";
import { can } from "@/lib/permissions";
import {
  cheapestPlanWith,
  getPaidPlan,
  getPaidPlanForScope,
  getPlan,
  getPlanForScope,
  getPlanLimits,
  type Plan,
} from "@/lib/plans";
import { getProPreviewSummary } from "@/lib/pro-preview";
import { getActiveWorkspace, TwoFactorRequiredError } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { workspaceHref } from "@/lib/workspace-paths";
import { loadWorkspaces, type Workspace } from "@/lib/workspaces";
import { UnauthorizedError } from "@/types/errors";
import type { WhatsNewSeen } from "./whats-new";

export type ShellWorkspace = Pick<
  Workspace,
  "id" | "name" | "slug" | "logo" | "role" | "own"
>;

/** What the app chrome shows about the workspace (no secrets, no PII). */
export interface ShellData {
  /** The open workspace */
  workspace: ShellWorkspace;
  /** Every workspace the person is in, for the switcher (their own first) */
  workspaces: ShellWorkspace[];
  /**
   * Plan of the open workspace (from its owners' subscriptions, or Pro
   * while one of them has a Pro preview).
   */
  plan: Plan;
  /**
   * The signed-in person's own paid plan (their subscription; a Pro
   * preview leaves it at Free): the account menu's badge and billing link.
   */
  personalPlan: Plan;
  /** May change the workspace's plan: its owners and billing members. */
  canUpgrade: boolean;
  /** May create another workspace (the person's plan allows it). */
  canCreateWorkspace: boolean;
  /**
   * Dynamic codes against the plan's cap, and the cheapest plan without one
   * (null when no plan lifts it); null when the plan has no cap.
   */
  codes: { used: number; limit: number; unlimitedPlan: Plan | null } | null;
  /** The plan's caps, upgrade rules and checkout, for limit cards */
  limits: ShellLimits;
  /** What "What's new" the person has seen (null when it couldn't be read) */
  changelogSeen: WhatsNewSeen | null;
}

const toShellWorkspace = ({
  id,
  name,
  slug,
  logo,
  role,
  own,
}: Workspace): ShellWorkspace => ({ id, name, slug, logo, role, own });

/**
 * The open workspace (from the URL, else the person's default), their other
 * workspaces, plan and code count, for the top bar, sidebar and switcher.
 * Null when signed out (proxy.ts redirects those visitors; pages check
 * again) or when the lookup fails: the chrome then leaves those parts out,
 * and the page itself reports the error. A workspace the person can't open
 * is the [workspace] layout's 404, before this runs.
 */
export async function getShellData(): Promise<ShellData | null> {
  try {
    const { scope, workspace, user } = await getActiveWorkspace();
    const [
      plan,
      personalPlan,
      paidPlan,
      paidPersonalPlan,
      workspaces,
      seen,
      proPreview,
    ] = await Promise.all([
      getPlanForScope(scope),
      getPlan(scope.userId),
      getPaidPlanForScope(scope),
      getPaidPlan(scope.userId),
      loadWorkspaces(user),
      // Without it nothing is marked new; the rest of the chrome still works.
      getChangelogSeen(scope.userId).catch((error: unknown) => {
        logError(error as Error, { action: "app-shell.changelogSeen" });
        return null;
      }),
      // Without it no preview is offered; the rest still works.
      getProPreviewSummary(scope.userId).catch((error: unknown) => {
        logError(error as Error, { action: "app-shell.proPreview" });
        return { eligible: false, endsAt: null };
      }),
    ]);
    const isTeam = !workspace.own;
    const canUpgrade = can(scope.role, "billing.manage");
    // A capped plan's dynamic codes plus what invites added
    // (lib/code-limit.ts), the count against them, and whether inviting a
    // friend would raise them (lib/invites: only the person's own workspace,
    // while their invites can still earn codes), read side by side.
    const capped = Number.isFinite(getPlanLimits(plan).dynamicCodes);
    const [{ limit, bonus }, used, inviteOffer] = await Promise.all([
      dynamicCodeLimit(scope, plan),
      capped ? countUnarchived(scope) : 0,
      capped && !isTeam ? canStillEarnFromInvites(scope.userId) : false,
    ]);
    const codes = capped
      ? {
          used,
          limit,
          unlimitedPlan: cheapestPlanWith(
            (limits) => !Number.isFinite(limits.dynamicCodes),
          ),
        }
      : null;
    return {
      workspace: toShellWorkspace(workspace),
      workspaces: workspaces.map(toShellWorkspace),
      plan,
      personalPlan: paidPersonalPlan,
      canUpgrade,
      // A Pro preview counts here: more workspaces are a Pro feature.
      canCreateWorkspace: getPlanLimits(personalPlan).teams,
      codes,
      limits: {
        plan,
        canUpgrade,
        checkoutOpen: getCheckoutOpen(),
        caps: withCodeBonus(
          meterCapsFor(plan, { isTeam, paidPlan, paidPersonalPlan }),
          bonus,
        ),
        isTeam,
        usageHref: workspaceHref(workspace.slug, "/settings/usage"),
        inviteOffer,
        proPreview,
      },
      changelogSeen: seen && { viewerId: scope.userId, ...seen },
    };
  } catch (error) {
    // Next's own signals (a request-time API during prerendering, a
    // redirect) aren't failures: let them through.
    unstable_rethrow(error);
    if (error instanceof UnauthorizedError) return null;
    // Every workspace of theirs requires two-step verification they haven't
    // turned on (account pages still work, without the workspace parts).
    if (error instanceof TwoFactorRequiredError) return null;
    logError(error as Error, { action: "app-shell.getShellData" });
    return null;
  }
}

/**
 * The open workspace's limits at 90% or more, fullest first, for the
 * sidebar's notice. Only capped meters are counted; unlimited ones never
 * warn. Empty when signed out or when the counts fail (the page that
 * enforces a limit still says so).
 */
export async function getShellLimitWarnings(): Promise<Meter[]> {
  try {
    const [{ scope }, intl] = await Promise.all([
      getActiveWorkspace(),
      getMeterIntl(),
    ]);
    // AI theme requests are the person's own monthly allowance on Free, used
    // in the playground (which says so when it runs out), so they stay on
    // Plan & usage only. Labelled in the person's language.
    const usage = await getUsageMeters(scope, {
      intl,
      cappedOnly: true,
      skip: ["aiThemes"],
    });
    return attentionMeters(usage.meters);
  } catch (error) {
    if (
      !(
        error instanceof UnauthorizedError ||
        error instanceof TwoFactorRequiredError
      )
    ) {
      logError(error as Error, { action: "app-shell.limitWarnings" });
    }
    return [];
  }
}
