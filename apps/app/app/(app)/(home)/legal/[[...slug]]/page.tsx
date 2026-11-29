import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SectionStrip } from "@/components/sections/section-strip";
import { FRAME_LABEL, PAGE_TITLE } from "@/components/sections/type-scale";
import { getLegalPageImage, legalSource } from "@/lib/content-source";
import { isPathAvailable } from "@/lib/feature-availability";
import { createMetadata } from "@/lib/metadata";
import { seoOverride } from "@/lib/seo-overrides";
import { buildTimeParams } from "@/lib/static-params";
import { getMDXComponents } from "@/mdx-components";

export default async function LegalPage(
  props: PageProps<"/legal/[[...slug]]">,
) {
  const params = await props.params;
  const page = legalSource.getPage(params.slug);

  // A page about a feature this server doesn't run (the affiliate terms
  // where the program is off: packages/availability/rules.ts).
  if (!(page && isPathAvailable(page.url))) {
    notFound();
  }

  // The day the page last changed in substance, from its frontmatter.
  const { body: Mdx, lastUpdated } = page.data;
  // The page tree keeps the order from content/legal/meta.json.
  const pages = legalSource.pageTree.children.flatMap((node) =>
    node.type === "page" && isPathAvailable(node.url) ? [node] : [],
  );

  const t = await getTranslations({
    locale: "en",
    namespace: "contentPages.legal",
  });

  return (
    <main className="flex w-full flex-col">
      <SectionStrip band={false} label={t("label")} />
      {/* The legal pages and the one open, rail to rail, one hairline between. */}
      <div className="mx-6 grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Sibling legal pages, so a reader is never at a dead end. */}
        <nav
          aria-label={t("label")}
          className="border-b lg:sticky lg:top-[56px] lg:self-start lg:border-b-0"
        >
          <ul className="flex overflow-x-auto lg:flex-col lg:overflow-visible">
            {pages.map((item) => {
              const active = item.url === page.url;
              return (
                <li className="shrink-0 lg:border-b" key={item.url}>
                  <Link
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block whitespace-nowrap px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none focus-visible:ring-inset lg:whitespace-normal",
                      active && "bg-foreground/5 font-medium text-foreground",
                    )}
                    href={item.url}
                  >
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <article className="min-w-0 lg:border-l">
          <header className="flex flex-col gap-4 border-b px-4 pt-8 pb-8 md:px-8 md:pt-14">
            <h1 className={cn(PAGE_TITLE, "text-secondary-foreground")}>
              {page.data.title}
            </h1>
            <p className={cn(FRAME_LABEL, "text-muted-foreground")}>
              {t("lastUpdated")}{" "}
              <time dateTime={lastUpdated}>
                {new Date(`${lastUpdated}T00:00:00Z`).toLocaleDateString(
                  "en-US",
                  {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC",
                  },
                )}
              </time>
            </p>
          </header>

          <div className="prose prose-neutral dark:prose-invert max-w-3xl px-4 py-10 md:px-8 md:py-14">
            <Mdx components={getMDXComponents()} />
          </div>
        </article>
      </div>
    </main>
  );
}

// Unknown pages render notFound() above (lib/static-params.ts).
export function generateStaticParams() {
  return buildTimeParams(() => legalSource.generateParams());
}

export async function generateMetadata(
  props: PageProps<"/legal/[[...slug]]">,
): Promise<Metadata> {
  const params = await props.params;
  const page = legalSource.getPage(params.slug);

  // A page about a feature this server doesn't run (the affiliate terms
  // where the program is off: packages/availability/rules.ts).
  if (!(page && isPathAvailable(page.url))) {
    notFound();
  }

  const seo = seoOverride(page.url);

  return createMetadata({
    title: page.data.title,
    description: seo.description ?? page.data.description,
    path: page.url,
    openGraph: { images: getLegalPageImage(page).url },
  });
}
