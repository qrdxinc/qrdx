import { PanelsPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function NumbersLoading() {
  return (
    <PanelsPageSkeleton
      columns={1}
      description="A preview of the \u201cQRdx in numbers\u201d section with today's real counts. Only admins can open this page."
      panels={["Showing on the home page", "The counts", "Preview"]}
      title="Home page numbers"
    />
  );
}
