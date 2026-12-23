import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { SettingsStack } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { ReportsForm } from "./_components/reports-form";

/**
 * Scheduled reports' skeleton: the page's own parts with no schedules yet,
 * drawn as bars.
 */
export default function ReportsLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.reports.page"));
  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader description={t("description")} title={t("title")} />
      <SettingsStack>
        <SettingsSection description={t("sectionHelp")} title={t("title")}>
          <ReportsForm
            canManage
            copy={{
              empty: t("empty"),
              weekly: t("weekly"),
              monthly: t("monthly"),
              paused: t("paused"),
              recipients: t("recipients"),
              pause: t("pause"),
              resume: t("resume"),
              delete: t("delete"),
              edit: t("edit"),
              cancel: t("cancel"),
              frequency: t("frequency"),
              members: t("members"),
              externalEmails: t("externalEmails"),
              create: t("create"),
              save: t("save"),
              saved: t("saved"),
              deleted: t("deleted"),
            }}
            members={[]}
            reports={[]}
          />
        </SettingsSection>
      </SettingsStack>
    </LoadingRegion>
  );
}
