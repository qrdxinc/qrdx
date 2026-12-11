import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function ThemesLoading() {
  return (
    <AdminPageSkeleton
      columns={["Name", "Owner", "Likes", "Created", "Published", ""]}
      description="Removing a community theme unpublishes it (likes and tags are deleted); the owner's saved theme is kept."
      filters={[["Community", "All saved"]]}
      sample={[
        "Coffee brown 12",
        "person12@people.example.net",
        "24",
        "2026-11-20",
        "2026-11-21",
        "REMOVE",
      ]}
      title="Themes"
    />
  );
}
