import { PanelsPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function HealthLoading() {
  return (
    <PanelsPageSkeleton
      description="One read-only check per service, cached for 60 seconds. Secret values are never shown."
      panels={["Services", "This deployment", "Cron jobs", "Optional features"]}
      title="System health"
    />
  );
}
