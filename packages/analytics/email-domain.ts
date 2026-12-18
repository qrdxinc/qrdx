/**
 * Coarse B2B email-domain classification for PostHog person properties.
 * Only the domain part after "@" is kept — the local part (person's name or
 * address) is never stored or transmitted.
 */

export const CONSUMER_EMAIL_DOMAINS = new Set<string>([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.co.in",
  "yahoo.fr",
  "yahoo.de",
  "yahoo.co.jp",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.uk",
  "hotmail.fr",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "aol.com",
  "zoho.com",
  "fastmail.com",
  "hey.com",
  "gmx.com",
  "gmx.de",
  "web.de",
  "mail.com",
  "tutanota.com",
  "tuta.io",
  "yandex.com",
  "yandex.ru",
  "mail.ru",
  "qq.com",
  "163.com",
  "126.com",
  "naver.com",
  "rediffmail.com",
  "duck.com",
]);

const DOMAIN_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export interface EmailDomainClassification {
  email_domain: string;
  is_work_email: boolean;
}

/**
 * Extracts a validated, lowercased domain from an email address and classifies
 * whether it belongs to a work/company domain rather than a consumer provider.
 * Returns null for missing or malformed input.
 */
export function classifyEmailDomain(
  email: string | null | undefined
): EmailDomainClassification | null {
  if (typeof email !== "string") return null;
  const trimmed = email.trim();
  const at = trimmed.lastIndexOf("@");
  if (at <= 0 || at === trimmed.length - 1) return null;
  const domain = trimmed.slice(at + 1).toLowerCase();
  if (domain.length > 64 || !DOMAIN_PATTERN.test(domain)) return null;
  return {
    email_domain: domain,
    is_work_email: !CONSUMER_EMAIL_DOMAINS.has(domain),
  };
}
