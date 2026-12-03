import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import type { ReactNode } from "react";
import {
  SeasonalLayer,
  SeasonCharacters,
} from "@/components/seasonal/seasonal-layer";
import { CTASection } from "@/components/sections/cta-section";
import { FooterSection } from "@/components/sections/footer-section";
import { Navbar } from "@/components/sections/navbar";
import { organizationSchema } from "@/lib/seo-schema";

/**
 * The frame every marketing page sits in: the header, the page, the closing
 * row and the footer, between two ruled edges, with a rail six spacing units
 * inside each edge (frame.ts: RAIL) that runs the whole page. A page stacks
 * its sections with a rule between them; each section opens with the quiet
 * band and the numbered strip (section-strip.tsx), which put an alignment
 * mark and finder eyes where those rules cross the rails. It starts the
 * count the strips number themselves with. Both (home) layouts use it:
 * app/[lang]/(home) for the pages under [lang] (/ai, /mcp and /scan
 * translated, the rest English only, packages/i18n/localized-paths.json),
 * app/(app)/(home) for the other public pages, in English.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-7xl border-x [counter-reset:qsec]">
      <JsonLd data={organizationSchema} />
      <div className="absolute top-0 inset-s-6 z-10 block h-full w-px border-s border-border" />
      <div className="absolute top-0 inset-e-6 z-10 block h-full w-px border-e border-border" />
      <SeasonalLayer />
      <Navbar />
      {children}
      <CTASection />
      <FooterSection />
      {/* Last: the characters are buttons, after the page in tab order. */}
      <SeasonCharacters />
    </div>
  );
}
