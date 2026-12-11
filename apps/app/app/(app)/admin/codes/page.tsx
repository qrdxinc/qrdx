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
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { Status } from "../_components/figures";
import {
  ActionsHead,
  FilterLinks,
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  ListSearchFields,
  Quiet,
  RowActions,
  SortHead,
} from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDate, formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { CODE_SORT, type CodeSortKey } from "../_lib/list-orders";
import {
  type ListSort,
  listHref,
  parseSort,
  sortParams,
} from "../_lib/list-sort";
import { adminMetadata } from "../_lib/metadata";
import {
  type AdminCodeStatus,
  listDynamicCodes,
  parsePage,
} from "../_lib/queries";
import { CodeStatusButton } from "./code-status-button";

export const generateMetadata = adminMetadata("Admin · QR Codes");

const STATUSES: { value: AdminCodeStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "disabled", label: "Disabled" },
];

// ?kind= was only ever set by a link (the overview's hosted pages); these
// let it be set and cleared here too.
const KINDS: { value: "redirect" | "page" | undefined; label: string }[] = [
  { value: undefined, label: "All kinds" },
  { value: "redirect", label: "Redirect codes" },
  { value: "page", label: "Hosted pages" },
];

const isStatus = (value: unknown): value is AdminCodeStatus =>
  STATUSES.some((item) => item.value === value);

export default async function AdminCodesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : undefined;
  const status: AdminCodeStatus = isStatus(params.status)
    ? params.status
    : "all";
  const kind =
    params.kind === "page" || params.kind === "redirect"
      ? params.kind
      : undefined;
  const sort = parseSort(params, CODE_SORT, "created");
  const order = sortParams(sort, CODE_SORT, "created");
  const { codes, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listDynamicCodes({ q, status, kind, page, sort }),
  );
  const shownStatus = status === "all" ? undefined : status;
  const hrefFor = (next: ListSort<CodeSortKey>) =>
    listHref("/admin/codes", {
      status: shownStatus,
      kind,
      q,
      ...sortParams(next, CODE_SORT, "created"),
    });

  return (
    <div>
      <PageHeader
        title="QR Codes"
        description={
          kind === "page"
            ? "Hosted pages (codes of kind page, served at /p/<slug>). Disabling one takes the page down; the owner cannot re-enable it."
            : "Dynamic codes and their short links. Disabling a code stops its redirect (for phishing or abuse); the owner cannot re-enable it. Every change is written to the audit log."
        }
      />

      <ListBar
        search={
          <form
            action="/admin/codes"
            className="qad-listbar-search"
            method="get"
          >
            <ListSearchFields
              keep={{ status, kind, ...order }}
              label="Search codes"
              placeholder="Slug, destination, title, owner email or id"
              value={q}
            />
          </form>
        }
      >
        <FilterLinks
          items={STATUSES.map((item) => ({
            current: item.value === status,
            href: `/admin/codes?${new URLSearchParams({
              status: item.value,
              ...(q && { q }),
              ...(kind && { kind }),
              ...order,
            })}`,
            label: item.label,
          }))}
          label="Status"
        />
        <FilterLinks
          items={KINDS.map((item) => ({
            current: item.value === kind,
            href: listHref("/admin/codes", {
              status: shownStatus,
              kind: item.value,
              q,
              ...order,
            }),
            key: item.label,
            label: item.label,
          }))}
          label="Kind"
        />
      </ListBar>

      {codes.length === 0 ? (
        <Quiet>No QR codes found</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Short link</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>Owner</TableHead>
                <SortHead
                  className="text-end"
                  column="scans"
                  hrefFor={hrefFor}
                  keys={CODE_SORT}
                  label="Scans"
                  sort={sort}
                />
                <SortHead
                  column="created"
                  hrefFor={hrefFor}
                  keys={CODE_SORT}
                  label="Created"
                  sort={sort}
                  wide
                />
                <TableHead>Status</TableHead>
                <ActionsHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {codes.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="qad-mono" data-primary="">
                    {row.kind === "page" ? "/p/" : "/q/"}
                    {row.slug}
                    {row.title && (
                      <span className="qad-sub max-w-[180px] font-sans">
                        {row.title}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-[280px]" data-label="Destination">
                    {/* Plain text on purpose: the destination may be malicious. */}
                    <span
                      className="block truncate text-xs"
                      title={row.destinationUrl}
                    >
                      {row.destinationUrl}
                    </span>
                  </TableCell>
                  <TableCell data-label="Owner">
                    <Link
                      className="hover:underline"
                      href={`/admin/users/${encodeURIComponent(row.ownerId)}`}
                    >
                      {row.ownerEmail}
                    </Link>
                    {row.organizationId && (
                      <span className="qad-sub">Team code</span>
                    )}
                  </TableCell>
                  <TableCell
                    className="text-end tabular-nums"
                    data-label="Scans"
                  >
                    {formatNumber(row.scanCount)}
                  </TableCell>
                  <TableCell data-label="Created" data-wide="">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell data-label="Status">
                    {!row.isActive ? (
                      <Status tone="bad">Disabled</Status>
                    ) : row.pausedAt ? (
                      <Status tone="warn">Paused</Status>
                    ) : row.archivedAt ? (
                      <Status>Archived</Status>
                    ) : (
                      <Status tone="ok">Active</Status>
                    )}
                  </TableCell>
                  <TableCell className="qad-actions-col" data-actions="">
                    <RowActions>
                      <CodeStatusButton
                        codeId={row.id}
                        isActive={row.isActive}
                        slug={row.slug}
                      />
                    </RowActions>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/codes"
        page={page}
        params={{ q, kind, status: shownStatus, ...order }}
        total={total}
      />
      <p className="qd-note">
        Short links resolve at {SHORT_LINK_BASE}/q/&lt;slug&gt;.
      </p>
    </div>
  );
}
