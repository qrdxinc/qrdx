import { SearchNormal1 } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { HelpSearchTrigger } from "@/components/docs/help-search-trigger";
import { Card, Cards } from "@/components/mdx/card";
import { sidebarSections } from "@/lib/docs-sidebar";

/**
 * Docs 404, shown inside the docs layout so the header, sidebar and search
 * stay: the title and one line, search first, then the sections as ruled
 * cards (the page's own type: styles/clean-docs.css .dx-nf).
 */
export async function DocsNotFound() {
  const [t, ts] = await Promise.all([
    getTranslations("docs.notFound"),
    getTranslations("docs.shell.notFound"),
  ]);
  const sections = sidebarSections();
  return (
    // [grid-area:main] places it in the docs layout grid, like DocsPage does.
    <div className="dx-nf mx-auto flex w-full flex-1 flex-col [grid-area:main]">
      <div className="flex flex-col">
        <p className="dx-eye">
          <span aria-hidden className="hc-sq" />
          404
        </p>
        <h1>{t("title")}</h1>
        <p className="dx-nf-lede">{t("body")}</p>
        <HelpSearchTrigger className="dx-bigsearch">
          <SearchNormal1 aria-hidden className="hc-ix" />
          <span className="flex-1">{ts("search")}</span>
          <kbd className="dx-kbd dx-md">⌘K</kbd>
        </HelpSearchTrigger>
      </div>
      <section
        aria-labelledby="not-found-sections"
        className="flex flex-col gap-3"
      >
        <h2 className="dx-label" id="not-found-sections">
          {ts("sections")}
        </h2>
        <Cards className="my-0">
          {sections.map((section) => (
            <Card
              arrow
              description={section.description}
              href={section.url}
              icon={section.icon}
              key={section.url}
              title={section.title}
            />
          ))}
        </Cards>
      </section>
    </div>
  );
}
