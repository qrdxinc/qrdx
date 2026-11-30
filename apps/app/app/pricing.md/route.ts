import type { PricingOptions } from "@/components/sections/pricing/plan-content";
import { pricingFaqs } from "@/components/sections/pricing/pricing-faqs";
import { pricingMarkdown } from "@/lib/agents/pricing-markdown";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { baseUrl } from "@/lib/metadata";
import { PLAN_LIMITS } from "@/lib/plans";

// /pricing as Markdown for agents, from the data the page renders. Requests
// for /pricing that ask for text/markdown are rewritten here (next.config.ts).
export const revalidate = false;

/** What this deployment offers, as the pricing page reads it. */
function pricingOptions(): PricingOptions {
  return {
    aiArt: isFeatureAvailable("aiArt"),
    aiThemes: isFeatureAvailable("aiThemes"),
    customDomains: isFeatureAvailable("customDomains"),
    fileStorage: isFeatureAvailable("fileStorage"),
    emailAlerts: isFeatureAvailable("email"),
    freeFirstScan: isFeatureAvailable("teamNotes"),
    sso: isFeatureAvailable("sso"),
    auditLog: isFeatureAvailable("auditLog"),
    clientPortal: isFeatureAvailable("clientPortal"),
    whiteLabel: isFeatureAvailable("whiteLabel"),
    conversions: isFeatureAvailable("conversions"),
    invoiceRequests: isFeatureAvailable("invoiceRequests"),
  };
}

export function GET() {
  return new Response(
    pricingMarkdown({
      origin: baseUrl,
      limits: PLAN_LIMITS,
      offered: pricingOptions(),
      faqs: pricingFaqs(undefined, {
        nonprofit: isFeatureAvailable("nonprofitDiscounts"),
      }),
    }),
    { headers: { "Content-Type": "text/markdown; charset=utf-8" } },
  );
}
