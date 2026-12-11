import "server-only";
import {
  abuseReport,
  database as db,
  integration,
  webhookDelivery,
} from "@repo/database";
import { and, count, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { countAffiliateQueue } from "@/lib/affiliates/program";
import { JOB_STORE_PROVIDER } from "@/lib/migrate/server/repo";
import { type MenuCount, menuCountsOf } from "./menu-counts";
import { daysAgo } from "./series";

/**
 * What waits for an admin: open abuse reports, webhook deliveries that gave
 * up this week or are overdue, broken integrations, and the affiliate
 * program's applications and balances to pay (null until its tables
 * exist). The overview's "Needs attention" and the menu's counts read it,
 * once per request (the layout and the page share it).
 */
export const getAttention = cache(async () => {
  const last7d = daysAgo(7);
  const [[reports], [deliveries], [integrationErrors], affiliates] =
    await Promise.all([
      db
        .select({ open: count() })
        .from(abuseReport)
        .where(eq(abuseReport.status, "open")),
      db
        .select({
          failed7d:
            sql<number>`count(*) filter (where ${and(eq(webhookDelivery.status, "failed"), gte(webhookDelivery.createdAt, last7d))})`.mapWith(
              Number,
            ),
          overdue:
            sql<number>`count(*) filter (where ${and(eq(webhookDelivery.status, "pending"), lte(webhookDelivery.nextAttemptAt, new Date(Date.now() - 60 * 60 * 1000)))})`.mapWith(
              Number,
            ),
        })
        .from(webhookDelivery)
        .where(inArray(webhookDelivery.status, ["failed", "pending"])),
      db
        .select({ total: count() })
        .from(integration)
        // The importer keeps its job history in an integration row; it isn't a connection.
        .where(
          and(
            ne(integration.provider, JOB_STORE_PROVIDER),
            eq(integration.status, "error"),
          ),
        ),
      countAffiliateQueue(),
    ]);
  return {
    openReports: reports?.open ?? 0,
    failedDeliveries7d: deliveries?.failed7d ?? 0,
    overdueDeliveries: deliveries?.overdue ?? 0,
    integrationErrors: integrationErrors?.total ?? 0,
    affiliates: affiliates.ready ? affiliates.value : null,
  };
});

export type Attention = Awaited<ReturnType<typeof getAttention>>;

/**
 * The menu's counts, by /admin path. If the read fails the menu shows none
 * (the overview shows the same read failing) and the error goes to the
 * server log.
 */
export async function getMenuCounts(): Promise<Record<string, MenuCount>> {
  try {
    return menuCountsOf(await getAttention());
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "admin.menu_counts_failed",
        error: error instanceof Error ? error.message.slice(0, 300) : "error",
      }),
    );
    return {};
  }
}
