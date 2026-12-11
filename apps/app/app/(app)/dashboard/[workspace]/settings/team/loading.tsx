import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { InviteForm } from "@/app/(app)/dashboard/team/_components/invite-form";
import { JoinLinkCard } from "@/app/(app)/dashboard/team/_components/join-link-card";
import { MembersTable } from "@/app/(app)/dashboard/team/_components/members-table";
import { PendingInvitations } from "@/app/(app)/dashboard/team/_components/pending-invitations";
import { TwoFactorRequirementCard } from "@/app/(app)/dashboard/team/_components/two-factor-requirement-card";
import { TEAM_ROLE_LABELS } from "@/app/(app)/dashboard/team/_lib/team";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PageSection } from "@/components/app-shell/page-section";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { getPlanLimits } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import {
  daysAgo,
  SAMPLE_PEOPLE,
  SAMPLE_VIEWER,
  SAMPLE_WORKSPACE,
} from "../_components/loading-samples";

const PLAN = "business";

/**
 * Team's skeleton: the page's own parts (page.tsx beside it) as the
 * workspace's owner sees them on a team plan, drawn as bars: the members
 * (four, one of each role), two-step verification, the invite form with
 * one pending invitation, and the join link. Invitations for you aren't
 * drawn: most visits don't have any.
 */
export default function TeamLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.team.page"));
  const seats = getPlanLimits(PLAN).teamMembers;
  return (
    <LoadingRegion className="space-y-0">
      <ConfirmIdentityProvider>
        <SettingsHeader
          description={t("whoCanWorkInName", { name: SAMPLE_WORKSPACE.name })}
          title={t("team")}
        />
        <SettingsStack>
          <PageSection
            aside={
              <>
                <SettingsTag>
                  {TEAM_ROLE_LABELS[SAMPLE_VIEWER.role]}
                </SettingsTag>
                <SettingsTag tone="blue">{PLAN_NAMES[PLAN]}</SettingsTag>
              </>
            }
            description={
              <>
                {Number.isFinite(seats)
                  ? t("membersOfSeats", { count: SAMPLE_PEOPLE.length, seats })
                  : t("membersCount", { count: SAMPLE_PEOPLE.length })}{" "}
                {t("seatsFollowThePlanOf")}
              </>
            }
            title={t("members")}
          >
            <div>
              <MembersTable
                currentRole={SAMPLE_VIEWER.role}
                currentUserId={SAMPLE_VIEWER.id}
                members={SAMPLE_PEOPLE.map((person) => ({
                  id: person.id,
                  userId: person.id,
                  name: person.name,
                  email: person.email,
                  role: person.role,
                  joinedAt: daysAgo(person.joined).toISOString(),
                  twoFactor: person.twoFactor,
                }))}
              />
            </div>
          </PageSection>

          <TwoFactorRequirementCard
            canChange
            forbidden=""
            membersWithout={2}
            planAllows
            planName={PLAN_NAMES[PLAN]}
            required={false}
            stored={false}
            viewerHasTwoFactor
            workspaceName={SAMPLE_WORKSPACE.name}
          />

          <PageSection
            className="qs-row"
            description={t("inviteLinksExpireAfter48")}
            title={t("invitePeople")}
          >
            <InviteForm currentRole={SAMPLE_VIEWER.role} />
          </PageSection>
          <PageSection title={t("pendingInvitations")}>
            <PendingInvitations
              invitations={[
                {
                  id: "sample-invite",
                  email: "kim@harborlane.example",
                  role: "member",
                  expiresAt: daysAgo(-2).toISOString(),
                  inviterName: SAMPLE_VIEWER.name,
                },
              ]}
            />
          </PageSection>

          <PageSection
            className="qs-row"
            description={t("oneLinkForTheWhole")}
            title={t("joinLink")}
          >
            <JoinLinkCard currentRole={SAMPLE_VIEWER.role} link={null} />
          </PageSection>
        </SettingsStack>
      </ConfirmIdentityProvider>
    </LoadingRegion>
  );
}
