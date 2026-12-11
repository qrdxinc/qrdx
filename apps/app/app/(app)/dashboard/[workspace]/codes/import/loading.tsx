import { MAX_IMPORT_ROWS } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import {
  ArrowLeft,
  Import as Download,
  Export as Upload,
} from "iconsax-reactjs";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { UsageMeter } from "@/app/(app)/dashboard/codes/_components/usage";
import { SAMPLE_USAGE } from "@/app/(app)/dashboard/codes/_lib/loading-samples";
import { MAX_IMPORT_FILE_BYTES } from "@/app/(app)/dashboard/codes/import/_lib/csv";
import { formatCount } from "@/lib/format-count";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";

/**
 * The CSV import's skeleton (codes/import/page.tsx) in a paid workspace,
 * drawn as bars by LoadingRegion's skeleton: the back link (a plain button
 * here), the page's own header and usage line, then the wizard's first step
 * as import-wizard.tsx draws it before a file is picked (its heading with
 * Sample CSV, and the drop zone). The wizard itself isn't mounted: it reads
 * a saved import back from this browser and draws its own skeleton while it
 * does, which is the same step.
 */
export default async function ImportCodesLoading() {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.import.page");
  const tw = await getAppTranslations(
    "app.dashboard.codes.import.importWizard",
  );

  return (
    <LoadingRegion className="space-y-0">
      <div className="space-y-6">
        <Button size="sm" variant="ghost">
          <ArrowLeft className="rtl:-scale-x-100" />
          {t("allCodes")}
        </Button>
        <PageHeader
          description={t("createUpToMaxImport", {
            MAX_IMPORT_ROWS: formatCount(MAX_IMPORT_ROWS, locale),
          })}
          title={t("importCodesFromCsv")}
        />
        <UsageMeter usage={SAMPLE_USAGE} />
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              {tw("n1ChooseACsvFile")}
            </h2>
            <Button size="sm" variant="ghost">
              <Download />
              {tw("sampleCsv")}
            </Button>
          </div>
          <div className="border-border flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
            <Upload className="text-muted-foreground size-6" />
            <p className="text-sm font-medium">{tw("dropACsvFileHere")}</p>
            <p className="text-muted-foreground max-w-md text-xs">
              {tw("csvColumns", {
                rows: formatCount(MAX_IMPORT_ROWS, locale),
                size: String(MAX_IMPORT_FILE_BYTES / 1024 / 1024),
              })}
            </p>
          </div>
        </section>
      </div>
    </LoadingRegion>
  );
}
