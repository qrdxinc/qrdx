import type { ReportFrequency } from "@repo/database";

const DAY_MS = 24 * 60 * 60 * 1000;

export function previousWeek(now: Date): { start: Date; end: Date } {
  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);
  const daysSinceMonday = (end.getUTCDay() + 6) % 7;
  end.setTime(end.getTime() - daysSinceMonday * DAY_MS);
  return { start: new Date(end.getTime() - 7 * DAY_MS), end };
}

export function previousMonth(now: Date): { start: Date; end: Date } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const start = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 1, 1),
  );
  return { start, end };
}

export function periodFor(
  frequency: ReportFrequency,
  now: Date,
): { start: Date; end: Date } {
  return frequency === "monthly" ? previousMonth(now) : previousWeek(now);
}

/** Weekly reports go out on Mondays; monthly ones on the 1st (UTC). */
export function isReportDue(
  frequency: ReportFrequency,
  now: Date,
  lastSentAt: Date | null,
): boolean {
  if (frequency === "weekly" && now.getUTCDay() !== 1) return false;
  if (frequency === "monthly" && now.getUTCDate() !== 1) return false;
  if (!lastSentAt) return true;
  const { end } = periodFor(frequency, now);
  return lastSentAt.getTime() < end.getTime();
}
