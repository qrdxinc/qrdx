import { PanelsPageSkeleton } from "../_components/page-skeleton";

// While the page loads: its own head and sections, drawn as bars.
export default function SearchLoading() {
  return (
    <PanelsPageSkeleton
      description="Prefix to narrow it: user:, code:, page:, team:, app: (e.g. code:summer). Paste a short link to find its code."
      panels={["Users", "Codes", "Hosted pages", "Teams"]}
      title="Search"
    />
  );
}
