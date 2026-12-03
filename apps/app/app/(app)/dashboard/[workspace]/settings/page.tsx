import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <div className="space-y-6">
      <SettingsHeader
        description={t("theWorkspacesNameLogoAnd")}
        title={
          <span className="flex min-w-0 items-center gap-3">
            <WorkspaceAvatar logo={team.logo} name={team.name} size="md" />
            <span className="truncate">{t("general")}</span>
          </span>
        }
      />

      <PageSection
        description={
          canEdit ? undefined : forbiddenMessage(scope.role, "workspace.update")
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

      {/* A labelled section with the destructive buttons: no red box. */}
      <PageSection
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
          <div className="flex flex-wrap items-center gap-3">
            <LeaveTeamButton
              disabledReason={
                isOnlyOwner
                  ? "You're the only owner. Make another member an owner before leaving, or delete the workspace."
                  : undefined
              }
              organizationId={team.id}
              teamName={team.name}
            />
            {can(scope.role, "workspace.delete") && !someonesOwn && (
              <DeleteTeamButton
                organizationId={team.id}
                teamName={team.name}
                teamSlug={team.slug}
              />
            )}
          </div>
        )}
      </PageSection>
    </div>
  );
}
