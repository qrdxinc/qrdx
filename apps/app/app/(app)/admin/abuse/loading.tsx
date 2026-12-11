import { AdminPageSkeleton } from "../_components/page-skeleton";
import type { AbuseReportRow } from "./queries";
import { ReportCard } from "./report-card";

// While the page loads: its own head, bar and report rows, drawn from sample
// reports through the page's own ReportCard (no loading.tsx sits above a
// record page).

const SAMPLE_DAY = new Date("2026-12-01T12:00:00Z");

const sampleReport = (index: number): AbuseReportRow => ({
  id: `sample-${index}`,
  reason: index % 2 === 0 ? "phishing" : "spam",
  details: null,
  url: "https://qrdx.dev/q/p000045",
  reporterEmail: null,
  status: "open",
  createdAt: SAMPLE_DAY,
  code: {
    id: `sample-code-${index}`,
    slug: "p000045",
    kind: "redirect",
    destinationUrl: "https://shop11.example.net/menu",
    isActive: true,
    archivedAt: null,
    ownerId: `sample-owner-${index}`,
    ownerEmail: "person46@people.example.net",
    ownerCreatedAt: SAMPLE_DAY,
    organizationId: null,
    moderated: false,
  },
  page: null,
  openReportsForCode: 1,
  linkedFileId: null,
  pageFiles: [],
});

export default function AbuseLoading() {
  return (
    <AdminPageSkeleton
      description="Reports from the public form and codes held by the automated checks (new accounts with suspicious links). Disabling a code stops it redirecting and the owner cannot turn it back on; blocking a file makes pages show it as unavailable. Every action is written to the audit log."
      filters={[
        ["Open (8)", "Actioned", "Dismissed", "All"],
        ["Newest first", "Oldest first"],
      ]}
      list={
        <ul className="qad-reports">
          {Array.from({ length: 6 }, (_, index) => (
            <ReportCard key={index} report={sampleReport(index)} />
          ))}
        </ul>
      }
      title="Abuse reports"
    />
  );
}
