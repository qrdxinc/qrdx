import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import type { Metadata } from "next";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getTeam } from "@/app/(app)/dashboard/team/_lib/queries";
import { ThemesView } from "@/app/(app)/dashboard/themes/_components/themes-view";
import {
  canManageTeamThemes,
  listVisibleThemes,
  teamThemesPlanName,
} from "@/app/(app)/dashboard/themes/_lib/queries";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { getPlan, getPlanForScope, getPlanLimits } from "@/lib/plans";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("themes"),
    robots: { index: false, follow: false },
  };
}

/** Loads the themes this person sees; ThemesView draws them. */
export default async function ThemesPage() {
  const scope = await requireDashboardScope();
  // In your own workspace, its themes are yours; elsewhere the workspace's
  // shared themes are listed above yours.
  const ownWorkspace = isOwnWorkspaceOf(scope.organizationId, scope.userId);
  const [themes, personalPlan, scopePlan, team] = await Promise.all([
    listVisibleThemes(scope),
    getPlan(scope.userId),
    getPlanForScope(scope),
    ownWorkspace ? null : getTeam(scope.organizationId),
  ]);

  return (
    <ThemesView
      data={{
        personalPlan,
        personalThemes: themes.filter((theme) => theme.scope === "personal"),
        teamThemes: themes.filter((theme) => theme.scope === "team"),
        team: team
          ? {
              name: team.name,
              canManage: canManageTeamThemes(scope),
              readOnly: !can(scope.role, "content.write"),
              themesAllowed: getPlanLimits(scopePlan).teamThemes,
              canUpgrade: can(scope.role, "billing.manage"),
              planName: teamThemesPlanName(),
            }
          : null,
      }}
    />
  );
}
