import { Badge } from "@repo/design-system/components/ui/badge";
import { ArrowLeft2 } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import {
  SettingsStack,
  StatusMark,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { DeliveriesTable } from "@/app/(app)/dashboard/webhooks/[id]/_components/deliveries-table";
import { EndpointSecret } from "@/app/(app)/dashboard/webhooks/[id]/_components/endpoint-secret";
import { PageSection } from "@/components/app-shell/page-section";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { EVENT_INFO, MAX_DELIVERY_ATTEMPTS } from "@/lib/events/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { SAMPLE_DELIVERIES, SAMPLE_ENDPOINT } from "../_lib/loading-samples";

const FILTERS = ["all", "failed", "pending", "succeeded"] as const;
// Never followed: the sample is hidden and inert while it loads.
const BASE = "/dashboard/sample/settings/webhooks/sample-endpoint";

/**
 * One endpoint's skeleton: the page's own parts (page.tsx beside it) as an
 * owner sees them, drawn as bars: the back link, the URL and status, the
 * event chips, the signing secret, the filter and the docs' workspace's
 * eight deliveries with the pager.
 */
export default function WebhookDeliveriesLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.webhooks.page"));
  const tp = use(getAppTranslations("app.dashboard.paging"));
  const statusLabel = use(
    getAppTranslations("app.dashboard.webhooks.deliveryStatus"),
  );
  const endpoint = SAMPLE_ENDPOINT;
  return (
    <LoadingRegion className="space-y-0">
      <span className="text-muted-foreground mb-4 inline-flex items-center gap-1 text-sm">
        <ArrowLeft2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
        {t("webhooks")}
      </span>

      <PageHeader
        description={<span className="qs-mono break-all">{endpoint.url}</span>}
        title={t("endpointDeliveries")}
      >
        <StatusMark tone="ok">{t("active")}</StatusMark>
      </PageHeader>

      <SettingsStack>
        <div className="qs-block flex flex-wrap gap-1">
          {endpoint.events.map((event) => (
            <Badge key={event} variant="secondary">
              {EVENT_INFO[event]?.label ?? event}
            </Badge>
          ))}
        </div>

        <ConfirmIdentityProvider>
          <EndpointSecret
            endpointId={endpoint.id}
            secretPreview={endpoint.secretPreview}
          />
        </ConfirmIdentityProvider>

        <PageSection
          action={
            <nav aria-label={t("filterDeliveries")} className="qs-seg">
              {FILTERS.map((filter) => (
                <Link
                  aria-current={filter === "all" ? "page" : undefined}
                  href={filter === "all" ? BASE : `${BASE}?status=${filter}`}
                  key={filter}
                  prefetch={false}
                >
                  {filter === "all" ? t("all") : statusLabel(filter)}
                </Link>
              ))}
            </nav>
          }
          description={t("keptFor30Days", { MAX_DELIVERY_ATTEMPTS })}
          title={t("recentDeliveries")}
        >
          <DeliveriesTable canRetry deliveries={SAMPLE_DELIVERIES} />
          <ListPagination
            labels={{
              navigation: tp("navigation"),
              previous: tp("newer"),
              next: tp("older"),
            }}
            nextHref={null}
            previousHref={null}
            summary={tp("page", { page: 1 })}
          />
        </PageSection>
      </SettingsStack>
    </LoadingRegion>
  );
}
