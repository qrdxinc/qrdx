import { type Crumb, JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/sections/breadcrumbs";
import { breadcrumbSchema } from "@/components/sections/tools/json-ld";
import { PAGE_TITLE } from "@/components/sections/type-scale";

interface ContentHeroProps {
  /** Full trail including the current page (last item, not linked). */
  crumbs: Crumb[];
  title: string;
  intro?: string;
  /**
   * A ruled row that closes the hero under a full-width rule: the page's
   * one animation (the blog's printed things, the changelog's versions).
   */
  below?: ReactNode;
}

/**
 * The hero of the blog and the changelog: the trail, the title and one
 * line, centred (the one block a page centres), a finder under the header
 * and above the row that closes it (frame.ts), with the trail's structured
 * data.
 */
export function ContentHero({ crumbs, title, intro, below }: ContentHeroProps) {
  return (
    <section className="relative w-full">
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-10 pt-8 pb-8 text-center md:pt-14 md:pb-14">
        <Breadcrumbs items={crumbs} />
        <h1 className={cn(PAGE_TITLE, "text-secondary-foreground")}>{title}</h1>
        {intro && (
          <p className="max-w-[60ch] text-pretty leading-relaxed text-muted-foreground">
            {intro}
          </p>
        )}
      </div>
      {below && <div className="border-t">{below}</div>}
    </section>
  );
}
