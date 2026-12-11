import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function IntegrationsLoading() {
  return (
    <AdminPageSkeleton
      columns={["User", "Provider", "Status", "Last used", "Connected"]}
      description="Connected third-party accounts. Tokens are never shown. Open a user to disconnect a broken one."
      filters={[["All statuses", "active", "error"]]}
      sample={[
        "person18@people.example.net",
        "google-sheets",
        "active",
        "2026-12-10 09:12 UTC",
        "2026-11-02",
      ]}
      title="Integrations"
    />
  );
}
