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
import { RemoveThemeButton } from "../_components/remove-theme-button";
import { formatDate, formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { listThemes, parsePage, type ThemeView } from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Themes");

const VIEWS: { value: ThemeView; label: string }[] = [
  { value: "community", label: "Community" },
  { value: "saved", label: "All saved" },
];

export default async function AdminThemesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view: ThemeView = params.view === "saved" ? "saved" : "community";
  const { themes, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listThemes({ view, page }),
  );

  return (
    <div>
      <PageHeader
        title="Themes"
        description="Removing a community theme unpublishes it (likes and tags are deleted); the owner's saved theme is kept."
      />

      <ListBar>
        <FilterLinks
          items={VIEWS.map((item) => ({
            current: item.value === view,
            href: `/admin/themes?view=${item.value}`,
            label: item.label,
          }))}
          label="Themes to show"
        />
      </ListBar>

      {themes.length === 0 ? (
        <Quiet>No themes</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead className="text-end">Likes</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Published</TableHead>
                <ActionsHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {themes.map((row) => (
                <TableRow key={row.id}>
                  <TableCell
                    className="max-w-[220px] truncate font-medium"
                    data-primary=""
                  >
                    {row.name}
                  </TableCell>
                  <TableCell data-label="Owner">
                    <Link
                      className="hover:underline"
                      href={`/admin/users/${encodeURIComponent(row.ownerId)}`}
                    >
                      {row.ownerEmail}
                    </Link>
                  </TableCell>
                  <TableCell
                    className="text-end tabular-nums"
                    data-label="Likes"
                  >
                    {row.communityThemeId
                      ? formatNumber(row.likeCount ?? 0)
                      : "—"}
                  </TableCell>
                  <TableCell data-label="Created">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell data-label="Published">
                    {formatDate(row.publishedAt)}
                  </TableCell>
                  <TableCell className="qad-actions-col" data-actions="">
                    {row.communityThemeId && (
                      <RowActions>
                        <RemoveThemeButton
                          communityThemeId={row.communityThemeId}
                          name={row.name}
                        />
                      </RowActions>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/themes"
        page={page}
        params={{ view }}
        total={total}
      />
    </div>
  );
}
