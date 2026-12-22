import type { Metadata } from "next";
import { SettingsStack } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { loadBrandPolicy } from "@/lib/brand-kit/enforce";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { BrandKitForm } from "./_components/brand-kit-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("brandKit"),
    robots: { index: false, follow: false },
  };
}

/** Workspace Brand Kit: approved colors, logos, fonts, frames, lock and scan score. */
export default async function BrandKitSettingsPage() {
  const t = await getAppTranslations("app.dashboard.settings.brand.page");
  const scope = await requireDashboardScope();
  const policy = await loadBrandPolicy(scope);

  return (
    <>
      <SettingsHeader description={t("description")} title={t("title")} />
      <SettingsStack>
        <SettingsSection description={t("sectionHelp")} title={t("title")}>
          <BrandKitForm
            canManage={policy.canManage}
            copy={{
              foreground: t("foreground"),
              background: t("background"),
              accent: t("accent"),
              addColor: t("addColor"),
              remove: t("remove"),
              logos: t("logos"),
              addLogo: t("addLogo"),
              logoName: t("logoName"),
              fonts: t("fonts"),
              frames: t("frames"),
              defaultFrame: t("defaultFrame"),
              none: t("none"),
              lockDesign: t("lockDesign"),
              lockHelp: t("lockHelp"),
              minScanScore: t("minScanScore"),
              minScanScoreHelp: t("minScanScoreHelp"),
              scanScoreMode: t("scanScoreMode"),
              block: t("block"),
              warn: t("warn"),
              save: t("save"),
              saved: t("saved"),
              readOnly: t("readOnly"),
              invalidColor: t("invalidColor"),
              tooManyColors: t("tooManyColors"),
              tooManyLogos: t("tooManyLogos"),
              logoTooLarge: t("logoTooLarge"),
            }}
            initial={policy}
          />
        </SettingsSection>
      </SettingsStack>
    </>
  );
}
