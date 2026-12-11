import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/design-system/components/ui/table";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell/page-header";
import { loadPage } from "@/lib/paging";
import { Figure, Figures, Status } from "../_components/figures";
import {
  FilterLinks,
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  Quiet,
  SortHead,
} from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDate, formatMoney, formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import {
  SUBSCRIPTION_SORT,
  type SubscriptionSortKey,
} from "../_lib/list-orders";
import {
  type ListSort,
  listHref,
  parseSort,
  sortParams,
} from "../_lib/list-sort";
import { adminMetadata } from "../_lib/metadata";
import {
  getEstimatedMrr,
  getSubscriptionStatusCounts,
  listSubscriptions,
  parsePage,
} from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Subscriptions");

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [statusCounts, mrr] = await Promise.all([
    getSubscriptionStatusCounts(),
    getEstimatedMrr(),
  ]);
  // Only filter by statuses that exist, so arbitrary input never reaches the query.
  const status =
    typeof params.status === "string" &&
    statusCounts.some((row) => row.status === params.status)
      ? params.status
      : undefined;
  const sort = parseSort(params, SUBSCRIPTION_SORT, "created");
  const order = sortParams(sort, SUBSCRIPTION_SORT, "created");
  const { subscriptions, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listSubscriptions({ status, page, sort }),
  );
  const hrefFor = (next: ListSort<SubscriptionSortKey>) =>
    listHref("/admin/subscriptions", {
      status,
      ...sortParams(next, SUBSCRIPTION_SORT, "created"),
    });

  return (
    <div>
      <PageHeader
        title="Subscriptions"
        description="Synced from Polar webhooks into the database; Polar is not queried here."
      />

      <div className="mb-8">
        <Figures
          few={mrr.length <= 1 ? 1 : mrr.length === 2 ? 2 : undefined}
          label="Estimated monthly revenue"
        >
          {mrr.length === 0 ? (
            <Figure
              hint="No active subscriptions"
              label="Estimated MRR"
              value="—"
            />
          ) : (
            mrr.map((row) => (
              <Figure
                hint="Active subscriptions, yearly ÷ 12"
                key={row.currency}
                label={`Estimated MRR (${row.currency.toUpperCase()})`}
                value={formatMoney(Math.round(row.cents), row.currency)}
              />
            ))
          )}
        </Figures>
      </div>

      <ListBar>
        <FilterLinks
          items={[
            {
              current: !status,
              href: listHref("/admin/subscriptions", order),
              key: "all",
              label: "All",
            },
            ...statusCounts.map((row) => ({
              current: row.status === status,
              href: listHref("/admin/subscriptions", {
                status: row.status,
                ...order,
              }),
              key: row.status,
              label: `${row.status} (${formatNumber(row.total)})`,
            })),
          ]}
          label="Status"
        />
      </ListBar>

      {subscriptions.length === 0 ? (
        <Quiet>No subscriptions</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Amount</TableHead>
                <SortHead
                  column="periodEnd"
                  hrefFor={hrefFor}
                  keys={SUBSCRIPTION_SORT}
                  label="Period end"
                  sort={sort}
                />
                <SortHead
                  column="created"
                  hrefFor={hrefFor}
                  keys={SUBSCRIPTION_SORT}
                  label="Created"
                  sort={sort}
                />
                <TableHead>From</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.map((row) => (
                <TableRow key={row.id}>
                  <TableCell data-primary="">
                    {row.userId ? (
                      <Link
                        className="qad-link"
                        href={`/admin/users/${encodeURIComponent(row.userId)}`}
                      >
                        {row.email}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Unlinked</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Status">
                    <Status tone={row.status === "active" ? "ok" : undefined}>
                      {row.status}
                    </Status>
                    {row.cancelAtPeriodEnd && (
                      <span className="qad-sub">cancels at period end</span>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums" data-label="Amount">
                    {formatMoney(row.amount, row.currency)} /{" "}
                    {row.recurringInterval}
                  </TableCell>
                  <TableCell data-label="Period end">
                    {formatDate(row.currentPeriodEnd)}
                  </TableCell>
                  <TableCell data-label="Created">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell data-label="From">
                    {row.surface ? (
                      <code className="qad-mono">{row.surface}</code>
                    ) : (
                      <span className="text-muted-foreground">
                        Not recorded
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/subscriptions"
        page={page}
        params={{ status, ...order }}
        total={total}
      />
    </div>
  );
}
