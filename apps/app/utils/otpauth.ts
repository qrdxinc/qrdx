// 2FA authenticator keys in the Key URI format authenticator apps scan:
//
//   otpauth://totp/<issuer>:<account>?secret=<base32>&issuer=<issuer>
//     [&algorithm=SHA1|SHA256|SHA512][&digits=6|8][&period=30]
//   otpauth://hotp/<issuer>:<account>?secret=…&counter=<n>
//
// The secret is Base32 (RFC 4648) without "=" padding. Neither the issuer
// nor the account may hold a colon. Defaults (SHA1, 6 digits, 30 seconds)
// are left out, since some apps read nothing else.
//
// The secret is a credential: codes of this type stay in the browser
// (lib/secret-payloads.ts).

import type { TotpContent } from "@/types/qr-content";

export interface OtpIssue {
  field?: string;
  message: string;
}

const issue = (field: string, message: string): OtpIssue => ({
  field,
  message,
});

export const OTP_ALGORITHMS = ["SHA1", "SHA256", "SHA512"] as const;
export const OTP_DIGITS = ["6", "8"] as const;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4226 asks for at least 128 bits; 80-bit keys (16 characters) are common. */
export const OTP_SECRET_MIN_LENGTH = 16;

/** "jbsw y3dp ehpk 3pxp==" → "JBSWY3DPEHPK3PXP". */
export function normalizeOtpSecret(raw: string): string {
  return raw.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
}

/** Base32 without padding: only A-Z, 2-7, and a length that ends on a byte. */
export function isBase32Secret(secret: string): boolean {
  return (
    /^[A-Z2-7]+$/.test(secret) && [0, 2, 4, 5, 7].includes(secret.length % 8)
  );
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

/** A new 160-bit secret from the browser's random source (RFC 4226 §4). */
export function generateOtpSecret(): string {
  const bytes = new Uint8Array(20);
  globalThis.crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

const isHotp = (content: Partial<TotpContent>) => content.otpType === "hotp";

export function totpIssue(content: Partial<TotpContent>): OtpIssue | null {
  const issuer = content.issuer?.trim() ?? "";
  const account = content.account?.trim() ?? "";
  if (issuer.includes(":")) {
    return issue("issuer", "The service name can't contain a colon");
  }
  if (!account) return issue("account", "Account name is required");
  if (account.includes(":")) {
    return issue("account", "The account name can't contain a colon");
  }
  const secret = normalizeOtpSecret(content.secret ?? "");
  if (!secret) return issue("secret", "Secret key is required");
  if (!isBase32Secret(secret)) {
    return issue(
      "secret",
      "Secret keys are Base32: letters A to Z and digits 2 to 7",
    );
  }
  if (secret.length < OTP_SECRET_MIN_LENGTH) {
    return issue(
      "secret",
      `Secret keys are at least ${OTP_SECRET_MIN_LENGTH} characters`,
    );
  }
  const algorithm = content.algorithm?.trim() || "SHA1";
  if (!(OTP_ALGORITHMS as readonly string[]).includes(algorithm)) {
    return issue("algorithm", "Pick SHA1, SHA256 or SHA512");
  }
  const digits = content.digits?.trim() || "6";
  if (!(OTP_DIGITS as readonly string[]).includes(digits)) {
    return issue("digits", "Codes have 6 or 8 digits");
  }
  if (isHotp(content)) {
    if (!/^\d{1,19}$/.test(content.counter?.trim() ?? "")) {
      return issue("counter", "Enter the starting counter, a whole number");
    }
  } else {
    const period = content.period?.trim() || "30";
    if (!/^[1-9]\d{0,4}$/.test(period)) {
      return issue("period", "Enter the seconds each code lasts, like 30");
    }
  }
  return null;
}

/** "@" stays as written in the label, as the format's own examples show. */
const labelPart = (text: string) =>
  encodeURIComponent(text).replace(/%40/g, "@");

/** The otpauth:// URI; "" while the content has a problem. */
export function encodeTotp(content: TotpContent): string {
  if (totpIssue(content)) return "";
  const issuer = content.issuer?.trim() ?? "";
  const account = content.account.trim();
  const label = issuer
    ? `${labelPart(issuer)}:${labelPart(account)}`
    : labelPart(account);
  const params = [`secret=${normalizeOtpSecret(content.secret)}`];
  if (issuer) params.push(`issuer=${encodeURIComponent(issuer)}`);
  const algorithm = content.algorithm?.trim() || "SHA1";
  if (algorithm !== "SHA1") params.push(`algorithm=${algorithm}`);
  const digits = content.digits?.trim() || "6";
  if (digits !== "6") params.push(`digits=${digits}`);
  if (isHotp(content)) {
    params.push(`counter=${content.counter?.trim()}`);
  } else {
    const period = content.period?.trim() || "30";
    if (period !== "30") params.push(`period=${period}`);
  }
  return `otpauth://${isHotp(content) ? "hotp" : "totp"}/${label}?${params.join("&")}`;
}

/** The fields of an otpauth:// URI; null when it isn't one. */
export function parseOtpauth(raw: string): TotpContent | null {
  const match = /^otpauth:\/\/(totp|hotp)\/([^?]*)\?(.*)$/i.exec(raw.trim());
  if (!match) return null;
  const [, kind = "", path = "", query = ""] = match;
  const params = new URLSearchParams(query);
  let label: string;
  try {
    label = decodeURIComponent(path);
  } catch {
    return null;
  }
  const colon = label.indexOf(":");
  const labelIssuer = colon >= 0 ? label.slice(0, colon).trim() : "";
  const account = (colon >= 0 ? label.slice(colon + 1) : label).trim();
  const secret = params.get("secret");
  if (!secret) return null;
  const content: TotpContent = {
    type: "totp",
    account,
    secret: normalizeOtpSecret(secret),
    otpType: kind.toLowerCase(),
  };
  const issuer = params.get("issuer") ?? labelIssuer;
  if (issuer) content.issuer = issuer;
  for (const key of ["algorithm", "digits", "period", "counter"] as const) {
    const value = params.get(key);
    if (value) content[key] = key === "algorithm" ? value.toUpperCase() : value;
  }
  return content;
}
