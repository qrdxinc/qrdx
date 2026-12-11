// What waits on each queue's page, for the admin menu: the overview's
// "Needs attention" read (./attention.ts), by /admin path. Pure, so the
// side column takes the type and the tests the maths.

/** A count beside a menu entry: what waits on its page, and that in words. */
export interface MenuCount {
  count: number;
  label: string;
}

/** The parts of the attention read the menu counts. */
export interface Waiting {
  openReports: number;
  failedDeliveries7d: number;
  overdueDeliveries: number;
  integrationErrors: number;
  /** Null until the affiliate tables exist. */
  affiliates: { applications: number; withPayableBalance: number } | null;
}

const counted = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Each queue's count, by its /admin path; entries with nothing waiting get none. */
export function menuCountsOf(waiting: Waiting): Record<string, MenuCount> {
  const counts: Record<string, MenuCount> = {};
  const add = (href: string, parts: [number, string, string][]) => {
    const some = parts.filter(([n]) => n > 0);
    if (some.length === 0) return;
    counts[href] = {
      count: some.reduce((total, [n]) => total + n, 0),
      label: some.map(([n, one, many]) => counted(n, one, many)).join(" · "),
    };
  };
  add("/admin/abuse", [[waiting.openReports, "open report", "open reports"]]);
  add("/admin/affiliates", [
    [
      waiting.affiliates?.applications ?? 0,
      "application waiting",
      "applications waiting",
    ],
    [
      waiting.affiliates?.withPayableBalance ?? 0,
      "affiliate to pay",
      "affiliates to pay",
    ],
  ]);
  add("/admin/integrations", [
    [waiting.integrationErrors, "broken integration", "broken integrations"],
  ]);
  add("/admin/health", [
    [
      waiting.failedDeliveries7d,
      "webhook failed this week",
      "webhooks failed this week",
    ],
    [waiting.overdueDeliveries, "webhook overdue", "webhooks overdue"],
  ]);
  return counts;
}
