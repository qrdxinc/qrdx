/**
 * What comes after the email on the sign-in panel: pure and client-safe;
 * email-code-sign-in.tsx and passkey-after-email.tsx render it,
 * tests/auth/after-email.test.ts checks it. Like most apps, the address
 * comes first and the way in follows from it:
 * - the company's single sign-on, when its domain signs in with it (asked
 *   first, as before: ee/sso/sign-in-offer.ts);
 * - the account's passkey, when it has one that works here (only that
 *   account's passkeys; it counts as both steps);
 * - else an email code, then the second step when two-step verification is
 *   on (two-factor-challenge.tsx).
 */
import type { PasskeyStepResult } from "@repo/auth/passkey-client";
import { PASSKEY_NOT_FOR_THIS_ACCOUNT } from "@repo/auth/passkey-for-email-rules";
import type { Translator } from "@/lib/i18n/translator";
import { PROMPT_REFUSED_MS, type SecondStepTranslator } from "./second-step";

export type StepAfterEmail = "sso" | "passkey" | "code" | "none";

/**
 * The step after the email. `sso`: the address's domain signs in with SSO;
 * `passkey`: its account has a passkey that works here; `emailCodes`: this
 * site can email a code. "none": no passkey, and no codes here either.
 */
export function stepAfterEmail({
  sso,
  passkey,
  emailCodes,
}: {
  sso: boolean;
  passkey: boolean;
  emailCodes: boolean;
}): StepAfterEmail {
  if (sso) return "sso";
  if (passkey) return "passkey";
  return emailCodes ? "code" : "none";
}

/** "Last used" on the email step: a passkey starts there now too. */
export function emailStepLastUsed(method: string | null): boolean {
  return method === "email-otp" || method === "passkey";
}

export type PasskeySignInTranslator = Translator<"auth.passkeySignIn.errors">;

/**
 * The line under the passkey button after a failed try, or null for none:
 * a prompt the browser refused to open on its own (Safari wants a click; the
 * button is already there), or one the person closed straight after it
 * opened by itself. The person can always try again or try another way.
 */
export function passkeySignInMessage(
  result: Extract<PasskeyStepResult, { ok: false }>,
  { automatic }: { automatic: boolean },
  tErrors: PasskeySignInTranslator,
  tStep: SecondStepTranslator,
): string | null {
  if (result.kind === "aborted") return null;
  if (result.kind === "prompt") {
    if (automatic && result.promptMs < PROMPT_REFUSED_MS) return null;
    return tStep("passkey.closed");
  }
  if (result.kind === "browser") return tErrors("failed");
  if (result.status === 429) return tErrors("rateLimited");
  switch (result.code) {
    case "PASSKEY_USER_VERIFICATION_REQUIRED":
      return tErrors("userVerification");
    // The passkey was removed meanwhile.
    case "PASSKEY_NOT_FOUND":
    case "PASSKEY_STEP_UNAVAILABLE":
      return tErrors("notFound");
    // The request expired (5 minutes) or was used; the next try asks again.
    case "CHALLENGE_NOT_FOUND":
      return tStep("passkey.expiredRequest");
    case "BANNED_USER":
      return tErrors("banned");
    case "sso_required":
      return tErrors("ssoRequired");
    case PASSKEY_NOT_FOR_THIS_ACCOUNT.code:
    case "AUTHENTICATION_FAILED":
      return tErrors("failed");
  }
  return result.code ? tErrors("failed") : tErrors("connection");
}
