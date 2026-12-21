import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function SubscriptionsLoading() {
  return (
    <AdminPageSkeleton
      columns={["User", "Status", "Amount", "Period end", "Created", "From"]}
      description="Synced from Polar webhooks into the database; Polar is not queried here."
      filters={[
        ["All", "active (16)", "trialing (3)", "canceled (3)", "past_due (3)"],
      ]}
      sample={[
        "person27@people.example.net",
        "active",
        "$12.00 / month",
        "2027-01-04",
        "2026-12-01",
        "site_pricing",
      ]}
      title="Subscriptions"
    />
  );
}
