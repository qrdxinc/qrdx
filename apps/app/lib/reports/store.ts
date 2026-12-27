import "server-only";

import {
  database as db,
  member,
  REPORT_FORMATS,
  REPORT_FREQUENCIES,
  type ReportFormat,
  type ReportFrequency,
  scheduledReport,
  user,
} from "@repo/database";
import { and, desc, eq } from "drizzle-orm";
import { isMissingTableError } from "@/lib/affiliates/missing-table";
import { HttpError } from "@/lib/error-response";
import { can } from "@/lib/permissions";
import { assertCan } from "@/lib/permissions-server";
import type { ActiveScope } from "@/lib/scope";

const MAX_REPORTS = 20;
const MAX_RECIPIENTS = 20;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ScheduledReportView {
  id: string;
  frequency: ReportFrequency;
  formats: ReportFormat[];
  memberIds: string[];
  emails: string[];
  paused: boolean;
  lastSentAt: string | null;
}

export interface ReportMemberOption {
  id: string;
  name: string;
  email: string;
}

function asFrequency(value: string): ReportFrequency {
  if ((REPORT_FREQUENCIES as readonly string[]).includes(value)) {
    return value as ReportFrequency;
  }
  throw new HttpError(400, "VALIDATION_ERROR", "Pick weekly or monthly.");
}

function asFormats(value: unknown): ReportFormat[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Pick PDF, CSV, or both.");
  }
  const formats = value.filter((item): item is ReportFormat =>
    (REPORT_FORMATS as readonly string[]).includes(String(item)),
  );
  if (formats.length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Pick PDF, CSV, or both.");
  }
  return [...new Set(formats)];
}

function asEmails(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const emails = value
    .map((item) => String(item).trim().toLowerCase())
    .filter((item) => EMAIL.test(item));
  return [...new Set(emails)].slice(0, MAX_RECIPIENTS);
}

function asIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.map((item) => String(item).trim()).filter(Boolean)),
  ].slice(0, MAX_RECIPIENTS);
}

function viewOf(row: typeof scheduledReport.$inferSelect): ScheduledReportView {
  return {
    id: row.id,
    frequency: row.frequency,
    formats: row.formats,
    memberIds: row.memberIds,
    emails: row.emails,
    paused: row.paused,
    lastSentAt: row.lastSentAt?.toISOString() ?? null,
  };
}

async function missing(error: unknown): Promise<never> {
  if (isMissingTableError(error)) {
    throw new HttpError(
      503,
      "NOT_READY",
      "Scheduled reports aren't available until the database schema is updated.",
    );
  }
  throw error;
}

export async function listReports(
  scope: ActiveScope,
): Promise<{ reports: ScheduledReportView[]; members: ReportMemberOption[] }> {
  try {
    const [rows, people] = await Promise.all([
      db
        .select()
        .from(scheduledReport)
        .where(eq(scheduledReport.organizationId, scope.organizationId))
        .orderBy(desc(scheduledReport.createdAt)),
      db
        .select({
          id: member.id,
          name: user.name,
          email: user.email,
        })
        .from(member)
        .innerJoin(user, eq(user.id, member.userId))
        .where(eq(member.organizationId, scope.organizationId)),
    ]);
    return { reports: rows.map(viewOf), members: people };
  } catch (error) {
    return missing(error);
  }
}

export async function saveReport(
  scope: ActiveScope,
  input: {
    id?: string;
    frequency: string;
    formats: unknown;
    memberIds: unknown;
    emails: unknown;
    paused?: boolean;
  },
): Promise<ScheduledReportView> {
  assertCan(scope, "reports.manage");
  const frequency = asFrequency(input.frequency);
  const formats = asFormats(input.formats);
  const memberIds = asIds(input.memberIds);
  const emails = asEmails(input.emails);
  if (memberIds.length + emails.length === 0) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "Pick at least one workspace member or email address.",
    );
  }
  try {
    if (input.id) {
      const [row] = await db
        .update(scheduledReport)
        .set({
          frequency,
          formats,
          memberIds,
          emails,
          paused: input.paused === true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(scheduledReport.id, input.id),
            eq(scheduledReport.organizationId, scope.organizationId),
          ),
        )
        .returning();
      if (!row) throw new HttpError(404, "NOT_FOUND", "That report is gone.");
      return viewOf(row);
    }
    const existing = await db
      .select({ id: scheduledReport.id })
      .from(scheduledReport)
      .where(eq(scheduledReport.organizationId, scope.organizationId));
    if (existing.length >= MAX_REPORTS) {
      throw new HttpError(
        403,
        "LIMIT_REACHED",
        `A workspace can have up to ${MAX_REPORTS} scheduled reports.`,
      );
    }
    const [row] = await db
      .insert(scheduledReport)
      .values({
        id: crypto.randomUUID(),
        organizationId: scope.organizationId,
        createdBy: scope.userId,
        frequency,
        formats,
        memberIds,
        emails,
        paused: false,
      })
      .returning();
    if (!row)
      throw new HttpError(500, "INTERNAL_ERROR", "Couldn't save the report.");
    return viewOf(row);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    return missing(error);
  }
}

export async function deleteReport(
  scope: ActiveScope,
  id: string,
): Promise<void> {
  assertCan(scope, "reports.manage");
  try {
    await db
      .delete(scheduledReport)
      .where(
        and(
          eq(scheduledReport.id, id),
          eq(scheduledReport.organizationId, scope.organizationId),
        ),
      );
  } catch (error) {
    await missing(error);
  }
}

export function canManageReports(scope: ActiveScope): boolean {
  return can(scope.role, "reports.manage");
}
