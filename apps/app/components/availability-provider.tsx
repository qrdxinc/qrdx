"use client";

import {
  ALL_AVAILABLE,
  type FeatureId,
  isPathShown,
  type PublicAvailability,
} from "@repo/availability";
import { CANONICAL_ORIGIN } from "@repo/config";
import { isSiteOnlyPagePath } from "@repo/next-config/site-zone";
import { createContext, type ReactNode, useContext, useMemo } from "react";

// What this deployment offers, for client components: the root layout reads
// it on the server (lib/integration-availability.ts, getPublicAvailability)
// and passes ids, paths and slugs only. Without a provider, everything is
// offered.

const AvailabilityContext = createContext<PublicAvailability>(ALL_AVAILABLE);

// Whether this deployment serves the marketing site's pages: SITE_ORIGIN is
// set (qrdx.dev), so the site, or this app while a group is off, answers
// them. Without the site (a self-hosted copy), the pages it sends to qrdx.dev
// (@repo/next-config/site-zone isSiteOnlyPagePath) are no page of its own,
// so its menus leave their links out (owner decision, 30 Nov 2026).
const SitePagesContext = createContext(true);

export function AvailabilityProvider({
  value,
  sitePages = true,
  children,
}: {
  value: PublicAvailability;
  /** False without the marketing site (SITE_ORIGIN unset). */
  sitePages?: boolean;
  children: ReactNode;
}) {
  return (
    <AvailabilityContext.Provider value={value}>
      <SitePagesContext.Provider value={sitePages}>
        {children}
      </SitePagesContext.Provider>
    </AvailabilityContext.Provider>
  );
}

export interface Availability {
  /** The feature can work here. */
  has: (feature: FeatureId) => boolean;
  /**
   * False for a link to a page that only offers an unavailable feature, or,
   * without the marketing site, to one of its pages (qrdx.dev's own links
   * to them too, like the press kit's).
   */
  showsPath: (href: string) => boolean;
  /** False for an integration hidden here (production and preview). */
  showsIntegration: (slug: string) => boolean;
  /**
   * Whether upgrade links to /pricing belong here: plans are sold (the
   * "billing" feature) and /pricing is this deployment's page, not
   * qrdx.dev's (showsPath). The server's lib/checkout-availability.ts
   * isPricingLinked says the same.
   */
  showsPricing: boolean;
}

/** The plans page upgrade links lead to (lib/checkout-surface.ts pricingHref). */
const PRICING_PATH = "/pricing";

/** A link to a page on qrdx.dev as its path there; any other href as it is. */
const onQrdx = (href: string) =>
  href.startsWith(`${CANONICAL_ORIGIN}/`)
    ? href.slice(CANONICAL_ORIGIN.length)
    : href;

export function useAvailability(): Availability {
  const value = useContext(AvailabilityContext);
  const sitePages = useContext(SitePagesContext);
  return useMemo((): Availability => {
    const showsPath = (href: string) =>
      isPathShown(value.hiddenPaths, href) &&
      (sitePages || !isSiteOnlyPagePath(onQrdx(href)));
    return {
      has: (feature) => !value.unavailable.includes(feature),
      showsPath,
      showsIntegration: (slug) => !value.hiddenIntegrations.includes(slug),
      showsPricing:
        !value.unavailable.includes("billing") && showsPath(PRICING_PATH),
    };
  }, [value, sitePages]);
}
