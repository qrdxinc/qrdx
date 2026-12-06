// The upgrade dialog's headline features (components/get-pro-dialog.tsx, a
// client component that can't read lib/plans): which lines it shows and the
// numbers they quote. The words are nav.getProDialog.highlights.* in
// messages/en.json, translated with the rest of the app. Client-safe, so the
// catalog stays out of its bundle.
import { AI_ART_PER_MONTH, CUSTOM_DOMAINS } from "@/lib/plan-allowances";
import { SHORT_LINK_BASE } from "@/lib/short-links";

/**
 * Pro's lines, print first: what a code on a flyer, menu or sign gets
 * (Home's "Your code is live" card says the same), then AI art, then what
 * Free caps. tests/billing/upgrade-highlights.test.tsx holds each one to
 * PLAN_LIMITS.pro.
 */
export type ProHighlight =
  | { key: "customDomain"; customDomains: number }
  | { key: "customSlug"; example: string }
  | { key: "scanEmails" }
  | { key: "linkControls" }
  | { key: "aiArt"; aiArt: number }
  | { key: "unlimited" };

export type BusinessHighlight =
  | { key: "everythingInPro" }
  | { key: "whiteLabel" }
  | { key: "noFooter" }
  | { key: "domainsAndMembers"; customDomains: number }
  | { key: "members" }
  | { key: "conversionsAndWebhooks" }
  | { key: "webhooks" };

export interface UpgradeHighlights {
  pro: ProHighlight[];
  business: BusinessHighlight[];
}

/**
 * The pricing page lists every limit; this is the short version. Lines a
 * deployment can't offer are left out: custom domains only where they can
 * be added, scan emails only where email is sent, AI art only where it's
 * set up, white-label and conversion tracking only where the server has
 * the QRdx licence (packages/availability/rules.ts).
 */
export function buildUpgradeHighlights(
  options: {
    customDomains?: boolean;
    email?: boolean;
    aiArt?: boolean;
    whiteLabel?: boolean;
    conversions?: boolean;
  } = {},
): UpgradeHighlights {
  const domains = options.customDomains !== false;
  const pro: ProHighlight[] = [];
  if (domains && CUSTOM_DOMAINS.pro > CUSTOM_DOMAINS.free) {
    pro.push({ key: "customDomain", customDomains: CUSTOM_DOMAINS.pro });
  }
  // On this deployment's short link: qrdx.dev/q/spring-menu, shown under
  // the line.
  pro.push({
    key: "customSlug",
    example: `${new URL(SHORT_LINK_BASE).host}/q/spring-menu`,
  });
  if (options.email !== false) pro.push({ key: "scanEmails" });
  pro.push({ key: "linkControls" });
  if (options.aiArt !== false) {
    pro.push({ key: "aiArt", aiArt: AI_ART_PER_MONTH.pro });
  }
  pro.push({ key: "unlimited" });
  return {
    pro,
    business: [
      { key: "everythingInPro" },
      // White-label pages carry no QRdx branding, the footer included;
      // without the licence Business still drops the footer (lib/plans.ts).
      { key: options.whiteLabel === false ? "noFooter" : "whiteLabel" },
      domains
        ? { key: "domainsAndMembers", customDomains: CUSTOM_DOMAINS.business }
        : { key: "members" },
      {
        key:
          options.conversions === false ? "webhooks" : "conversionsAndWebhooks",
      },
    ],
  };
}
