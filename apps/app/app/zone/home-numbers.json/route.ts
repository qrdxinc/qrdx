import type {
  HomeNumbersCounts,
  HomeNumbersDocument,
} from "@repo/next-config/home-numbers";
import { env } from "@/env";
import { getHomeNumberCounts } from "@/lib/home-numbers/load";

// Whether the home page shows "QRdx in numbers", for QRdx's other
// deployments (@repo/next-config/home-numbers), and while it does, the
// counts it shows: the marketing site serves the home page and can't read
// this app's database. The switch is the value next.config.ts inlined when
// the app was built (lib/home-numbers/flag.ts), so it changes with the next
// deploy. The counts are read through lib/home-numbers/load.ts (one
// read-only statement, cached for HOME_NUMBERS_REVALIDATE); a failed read
// leaves them out of the document, never an error page. Static, rebuilt in
// the background at most every hour, so a failed read is tried again soon;
// CDNs may keep it for an hour.

export const dynamic = "force-static";
export const revalidate = 3600;

/** The counts to publish: never accounts (the home page leaves them out). */
async function publishedCounts(): Promise<HomeNumbersCounts | null> {
  const cached = await getHomeNumberCounts();
  if (!cached) return null;
  const { counts, countedAt } = cached;
  return {
    countedAt,
    codes: counts.codes,
    codesSince: counts.codesSince,
    scans: counts.scans,
    scansSince: counts.scansSince,
    countries: counts.countries,
  };
}

export async function GET() {
  const on = env.QRDX_HOME_NUMBERS === "1";
  const counts = on ? await publishedCounts() : null;
  const document: HomeNumbersDocument = counts
    ? { version: 1, on, counts }
    : { version: 1, on };
  return Response.json(document, {
    headers: {
      // Without the counts it's wanted, so shared caches keep it only briefly.
      "Cache-Control": `public, max-age=300, s-maxage=${on && !counts ? 300 : 3600}, stale-while-revalidate=86400`,
      "X-Robots-Tag": "noindex",
    },
  });
}
