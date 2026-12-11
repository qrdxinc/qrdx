// A passkey after the email: the pure parts, shared by the endpoint
// (./passkey-for-email.ts), the sign-in panel and tests. No imports.
//
// Sign-in asks for an address first, like most apps. When that address's
// account has a passkey that works here, the panel asks for it (only that
// account's passkeys, user verification required); a passkey sign-in counts
// as both steps. Otherwise the email code goes out as before, then the
// second step when two-step verification is on.

/** POST { email }: that account's passkey options, or none. */
export const PASSKEY_FOR_EMAIL_PATH = "/sign-in/passkey-options";

/** What PASSKEY_FOR_EMAIL_PATH answers. */
export type PasskeyForEmail =
  | {
      /** No account, no passkey, or passkeys don't work here: the same answer. */
      passkey: false;
    }
  | {
      passkey: true;
      /** WebAuthn request options for that account's passkeys only. */
      options: Record<string, unknown>;
    };

/**
 * The passkey answered a request made for one address but belongs to
 * another account (only a hand-made request can get here: the browser
 * offers only that account's passkeys).
 */
export const PASSKEY_NOT_FOR_THIS_ACCOUNT = {
  code: "PASSKEY_NOT_FOR_THIS_ACCOUNT",
  message: "That passkey is for another account.",
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** RFC 5321's limit on a whole address. */
const EMAIL_MAX_LENGTH = 254;

/** The address as accounts store it (trimmed, lower case), or null. */
export function lookupEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return null;
  }
  return email;
}
