import { ArrowLeft2 } from "iconsax-reactjs";
import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { NewOAuthApp } from "@/app/(app)/settings/developers/_components/new-app";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { isStorageConfigured } from "@/lib/storage/r2";
import { SAMPLE_WORKSPACE } from "../../_components/loading-samples";

/**
 * New OAuth app's skeleton: the page's own parts (page.tsx beside it),
 * drawn as bars: the back link, the header with its line for a team, and
 * the empty form.
 */
export default function NewOAuthAppLoading() {
  const t = use(
    getAppTranslations("app.dashboard.settings.developers.new.page"),
  );
  const name = SAMPLE_WORKSPACE.name;
  return (
    <LoadingRegion className="space-y-0">
      <span className="text-muted-foreground mb-4 inline-flex items-center gap-1 text-sm">
        <ArrowLeft2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
        {t("apiKeysApps")}
      </span>
      <SettingsHeader
        description={`The app belongs to ${name}, and its consent screen says it's built by ${name}. You'll see its client secret once, right after creating it.`}
        title={t("newOauthApp")}
      />
      <NewOAuthApp storageEnabled={isStorageConfigured} />
    </LoadingRegion>
  );
}
