import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  type AnalyticsData,
  AnalyticsView,
} from "@/app/(app)/dashboard/analytics/_components/analytics-view";
import { getPlanLimits } from "@/lib/plans";
import {
  DEFAULT_SCAN_RANGE,
  rangeStart,
  scanRangeDays,
  seriesDates,
  seriesInterval,
} from "@/lib/scan-ranges";
import { requestWorkspaceSlug } from "@/lib/scope";

/**
 * The Analytics skeleton: the page's own view (analytics-view.tsx) from a
 * sample shaped like the docs' Harbor Lane Coffee workspace on the default
 * range, drawn as bars by LoadingRegion's skeleton, so it is the page's
 * size line for line. The sample's words and numbers are never shown, only
 * their widths: typical code titles, eight countries, three kinds of
 * device, eight languages, a busy hour. Nothing is being compared and
 * there are no conversions, as on most visits; the charts are one block
 * each.
 */

const row = (value: string, count: number) => ({ value, count });

const TOP_CODES = [
  ["Table menu", 412],
  ["Window poster", 318],
  ["Loyalty card", 254],
  ["Latte art night tickets", 187],
  ["Holiday menu", 143],
  ["Opening week flyer", 96],
  ["Feedback card", 71],
  ["Newsletter sign-up", 58],
  ["Cup sleeve", 44],
  ["Catering enquiries", 29],
] as const;

/** The sample, dated from today (a module-level date would go stale). */
function sample(workspace: string): AnalyticsData {
  const days = scanRangeDays(DEFAULT_SCAN_RANGE, null);
  const from = rangeStart(days);
  return {
    workspace,
    params: {},
    range: DEFAULT_SCAN_RANGE,
    retentionDays: getPlanLimits("pro").analyticsRetentionDays,
    upgrade: false,
    from,
    days,
    overview: {
      codes: 14,
      allTimeScans: 5295,
      total: 1612,
      unique: 1094,
      interval: seriesInterval(days),
      series: seriesDates(from, days, seriesInterval(days)).map(
        (date, index) => ({ date, count: 32 + ((index * 37) % 41) }),
      ),
      topCodes: TOP_CODES.map(([title, scans], index) => ({
        id: `sample-${index}`,
        title,
        slug: "Ab3dE5f",
        scans,
        unique: Math.round(scans * 0.7),
      })),
      countries: [
        row("PT", 548),
        row("ES", 226),
        row("GB", 193),
        row("US", 145),
        row("DE", 129),
        row("FR", 113),
        row("BR", 81),
        row("NL", 64),
      ],
      devices: [row("mobile", 1290), row("desktop", 241), row("tablet", 81)],
      sources: { qr: 1531, nfc: 81 },
    },
    time: {
      timeZone: "UTC",
      hours: Array.from({ length: 24 }, (_, hour) =>
        hour < 7 ? 4 : 40 + ((hour * 29) % 90),
      ),
      weekdays: [298, 181, 196, 204, 219, 236, 278],
    },
    languages: {
      total: 1612,
      rows: [
        row("pt-pt", 548),
        row("es-es", 226),
        row("en-gb", 193),
        row("en-us", 145),
        row("de-de", 129),
        row("fr-fr", 113),
        row("pt-br", 81),
        row("nl-nl", 64),
      ],
    },
    compare: {
      options: {
        options: TOP_CODES.slice(0, 5).map(([label], index) => ({
          id: `sample-${index}`,
          label,
        })),
        more: true,
      },
      ids: [],
      labels: new Map(),
      sparklines: new Map(),
      totals: new Map(),
    },
    conversions: null,
  };
}

/**
 * The workspace in the URL, so the sample's links (ranges, lists, the way
 * back) are this workspace's: a skeleton's links are laid out, and Next
 * prefetches links it can see.
 */
const useSlug = () => use(requestWorkspaceSlug()) ?? "sample";

export default function AnalyticsLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <AnalyticsView data={sample(useSlug())} />
    </LoadingRegion>
  );
}
