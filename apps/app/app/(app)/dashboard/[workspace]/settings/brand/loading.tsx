import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { SettingsStack } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { EMPTY_BRAND_KIT } from "@/lib/brand-kit/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { BrandKitForm } from "./_components/brand-kit-form";

/**
 * Brand Kit's skeleton: the page's own parts (page.tsx beside it) with an
 * empty kit, drawn as bars.
 */
export default function BrandKitLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.brand.page"));
  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader description={t("description")} title={t("title")} />
      <SettingsStack>
        <SettingsSection description={t("sectionHelp")} title={t("title")}>
          <BrandKitForm
            canManage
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
            initial={EMPTY_BRAND_KIT}
          />
        </SettingsSection>
      </SettingsStack>
    </LoadingRegion>
  );
}
