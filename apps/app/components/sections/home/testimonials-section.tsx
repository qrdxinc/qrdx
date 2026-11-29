import { LinkedinLogo, XLogo } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { RAIL_INSET } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import {
  cellClass,
  cellLinkClass,
  ruledGridClass,
} from "@/components/sections/tools/cards";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { env } from "@/env";
import {
  initials,
  TESTIMONIALS,
  type Testimonial,
  visibleTestimonials,
} from "@/lib/testimonials";
import { FeatureOrnament } from "./feature-ornament";

// "People": short posts from named people, each a ruled cell linking to
// the real post (spec 9). What shows depends on the build:
// lib/testimonials.ts keeps the rules and the data; this only draws.

/**
 * Whether this build counts as production: Vercel's production deployment,
 * or any production build outside Vercel (a self-hosted one has no
 * VERCEL_ENV). Drafts show only on Vercel's previews and in development.
 */
const isProduction = () =>
  env.VERCEL_ENV === undefined
    ? process.env.NODE_ENV === "production"
    : env.VERCEL_ENV === "production";

function NetworkMark({ network }: { network: Testimonial["network"] }) {
  if (network === "x") return <XLogo size={14} />;
  if (network === "linkedin") return <LinkedinLogo size={14} />;
  return null;
}

function Avatar({ entry }: { entry: Testimonial }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-medium text-muted-foreground ring-1 ring-border">
      {entry.photo ? (
        <img
          src={entry.photo}
          alt=""
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        initials(entry.name)
      )}
    </span>
  );
}

function Cell({
  entry,
  draftLabel,
  quoteToCome,
  openPost,
}: {
  entry: Testimonial;
  draftLabel: string;
  quoteToCome: string;
  openPost: string;
}) {
  const inner = (
    <>
      <span className="flex h-16 items-center gap-3 border-b px-6">
        <Avatar entry={entry} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-foreground">
            {entry.name}
          </span>
          {entry.draft ? (
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {draftLabel}
            </span>
          ) : entry.handle ? (
            <span className="truncate text-xs text-muted-foreground">
              {entry.handle}
            </span>
          ) : entry.role || entry.company ? (
            <span className="truncate text-xs text-muted-foreground">
              {[entry.role, entry.company].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 text-muted-foreground">
          <NetworkMark network={entry.network} />
        </span>
      </span>
      <span className="relative block h-30 p-6">
        <span
          className={cn(
            "line-clamp-4 text-base leading-6 text-pretty",
            entry.text ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {entry.text || quoteToCome}
        </span>
        {entry.postUrl ? (
          <span
            aria-hidden="true"
            className="absolute right-6 bottom-6 text-primary opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ArrowRight className="size-4 -rotate-45" />
          </span>
        ) : null}
      </span>
    </>
  );
  const cell = cn(
    cellClass,
    "flex flex-col max-sm:w-[calc(100vw-var(--spacing)*16)] max-sm:shrink-0 max-sm:snap-start",
  );
  if (entry.postUrl) {
    return (
      <a
        href={entry.postUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${entry.name}: ${openPost}`}
        className={cn(cell, cellLinkClass)}
      >
        {inner}
      </a>
    );
  }
  return <div className={cell}>{inner}</div>;
}

export function TestimonialsSection({
  entries = TESTIMONIALS,
  production = isProduction(),
}: {
  entries?: readonly Testimonial[];
  production?: boolean;
}): ReactNode {
  const t = useTranslations("home.people");
  const shown = visibleTestimonials(entries, production);
  if (shown.length === 0) return null;
  return (
    <section
      id="people"
      aria-labelledby="people-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader
        eyebrow={t("eyebrow")}
        align="start"
        action={
          <FeatureOrnament name="frame" className="hidden shrink-0 md:flex" />
        }
      >
        <h2 id="people-heading" className={SECTION_TITLE}>
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>
      {/* The cells start under the header's rule and end at the section's. */}
      <ul
        className={cn(
          RAIL_INSET,
          ruledGridClass(shown.length, 3),
          "max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto",
        )}
      >
        {shown.map((entry) => (
          <li key={entry.id} className="contents">
            <Cell
              entry={entry}
              draftLabel={t("draft")}
              quoteToCome={t("quoteToCome")}
              openPost={t("openPost")}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
