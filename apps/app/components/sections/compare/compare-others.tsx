import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { CompareCard } from "@/components/sections/compare/compare-card";
import { SectionHeader } from "@/components/sections/section-header";
import { ruledGridClass } from "@/components/sections/tools/cards";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { pickCompareSiblings } from "@/lib/compare-siblings";
import { compareSource } from "@/lib/content-source";

/** Six cells fill two rows of three (or three of two) with no orphans. */
const SHOWN = 6;

interface CompareOthersProps {
  currentSlug: string;
}

export function CompareOthers({ currentSlug }: CompareOthersProps) {
  const pages = compareSource.getPages();
  // A rotation, so every comparison gets about as many sibling links.
  const others = pickCompareSiblings(
    pages.map((page) => ({
      page,
      slug: page.slugs[0] ?? "",
      name: page.data.competitor,
      category: page.data.category,
    })),
    currentSlug,
    SHOWN,
  ).map(({ page }) => page);

  if (others.length === 0) return null;

  return (
    <section aria-labelledby="compare-others" className="flex w-full flex-col">
      <SectionHeader
        eyebrow="More"
        pattern="rain"
        align="start"
        action={
          <a
            className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
            href="/compare"
          >
            All {pages.length} comparisons
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform group-hover:translate-x-0.5"
            />
          </a>
        }
      >
        <h2 className={SECTION_TITLE} id="compare-others">
          More comparisons
        </h2>
        <p className={SECTION_LEDE}>
          How QRdx stacks up against other QR code generators and React QR code
          libraries.
        </p>
      </SectionHeader>
      <ul className={cn("mx-6", ruledGridClass(others.length))}>
        {others.map((page) => {
          const slug = page.slugs[0] ?? "";
          const { competitor, tagline, competitorPlan } = page.data;
          return (
            <li key={slug} className="min-w-0">
              <CompareCard
                competitor={competitor}
                competitorPlan={competitorPlan}
                slug={slug}
                tagline={tagline}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
