import Link from "next/link";
import { PageHeader } from "@/components/app-shell/page-header";
import { loadPage } from "@/lib/paging";
import { abuseReasonLabel } from "@/lib/safety/abuse-reasons";
import { isNewAccount } from "@/lib/safety/velocity";
import { Status } from "../_components/figures";
import { FilterLinks, ListBar, Quiet } from "../_components/list";
import { Pager } from "../_components/pager";
import { formatDate, formatDateTime } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { parsePage } from "../_lib/queries";
import {
  type AbuseReportRow,
  type AbuseStatusFilter,
  countOpenAbuseReports,
  listAbuseReports,
} from "./queries";
import { ReportActions } from "./report-actions";

export const generateMetadata = adminMetadata("Admin · Abuse reports");

const STATUSES: { value: AbuseStatusFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "actioned", label: "Actioned" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];

const isStatus = (value: unknown): value is AbuseStatusFilter =>
  STATUSES.some((item) => item.value === value);

function StatusBadge({ status }: { status: string }) {
  if (status === "open") return <Status tone="bad">Open</Status>;
  if (status === "actioned") return <Status tone="ok">Actioned</Status>;
  return <Status>Dismissed</Status>;
}

function CodeSummary({ code }: { code: NonNullable<AbuseReportRow["code"]> }) {
  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="qad-mono">/q/{code.slug}</span>
        {code.kind === "page" && <Status tone="blue">Page</Status>}
        {!code.isActive ? (
          <Status tone="bad">Disabled</Status>
        ) : code.archivedAt ? (
          <Status>Archived</Status>
        ) : (
          <Status tone="ok">Active</Status>
        )}
      </div>
      {/* Plain text on purpose: the destination may be malicious. */}
      <p
        className="text-muted-foreground max-w-xl truncate text-xs"
        title={code.destinationUrl}
      >
        {code.destinationUrl}
      </p>
      <p className="text-muted-foreground text-xs">
        Owner{" "}
        <Link
          className="text-foreground hover:underline"
          href={`/admin/users/${encodeURIComponent(code.ownerId)}`}
        >
          {code.ownerEmail}
        </Link>
        {" · joined "}
        {formatDate(code.ownerCreatedAt)}
        {isNewAccount(code.ownerCreatedAt) && " (new account)"}
        {code.organizationId && " · team code"}
      </p>
    </div>
  );
}

function ReportCard({ report }: { report: AbuseReportRow }) {
  const files = [
    ...report.pageFiles.map((file) => ({
      id: file.id,
      filename: file.filename,
      blocked: file.status === "blocked",
    })),
    ...(report.linkedFileId &&
    !report.pageFiles.some((file) => file.id === report.linkedFileId)
      ? [
          {
            id: report.linkedFileId,
            filename: `File ${report.linkedFileId.slice(0, 8)}`,
            blocked: false,
          },
        ]
      : []),
  ];

  return (
    <li className="qad-report">
      <div className="space-y-1">
        <div className="qad-report-head">
          <StatusBadge status={report.status} />
          <span className="qad-report-reason">
            {abuseReasonLabel(report.reason)}
          </span>
          {report.openReportsForCode > 1 && (
            <Status tone="warn">
              {report.openReportsForCode} open reports on this code
            </Status>
          )}
          {report.code?.moderated && (
            <Status>Switched off after a review</Status>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          {formatDateTime(report.createdAt)}
          {report.reporterEmail && ` · from ${report.reporterEmail}`}
        </p>
      </div>
      <div className="qad-report-acts">
        <ReportActions
          code={
            report.code
              ? {
                  slug: report.code.slug,
                  isActive: report.code.isActive,
                  moderated: report.code.moderated,
                }
              : null
          }
          files={files}
          reportId={report.id}
          status={report.status}
        />
      </div>
      <div className="qad-report-body">
        {report.code ? (
          <CodeSummary code={report.code} />
        ) : (
          <p className="text-muted-foreground text-sm">
            Not linked to a QRdx code (or the code was deleted).
          </p>
        )}
        {report.page && (
          <p className="text-muted-foreground text-xs">
            Hosted page: {report.page.title || "Untitled"}
            {report.pageFiles.length > 0 &&
              ` · ${report.pageFiles.length} file${report.pageFiles.length === 1 ? "" : "s"} (${report.pageFiles.filter((file) => file.status === "blocked").length} blocked)`}
          </p>
        )}
        {report.url && (
          <p className="text-xs">
            <span className="text-muted-foreground">Reported URL: </span>
            <span className="break-all">{report.url}</span>
          </p>
        )}
        {report.details && (
          <p className="qad-report-details">{report.details}</p>
        )}
      </div>
    </li>
  );
}

export default async function AdminAbusePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const status: AbuseStatusFilter = isStatus(params.status)
    ? params.status
    : "open";
  const oldestFirst = params.order === "oldest";
  const order = oldestFirst ? "oldest" : undefined;
  const [{ reports, total, page }, openCount] = await Promise.all([
    loadPage(parsePage(params.page), (page) =>
      listAbuseReports({ status, page, oldestFirst }),
    ),
    countOpenAbuseReports(),
  ]);

  return (
    <div>
      <PageHeader
        title="Abuse reports"
        description="Reports from the public form and codes held by the automated checks (new accounts with suspicious links). Disabling a code stops it redirecting and the owner cannot turn it back on; blocking a file makes pages show it as unavailable. Every action is written to the audit log."
      />

      <ListBar>
        <FilterLinks
          items={STATUSES.map((item) => ({
            current: item.value === status,
            href: `/admin/abuse?status=${item.value}${order ? `&order=${order}` : ""}`,
            label: (
              <>
                {item.label}
                {item.value === "open" && openCount > 0 && ` (${openCount})`}
              </>
            ),
          }))}
          label="Status"
        />
        <FilterLinks
          items={[
            {
              current: !oldestFirst,
              href: `/admin/abuse?status=${status}`,
              label: "Newest first",
            },
            {
              current: oldestFirst,
              href: `/admin/abuse?status=${status}&order=oldest`,
              label: "Oldest first",
            },
          ]}
          label="Order"
        />
      </ListBar>

      {reports.length === 0 ? (
        <Quiet>{status === "open" ? "No open reports" : "No reports"}</Quiet>
      ) : (
        <ul className="qad-reports">
          {reports.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </ul>
      )}

      <Pager
        basePath="/admin/abuse"
        page={page}
        params={{ status, order }}
        total={total}
      />
    </div>
  );
}
