import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  DangerRow,
  DangerRows,
  SettingsStack,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import {
  DeleteTeamButton,
  LeaveTeamButton,
} from "@/app/(app)/dashboard/team/_components/danger-zone";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PageSection } from "@/components/app-shell/page-section";
import { WorkspaceAvatar } from "@/components/workspaces/workspace-avatar";
import { WorkspaceGeneralForm } from "@/components/workspaces/workspace-general-form";
import { WorkspaceLogoField } from "@/components/workspaces/workspace-logo-field";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { SAMPLE_WORKSPACE as TEAM } from "../_components/loading-samples";

/**
 * General's skeleton: the page's own parts (page.tsx beside it) from a
 * sample team an owner opens, drawn as bars by LoadingRegion's skeleton:
 * the header with the workspace's avatar, the logo, name and URL row, then
 * the danger zone's two actions. It sits in the (general) route group with
 * the page so it wraps General alone; every other settings page has its
 * own loading.tsx beside its page.
 */
export default function WorkspaceSettingsLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.page"));
  const tDanger = use(getAppTranslations("app.dashboard.team.dangerZone"));
  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader
        description={t("theWorkspacesNameLogoAnd")}
        title={
          <span className="flex min-w-0 items-center gap-3">
            <WorkspaceAvatar logo={TEAM.logo} name={TEAM.name} size="md" />
            <span className="truncate">{t("general")}</span>
          </span>
        }
      />
      <SettingsStack>
        <PageSection className="qs-row" title={t("workspace")}>
          <div className="space-y-6">
            <WorkspaceLogoField canEdit logo={TEAM.logo} name={TEAM.name} />
            <WorkspaceGeneralForm canEdit name={TEAM.name} slug={TEAM.slug} />
          </div>
        </PageSection>
        <PageSection className="qs-row" title={t("dangerZone")} tone="danger">
          <DangerRows>
            <DangerRow
              description={tDanger("youLoseAccessToIts")}
              title={tDanger("leaveWorkspace")}
            >
              <LeaveTeamButton organizationId={TEAM.id} teamName={TEAM.name} />
            </DangerRow>
            <DangerRow
              description={tDanger("thisRemovesTheWorkspaceIts")}
              title={tDanger("deleteWorkspace")}
            >
              <DeleteTeamButton
                organizationId={TEAM.id}
                teamName={TEAM.name}
                teamSlug={TEAM.slug}
              />
            </DangerRow>
          </DangerRows>
        </PageSection>
      </SettingsStack>
    </LoadingRegion>
  );
}
