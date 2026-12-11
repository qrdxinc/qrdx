import { Button } from "@repo/design-system/components/ui/button";
import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import {
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { WebhooksManager } from "@/app/(app)/dashboard/webhooks/_components/webhooks-manager";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { InfoHint } from "@/components/help/info-hint";
import { MAX_WEBHOOK_ENDPOINTS } from "@/lib/events/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES } from "@/lib/pricing";
import { SAMPLE_ENDPOINT } from "../_lib/loading-samples";

/**
 * Webhooks' skeleton: the page's own parts (page.tsx beside it) as an
 * owner on Business sees them, drawn as bars: the header with its count,
 * plan and Docs, the add row and one endpoint (the docs' workspace has
 * one). The plan wall and notices aren't drawn. It sits in the (list) route
 * group with the page so it wraps the list alone: one endpoint's page has
 * its own.
 */
export default function WebhooksLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.webhooks.page"));
  return (
    <LoadingRegion className="space-y-0">
      <PageHeader
        description={t("sendScansNewAndChanged")}
        title={
          <>
            {t("webhooks")}{" "}
            <InfoHint align="start" id="webhooks" side="bottom" />
          </>
        }
      >
        <SettingsTag>
          {t("lengthMaxWebhookEndpointsEndpoints", {
            length: 1,
            MAX_WEBHOOK_ENDPOINTS,
          })}
        </SettingsTag>
        <SettingsTag tone="blue">{PLAN_NAMES.business}</SettingsTag>
        <Button size="sm" variant="outline">
          {t("docs")}
        </Button>
      </PageHeader>
      <SettingsStack>
        <div className="qs-block" data-flush="">
          <ConfirmIdentityProvider>
            <WebhooksManager
              allowed
              canAdd
              canManage
              canUpgrade
              endpoints={[SAMPLE_ENDPOINT]}
            />
          </ConfirmIdentityProvider>
        </div>
      </SettingsStack>
    </LoadingRegion>
  );
}
