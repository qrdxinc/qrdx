import Link from "next/link";
import { abuseReasonLabel } from "@/lib/safety/abuse-reasons";
import { isNewAccount } from "@/lib/safety/velocity";
import { Status } from "../_components/figures";
import { formatDate, formatDateTime } from "../_lib/format";
import type { AbuseReportRow } from "./queries";
import { ReportActions } from "./report-actions";

// One report row: the page renders it from the reports, its loading.tsx from
// a sample, so the skeleton is the page's own rows and nothing moves when
// they arrive.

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

export function ReportCard({ report }: { report: AbuseReportRow }) {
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
