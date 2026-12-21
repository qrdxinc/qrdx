import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import {
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { DomainsManager } from "@/app/(app)/dashboard/domains/_components/domains-manager";
import { InfoHint } from "@/components/help/info-hint";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_LIMITS } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { daysAgo } from "../_components/loading-samples";

const PLAN = "pro";

/**
 * Custom domains' skeleton: the page's own parts (page.tsx beside it) as
 * an owner on Pro sees them, drawn as bars: the header with its count and
 * plan, the add form, and one verified domain (the docs' workspace has
 * one). The plan walls and notices aren't drawn: they replace the list.
 */
export default function DomainsLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.domains.page"));
  const limit = PLAN_LIMITS[PLAN].customDomains;
  return (
    <LoadingRegion className="space-y-0">
      <PageHeader
        description={t("serveYourDynamicQrCodes")}
        title={
          <>
            {t("customDomains")}{" "}
            <InfoHint align="start" id="custom-domains" side="bottom" />
          </>
        }
      >
        <SettingsTag>
          {t("lengthLimitDomains", { length: 1, limit })}
        </SettingsTag>
        <SettingsTag tone="blue">{PLAN_NAMES[PLAN]}</SettingsTag>
      </PageHeader>
      <SettingsStack>
        <DomainsManager
          canAdd
          canManage
          canUpgrade
          defaultHost={new URL(SHORT_LINK_BASE).host}
          domains={[
            {
              id: "sample-domain",
              hostname: "qr.harborlane.example",
              verified: true,
              records: [],
              apexName: "harborlane.example",
              message: null,
              checkedAt: daysAgo(1),
              createdAt: daysAgo(30),
              codeCount: 4,
              appLinks: null,
            },
          ]}
          limit={limit}
        />
      </SettingsStack>
    </LoadingRegion>
  );
}
