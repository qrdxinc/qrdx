"use client";

import type { ReactNode } from "react";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink } from "@/components/i18n/locale-link";

/**
 * The closing row's link to the plans (cta-section.tsx), the kit's white
 * button: only where they're sold and /pricing is this deployment's page,
 * not qrdx.dev's (a self-hosted copy without billing or the marketing site
 * has neither).
 */
export function CtaPricingLink({ children }: { children: ReactNode }) {
  const { showsPricing } = useAvailability();
  if (!showsPricing) return null;
  return (
    <LocaleLink className="hc-b sec" href="/pricing">
      {children}
    </LocaleLink>
  );
}
