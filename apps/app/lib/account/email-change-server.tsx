import "server-only";

import {
  EmailChangedEmail,
  emailChangedSubject,
} from "@repo/email/templates/email-change";
import { isDodoConfigured, isPolarConfigured } from "@/lib/billing-provider";
import { isOutboundDeliveryAllowed } from "@/lib/delivery-guard";
import {
  dodoCustomerIdForUser,
  updateDodoCustomerEmail,
} from "@/lib/dodo-customer";
import { sendEmail } from "@/lib/email/send";
import { emailIntlForUser } from "@/lib/i18n/email-locale";
import { polar } from "@/lib/polar";
import { currentRequestDetails } from "@/lib/security/request-details";
import { deliverEmailChangedNotice } from "./email-change";

// No addresses or ids in these logs: outcomes only.
function log(level: "info" | "warn", fields: Record<string, unknown>) {
  console[level](JSON.stringify({ event: "account.email_changed", ...fields }));
}

const statusOf = (error: unknown): number | undefined => {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === "number" ? status : undefined;
};

const isNotFound = (error: unknown) =>
  statusOf(error) === 404 ||
  (error instanceof Error && error.name === "ResourceNotFound");

/**
 * Keeps the Polar customer's email (receipts, the billing portal) in step.
 * Best effort: most users never checked out, so have no Polar customer.
 * Polar errors can echo the request, so only their name and status are kept.
 */
async function updatePolarCustomerEmail(
  userId: string,
  email: string,
): Promise<"updated" | "no-customer" | "not-configured" | "failed"> {
  if (!isPolarConfigured()) return "not-configured";
  try {
    await polar.customers.updateExternal(userId, { email });
    return "updated";
  } catch (error) {
    if (isNotFound(error)) return "no-customer";
    log("warn", {
      step: "polar",
      error: error instanceof Error ? error.name : "unknown",
      status: statusOf(error),
    });
    return "failed";
  }
}

/**
 * Everything after the address changed. Never throws: the change is done,
 * and each step is reported rather than undone. The notice shows the device,
 * place and time of the request that changed it (read here), or "By QRdx
 * support" when support moved the account (their device and place aren't
 * the account's business). It goes out in the account's saved language,
 * else English: never the request's, which may not be the owner's (the
 * reason the notice is sent).
 */
export async function afterEmailChanged({
  userId,
  previousEmail,
  newEmail,
  bySupport = false,
}: {
  userId: string;
  previousEmail: string;
  newEmail: string;
  bySupport?: boolean;
}): Promise<void> {
  const intl = await emailIntlForUser(userId);
  const request = await currentRequestDetails(new Date(), intl);
  const details = bySupport
    ? { ...request, actor: intl.t("security.support") }
    : request;
  const [notice, polarCustomer] = await Promise.all([
    deliverEmailChangedNotice(
      { previousEmail, newEmail },
      {
        nodeEnv: process.env.NODE_ENV,
        deliveryAllowed: isOutboundDeliveryAllowed(),
        log: (line) => console.info(line),
        send: () =>
          sendEmail({
            to: previousEmail,
            subject: emailChangedSubject(intl),
            react: (
              <EmailChangedEmail
                details={details}
                intl={intl}
                newEmail={newEmail}
                recipient={previousEmail}
              />
            ),
            tags: [{ name: "category", value: "email_changed" }],
          }),
      },
    ),
    updatePolarCustomerEmail(userId, newEmail),
  ]);
  if (isDodoConfigured()) {
    // Dodo still has the previous address until this update lands.
    const customerId = await dodoCustomerIdForUser({
      userId,
      email: previousEmail,
    });
    if (customerId) await updateDodoCustomerEmail(customerId, newEmail);
  }
  log(notice === "not-sent" ? "warn" : "info", {
    notice,
    polar: polarCustomer,
  });
}
