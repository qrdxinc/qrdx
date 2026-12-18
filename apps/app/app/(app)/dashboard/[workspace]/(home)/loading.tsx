import type { HomeData } from "@/app/(app)/dashboard/_components/home/home-data";
import { HomeView } from "@/app/(app)/dashboard/_components/home/home-view";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";

/**
 * Home's skeleton: Home's own view (_components/home/home-view.tsx) from a
 * sample shaped like a workspace in use, drawn as bars by LoadingRegion's
 * skeleton, so it is the page's size line for line and nothing moves when
 * the page arrives. The sample's words are never shown, only their length:
 * a typical name, figures of typical widths, five recent codes (the most
 * Home lists). The cards that only some people get (first steps, the
 * invite, the Pro moment) aren't drawn: most visits don't have them.
 *
 * It lives in the (home) route group with Home's page so that it wraps Home
 * alone. A loading.tsx straight under [workspace] would be the first
 * boundary on every section's path, and the one a navigation shows, so the
 * sections' own skeletons would never appear. Every section keeps its own
 * loading.tsx beside its page.
 */

const code = (n: number, title: string, scans: number) => ({
  id: `sample-${n}`,
  title,
  shortLink: "qrdx.dev/q/Ab3dE5f",
  qrValue: "https://qrdx.dev/q/Ab3dE5f",
  style: null,
  scans,
  status: "active" as const,
  paused: false,
});

const SAMPLE: HomeData = {
  plan: "pro",
  teamName: "Harbor Lane Coffee",
  codes: { used: 12, limit: null },
  pages: 2,
  totalScans: 5295,
  memberCount: 1,
  recent: [
    code(1, "Holiday menu", 40),
    code(2, "Latte art night tickets", 128),
    code(3, "Catering enquiries", 46),
    code(4, "Newsletter sign-up", 85),
    code(5, "Window poster", 569),
  ],
};

export default function DashboardLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <HomeView
        data={SAMPLE}
        firstRun={{
          firstSteps: null,
          invite: null,
          inviteLine: false,
          askWhereHeard: false,
        }}
        moments={{ codeLive: null }}
        organizationId="sample"
        slug="sample"
      />
    </LoadingRegion>
  );
}
