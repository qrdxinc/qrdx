import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function CodesLoading() {
  return (
    <AdminPageSkeleton
      columns={[
        "Short link",
        "Destination",
        "Owner",
        "Scans",
        "Created",
        "Status",
        "",
      ]}
      description="Dynamic codes and their short links. Disabling a code stops its redirect (for phishing or abuse); the owner cannot re-enable it. Every change is written to the audit log."
      filters={[
        ["All", "Active", "Archived", "Disabled"],
        ["All kinds", "Redirect codes", "Hosted pages"],
      ]}
      sample={[
        "/q/p000088",
        "https://shop3.example.net/card",
        "person17@people.example.net",
        "0",
        "2026-12-11",
        "Active",
        "DISABLE",
      ]}
      search
      wide={[4]}
      title="QR Codes"
    />
  );
}
