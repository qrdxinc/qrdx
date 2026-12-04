import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import { ssoRejoinDomains } from "@repo/auth/sso";
import { Badge } from "@repo/design-system/components/ui/badge";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { InviteForm } from "@/app/(app)/dashboard/team/_components/invite-form";
import {
  JoinLinkCard,
  type JoinLinkView,
} from "@/app/(app)/dashboard/team/_components/join-link-card";
import { MembersTable } from "@/app/(app)/dashboard/team/_components/members-table";
import { PendingInvitations } from "@/app/(app)/dashboard/team/_components/pending-invitations";
import { UpgradeButton } from "@/app/(app)/dashboard/team/_components/small-actions";
import { TwoFactorRequirementCard } from "@/app/(app)/dashboard/team/_components/two-factor-requirement-card";
import {
  getTeam,
  listPendingInvitations,
  listReceivedInvitations,
  listTeamMembers,
} from "@/app/(app)/dashboard/team/_lib/queries";
import {
  formatUtcDateTime,
  invitePath,
  TEAM_ROLE_LABELS,
} from "@/app/(app)/dashboard/team/_lib/team";
import { loadTwoFactorRequirement } from "@/app/(app)/dashboard/team/_lib/two-factor-requirement";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PageSection } from "@/components/app-shell/page-section";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import {
  can,
  forbiddenMessage,
  WORKSPACE_ROLE_DESCRIPTIONS,
} from "@/lib/permissions";
import { getOwnerPlanForOrganization, getPlanLimits } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import { getCurrentUser, logError } from "@/lib/shared";
import { getJoinLink, JoinLinksUnavailableError } from "@/lib/workspace-join";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("team"),
    robots: { index: false, follow: false },
  };
}

/**
 * The join link, or "unavailable" until its table exists (or when it can't
 * be read): the rest of the page still works.
 */
async function loadJoinLink(
  organizationId: string,
): Promise<JoinLinkView | null | "unavailable"> {
  try {
    const link = await getJoinLink(organizationId);
    return link
      ? {
          role: link.role,
          createdAt: link.createdAt.toISOString(),
          createdByName: link.createdByName,
        }
      : null;
  } catch (error) {
    if (!(error instanceof JoinLinksUnavailableError)) {
      logError(error as Error, { action: "team.joinLink" });
    }
    return "unavailable";
  }
}

/**
 * The SSO domains whose people rejoin at their next SSO sign-in, for the
 * remove dialog's warning (only where SSO runs: a licensed server). If they can't be read, the page still works
 * without the warning (logged).
 */
async function loadSsoRejoinDomains(organizationId: string) {
  try {
    return await ssoRejoinDomains(organizationId);
  } catch (error) {
    logError(error as Error, { action: "team.ssoRejoinDomains" });
    return [];
  }
}

/** The workspace's members, invitations and seats. */
export default async function TeamPage() {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.settings.team.page");
  const scope = await requireDashboardScope();
  const canManage = can(scope.role, "members.manage");
  const [user, team, members, invitations, teamPlan, joinLink, ssoDomains] =
    await Promise.all([
      getCurrentUser(),
      getTeam(scope.organizationId),
      listTeamMembers(scope.organizationId),
      canManage
        ? listPendingInvitations(scope.organizationId)
        : Promise.resolve([]),
      getOwnerPlanForOrganization(scope.organizationId),
      canManage ? loadJoinLink(scope.organizationId) : Promise.resolve(null),
      canManage && isFeatureAvailable("sso")
        ? loadSsoRejoinDomains(scope.organizationId)
        : Promise.resolve([]),
    ]);
  if (!team) notFound();
  const [received, twoFactor] = await Promise.all([
    listReceivedInvitations(user.email),
    loadTwoFactorRequirement(scope.organizationId, teamPlan, scope.userId),
  ]);
  const seats = getPlanLimits(teamPlan).teamMembers;
  const ownWorkspace = isOwnWorkspaceOf(team.id, scope.userId);

  // Role changes, removals, admin invitations and admin join links ask
  // "Confirm it's you" first; one dialog serves the whole page.
  return (
    <ConfirmIdentityProvider>
      <div className="space-y-6">
        <SettingsHeader
          description={t("whoCanWorkInName", { name: team.name })}
          title={t("team")}
        />

        {received.length > 0 && (
          <PageSection
            description={t("pendingInvitationsSentToEmail", {
              email: user.email,
            })}
            id="invitations-for-you"
            title={t("invitationsForYou")}
          >
            <ul className="divide-y">
              {received.map((invite) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                  key={invite.id}
                >
                  <div>
                    <div className="font-medium">{invite.teamName}</div>
                    <div className="text-muted-foreground text-xs">
                      {t("valueExpiresExpiresat", {
                        value: TEAM_ROLE_LABELS[invite.role],
                        expiresAt: formatUtcDateTime(invite.expiresAt, locale),
                      })}
                    </div>
                  </div>
                  <Link
                    className="text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
                    href={invitePath(invite.id)}
                  >
                    {t("viewInvitation")}
                  </Link>
                </li>
              ))}
            </ul>
          </PageSection>
        )}

        <PageSection
          aside={
            <>
              <Badge
                title={WORKSPACE_ROLE_DESCRIPTIONS[scope.role]}
                variant="outline"
              >
                {TEAM_ROLE_LABELS[scope.role]}
              </Badge>
              <Badge variant={teamPlan !== "free" ? "default" : "secondary"}>
                {PLAN_NAMES[teamPlan]}
              </Badge>
            </>
          }
          description={
            <>
              {Number.isFinite(seats)
                ? t("membersOfSeats", { count: members.length, seats })
                : t("membersCount", { count: members.length })}{" "}
              {t("seatsFollowThePlanOf")}
            </>
          }
          id="members"
          title={t("members")}
        >
          <div className="overflow-hidden rounded-lg border">
            <MembersTable
              currentRole={scope.role}
              currentUserId={scope.userId}
              members={members.map((m) => ({
                id: m.id,
                userId: m.userId,
                name: m.name,
                email: m.email,
                role: m.role,
                joinedAt: m.joinedAt.toISOString(),
                // Who has two-step verification on: owners and admins only.
                ...(canManage ? { twoFactor: m.twoFactorEnabled } : {}),
              }))}
              ssoDomains={ssoDomains}
            />
          </div>
        </PageSection>

        {/* Everyone sees it while it's on; owners and admins always. */}
        {(canManage || twoFactor.required) && (
          <TwoFactorRequirementCard
            canChange={can(scope.role, "workspace.update")}
            forbidden={forbiddenMessage(scope.role, "workspace.update")}
            membersWithout={
              canManage
                ? members.filter((m) => !m.twoFactorEnabled).length
                : null
            }
            planAllows={twoFactor.planAllows}
            planName={twoFactor.planName}
            required={twoFactor.required}
            stored={twoFactor.stored}
            viewerHasTwoFactor={twoFactor.viewerHasTwoFactor}
            workspaceName={team.name}
          />
        )}

        {canManage &&
          (seats > 1 ? (
            <PageSection
              description={t("inviteLinksExpireAfter48")}
              id="invite"
              title={t("invitePeople")}
            >
              <div className="space-y-6">
                <InviteForm currentRole={scope.role} />
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">
                    {t("pendingInvitations")}
                  </h3>
                  <PendingInvitations
                    invitations={invitations.map((i) => ({
                      id: i.id,
                      email: i.email,
                      role: i.role,
                      expiresAt: i.expiresAt.toISOString(),
                      inviterName: i.inviterName,
                    }))}
                  />
                </div>
              </div>
            </PageSection>
          ) : (
            <div className="flex flex-col items-start gap-3 rounded-lg border px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="font-medium">{t("inviteYourColleagues")}</p>
                <p className="text-muted-foreground text-sm text-pretty">
                  {ownWorkspace || can(scope.role, "billing.manage")
                    ? t("membersArePartOfPro", {
                        pro: PLAN_NAMES.pro,
                        business: PLAN_NAMES.business,
                      })
                    : t("askAWorkspaceOwnerOr")}
                </p>
              </div>
              {can(scope.role, "billing.manage") && <UpgradeButton size="sm" />}
            </div>
          ))}

        {canManage && seats > 1 && (
          <PageSection
            description={t("oneLinkForTheWhole")}
            id="join-link"
            title={t("joinLink")}
          >
            {joinLink === "unavailable" ? (
              <p className="text-muted-foreground text-sm">
                {t("joinLinksArentSetUp")}
              </p>
            ) : (
              <JoinLinkCard currentRole={scope.role} link={joinLink} />
            )}
          </PageSection>
        )}
      </div>
    </ConfirmIdentityProvider>
  );
}
