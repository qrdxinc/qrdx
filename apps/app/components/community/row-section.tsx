import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

// A row on the community pages, as a row of the public pages' clean frame
// (styles/clean-community.css): its title, a short grey line under it, and
// "View all" on the right when there's a page with more; then its cards,
// under the head's hairline, from one side of the column to the other.

export function RowSection({
  id,
  title,
  sub,
  badge,
  href,
  children,
}: {
  /** The heading's id, for aria-labelledby and links to the row */
  id?: string;
  title: string;
  sub?: string;
  /** After the title (the verified mark) */
  badge?: ReactNode;
  href?: string;
  children: ReactNode;
}) {
  const t = useTranslations("community.itemCard");
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      aria-labelledby={headingId}
      className="hc-row scroll-mt-32"
      id={id}
    >
      <div className="hc-in">
        <div className="qx-cm-row-head">
          <div className="min-w-0">
            <h2 id={headingId}>
              {title}
              {badge}
            </h2>
            {sub && <p>{sub}</p>}
          </div>
          {href && (
            <Link
              aria-label={`${t("viewAll")}: ${title}`}
              className="hc-b sec sm shrink-0"
              href={href}
            >
              {t("viewAll")}
              <ArrowRight aria-hidden className="hc-ix go" />
            </Link>
          )}
        </div>
        <div className="qx-cm-rail-wrap">{children}</div>
      </div>
    </section>
  );
}
