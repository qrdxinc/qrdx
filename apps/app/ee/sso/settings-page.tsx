import { Button } from "@repo/design-system/components/ui/button";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import {
  SettingsNotice,
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { UpgradeGate } from "@/components/limits/upgrade-gate";
import { getSsoOverview } from "@/ee/sso/connections";
import { ScimPanel } from "@/ee/sso/scim-panel";
import { SsoManager } from "@/ee/sso/sso-manager";
import { SsoSample } from "@/ee/sso/sso-sample";
import { currentSession } from "@/lib/account/confirmation-server";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { forbiddenMessage } from "@/lib/permissions";
import { cheapestPlanWith } from "@/lib/plans";
import { type PaidPlan, PLAN_NAMES } from "@/lib/pricing";
import { scimBaseUrl } from "@/lib/scim/http";
import { listScimTokens } from "@/lib/scim/tokens";

export const metadata: Metadata = {
  title: "Single sign-on",
  robots: { index: false, follow: false },
};

const DOCS_HREF = "/docs/help/teams/single-sign-on";

/** The workspace's SSO connection (OIDC or SAML): Business plan. */
export default async function SsoSettingsPage() {
  const scope = await requireDashboardScope();
  const session = await currentSession();
  const overview = await getSsoOverview(
    scope,
    await headers(),
    session ? { sessionId: session.sessionId, email: session.email } : null,
  );
  const { plan, licensed, allowed, canManage, connection } = overview;
  let scimTokens: Awaited<ReturnType<typeof listScimTokens>> = [];
  if (licensed && (allowed || connection)) {
    try {
      scimTokens = await listScimTokens(scope);
    } catch {
      scimTokens = [];
    }
  }
  const gatePlan = (cheapestPlanWith((limits) => limits.sso) ??
    "business") as PaidPlan;

  return (
    <>
      <SettingsHeader
        description="Let people sign in with your company's identity provider, over OIDC or SAML."
        title="Single sign-on"
      >
        <SettingsTag tone={allowed ? "blue" : undefined}>
          {PLAN_NAMES[plan]}
        </SettingsTag>
        <Button asChild className="max-sm:h-10" size="sm" variant="outline">
          <Link href={DOCS_HREF}>Docs</Link>
        </Button>
      </SettingsHeader>

      <SettingsStack>
        {!licensed && (
          <SettingsNotice>
            Single sign-on isn't available on this server, so nobody can sign in
            with it. Members can still use an email code, Google or GitHub. You
            can remove the connection below.
          </SettingsNotice>
        )}

        {licensed && !allowed && connection && (
          <SettingsNotice>
            This workspace's plan no longer includes single sign-on, so nobody
            can sign in with it. Members can still use an email code, Google or
            GitHub. You can remove the connection below.{" "}
            {/* Inline padding widens the tap target without moving the text. */}
            <a className="py-3 underline" href="/pricing">
              See plans
            </a>
          </SettingsNotice>
        )}
        {/* Nothing set up yet: a faded sample of the setup under the gate. */}
        {licensed && !allowed && !connection && (
          <UpgradeGate
            action={`Upgrade to ${PLAN_NAMES[gatePlan]}`}
            body={`Members sign in with your company's identity provider, over OIDC or SAML, and you can require it for everyone in the workspace. Single sign-on is part of ${PLAN_NAMES[gatePlan]}.`}
            canUpgrade={getCheckoutOpen()[gatePlan]}
            figure="AuthorizedApp"
            learnMoreHref={DOCS_HREF}
            plan={gatePlan}
            preview={<SsoSample />}
            surface="sso_gate"
            title="Sign in with your identity provider"
          />
        )}

        {!canManage && (allowed || connection) && (
          <SettingsNotice tone="info">
            {forbiddenMessage(scope.role, "sso.manage")}
          </SettingsNotice>
        )}

        {(allowed || connection) && <SsoManager overview={overview} />}
        {licensed && (allowed || connection) && (
          <ScimPanel
            baseUrl={scimBaseUrl()}
            canManage={canManage}
            tokens={scimTokens}
          />
        )}
      </SettingsStack>
    </>
  );
}
