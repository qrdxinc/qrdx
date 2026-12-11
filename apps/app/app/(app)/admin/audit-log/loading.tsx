import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function AuditLogLoading() {
  return (
    <AdminPageSkeleton
      columns={["When", "Actor", "Action", "Target", "Reason", "Details"]}
      description="Every action taken from this panel, with who did it and why."
      sample={[
        "2026-12-10 08:15 UTC",
        "noor@harborlane.example",
        "qr_code.disable",
        "qr_code:target_12",
        "Phishing",
        '{"slug":"p000012"}',
      ]}
      search
      wide={[5]}
      title="Audit Log"
    />
  );
}
