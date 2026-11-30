// Upgrade links to /pricing show only where they lead to plans this
// deployment sells: billing is set up and /pricing is its own page (the
// marketing site's, with SITE_ORIGIN set). A self-hosted copy has neither
// by default, and its /pricing redirects to qrdx.dev, whose plans aren't
// sold there (useAvailability().showsPricing; lib/checkout-availability.ts
// isPricingLinked on the server).

import { createRequire } from "node:module";
import { ALL_AVAILABLE, type PublicAvailability } from "@repo/availability";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AvailabilityProvider,
  useAvailability,
} from "@/components/availability-provider";
import { CTASection } from "@/components/sections/cta-section";
import en from "@/messages/en.json";

// jsdom is installed for the browser-environment suites but ships no types;
// this suite runs in node and only needs its parser.
const { JSDOM } = createRequire(import.meta.url)("jsdom") as {
  JSDOM: new (html: string) => { window: { document: Document } };
};

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => "/mcp",
}));

function ShowsPricing() {
  return <>{String(useAvailability().showsPricing)}</>;
}

const showsPricing = (value: PublicAvailability, sitePages?: boolean) =>
  renderToStaticMarkup(
    <AvailabilityProvider sitePages={sitePages} value={value}>
      <ShowsPricing />
    </AvailabilityProvider>,
  );

const NO_BILLING: PublicAvailability = {
  ...ALL_AVAILABLE,
  unavailable: ["billing"],
};

describe("showsPricing", () => {
  it("is on where plans are sold and /pricing is here (qrdx.dev)", () => {
    expect(showsPricing(ALL_AVAILABLE, true)).toBe("true");
    // Without a provider, everything is offered.
    expect(renderToStaticMarkup(<ShowsPricing />)).toBe("true");
  });

  it("is off without billing", () => {
    expect(showsPricing(NO_BILLING, true)).toBe("false");
    expect(showsPricing(NO_BILLING, false)).toBe("false");
  });

  it("is off without the marketing site, even with billing: /pricing is qrdx.dev's there", () => {
    expect(showsPricing(ALL_AVAILABLE, false)).toBe("false");
  });
});

describe("the closing row's See pricing (/mcp, /scan and the other kept pages)", () => {
  const links = (value?: PublicAvailability, sitePages?: boolean) => {
    const row = <CTASection />;
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {value ? (
          <AvailabilityProvider sitePages={sitePages} value={value}>
            {row}
          </AvailabilityProvider>
        ) : (
          row
        )}
      </NextIntlClientProvider>,
    );
    return [...new JSDOM(html).window.document.querySelectorAll("a[href]")].map(
      (anchor) => anchor.getAttribute("href") ?? "",
    );
  };

  it("links /pricing on qrdx.dev, as before", () => {
    expect(links()).toContain("/pricing");
    expect(links(ALL_AVAILABLE, true)).toEqual(links());
  });

  it("leaves it out without billing or without the site, and keeps the editor", () => {
    for (const [value, sitePages] of [
      [NO_BILLING, true],
      [ALL_AVAILABLE, false],
    ] as const) {
      const hrefs = links(value, sitePages);
      expect(hrefs).not.toContain("/pricing");
      expect(hrefs.some((href) => href.startsWith("/playground"))).toBe(true);
    }
  });
});
