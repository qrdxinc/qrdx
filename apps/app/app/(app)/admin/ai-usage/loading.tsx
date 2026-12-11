import { PanelsPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function AiUsageLoading() {
  return (
    <PanelsPageSkeleton
      description="260 generations in the last 30 days (UTC)."
      panels={["Top users", "By model"]}
      title="AI Usage"
      twoFrom="xl"
    />
  );
}
