import "server-only";

import {
  database as db,
  member,
  organization,
  scheduledReport,
  user,
} from "@repo/database";
import { WeeklyDigestEmail } from "@repo/email/templates/weekly-digest";
import { eq, inArray } from "drizzle-orm";
import { isMissingTableError } from "@/lib/affiliates/missing-table";
import { sendEmail } from "@/lib/email/send";
import { buildDigest } from "@/lib/events/digest";
import { ENGLISH_EMAIL } from "@/lib/i18n/email";
import { baseUrl } from "@/lib/metadata";
import { workspaceLink } from "@/lib/workspace-paths";
import { reportCsv, reportPdf } from "./files";
import { isReportDue, periodFor } from "./period";

const MAX_REPORTS_PER_RUN = 50;
const MAX_RECIPIENTS = 20;

export interface ReportRunSummary {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
}

async function recipientsOf(row: typeof scheduledReport.$inferSelect) {
  const emails = new Set(row.emails.map((email) => email.toLowerCase()));
  if (row.memberIds.length > 0) {
    const people = await db
      .select({ email: user.email })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(inArray(member.id, row.memberIds));
    for (const person of people) emails.add(person.email.toLowerCase());
  }
  return [...emails].slice(0, MAX_RECIPIENTS);
}

async function sendOne(
  row: typeof scheduledReport.$inferSelect,
  now: Date,
): Promise<"sent" | "skipped" | "failed"> {
  if (row.paused || !isReportDue(row.frequency, now, row.lastSentAt)) {
    return "skipped";
  }
  const [workspace] = await db
    .select({
      name: organization.name,
      slug: organization.slug,
    })
    .from(organization)
    .where(eq(organization.id, row.organizationId))
    .limit(1);
  if (!workspace) return "skipped";
  const owner = await db
    .select({ userId: member.userId })
    .from(member)
    .where(eq(member.organizationId, row.organizationId))
    .limit(1);
  const userId = row.createdBy ?? owner[0]?.userId;
  if (!userId) return "skipped";

  const period = periodFor(row.frequency, now);
  const numbers = await buildDigest(
    { userId, organizationId: row.organizationId },
    period,
  );
  const dashboardUrl = new URL(
    workspaceLink(workspace.slug, "/analytics"),
    baseUrl.origin,
  ).toString();
  const files = {
    workspaceName: workspace.name,
    periodLabel: `${period.start.toISOString().slice(0, 10)} – ${period.end.toISOString().slice(0, 10)}`,
    scans: numbers.scans,
    uniqueVisitors: numbers.uniqueVisitors,
    newCodes: numbers.newCodes,
    formResponses: numbers.formResponses,
    topCodes: numbers.topCodes.map((code) => ({
      label: code.label,
      scans: code.scans,
    })),
    topCountries: numbers.topCountries,
  };
  const attachments = [];
  if (row.formats.includes("csv")) {
    attachments.push({
      filename: `qrdx-report-${row.frequency}.csv`,
      content: reportCsv(files),
    });
  }
  if (row.formats.includes("pdf")) {
    attachments.push({
      filename: `qrdx-report-${row.frequency}.pdf`,
      content: reportPdf(files),
    });
  }
  const to = await recipientsOf(row);
  if (to.length === 0) return "skipped";

  let sent = 0;
  for (const email of to) {
    const result = await sendEmail({
      to: email,
      subject: `${workspace.name} scan report`,
      react: WeeklyDigestEmail({
        workspaceName: workspace.name,
        periodStart: period.start,
        periodEnd: period.end,
        scans: numbers.scans,
        previousScans: numbers.previousScans,
        uniqueVisitors: numbers.uniqueVisitors,
        newCodes: numbers.newCodes,
        formResponses: numbers.formResponses,
        topCodes: numbers.topCodes.map((code) => ({
          label: code.label,
          scans: code.scans,
          url: code.url,
        })),
        topCountries: numbers.topCountries,
        dashboardUrl,
        unsubscribeUrl: dashboardUrl,
        recipient: email,
        intl: ENGLISH_EMAIL,
      }),
      attachments,
      idempotencyKey: `report:${row.id}:${period.start.toISOString()}:${email}`,
    });
    if (result.sent) sent++;
  }
  if (sent === 0) return "failed";
  await db
    .update(scheduledReport)
    .set({ lastSentAt: now, updatedAt: now })
    .where(eq(scheduledReport.id, row.id));
  return "sent";
}

export async function runScheduledReports(
  now: Date = new Date(),
): Promise<ReportRunSummary> {
  const summary: ReportRunSummary = {
    considered: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
  };
  let rows: (typeof scheduledReport.$inferSelect)[] = [];
  try {
    rows = await db
      .select()
      .from(scheduledReport)
      .where(eq(scheduledReport.paused, false))
      .limit(MAX_REPORTS_PER_RUN);
  } catch (error) {
    if (isMissingTableError(error)) return summary;
    throw error;
  }
  summary.considered = rows.length;
  for (const row of rows) {
    try {
      const outcome = await sendOne(row, now);
      summary[outcome]++;
    } catch (error) {
      summary.failed++;
      console.error(
        JSON.stringify({
          event: "reports.send_failed",
          id: row.id,
          error:
            error instanceof Error ? error.message.slice(0, 200) : "unknown",
        }),
      );
    }
  }
  return summary;
}
