import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SectionStrip } from "@/components/sections/section-strip";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { ITEM_TITLE } from "@/components/sections/type-scale";
import { CUSTOMERS_PATH, customerStoryHref } from "@/lib/customers";
import { baseUrl, createMetadata } from "@/lib/metadata";
import { getCustomerStories } from "./_lib/stories";

const title = "Customers and case studies";
const description =
  "Case studies from companies that make their QR codes with QRdx, the open-source QR code generator and library.";

export const metadata: Metadata = createMetadata({
  title,
  description,
  path: CUSTOMERS_PATH,
  ownOgImage: true,
});

const url = (path: string): string => new URL(path, baseUrl).toString();

export default async function CustomersPage() {
  const stories = getCustomerStories();
  // English only, like the rest of this section; the line is the one the
  // home page's "Used by" row shows.
  const [t, sections] = await Promise.all([
    getTranslations({ locale: "en", namespace: "home.customers" }),
    getTranslations({ locale: "en", namespace: "sections" }),
  ]);

  return (
    <main className="flex w-full flex-col divide-y divide-border">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          description,
          url: url(CUSTOMERS_PATH),
          mainEntity: {
            "@type": "ItemList",
            itemListElement: stories.map(({ customer, page }, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: page.data.title,
              url: url(customerStoryHref(customer)),
            })),
          },
        }}
      />
      {/* The breadcrumb trail's structured data comes with the hero. */}
      <ToolHero
        pattern="noise"
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Customers", path: CUSTOMERS_PATH },
        ]}
        title="Customers"
        intro={[
          "Companies that make their QR codes with QRdx, and what they built.",
        ]}
      />

      <section
        aria-label={sections("caseStudies")}
        className="flex w-full flex-col"
      >
        <SectionStrip label={sections("caseStudies")} />
        {/* One ruled list of stories, rail to rail. */}
        <ul className="mx-6 [&>li+li]:border-t">
          {stories.map(({ customer }) => {
            const Logo = customer.logo;
            return (
              <li key={customer.id}>
                <Link
                  href={customerStoryHref(customer)}
                  className="group flex w-full flex-col transition-colors duration-200 hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
                >
                  <div className="flex h-40 items-center justify-center border-b border-border md:h-full md:min-h-48 md:border-r md:border-b-0">
                    <Logo
                      aria-hidden
                      className="h-10 w-auto text-foreground/80 transition-colors group-hover:text-foreground motion-reduce:transition-none md:h-12"
                    />
                  </div>
                  <div className="flex flex-col justify-center gap-2 px-4 py-8 md:px-10">
                    <h2 className={cn("text-lg md:text-2xl", ITEM_TITLE)}>
                      {customer.name}
                    </h2>
                    <p className="text-balance text-sm text-muted-foreground md:text-base">
                      {t(`lines.${customer.id}`)}
                    </p>
                    <span className="mt-4 text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors group-hover:decoration-foreground motion-reduce:transition-none">
                      {t("readStory")}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
