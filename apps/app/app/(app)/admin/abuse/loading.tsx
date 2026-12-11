import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function AbuseLoading() {
  return (
    <AdminPageSkeleton
      columns={["Report", "Code", "Owner", "Reported URL"]}
      description="Reports from the public form and codes held by the automated checks (new accounts with suspicious links). Disabling a code stops it redirecting and the owner cannot turn it back on; blocking a file makes pages show it as unavailable. Every action is written to the audit log."
      filters={[
        ["Open (8)", "Actioned", "Dismissed", "All"],
        ["Newest first", "Oldest first"],
      ]}
      rows={6}
      sample={[
        "Open \u00b7 Phishing or fake login page",
        "/q/p000045",
        "person46@people.example.net",
        "https://qrdx.dev/q/p000045",
      ]}
      title="Abuse reports"
    />
  );
}
