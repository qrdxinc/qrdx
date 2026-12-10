import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { use } from "react";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { SettingsHeader } from "../components/settings-header";

/** The list page while it loads: the search, then one panel of cells like the real grid. */
export default function IntegrationsLoading() {
  const t = use(getAppTranslations("app.settings.integrations.loading"));
  return (
    <div className="qs space-y-6">
      <SettingsHeader
        title={t("integrations")}
        description={t("connectThirdPartyServicesTo")}
      />

      <div className="space-y-6">
        {/* Search skeleton */}
        <Skeleton className="h-9 w-full max-w-md" />

        {/* A panel of cells, as the grid (styles/clean-settings.css .qs-cells) */}
        <section className="qa-sec">
          <div className="qa-sec-h">
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="qs-flush qs-cells">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div className="qs-cell" key={i}>
                <Skeleton className="size-10" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
