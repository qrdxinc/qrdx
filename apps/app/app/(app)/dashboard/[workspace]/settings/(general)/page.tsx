import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DangerRow,
  DangerRows,
  SettingsStack,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  DeleteTeamButton,
  LeaveTeamButton,
} from "@/app/(app)/dashboard/team/_components/danger-zone";
import {
  getTeam,
  listTeamMembers,
} from "@/app/(app)/dashboard/team/_lib/queries";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PageSection } from "@/components/app-shell/page-section";
import { WorkspaceAvatar } from "@/components/workspaces/workspace-avatar";
import { WorkspaceGeneralForm } from "@/components/workspaces/workspace-general-form";
import { WorkspaceLogoField } from "@/components/workspaces/workspace-logo-field";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can, forbiddenMessage } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("workspaceSettings"),
    robots: { index: false, follow: false },
  };
}

const ONLY_OWNER =
  "You're the only owner. Make another member an owner before leaving, or delete the workspace.";

/** The open workspace's name, URL and logo, and leaving or deleting it. */
export default async function WorkspaceSettingsPage() {
  const t = await getAppTranslations("app.dashboard.settings.page");
  const scope = await requireDashboardScope();
  const [team, members] = await Promise.all([
    getTeam(scope.organizationId),
    listTeamMembers(scope.organizationId),
  ]);
  if (!team) notFound();
  const ownWorkspace = isOwnWorkspaceOf(team.id, scope.userId);
  const owners = members.filter((m) => m.role === "owner").length;
  const isOnlyOwner = scope.role === "owner" && owners <= 1;
  // Someone else's own workspace can't be deleted either.
  const someonesOwn = members.some((m) => isOwnWorkspaceOf(team.id, m.userId));
  const canEdit = can(scope.role, "workspace.update");

  const tDanger = await getAppTranslations("app.dashboard.team.dangerZone");
  const canDelete = can(scope.role, "workspace.delete") && !someonesOwn;

  return (
    <>
      <SettingsHeader
        description={t("theWorkspacesNameLogoAnd")}
        title={
          <span className="flex min-w-0 items-center gap-3">
            <WorkspaceAvatar logo={team.logo} name={team.name} size="md" />
            <span className="truncate">{t("general")}</span>
          </span>
        }
      />

      <SettingsStack>
        {/* Label and line on the left, the logo, name and URL on the right. */}
        <PageSection
          className="qs-row"
          description={
            canEdit
              ? undefined
              : forbiddenMessage(scope.role, "workspace.update")
          }
          id="workspace"
          title={t("workspace")}
        >
          <div className="space-y-6">
            <WorkspaceLogoField
              canEdit={canEdit}
              logo={team.logo}
              name={team.name}
            />
            <WorkspaceGeneralForm
              canEdit={canEdit}
              name={team.name}
              slug={team.slug}
            />
          </div>
        </PageSection>

        {/* Last: one ruled row per destructive action, no red box. */}
        <PageSection
          className="qs-row"
          description={
            ownWorkspace
              ? t.rich("thisIsYourOwnWorkspace", {
                  link: (chunks) => (
                    <Link className="underline" href="/settings/account">
                      {chunks}
                    </Link>
                  ),
                })
              : undefined
          }
          id="danger"
          title={t("dangerZone")}
          tone="danger"
        >
          {!ownWorkspace && (
            <DangerRows>
              <DangerRow
                description={
                  <>
                    {tDanger("youLoseAccessToIts")}
                    {isOnlyOwner && (
                      <span className="text-foreground mt-2 block">
                        {ONLY_OWNER}
                      </span>
                    )}
                  </>
                }
                title={tDanger("leaveWorkspace")}
              >
                {!isOnlyOwner && (
                  <LeaveTeamButton
                    organizationId={team.id}
                    teamName={team.name}
                  />
                )}
              </DangerRow>
              {canDelete && (
                <DangerRow
                  description={tDanger("thisRemovesTheWorkspaceIts")}
                  title={tDanger("deleteWorkspace")}
                >
                  <DeleteTeamButton
                    organizationId={team.id}
                    teamName={team.name}
                    teamSlug={team.slug}
                  />
                </DangerRow>
              )}
            </DangerRows>
          )}
        </PageSection>
      </SettingsStack>
    </>
  );
}
