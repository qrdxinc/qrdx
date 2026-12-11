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
import { Status } from "../../_components/figures";
import {
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  ListSearchFields,
  Quiet,
  SortHead,
} from "../../_components/list";
import { Pager } from "../../_components/pager";
import { formatDate, formatNumber } from "../../_lib/format";
import { requireAdmin } from "../../_lib/guard";
import { USER_SORT, type UserSortKey } from "../../_lib/list-orders";
import {
  type ListSort,
  listHref,
  parseSort,
  sortParams,
} from "../../_lib/list-sort";
import { adminMetadata } from "../../_lib/metadata";
import { listUsers, parsePage } from "../../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Users");

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : undefined;
  const sort = parseSort(params, USER_SORT, "joined");
  const order = sortParams(sort, USER_SORT, "joined");
  const { users, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listUsers({ q, page, sort }),
  );
  const hrefFor = (next: ListSort<UserSortKey>) =>
    listHref("/admin/users", { q, ...sortParams(next, USER_SORT, "joined") });

  return (
    <div>
      <PageHeader
        title="Users"
        description="Search by email, name or id. Open a user for everything about their account and the support actions."
      />

      <ListBar
        search={
          <form
            action="/admin/users"
            className="qad-listbar-search"
            method="get"
          >
            <ListSearchFields
              keep={order}
              label="Search users"
              placeholder="Email, name or user id"
              value={q}
            />
          </form>
        }
      />

      {users.length === 0 ? (
        <Quiet>No users found</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <SortHead
                  column="email"
                  hrefFor={hrefFor}
                  keys={USER_SORT}
                  label="Email"
                  sort={sort}
                />
                <SortHead
                  column="name"
                  hrefFor={hrefFor}
                  keys={USER_SORT}
                  label="Name"
                  sort={sort}
                />
                <SortHead
                  column="joined"
                  hrefFor={hrefFor}
                  keys={USER_SORT}
                  label="Joined"
                  sort={sort}
                />
                <TableHead>Plan</TableHead>
                <TableHead className="text-end">AI uses</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((row) => (
                <TableRow key={row.id}>
                  <TableCell data-primary="">
                    <Link
                      className="qad-link"
                      href={`/admin/users/${encodeURIComponent(row.id)}`}
                    >
                      {row.email}
                    </Link>
                  </TableCell>
                  <TableCell
                    className="max-w-[180px] truncate"
                    data-label="Name"
                  >
                    {row.name}
                  </TableCell>
                  <TableCell data-label="Joined">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell data-label="Plan">
                    {row.plan !== "free" ? (
                      <Status tone="blue">
                        <span className="capitalize">{row.plan}</span>
                      </Status>
                    ) : row.subscriptionStatus ? (
                      <Status>{row.subscriptionStatus}</Status>
                    ) : (
                      <span className="text-muted-foreground">Free</span>
                    )}
                  </TableCell>
                  <TableCell
                    className="text-end tabular-nums"
                    data-label="AI uses"
                  >
                    {formatNumber(row.aiUsageCount)}
                  </TableCell>
                  <TableCell data-label="Role">{row.role ?? "user"}</TableCell>
                  <TableCell data-label="Status">
                    {row.banned ? (
                      <Status tone="bad">Banned</Status>
                    ) : (
                      <span className="text-muted-foreground">Active</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/users"
        page={page}
        params={{ q, ...order }}
        total={total}
      />
    </div>
  );
}
