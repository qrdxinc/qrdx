import { AdminPageSkeleton } from "../../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function UsersLoading() {
  return (
    <AdminPageSkeleton
      columns={["Email", "Name", "Joined", "Plan", "AI uses", "Role", "Status"]}
      description="Search by email, name or id. Open a user for everything about their account and the support actions."
      sample={[
        "person22@people.example.net",
        "Noah Fischer 22",
        "2026-12-06",
        "Free",
        "6",
        "user",
        "Active",
      ]}
      search
      title="Users"
    />
  );
}
