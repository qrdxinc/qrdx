import { Badge } from "@repo/design-system/components/ui/badge";
import { ArrowLeft2 } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { takePage } from "@/app/(app)/dashboard/_lib/list-paging";
import {
  SettingsStack,
  StatusMark,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { DeliveriesTable } from "@/app/(app)/dashboard/webhooks/[id]/_components/deliveries-table";
import { EndpointSecret } from "@/app/(app)/dashboard/webhooks/[id]/_components/endpoint-secret";
import { PageSection } from "@/components/app-shell/page-section";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { HttpError } from "@/lib/error-response";
import {
  canManageWebhooks,
  getEndpoint,
  listDeliveries,
  webhookPlan,
} from "@/lib/events/endpoints";
import {
  type DeliveryStatus,
  EVENT_INFO,
  MAX_DELIVERY_ATTEMPTS,
} from "@/lib/events/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { parsePage } from "@/lib/paging";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("webhookDeliveries"),
    robots: { index: false, follow: false },
  };
}

type Props = {
  params: Promise<{ workspace: string; id: string }>;
  searchParams: Promise<{ status?: string; page?: string | string[] }>;
};

/**
 * Deliveries a page. A busy endpoint keeps thousands for 30 days, so the
 * list pages without counting them: one extra row says whether there's more.
 */
const PAGE_SIZE = 50;

const FILTERS: (DeliveryStatus | "all")[] = [
  "all",
  "failed",
  "pending",
  "succeeded",
];

export default async function WebhookDeliveriesPage({
  params,
  searchParams,
}: Props) {
  const t = await getAppTranslations("app.dashboard.settings.webhooks.page");
  const tp = await getAppTranslations("app.dashboard.paging");
  const statusLabel = await getAppTranslations(
    "app.dashboard.webhooks.deliveryStatus",
  );
  const scope = await requireDashboardScope();
  const { workspace, id } = await params;
  const list = workspaceHref(workspace, "/settings/webhooks");
  const { status: rawStatus, page: rawPage } = await searchParams;
  const status = FILTERS.includes(rawStatus as DeliveryStatus)
    ? (rawStatus as DeliveryStatus | "all")
    : "all";
  const page = parsePage(rawPage);

  let endpoint: Awaited<ReturnType<typeof getEndpoint>>;
  try {
    endpoint = await getEndpoint(scope, id.slice(0, 64));
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }
  const [read, { allowed }] = await Promise.all([
    listDeliveries(scope, endpoint.id, {
      status: status === "all" ? undefined : status,
      limit: PAGE_SIZE + 1,
      offset: (page - 1) * PAGE_SIZE,
    }),
    webhookPlan(scope),
  ]);
  const { rows: deliveries, hasMore } = takePage(read, PAGE_SIZE);
  const canManage = canManageWebhooks(scope);
  const base = `${list}/${encodeURIComponent(endpoint.id)}`;
  const href = (target: number) => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };
  // Past the end (an old link; deliveries pruned since): the newest page.
  if (page > 1 && deliveries.length === 0) redirect(href(1));

  return (
    <>
      <Link
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm transition-colors"
        href={list}
      >
        <ArrowLeft2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
        {t("webhooks")}
      </Link>

      <PageHeader
        description={<span className="qs-mono break-all">{endpoint.url}</span>}
        title={t("endpointDeliveries")}
      >
        <StatusMark tone={endpoint.active ? "ok" : "off"}>
          {endpoint.active ? t("active") : t("disabled")}
        </StatusMark>
      </PageHeader>

      <SettingsStack>
        <div className="qs-block flex flex-wrap gap-1">
          {endpoint.events.map((event) => (
            <Badge key={event} title={event} variant="secondary">
              {EVENT_INFO[event]?.label ?? event}
            </Badge>
          ))}
        </div>

        {canManage && (
          // Showing or rotating the secret asks "Confirm it's you".
          <ConfirmIdentityProvider>
            <EndpointSecret
              endpointId={endpoint.id}
              secretPreview={endpoint.secretPreview}
            />
          </ConfirmIdentityProvider>
        )}

        <PageSection
          action={
            <nav aria-label={t("filterDeliveries")} className="qs-seg">
              {FILTERS.map((filter) => (
                <Link
                  aria-current={filter === status ? "page" : undefined}
                  href={filter === "all" ? base : `${base}?status=${filter}`}
                  key={filter}
                  scroll={false}
                >
                  {filter === "all" ? t("all") : statusLabel(filter)}
                </Link>
              ))}
            </nav>
          }
          description={t("keptFor30Days", { MAX_DELIVERY_ATTEMPTS })}
          id="deliveries"
          title={t("recentDeliveries")}
        >
          <DeliveriesTable
            canRetry={canManage && allowed}
            deliveries={deliveries}
          />
          <ListPagination
            labels={{
              navigation: tp("navigation"),
              previous: tp("newer"),
              next: tp("older"),
            }}
            nextHref={hasMore ? href(page + 1) : null}
            previousHref={page > 1 ? href(page - 1) : null}
            summary={tp("page", { page })}
          />
        </PageSection>
      </SettingsStack>
    </>
  );
}
