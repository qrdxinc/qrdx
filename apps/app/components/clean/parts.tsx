import {
  type Crumb,
  faqSchema,
  JsonLd,
} from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import type { Icon } from "iconsax-reactjs";
import { Add } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LocaleLink } from "@/components/i18n/locale-link";
import { breadcrumbSchema } from "@/components/sections/tools/json-ld";
import { siteConfig } from "@/config/site";

// The clean kit's parts as components (packages/design-system/styles/clean.css,
// the marketing site's components/clean/parts.tsx), for the public pages built
// from the kit's rows inside the marketing shell: each row is as wide as the
// window with the page's 1312 px column inside. A section follows one recipe:
// its head (the h2 with a grey continuation, one sentence of at most 28 words,
// at most a link or two buttons), then one picture, one real screen or real
// UI. No uppercase eyebrows on the public pages (Eyebrow stays for the pages
// that still pass one).

/** One full-width row with the page's column inside. */
export function Row({
  children,
  className,
  inner,
  as: Tag = "div",
  ...rest
}: {
  children?: ReactNode;
  className?: string;
  /** Classes on the column (.hc-in). */
  inner?: string;
  as?: "div" | "section";
  "aria-labelledby"?: string;
  "aria-label"?: string;
  id?: string;
}) {
  return (
    <Tag className={cn("hc-row", className)} {...rest}>
      <div className={cn("hc-in", inner)}>{children}</div>
    </Tag>
  );
}

/** The empty band between two sections. */
export function Band() {
  return (
    <div aria-hidden className="hc-row hc-band">
      <div className="hc-in" />
    </div>
  );
}

/** A section's eyebrow: the blue square and a mono label. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="hc-eye">
      <i aria-hidden className="hc-sq" />
      {children}
    </p>
  );
}

/**
 * The trail above a page's title, "Home / Tools / Scan checker" as the
 * marketing site has it, with its BreadcrumbList JSON-LD (this language's
 * URLs). The last crumb is the page, not linked.
 */
export function Crumbs({ crumbs }: { crumbs: Crumb[] }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const trail = crumbs.map((crumb) => ({
    ...crumb,
    path: localizeHref(crumb.path, locale),
  }));
  const current = crumbs.at(-1);
  return (
    <nav aria-label={t("breadcrumb")} className="qx-crumbs">
      <JsonLd data={breadcrumbSchema(trail)} />
      <ol>
        {crumbs.slice(0, -1).map((crumb) => (
          <li key={crumb.path}>
            <LocaleLink href={crumb.path}>{crumb.name}</LocaleLink>
          </li>
        ))}
        {current && <li aria-current="page">{current.name}</li>}
      </ol>
    </nav>
  );
}

/**
 * An inner page's own hero (.hc-ph), left-aligned: the trail, the eyebrow,
 * the h1 (its continuation in grey), the lede, an optional second paragraph,
 * then the actions and anything under them.
 */
export function PageHero({
  id,
  crumbs,
  eyebrow,
  title,
  titleRest,
  lede,
  more,
  aside,
  children,
}: {
  id?: string;
  crumbs?: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  titleRest?: ReactNode;
  lede?: ReactNode;
  /** A quieter second paragraph under the lede. */
  more?: ReactNode;
  /** A picture at the end side (stacked under the words on narrow screens). */
  aside?: ReactNode;
  /** The buttons (.hc-btns) and what follows them. */
  children?: ReactNode;
}) {
  const words = (
    <>
      {crumbs && <Crumbs crumbs={crumbs} />}
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 id={id}>
        {title}
        {titleRest ? (
          <>
            <br />
            <span>{titleRest}</span>
          </>
        ) : null}
      </h1>
      {lede && <p className="hc-lede">{lede}</p>}
      {more && <p className="qx-lede2">{more}</p>}
      {children}
    </>
  );
  if (!aside) return <Row inner="hc-ph">{words}</Row>;
  return (
    <Row inner="hc-ph qx-ph-split">
      <div className="qx-ph-words">{words}</div>
      <div className="qx-ph-pic">{aside}</div>
    </Row>
  );
}

/**
 * A section's head row: eyebrow, the h2 (its second line in grey), one
 * sentence and the buttons, the secondary first.
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  titleRest,
  sub,
  children,
  inner,
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  titleRest?: ReactNode;
  sub?: ReactNode;
  /** The buttons (.hc-btns). */
  children?: ReactNode;
  /** More classes on the head's column. */
  inner?: string;
}) {
  return (
    <Row inner={cn("hc-head", inner)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 id={id}>
        {title}
        {titleRest ? (
          <>
            <br />
            <span>{titleRest}</span>
          </>
        ) : null}
      </h2>
      {sub && <p className="hc-sub">{sub}</p>}
      {children}
    </Row>
  );
}

export interface CellItem {
  key: string;
  icon: Icon;
  title: ReactNode;
  text: ReactNode;
}

/** A row of two, three or four cells that share their hairlines. */
export function Cells({ cells }: { cells: CellItem[] }) {
  const columns =
    cells.length % 4 === 0 ? "" : cells.length % 3 === 0 ? "c3" : "c2";
  return (
    <Row inner={cn("hc-cells", columns)}>
      {cells.map(({ key, icon: CellIcon, title, text }) => (
        <div className="hc-cell" key={key}>
          <CellIcon aria-hidden className="hc-ix" />
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
    </Row>
  );
}

/**
 * A page's questions (.hc-faq), as the marketing site shows them: the head
 * at the left with the support line, the questions at the right as native
 * <details> (one open at a time, the first open, so every answer is in the
 * server HTML), with their FAQPage JSON-LD.
 */
export function Faq({
  title,
  titleRest,
  sub,
  faqs,
  id = "faq",
}: {
  title: ReactNode;
  titleRest?: ReactNode;
  /** The sentence under the title; the support line by default. */
  sub?: ReactNode;
  faqs: { question: string; answer: ReactNode; text?: string }[];
  id?: string;
}) {
  const t = useTranslations("common");
  const email = siteConfig.links.email;
  return (
    <Row aria-labelledby={`${id}-h`} as="section" id={id} inner="hc-faq">
      <JsonLd
        data={faqSchema(
          faqs.map(({ question, answer, text }) => ({
            question,
            answer: text ?? String(answer),
          })),
        )}
      />
      <div className="hc-head">
        <h2 id={`${id}-h`}>
          {title}
          {titleRest ? (
            <>
              <br />
              <span>{titleRest}</span>
            </>
          ) : null}
        </h2>
        <p className="hc-sub">
          {sub ??
            t.rich("faqElse", {
              email,
              link: (chunks) => <a href={`mailto:${email}`}>{chunks}</a>,
            })}
        </p>
      </div>
      <div className="hc-qs">
        {faqs.map((faq, index) => (
          <details
            key={faq.question}
            name={`${id}-qs`}
            open={index === 0 || undefined}
          >
            <summary>
              {faq.question}
              <Add aria-hidden className="hc-ix" />
            </summary>
            <div>
              <p>{faq.answer}</p>
            </div>
          </details>
        ))}
      </div>
    </Row>
  );
}
