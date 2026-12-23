import type { NextRequest } from "next/server";
import { recordCronRun } from "@/lib/cron-runs";
import { runScheduledReports } from "@/lib/reports/deliver";
import { isAuthorizedCronRequest, unauthorized } from "../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sends due weekly and monthly scan reports. */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) return unauthorized();
  const startedAt = Date.now();
  const summary = await runScheduledReports();
  console.info(JSON.stringify({ event: "cron.reports", ...summary }));
  await recordCronRun("reports", startedAt);
  return Response.json(summary, {
    headers: { "Cache-Control": "no-store" },
  });
}
