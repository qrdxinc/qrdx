import { cn } from "@repo/design-system/lib/utils";
import Link from "fumadocs-core/link";
import { ArrowRight } from "iconsax-reactjs";
import type { ComponentProps, ReactNode } from "react";

/**
 * A grid of cards as the site draws one: cells that share their hairlines
 * in one box (the inner grid's outer lines are clipped), one column on
 * phones, two from 640 px. An odd last card spans the row instead of
 * sitting alone in a half-empty one (styles/clean-docs.css .dx-cards).
 */
export function Cards({
  className,
  children,
  ...props
}: ComponentProps<"div">) {
  return (
    <div {...props} className={cn("not-prose dx-cards", className)}>
      <div>{children}</div>
    </div>
  );
}

export interface CardProps extends Omit<ComponentProps<"a">, "title"> {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  href?: string;
  /** Show an arrow at the end of the title (a "go there" affordance). */
  arrow?: boolean;
  external?: boolean;
}

/**
 * A card: an icon in a square tile, a title, a short description and, with
 * `href`, the whole cell as the link (its background changes on hover, the
 * arrow moves a little under a fine pointer).
 */
export function Card({
  icon,
  title,
  description,
  href,
  arrow = false,
  external,
  className,
  style,
  children,
  ...props
}: CardProps) {
  const body = (
    <>
      {icon ? <span className="dx-card-icon">{icon}</span> : null}
      <span className="dx-card-title">
        <span>{title}</span>
        {arrow ? <ArrowRight aria-hidden className="hc-ix" /> : null}
      </span>
      {description ? <span className="dx-card-text">{description}</span> : null}
      {children ? (
        <div className="dx-card-text prose-no-margin">{children}</div>
      ) : null}
    </>
  );
  const classes = cn("dx-card", className);
  if (href) {
    return (
      <Link
        {...props}
        className={classes}
        data-card
        external={external}
        href={href}
        style={style}
      >
        {body}
      </Link>
    );
  }
  return (
    <div className={classes} data-card style={style}>
      {body}
    </div>
  );
}
