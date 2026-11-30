"use client";

import { Button } from "@repo/design-system/components/ui/button";
import type { ReactNode } from "react";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink } from "@/components/i18n/locale-link";

/**
 * The closing row's link to the plans (cta-section.tsx): only where they're
 * sold and /pricing is this deployment's page, not qrdx.dev's (a
 * self-hosted copy without billing or the marketing site has neither).
 */
export function CtaPricingLink({ children }: { children: ReactNode }) {
  const { showsPricing } = useAvailability();
  if (!showsPricing) return null;
  return (
    <Button asChild variant="outline">
      <LocaleLink href="/pricing">{children}</LocaleLink>
    </Button>
  );
}
