import "server-only";
import { database } from "@repo/database";

// Who has a Pro preview running (the pro_preview table): a free, no-card,
// 14-day taste of Pro that someone who never had a subscription starts once
// (apps/app/lib/pro-preview.ts starts it). While it runs, their own plan
// counts as Pro when no subscription gives them more, and so does every
// workspace they own or pay for: the app reads this in lib/plans.ts
// (getPlan), packages/auth in ./plan.ts (seats, more workspaces, workspace
// SSO, required two-step verification). AI allowances never follow it;
// those read the paid plan only.
//
// Until the table exists (the pull request's SQL not applied yet) nobody
// has one: the error is logged once and every plan stays what it was.

let missingLogged = false;

/** Postgres's undefined_table (42P01), anywhere in the cause chain. */
function isMissingTable(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if ((current as { code?: unknown }).code === "42P01") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Of `userIds`, those whose Pro preview is running at `now`. */
export async function activeProPreviewUserIds(
  userIds: readonly string[],
  now: Date = new Date()
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  try {
    const rows = await database.query.proPreview.findMany({
      columns: { userId: true },
      where: (table, { and, gt, inArray }) =>
        and(inArray(table.userId, [...userIds]), gt(table.endsAt, now)),
    });
    return new Set(rows.map((row) => row.userId));
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    if (!missingLogged) {
      missingLogged = true;
      console.warn(
        JSON.stringify({
          event: "pro_preview.unavailable",
          hint: "The pro_preview table doesn't exist yet: apply the SQL from the pull request that added it",
        })
      );
    }
    return new Set();
  }
}

/** Whether `userId` has a Pro preview running at `now`. */
export async function hasActiveProPreview(
  userId: string,
  now: Date = new Date()
): Promise<boolean> {
  return (await activeProPreviewUserIds([userId], now)).has(userId);
}

export { isMissingTable as isMissingProPreviewTable };
