import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import type { ComponentType, ReactNode } from "react";
import { LocaleLink } from "@/components/i18n/locale-link";
import { PRESSABLE } from "@/components/mockups/motion";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { SpotlightLink } from "./spotlight-link";

export type CardIcon = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean;
}>;

/**
 * An item's icon, bare: nothing inside a section's surface gets a box of its
 * own, so the icon sits in a 36px cell that lines it up with the first line
 * of the text beside it.
 */
export function IconTile({
  icon: Icon,
  className,
}: {
  icon: CardIcon;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center text-foreground/80",
        className,
      )}
    >
      <Icon aria-hidden className="size-5" />
    </span>
  );
}

/**
 * The one box a surface may have (a table that scrolls sideways, a panel):
 * a hairline, no shadow. Things inside it get no box of their own.
 */
export const cardClass = "rounded-xl border bg-card text-card-foreground";

/** A cell of a ruled grid (CardGrid): it paints the page background over the grid's hairlines. */
export const cellClass = "bg-background";

/**
 * A cell that is a link: a soft fill on hover, the focus ring inside the
 * cell (the cells touch, so an outer ring would be cut by its neighbours).
 */
export const cellLinkClass =
  "group relative transition-colors duration-200 hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset";

/**
 * Classes for a ruled grid of `count` cells that runs rail to rail: two
 * columns from sm and `max` from lg, with hairlines between the cells. A
 * row that isn't full would show the grid's background beside its last
 * cell, so the last cell spans what is left of its row instead.
 */
export function ruledGridClass(count: number, max: 2 | 3 = 3): string {
  const odd = count % 2 === 1 && count > 1;
  const rest3 = count % 3;
  return cn(
    "grid gap-px bg-border sm:grid-cols-2",
    odd && "sm:[&>*:last-child]:col-span-2",
    max === 3 && "lg:grid-cols-3",
    max === 3 &&
      (rest3 === 0
        ? "lg:[&>*:last-child]:col-span-1"
        : rest3 === 1 && count > 1
          ? "lg:[&>*:last-child]:col-span-3"
          : rest3 === 2
            ? "lg:[&>*:last-child]:col-span-2"
            : ""),
  );
}

/** Hover + press treatment shared by every clickable card. */
export const interactiveCardClass = cn(
  "group relative hover:border-foreground/15 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
  PRESSABLE,
);

interface LinkCardProps {
  href: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: CardIcon;
  /** Small line under the description (badges, counts). */
  meta?: ReactNode;
  /**
   * A picture across the top of the cell (the hub's type marks); the text
   * moves under it and `icon` is left out.
   */
  art?: ReactNode;
  className?: string;
}

/**
 * A cell of a ruled grid that is a link: icon, title with an arrow, one or
 * two lines of description. The whole cell is the link.
 */
export function LinkCard({
  href,
  title,
  description,
  icon,
  meta,
  art,
  className,
}: LinkCardProps) {
  return (
    <SpotlightLink
      href={href}
      className={cn(
        cellClass,
        cellLinkClass,
        art
          ? "flex h-full min-w-0 flex-col"
          : "flex h-full min-w-0 items-start gap-3.5 p-5",
        className,
      )}
    >
      {art}
      {icon && !art && <IconTile icon={icon} />}
      <span
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-1",
          art && "px-5 pt-1 pb-5",
        )}
      >
        <span
          className={cn(
            "flex items-start gap-2 text-sm leading-snug",
            ITEM_TITLE,
          )}
        >
          <span className="min-w-0 text-pretty">{title}</span>
          <ArrowRight
            aria-hidden
            className="mt-0.5 ms-auto size-3.5 shrink-0 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
          />
        </span>
        {description && (
          <span className="line-clamp-2 text-sm leading-snug text-muted-foreground text-pretty">
            {description}
          </span>
        )}
        {meta}
      </span>
    </SpotlightLink>
  );
}

/**
 * A ruled grid: its cells are divided by hairlines (the grid's border colour
 * shows through the 1px gaps) and nothing is drawn around them, so a grid
 * that runs rail to rail is ruled by the page itself. Sized by its container
 * (1, 2 or 3 columns) and never leaves a lone cell on the last row: the last
 * cell spans the free columns instead. Pass the cells as `children` in
 * order, each painting its own background (`cellClass`); `count` must match.
 */
export function CardGrid({
  count,
  max = 3,
  className,
  children,
}: {
  count: number;
  /** Most columns to use when the container is wide. */
  max?: 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  // Four (or 10, 16…) cells read better as 2 × n than 3 + 3 + 1.
  const cols = max === 3 && count % 3 === 1 && count % 2 === 0 ? 2 : max;
  const odd = count % 2 === 1 && count > 1;
  const rest3 = count % 3;
  return (
    <div className={cn("@container", className)}>
      <div
        className={cn(
          "grid gap-px bg-border",
          max === 3 && cols === 3
            ? "@xl:grid-cols-2 @4xl:grid-cols-3"
            : "@xl:grid-cols-2",
          // Last cell fills what is left of its row.
          odd && "@xl:[&>*:last-child]:col-span-2",
          cols === 3 &&
            (rest3 === 0
              ? "@4xl:[&>*:last-child]:col-span-1"
              : rest3 === 1 && count > 1
                ? "@4xl:[&>*:last-child]:col-span-3"
                : rest3 === 2
                  ? "@4xl:[&>*:last-child]:col-span-2"
                  : ""),
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * A section's heading inside its band: optional eyebrow, the title at the
 * section scale, a lede, and a side action ("See all"). The section's name
 * belongs on its strip (section-strip.tsx), so most sections pass none.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
  as: Tag = "h2",
  className,
}: {
  id?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-6 gap-y-3",
        className,
      )}
    >
      <div className="flex min-w-0 max-w-2xl flex-col gap-2">
        {eyebrow && (
          <p className="font-mono text-xs text-muted-foreground">{eyebrow}</p>
        )}
        <Tag id={id} className={SECTION_TITLE}>
          {title}
        </Tag>
        {description && <p className={SECTION_LEDE}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** "See all →" style link for a section header. */
export function SectionLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <LocaleLink
      href={href}
      className="group inline-flex shrink-0 items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
      <ArrowRight
        aria-hidden
        className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
      />
    </LocaleLink>
  );
}

/** In-text link: neutral, underlined. */
export const textLinkClass =
  "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";
