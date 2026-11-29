import "server-only";

import {
  database as db,
  lifecycleEmail,
  proPreview,
  user,
} from "@repo/database";
import { baseUrl } from "@repo/email/origin";
import { isReservedEmailAddress } from "@repo/email/reserved-address";
import {
  ProPreviewEndingEmail,
  proPreviewEndingSubject,
} from "@repo/email/templates/pro-preview-ending";
import { DEFAULT_LOCALE, isLocale } from "@repo/i18n/config";
import { and, asc, eq, gt, lte, notExists } from "drizzle-orm";
import { env } from "@/env";
import { pricingHref } from "@/lib/checkout-surface";
import { isMissingSchemaError } from "@/lib/community/tables";
import { teamNotesUnsubscribeUrl } from "@/lib/events/unsubscribe";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { FREEZE_EFFECTIVE_AT } from "@/lib/freeze/rule";
import { emailIntl } from "@/lib/i18n/email";
import { getMyActiveSubscription } from "@/lib/subscription";
import { greetingName } from "./greeting";
import { claimLifecycleEmail, releaseLifecycleEmail } from "./lifecycle";
import { personalSender } from "./personal-sender";
import { sendEmail } from "./send";
import { isPortalClient } from "./welcome";

// One note shortly before a Pro preview ends (lib/pro-preview.ts): the date,
// that nothing is charged and nothing they made stops working, and a button
// to Pro's prices. The daily run of the webhooks cron
// (app/api/cron/webhooks) sends it to previews that end within
// REMIND_WITHIN_DAYS, so it goes out one to two days before the end; a run
// that fails is made up by the next day's while the preview still runs.
// Nobody who bought a plan since gets it.
//
// Like the activation nudge (./activation-nudge.tsx), a note from the QRdx
// team (./team-notes.ts): only where those exist, from EMAIL_FROM_PERSONAL
// with replies to it, never to someone who turned them off, a banned
// account, a reserved test address or an agency's portal client. Once per
// person: the lifecycle_email row (./lifecycle.ts) and the idempotency key
// pro-preview-ending:<userId>.

/** A preview that ends within this many days is due its note. */
export const REMIND_WITHIN_DAYS = 2;

/** Previews read per run: more stay for the next run. */
const BATCH = 100;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PreviewReminderSummary {
  /** Why nothing was sent, when the run didn't look at previews at all */
  off?: "off" | "no_personal_sender" | "unavailable";
  sent: number;
  /** People who can't get it, bought a plan or already had it */
  skipped: number;
  failed: number;
  /** Due previews left for the next run (out of time) */
  left: number;
}

const empty = (
  off?: PreviewReminderSummary["off"],
): PreviewReminderSummary => ({
  ...(off && { off }),
  sent: 0,
  skipped: 0,
  failed: 0,
  left: 0,
});

/** Previews due a note at `now`: ending soon, not reminded yet. */
function duePreviews(now: Date) {
  const reminded = db
    .select({ id: lifecycleEmail.id })
    .from(lifecycleEmail)
    .where(
      and(
        eq(lifecycleEmail.kind, "pro-preview-ending"),
        eq(lifecycleEmail.subject, proPreview.userId),
      ),
    );
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      banned: user.banned,
      banExpires: user.banExpires,
      locale: user.locale,
      endsAt: proPreview.endsAt,
    })
    .from(proPreview)
    .innerJoin(user, eq(user.id, proPreview.userId))
    .where(
      and(
        gt(proPreview.endsAt, now),
        lte(
          proPreview.endsAt,
          new Date(now.getTime() + REMIND_WITHIN_DAYS * DAY_MS),
        ),
        eq(user.teamNotes, true),
        notExists(reminded),
      ),
    )
    .orderBy(asc(proPreview.endsAt))
    .limit(BATCH);
}

let warnedNoSender = false;

/**
 * Sends the notes that are due, soonest end first, until `deadline`.
 * Never throws: what happened is the answer.
 */
export async function sendProPreviewReminders({
  now = new Date(),
  deadline = Number.POSITIVE_INFINITY,
}: {
  now?: Date;
  /** Stop starting sends after this (ms since the epoch) */
  deadline?: number;
} = {}): Promise<PreviewReminderSummary> {
  if (!(isFeatureAvailable("teamNotes") && env.EMAIL_FROM)) return empty("off");
  const sender = personalSender();
  if (!sender) {
    if (!warnedNoSender) {
      warnedNoSender = true;
      console.warn(
        JSON.stringify({
          event: "email.pro_preview_ending",
          outcome: "no_personal_sender",
        }),
      );
    }
    return empty("no_personal_sender");
  }

  let previews: Awaited<ReturnType<typeof duePreviews>>;
  try {
    previews = await duePreviews(now);
  } catch (error) {
    // The pro_preview or lifecycle_email table isn't there yet.
    if (isMissingSchemaError(error)) return empty("unavailable");
    console.error(
      JSON.stringify({
        event: "email.pro_preview_ending_failed",
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    return { ...empty(), failed: 1 };
  }

  const summary = empty();
  const absolute = (path: string) => new URL(path, baseUrl).toString();
  for (const account of previews) {
    if (Date.now() > deadline) {
      summary.left += 1;
      continue;
    }
    const claim = {
      kind: "pro-preview-ending",
      subject: account.id,
      userId: account.id,
    } as const;
    let claimed: boolean | null = false;
    try {
      // Claimed first, also for people who can't get it: each preview is
      // decided once, so those don't come back in every run.
      claimed = await claimLifecycleEmail(claim);
      if (claimed === null) return { ...summary, off: "unavailable" };
      if (!claimed) {
        summary.skipped += 1;
        continue;
      }
      // A ban in force (lib/oauth.ts isBanActive): one that ended doesn't count.
      const banned =
        account.banned &&
        (!account.banExpires || account.banExpires > new Date());
      if (
        banned ||
        isReservedEmailAddress(account.email) ||
        (await isPortalClient(account.email)) ||
        // Bought a plan since: the preview no longer matters to them.
        (await getMyActiveSubscription(account.id))
      ) {
        summary.skipped += 1;
        continue;
      }
      const intl = await emailIntl(
        isLocale(account.locale) ? account.locale : DEFAULT_LOCALE,
      );
      const unsubscribeUrl = teamNotesUnsubscribeUrl(account.id);
      const result = await sendEmail({
        to: account.email,
        from: sender.from,
        replyTo: sender.address,
        subject: proPreviewEndingSubject(intl, account.endsAt),
        react: (
          <ProPreviewEndingEmail
            codesOverLimitFreeze={
              account.endsAt.getTime() >= FREEZE_EFFECTIVE_AT.getTime()
            }
            endsAt={account.endsAt}
            firstName={greetingName(account.name, account.email).name}
            intl={intl}
            pricingUrl={absolute(pricingHref("pro_preview_email", "month"))}
            recipient={account.email}
            senderName={sender.name}
            unsubscribeUrl={unsubscribeUrl}
          />
        ),
        unsubscribeUrl,
        idempotencyKey: `pro-preview-ending:${account.id}`,
        tags: [{ name: "kind", value: "pro-preview-ending" }],
      });
      if (result.sent) {
        summary.sent += 1;
        continue;
      }
      // The next daily run tries again while the preview still runs.
      await releaseLifecycleEmail(claim);
      summary.failed += 1;
    } catch (error) {
      if (claimed) await releaseLifecycleEmail(claim);
      summary.failed += 1;
      console.error(
        JSON.stringify({
          event: "email.pro_preview_ending_failed",
          userId: account.id,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
  // A full batch: more may be due, for the next run.
  if (previews.length === BATCH) summary.left = Math.max(summary.left, 1);
  return summary;
}
