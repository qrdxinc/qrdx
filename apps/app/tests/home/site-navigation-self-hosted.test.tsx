// The chrome's menus on a deployment without the marketing site
// (SITE_ORIGIN unset: a self-hosted copy) leave out the site's pages (owner
// decision, 30 Nov 2026): those URLs go to qrdx.dev there
// (siteOriginRedirects), so the header's menus, the mobile menu and the
// footer show only what the copy serves itself, and a menu or column left
// empty drops out. The legal pages stay: the copy keeps them. On qrdx.dev
// (SITE_ORIGIN set) every entry stays exactly as it was.

import { createRequire } from "node:module";
import { ALL_AVAILABLE } from "@repo/availability";
import { CANONICAL_ORIGIN } from "@repo/config";
import { isSiteOnlyPagePath } from "@repo/next-config/site-zone";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AvailabilityProvider } from "@/components/availability-provider";
import {
  FOOTER_COLUMNS,
  FOOTER_LEGAL,
  HEADER_MENUS,
  headerLinks,
  isExternalHref,
  MOBILE_ROWS,
} from "@/config/navigation";
import en from "@/messages/en.json";

// jsdom is installed for the browser-environment suites but ships no types;
// this suite runs in node and only needs its parser.
const { JSDOM } = createRequire(import.meta.url)("jsdom") as {
  JSDOM: new (html: string) => { window: { document: Document } };
};

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => "/playground",
}));

type Chrome = "header" | "footer" | "mobile";
let render: (chrome: Chrome, sitePages?: boolean) => string;

beforeAll(async () => {
  const { HeaderNav } = await import("@/components/header-nav");
  const { HeaderMobileNav } = await import("@/components/header-mobile-nav");
  const { FooterSection } = await import(
    "@/components/sections/footer-section"
  );
  const nodes: Record<Chrome, () => ReactNode> = {
    header: () => <HeaderNav />,
    footer: () => <FooterSection />,
    mobile: () => <HeaderMobileNav />,
  };
  render = (chrome, sitePages) => {
    const node = nodes[chrome]();
    return renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          {sitePages === undefined ? (
            node
          ) : (
            <AvailabilityProvider sitePages={sitePages} value={ALL_AVAILABLE}>
              {node}
            </AvailabilityProvider>
          )}
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );
  };
});

const hrefs = (html: string) =>
  [...new JSDOM(html).window.document.querySelectorAll("a[href]")].map(
    (anchor) => anchor.getAttribute("href") ?? "",
  );
const texts = (html: string, selector: string) =>
  [...new JSDOM(html).window.document.querySelectorAll(selector)].map((node) =>
    (node.textContent ?? "").trim(),
  );

/** A link the copy without the site would send to qrdx.dev's marketing pages. */
const marketing = (href: string) =>
  isSiteOnlyPagePath(
    href.startsWith(`${CANONICAL_ORIGIN}/`)
      ? href.slice(CANONICAL_ORIGIN.length)
      : href,
  );

describe("on qrdx.dev (with the site)", () => {
  it.each(["header", "footer", "mobile"] as const)(
    "renders the %s exactly as without the flag",
    (chrome) => {
      expect(render(chrome, true)).toBe(render(chrome));
    },
  );

  it("still links every marketing entry, pricing and the press kit included", () => {
    const header = hrefs(render("header", true));
    const footer = hrefs(render("footer", true));
    expect(header).toContain("/pricing");
    expect(header).toContain("/qr-codes-for/restaurants");
    expect(footer).toContain("/compare");
    expect(footer).toContain(`${CANONICAL_ORIGIN}/press`);
    expect(hrefs(render("mobile", true))).toContain("/enterprise");
  });
});

describe("on a self-hosted copy (without the site)", () => {
  it.each(["header", "footer", "mobile"] as const)(
    "leaves every marketing page out of the %s",
    (chrome) => {
      expect(hrefs(render(chrome, false)).filter(marketing)).toEqual([]);
    },
  );

  it("keeps the app's own pages, the docs and the legal pages", () => {
    const header = hrefs(render("header", false));
    const footer = hrefs(render("footer", false));
    for (const href of ["/playground", "/community", "/mcp", "/docs"]) {
      expect(header, href).toContain(href);
    }
    for (const href of [
      "/playground",
      "/ai",
      "/community",
      "/scan",
      "/docs/self-hosting",
      ...FOOTER_LEGAL.map((link) => link.href),
    ]) {
      expect(footer, href).toContain(href);
    }
  });

  it("leaves out every config entry it doesn't serve, and nothing else", () => {
    const header = new Set(hrefs(render("header", false)));
    for (const { href } of headerLinks()) {
      if (isExternalHref(href) && !href.startsWith(CANONICAL_ORIGIN)) continue;
      expect(header.has(href), href).toBe(!marketing(href));
    }
    const footer = new Set(hrefs(render("footer", false)));
    for (const { href } of [
      ...FOOTER_COLUMNS.flatMap((column) => column.links),
      ...FOOTER_LEGAL,
    ]) {
      expect(footer.has(href), href).toBe(!marketing(href));
    }
  });

  it("drops the header's Pricing link and a menu left with no link", () => {
    const html = render("header", false);
    expect(hrefs(html)).not.toContain("/pricing");
    // Every Solutions link is the site's.
    const solutions = HEADER_MENUS.find((menu) => menu.id === "solutions");
    expect(
      solutions && "columns" in solutions
        ? solutions.columns.flatMap((column) => column.links)
        : [],
    ).not.toEqual([]);
    expect(texts(html, "button")).not.toContain(en.nav.entries.solutions);
    expect(texts(html, "button")).toContain(en.nav.entries.developers);
  });

  it("drops the mobile menu's promoted rows and empty groups", () => {
    const html = render("mobile", false);
    for (const row of MOBILE_ROWS) {
      expect(hrefs(html), row.href).not.toContain(row.href);
    }
    // The groups are closed accordions: their names are the buttons.
    const groups = texts(html, "button");
    expect(groups).not.toContain(en.nav.entries.solutions);
    for (const id of ["product", "developers", "resources"] as const) {
      expect(groups).toContain(en.nav.entries[id]);
    }
  });

  it("drops a footer column left with no link", () => {
    const headings = texts(render("footer", false), "h2");
    expect(headings).not.toContain(en.footer.columns.compare);
    expect(headings).not.toContain(en.footer.columns.solutions);
    expect(headings).not.toContain(en.footer.columns.guides);
    expect(headings).toContain(en.footer.columns.product);
    expect(headings).toContain(en.footer.columns.developers);
  });
});
