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
import { RemoveItemButton } from "@/components/community/remove-item-button";
import { itemsForReview } from "@/lib/community/queries";
import {
  COMMUNITY_TYPES,
  type CommunityItemType,
  itemPath,
  TYPE_LABELS,
  TYPE_SEGMENTS,
  typeFromSegment,
} from "@/lib/community/types";
import { loadPage, offsetOf } from "@/lib/paging";
import {
  ActionsHead,
  FilterLinks,
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  Quiet,
  RowActions,
} from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDate, formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { PAGE_SIZE, parsePage } from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Community");

// Post-moderation (owner decision): members' items go live once the
// automatic checks pass, and are reviewed here, newest first. Page
// templates were scrubbed of personal data on publish; read them for what
// the scrub can't judge (names, wording, photos from the library).

export default async function AdminCommunityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const type =
    typeof params.type === "string"
      ? (typeFromSegment(params.type) ?? undefined)
      : undefined;
  const { rows, total, page } = await loadPage(parsePage(params.page), (page) =>
    itemsForReview({ type, limit: PAGE_SIZE, offset: offsetOf(page) }),
  );
  const views: { type: CommunityItemType | null; label: string }[] = [
    { type: null, label: "All" },
    ...COMMUNITY_TYPES.map((value) => ({
      type: value,
      label: TYPE_LABELS[value].many,
    })),
  ];

  return (
    <div>
      <PageHeader
        title="Community"
        description="Members' items, newest first. They go live once the automatic checks pass; remove anything that breaks the rules. Copies people made stay theirs (CC0)."
      />

      <ListBar>
        <FilterLinks
          items={views.map((view) => ({
            current: view.type === (type ?? null),
            href: view.type
              ? `/admin/community?type=${TYPE_SEGMENTS[view.type]}`
              : "/admin/community",
            key: view.label,
            label: view.label,
          }))}
          label="Type"
        />
      </ListBar>

      {rows.length === 0 ? (
        <Quiet>Nothing to review</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Creator</TableHead>
                <TableHead className="text-end">Uses</TableHead>
                <TableHead>Published</TableHead>
                <ActionsHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-[240px]" data-primary="">
                    <Link
                      className="block truncate font-medium hover:underline"
                      href={itemPath(row.type, row.slug)}
                    >
                      {row.name}
                    </Link>
                    {row.description && (
                      <span className="qad-sub">{row.description}</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Type">
                    {TYPE_LABELS[row.type].one}
                  </TableCell>
                  <TableCell data-label="Creator">
                    {row.createdBy ? (
                      <Link
                        className="hover:underline"
                        href={`/admin/users/${encodeURIComponent(row.createdBy)}`}
                      >
                        {row.handle ? `@${row.handle}` : row.displayName}
                      </Link>
                    ) : row.handle ? (
                      `@${row.handle}`
                    ) : (
                      row.displayName
                    )}
                  </TableCell>
                  <TableCell
                    className="text-end tabular-nums"
                    data-label="Uses"
                  >
                    {formatNumber(row.useCount)}
                  </TableCell>
                  <TableCell data-label="Published">
                    {formatDate(row.publishedAt)}
                  </TableCell>
                  <TableCell className="qad-actions-col" data-actions="">
                    <RowActions>
                      <RemoveItemButton
                        afterRemove="refresh"
                        itemId={row.id}
                        name={row.name}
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
        basePath="/admin/community"
        page={page}
        params={type ? { type: TYPE_SEGMENTS[type] } : {}}
        total={total}
      />
    </div>
  );
}
