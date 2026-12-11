import { PanelsPageSkeleton } from "../../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function AffiliatesLoading() {
  return (
    <PanelsPageSkeleton
      columns={1}
      description="Applications, what each affiliate is owed, and payouts."
      panels={["Applications", "Affiliates"]}
      title="Affiliates"
    />
  );
}
