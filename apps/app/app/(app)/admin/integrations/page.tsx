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
import { PageSection } from "@/components/app-shell/page-section";
import { loadPage } from "@/lib/paging";
import { Status } from "../_components/figures";
import {
  FilterLinks,
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  Quiet,
} from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDate, formatDateTime, formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import {
  getIntegrationCounts,
  listIntegrations,
  parsePage,
} from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Integrations");

const hrefWith = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `/admin/integrations?${query}` : "/admin/integrations";
};

export default async function AdminIntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const counts = await getIntegrationCounts();
  // Only filter by values that exist, so arbitrary input never reaches the query.
  const provider =
    typeof params.provider === "string" &&
    counts.some((row) => row.provider === params.provider)
      ? params.provider
      : undefined;
  const status =
    typeof params.status === "string" &&
    counts.some((row) => row.status === params.status)
      ? params.status
      : undefined;
  const { integrations, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listIntegrations({ provider, status, page }),
  );
  const statuses = [...new Set(counts.map((row) => row.status))];

  return (
    <div>
      <PageHeader
        title="Integrations"
        description="Connected third-party accounts. Tokens are never shown. Open a user to disconnect a broken one."
      />

      <ListBar>
        <FilterLinks
          items={[
            {
              current: !status,
              href: hrefWith({ provider }),
              key: "all",
              label: "All statuses",
            },
            ...statuses.map((value) => ({
              current: value === status,
              href: hrefWith({ provider, status: value }),
              key: value,
              label: value,
            })),
          ]}
          label="Status"
        />
        {provider && (
          <nav aria-label="Provider" className="qd-seg">
            <Link href={hrefWith({ status })} scroll={false}>
              Clear {provider}
            </Link>
          </nav>
        )}
      </ListBar>

      {integrations.length === 0 ? (
        <Quiet>No integrations</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead>Connected</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {integrations.map((row) => (
                <TableRow key={row.id}>
                  <TableCell data-primary="">
                    <Link
                      className="qad-link"
                      href={`/admin/users/${encodeURIComponent(row.userId)}?tab=connections#integrations`}
                    >
                      {row.email}
                    </Link>
                  </TableCell>
                  <TableCell data-label="Provider">{row.provider}</TableCell>
                  <TableCell data-label="Status">
                    <Status tone={row.status === "error" ? "bad" : undefined}>
                      {row.status}
                    </Status>
                  </TableCell>
                  <TableCell data-label="Last used">
                    {formatDateTime(row.lastSyncAt)}
                  </TableCell>
                  <TableCell data-label="Connected">
                    {formatDate(row.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/integrations"
        page={page}
        params={{ provider, status }}
        total={total}
      />

      <div className="mt-10">
        <PageSection title="By provider and status">
          {counts.length === 0 ? (
            <Quiet>No integrations</Quiet>
          ) : (
            <div className="qad-chips">
              {counts.map((row) => (
                <Link
                  className="qad-chip"
                  data-tone={row.status === "error" ? "bad" : undefined}
                  href={hrefWith({
                    provider: row.provider,
                    status: row.status,
                  })}
                  key={`${row.provider}:${row.status}`}
                >
                  {row.provider} · {row.status}: {formatNumber(row.total)}
                </Link>
              ))}
            </div>
          )}
        </PageSection>
      </div>
    </div>
  );
}
