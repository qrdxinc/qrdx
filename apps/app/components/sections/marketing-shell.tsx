import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import {
  SeasonalLayer,
  SeasonCharacters,
} from "@/components/seasonal/seasonal-layer";
import { CTASection } from "@/components/sections/cta-section";
import { FooterSection } from "@/components/sections/footer-section";
import { Navbar } from "@/components/sections/navbar";
import { organizationSchema } from "@/lib/seo-schema";
import { PublicMotion } from "./public-motion";

/**
 * The frame every public page sits in, in the clean look the marketing site
 * has (packages/design-system/styles/clean.css, the .qx-clean scope, with the
 * four faces' variables): the header, the page, the closing row and the
 * footer. The header, the closing row and the footer are rows as wide as the
 * window with the page's 1312 px column inside: hairline sides that run the
 * whole page, a small outlined square where a row's line crosses a side. A
 * page is built from the kit's rows (each section a full-width .hc-row with
 * its .hc-in column), the community's too (styles/clean-community.css). The
 * window clips what runs past its sides. The pages are light only
 * (lib/clean-pages.ts).
 *
 * The season's bar and characters (components/seasonal: Halloween, winter's
 * snow, Christmas, New Year) keep their places: the bar above the header, the
 * characters last so their buttons come after the page in tab order. Dormant
 * outside the windows. Both (home) layouts use it: app/[lang]/(home) for the
 * pages under [lang] (/ai, /mcp and /scan translated), app/(app)/(home) for
 * the other public pages, in English. It starts the count numbered strips
 * (section-strip.tsx) number themselves with, for a page that still has one
 * (the community's no longer do).
 */
export function MarketingShell({
  children,
  closing = true,
}: {
  children: ReactNode;
  /** The closing row; the 404 goes without it, as the site's does. */
  closing?: boolean;
}) {
  return (
    <div
      className={cn(
        cleanFonts,
        "qx-clean qx-public relative flex w-full flex-1 flex-col overflow-x-clip [counter-reset:qsec]",
      )}
    >
      <JsonLd data={organizationSchema} />
      <SeasonalLayer />
      <Navbar />
      <div className="qx-page flex flex-1 flex-col">{children}</div>
      {closing && <CTASection />}
      <FooterSection />
      {/* Last: the characters are buttons, after the page in tab order. */}
      <SeasonCharacters />
      <PublicMotion />
    </div>
  );
}
