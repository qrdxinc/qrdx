import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Add as Plus } from "iconsax-reactjs";
import Link from "next/link";
import { type ComponentProps, use } from "react";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { UpgradeButton } from "@/app/(app)/dashboard/team/_components/small-actions";
import { ThemesManager } from "@/app/(app)/dashboard/themes/_components/themes-manager";
import type { SavedTheme } from "@/app/(app)/dashboard/themes/_lib/theme";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { getPlanLimits } from "@/lib/plans";
import { playgroundHref } from "@/lib/playground-links";
import { PLAN_NAMES, type Plan } from "@/lib/pricing";

/**
 * What the Themes page shows, loaded by its page.tsx; the route's
 * loading.tsx passes a sample of the same shape, so its skeleton is this
 * view drawn as bars.
 */
export interface ThemesData {
  /** The signed-in person's plan: it sets how many themes they may save */
  personalPlan: Plan;
  personalThemes: SavedTheme[];
  teamThemes: SavedTheme[];
  /** The workspace's shared themes; null in your own workspace */
  team: ComponentProps<typeof ThemesManager>["team"];
}

/** The Themes page: its head, the at-limit note, the search and the grids. */
export function ThemesView({ data }: { data: ThemesData }) {
  const t = use(getAppTranslations("app.dashboard.themes.page"));
  const { personalPlan, personalThemes, teamThemes, team } = data;
  const limit = getPlanLimits(personalPlan).savedThemes;
  const limited = Number.isFinite(limit);
  const atLimit = personalThemes.length >= limit;

  return (
    <div className="qd-th">
      <PageHeader
        description={
          team
            ? t("yourSavedDesignsAndThe", { name: team.name })
            : t("savedQrDesignsColorsPatterns")
        }
        title={t("themes")}
      >
        <Badge variant="outline">
          {limited
            ? t("lengthLimitSaved", { length: personalThemes.length, limit })
            : t("lengthSaved", { length: personalThemes.length })}
        </Badge>
        <Badge variant="outline">{PLAN_NAMES[personalPlan]}</Badge>
        <Button asChild size="sm">
          <Link href={playgroundHref({ tab: "design" })}>
            <Plus className="size-4" />
            {t("newTheme")}
          </Link>
        </Button>
      </PageHeader>

      {limited && atLimit && (
        <div className="qd-empty mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm">
            {t("theValuePlanIncludesLimit", {
              value: PLAN_NAMES[personalPlan],
              limit,
            })}
          </p>
          <UpgradeButton size="sm" />
        </div>
      )}

      <ThemesManager
        personalThemes={personalThemes}
        team={team}
        teamThemes={teamThemes}
      />
    </div>
  );
}
