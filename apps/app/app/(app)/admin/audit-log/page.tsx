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
  LIST_TABLE,
  LIST_WRAP,
  ListBar,
  ListSearchFields,
  Quiet,
} from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDateTime } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { listAuditLog, parsePage } from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · Audit Log");

const userHref = (id: string) => `/admin/users/${encodeURIComponent(id)}`;

export default async function AdminAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q =
    typeof params.q === "string" ? params.q.trim().slice(0, 200) : undefined;
  const { entries, total, page } = await loadPage(
    parsePage(params.page),
    (page) => listAuditLog({ page, q: q || undefined }),
  );

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description="Every action taken from this panel, with who did it and why."
      />

      <ListBar
        search={
          <form
            action="/admin/audit-log"
            className="qad-listbar-search"
            method="get"
          >
            <ListSearchFields
              button="Filter"
              label="Filter the audit log"
              placeholder="Action (user.ban, qr_code.) or a user / target id"
              value={q}
            />
          </form>
        }
      />

      {entries.length === 0 ? (
        <Quiet>{q ? "No matching entries" : "No admin actions yet"}</Quiet>
      ) : (
        <div className={LIST_WRAP}>
          <Table className={LIST_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead data-wide="">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((row) => {
                const { actorEmail, reason, subjectUserId, ...details } =
                  row.metadata ?? {};
                const subject =
                  typeof subjectUserId === "string" ? subjectUserId : null;
                return (
                  <TableRow key={row.id}>
                    <TableCell
                      className="whitespace-nowrap"
                      data-nowrap=""
                      data-primary=""
                    >
                      {formatDateTime(row.createdAt)}
                    </TableCell>
                    <TableCell data-label="Actor">
                      <Link
                        className="hover:underline"
                        href={userHref(row.actorUserId)}
                      >
                        {row.actorEmail ??
                          String(actorEmail ?? row.actorUserId)}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium" data-label="Action">
                      {row.action}
                    </TableCell>
                    <TableCell data-label="Target">
                      {row.targetType === "user" && row.targetId ? (
                        <Link
                          className="hover:underline"
                          href={userHref(row.targetId)}
                        >
                          user:{row.targetId}
                        </Link>
                      ) : (
                        <>
                          {`${row.targetType}:${row.targetId ?? "—"}`}
                          {subject && (
                            <Link
                              className="text-muted-foreground block text-xs hover:underline"
                              href={userHref(subject)}
                            >
                              owner
                            </Link>
                          )}
                        </>
                      )}
                    </TableCell>
                    <TableCell
                      className="max-w-[240px] text-sm"
                      data-label="Reason"
                    >
                      {typeof reason === "string" && reason ? (
                        reason
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell
                      className="text-muted-foreground max-w-[320px] truncate font-mono text-xs"
                      data-label="Details"
                      data-wide=""
                      title={JSON.stringify(details)}
                    >
                      {JSON.stringify(details)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        basePath="/admin/audit-log"
        page={page}
        params={{ q }}
        total={total}
      />
    </div>
  );
}
