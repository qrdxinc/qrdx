import { type Crumb, JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import { TickCircle } from "iconsax-reactjs";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { AsciiField, type AsciiVariant, Backdrop } from "@/components/fx";
import { Breadcrumbs } from "@/components/sections/breadcrumbs";
import { CELL_PAD, RAIL_INSET } from "@/components/sections/frame";
import { PAGE_TITLE } from "@/components/sections/type-scale";
import { breadcrumbSchema } from "./json-ld";

interface ToolHeroProps {
  /** Full trail including the current page (last item, not linked). */
  crumbs: Crumb[];
  title: string;
  intro: string[];
  /**
   * An ASCII texture behind the hero (components/fx/ascii-field.tsx). None
   * by default: the frame's heroes are plain, and the page's own subject
   * (a demo, its sample codes) carries the picture. Kept for the pages that
   * still pass one.
   */
  pattern?: AsciiVariant;
  /** Focal point for "halo" and "ramp", as fractions [x, y]. */
  focus?: readonly [number, number];
  /**
   * A decorative picture between the breadcrumbs and the title (a QR type's
   * mark, TypeMarkHero); the title stays the page's name.
   */
  mark?: ReactNode;
  /** The actions under the intro: buttons, then links. */
  children?: ReactNode;
  /**
   * A ruled row that closes the hero, rail to rail under a full-width
   * rule: the page's proof (HeroFacts) or its samples.
   */
  below?: ReactNode;
}

/** A stable small number per page, so seeded patterns differ per tool. */
function seedOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return (h >>> 0) % 97;
}

/**
 * The hero of a product, generator or tool page: the trail, the title and
 * the intro, centred (the one block a page centres), a finder under the
 * header and a finder above the row that closes it (frame.ts).
 */
export function ToolHero({
  crumbs,
  title,
  intro,
  pattern,
  focus,
  mark,
  children,
  below,
}: ToolHeroProps) {
  // The structured data names this language's URLs; the visible trail
  // localizes its own links.
  const locale = useLocale();
  const trail = crumbs.map((crumb) => ({
    ...crumb,
    path: localizeHref(crumb.path, locale),
  }));
  return (
    <section className="relative w-full">
      <JsonLd data={breadcrumbSchema(trail)} />
      {pattern && (
        <Backdrop className="-z-10 bottom-auto h-[min(100%,54rem)]">
          <AsciiField
            variant={pattern}
            seed={seedOf(title)}
            focus={focus}
            className="[mask-image:radial-gradient(ellipse_72%_78%_at_50%_42%,rgba(0,0,0,0.32)_15%,black_50%,transparent_80%)]"
          />
        </Backdrop>
      )}
      <div className="relative z-10 mx-auto flex flex-col items-center gap-5 px-10 pt-8 pb-8 md:pt-14 md:pb-14">
        <div className="flex max-w-3xl flex-col items-center gap-5">
          <Breadcrumbs items={crumbs} />
          {mark}
          <h1
            className={cn(PAGE_TITLE, "text-center text-secondary-foreground")}
          >
            {title}
          </h1>
          <div className="flex flex-col items-center gap-3">
            {intro.map((paragraph) => (
              <p
                key={paragraph}
                className="max-w-[60ch] text-base text-center text-muted-foreground text-pretty leading-relaxed"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
        {children && (
          <div className="flex w-full max-w-4xl flex-col items-center gap-5">
            {children}
          </div>
        )}
      </div>
      {below && <div className="border-t">{below}</div>}
    </section>
  );
}

/**
 * Columns for a row of 2 to 4 facts: one a row on phones (a fact is a
 * short line, and two columns break it over three), two from sm, all of
 * them across from md.
 */
const FACT_COLUMNS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 sm:[&>*:last-child]:col-span-2 md:grid-cols-3 md:[&>*:last-child]:col-span-1",
  4: "sm:grid-cols-2 md:grid-cols-4",
};

/**
 * The hero's proof row (ToolHero's `below`): the page's short facts as
 * ruled cells, rail to rail. Each fact must be true of the deployment the
 * page is on; the pages build them from lib/plans.ts and product-facts.
 */
export function HeroFacts({ facts }: { facts: string[] }) {
  return (
    <ul
      className={cn(
        RAIL_INSET,
        "grid gap-px bg-border",
        FACT_COLUMNS[facts.length],
      )}
    >
      {facts.map((fact) => (
        <li
          key={fact}
          className={cn(
            "flex items-center gap-2.5 bg-background text-sm text-muted-foreground text-pretty",
            CELL_PAD,
          )}
        >
          <TickCircle
            aria-hidden
            className="size-4 shrink-0 text-foreground/70"
          />
          {fact}
        </li>
      ))}
    </ul>
  );
}
