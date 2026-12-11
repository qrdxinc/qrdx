import { Button } from "@repo/design-system/components/ui/button";
import { ArrowLeft } from "iconsax-reactjs";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { CodeOptionPlansProvider } from "@/app/(app)/dashboard/codes/_components/code-options";
import { CodeHeader } from "@/app/(app)/dashboard/codes/_components/code-overview";
import { NfcCard } from "@/app/(app)/dashboard/codes/_components/nfc-card";
import { codeOptionPlansFor } from "@/app/(app)/dashboard/codes/_lib/code-option-plans";
import { codeOptionStatus } from "@/app/(app)/dashboard/codes/_lib/code-options";
import { codeTabHref } from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import {
  SAMPLE_CODES,
  SAMPLE_SPARKLINES,
  SAMPLE_USAGE,
} from "@/app/(app)/dashboard/codes/_lib/loading-samples";
import { CodeTabsNav } from "@/app/(app)/dashboard/codes/[id]/_components/code-tabs-nav";
import { OverviewTabView } from "@/app/(app)/dashboard/codes/[id]/_components/overview-tab";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { requestWorkspaceSlug } from "@/lib/scope";

const CODE = SAMPLE_CODES[0];

/**
 * One code's skeleton ([workspace]/codes/[id]/(code)/page.tsx in its Overview
 * shape, the tab most visits open): the back link, the code's header and
 * tabs, then the Overview tab itself (OverviewTabView), all rendered from a
 * sample code with nothing set up yet and drawn as bars by LoadingRegion's
 * skeleton, so nothing moves when the page arrives. The back link is a
 * plain button here and the options are buttons, not links to the sample.
 */
export default async function CodeDetailLoading() {
  const t = await getAppTranslations("app.dashboard.codes.page");
  const slug = (await requestWorkspaceSlug()) ?? "";

  return (
    <LoadingRegion className="space-y-0">
      <CodeOptionPlansProvider plans={codeOptionPlansFor(SAMPLE_USAGE.plan)}>
        <div className="space-y-6">
          <div className="space-y-4">
            <Button className="-ms-2" size="sm" variant="ghost">
              <ArrowLeft className="rtl:-scale-x-100" />
              {t("allCodes")}
            </Button>
            <CodeHeader code={CODE} />
            <CodeTabsNav codeId={CODE.id} current="overview" slug={slug} />
          </div>
          <OverviewTabView
            analyticsHref={codeTabHref(slug, CODE.id, "analytics")}
            code={CODE}
            nfc={<NfcCard code={CODE} />}
            plans={codeOptionPlansFor(SAMPLE_USAGE.plan)}
            status={codeOptionStatus(null, null)}
            week={SAMPLE_SPARKLINES[CODE.id] ?? []}
          />
        </div>
      </CodeOptionPlansProvider>
    </LoadingRegion>
  );
}
