import { AdminPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head, bar and list from a sample (no loading.tsx sits above a record page).
export default function CommunityLoading() {
  return (
    <AdminPageSkeleton
      columns={["Name", "Type", "Creator", "Uses", "Published", ""]}
      description="Members' items, newest first. They go live once the automatic checks pass; remove anything that breaks the rules. Copies people made stay theirs (CC0)."
      filters={[["All", "Themes", "Frames", "Page templates", "Kits"]]}
      sample={[
        "Night market 7",
        "Frame",
        "@maker7",
        "49",
        "2026-11-30",
        "REMOVE",
      ]}
      title="Community"
    />
  );
}
