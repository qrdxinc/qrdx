import { PageHeader } from "@/components/app-shell/page-header";
import { loadPage } from "@/lib/paging";
import { FilterLinks, ListBar, Quiet } from "../_components/list";
import { Pager } from "../_components/pager";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { parsePage } from "../_lib/queries";
import {
  type AbuseStatusFilter,
  countOpenAbuseReports,
  listAbuseReports,
} from "./queries";
import { ReportCard } from "./report-card";

export const generateMetadata = adminMetadata("Admin · Abuse reports");

const STATUSES: { value: AbuseStatusFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "actioned", label: "Actioned" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];

const isStatus = (value: unknown): value is AbuseStatusFilter =>
  STATUSES.some((item) => item.value === value);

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
