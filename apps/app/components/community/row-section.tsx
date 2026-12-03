// A row's heading on the community pages: its title, a short grey line
// under it, and "View all" on the right when there's a page with more. On
// the overview, each row also opens with the marketing pages' numbered
// strip (`strip`).

import { ArrowRight2 } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SectionStrip } from "@/components/sections/section-strip";

export function RowSection({
  id,
  title,
  sub,
  badge,
  href,
  strip = false,
  children,
}: {
  /** The heading's id, for aria-labelledby and links to the row */
  id?: string;
  title: string;
  sub?: string;
  /** After the title (the verified mark) */
  badge?: ReactNode;
  href?: string;
  /**
   * Open the row with a numbered strip (components/sections/section-strip.tsx).
   * Only inside the overview's gutter (community-skeletons.tsx OVERVIEW_ROWS,
   * mx-6 plus px-4 or px-6): the strip reaches back out to the page's edges so
   * its finder eyes land on the rails.
   */
  strip?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("community.itemCard");
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      aria-labelledby={headingId}
      className="flex scroll-mt-20 flex-col gap-4"
      id={id}
    >
      {/* No name on the strip: the row's title follows right under it. */}
      {strip && <SectionStrip className="-mx-10 mb-2 w-auto sm:-mx-12" />}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <h2
            className="flex items-center gap-1.5 text-lg font-medium tracking-tight md:text-xl"
            id={headingId}
          >
            {title}
            {badge}
          </h2>
          {sub && (
            <p className="text-muted-foreground text-sm text-pretty sm:truncate">
              {sub}
            </p>
          )}
        </div>
        {href && (
          <Link
            aria-label={`${t("viewAll")}: ${title}`}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 group/all -me-1 flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]"
            href={href}
          >
            {t("viewAll")}
            <ArrowRight2
              aria-hidden
              className="size-3.5 transition-transform duration-200 motion-safe:group-hover/all:translate-x-0.5 rtl:-scale-x-100 rtl:motion-safe:group-hover/all:-translate-x-0.5"
            />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
