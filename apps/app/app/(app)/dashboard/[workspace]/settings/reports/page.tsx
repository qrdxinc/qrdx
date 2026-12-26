import type { Metadata } from "next";
import { SettingsStack } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { canManageReports, listReports } from "@/lib/reports/store";
import { ReportsForm } from "./_components/reports-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("scheduledReports"),
    robots: { index: false, follow: false },
  };
}

/** Workspace scheduled analytics reports: weekly or monthly PDF and CSV. */
export default async function ReportsSettingsPage() {
  const t = await getAppTranslations("app.dashboard.settings.reports.page");
  const scope = await requireDashboardScope();
  let reports: Awaited<ReturnType<typeof listReports>> = {
    reports: [],
    members: [],
  };
  let unavailable = false;
  try {
    reports = await listReports(scope);
  } catch {
    unavailable = true;
  }

  return (
    <>
      <SettingsHeader description={t("description")} title={t("title")} />
      <SettingsStack>
        <SettingsSection description={t("sectionHelp")} title={t("title")}>
          {unavailable ? (
            <p className="text-muted-foreground text-sm">{t("unavailable")}</p>
          ) : (
            <ReportsForm
              canManage={canManageReports(scope)}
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
              members={reports.members}
              reports={reports.reports}
            />
          )}
        </SettingsSection>
      </SettingsStack>
    </>
  );
}
