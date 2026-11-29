import type { EmailIntl } from "../intl";
import { EmailButton, EmailHeading, EmailLayout, EmailText } from "./layout";

// Sent once, shortly before someone's free Pro preview ends
// (apps/app/lib/email/pro-preview-ending.tsx, from the daily cron): when it
// ends, that nothing is charged and nothing they made stops working, and
// one button to Pro's prices. Only to people who haven't bought a plan
// since. One of the notes from the QRdx team, so its footer can turn them
// off.

export interface ProPreviewEndingEmailProps {
  /** "Sam"; "there" when the account has no name */
  firstName: string;
  /** Who it's from and whom a reply reaches, e.g. "Ritesh from QRdx" */
  senderName: string;
  /** When the preview ends */
  endsAt: Date | string;
  /**
   * The preview ends on or after the day codes over a Free limit freeze
   * (apps/app/lib/freeze/rule.ts): one more sentence says so.
   */
  codesOverLimitFreeze?: boolean;
  /** The pricing page (absolute) */
  pricingUrl: string;
  /** Turns notes from the team off in one click */
  unsubscribeUrl: string;
  /** The address it's sent to (the footer names it) */
  recipient?: string;
  /** The recipient's language */
  intl: EmailIntl;
}

const longDate = (value: Date | string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(value));

/** The subject line in the recipient's language. */
export const proPreviewEndingSubject = (
  intl: EmailIntl,
  endsAt: Date | string
) =>
  intl.t("proPreviewEnding.subject", {
    date: longDate(endsAt, intl.locale),
  });

export function ProPreviewEndingEmail({
  firstName,
  senderName,
  endsAt,
  codesOverLimitFreeze = false,
  pricingUrl,
  unsubscribeUrl,
  recipient,
  intl,
}: ProPreviewEndingEmailProps) {
  const { t } = intl;
  const date = longDate(endsAt, intl.locale);
  return (
    <EmailLayout
      intl={intl}
      preview={t("proPreviewEnding.ends", { date })}
      reason={t("proPreviewEnding.reason")}
      recipient={recipient}
      unsubscribeUrl={unsubscribeUrl}
    >
      <EmailHeading>{proPreviewEndingSubject(intl, endsAt)}</EmailHeading>
      <EmailText>
        {t("proPreviewEnding.greeting", { name: firstName })}
      </EmailText>
      <EmailText>{t("proPreviewEnding.ends", { date })}</EmailText>
      <EmailText>{t("proPreviewEnding.after")}</EmailText>
      {codesOverLimitFreeze && (
        <EmailText>{t("proPreviewEnding.overLimit")}</EmailText>
      )}
      <EmailText>{t("proPreviewEnding.keep")}</EmailText>
      <EmailButton href={pricingUrl}>
        {t("proPreviewEnding.button")}
      </EmailButton>
      <EmailText>{t("proPreviewEnding.reply")}</EmailText>
      <EmailText>{senderName}</EmailText>
    </EmailLayout>
  );
}

/** What the preview app (apps/email) renders. */
ProPreviewEndingEmail.PreviewProps = {
  firstName: "Sam",
  senderName: "Ritesh from QRdx",
  // A preview ending after the freeze's effective date, so the preview app
  // shows the sentence about codes over the limit too (the sender sets the
  // flag from the date; apps/app/lib/email/pro-preview-ending.tsx).
  endsAt: new Date("2026-12-20T10:00:00Z"),
  codesOverLimitFreeze: true,
  pricingUrl: "https://qrdx.dev/pricing?interval=month&from=pro_preview_email",
  unsubscribeUrl: "https://qrdx.dev/api/email/unsubscribe?token=preview.token",
  recipient: "sam@example.com",
} satisfies Omit<ProPreviewEndingEmailProps, "intl">;
