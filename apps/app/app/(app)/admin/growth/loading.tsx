import { PanelsPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function GrowthLoading() {
  return (
    <PanelsPageSkeleton
      columns={1}
      description="Weekly counts for the last UTC weeks (Monday to Sunday; the newest is still running). Admin accounts, test addresses and everything they own are left out. The numbers are small, so counts come first."
      panels={[
        "Sign-ups by channel",
        "Activation by weekly cohort",
        "Codes and scans",
      ]}
      title="Growth"
    />
  );
}
