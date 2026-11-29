import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChangelogBody } from "@/components/changelog/changelog-body";
import { ChangelogPicture } from "@/components/changelog/changelog-picture";
import { NpmLagNotice } from "@/components/mdx/npm-status";
import { ContentHero } from "@/components/sections/blog/content-hero";
import {
  ORNAMENT_INK,
  SectionStrip,
} from "@/components/sections/section-strip";
import strip from "@/components/sections/section-strip.module.css";
import { FRAME_LABEL, ITEM_TITLE } from "@/components/sections/type-scale";
import { changelogAnchor } from "@/lib/changelog-feed";
import { pictureUrl } from "@/lib/media";
import { createMetadata } from "@/lib/metadata";
import { getNpmLag, type NpmLag } from "@/lib/npm-version";
import { changelogEntries } from "./entries";
import { VersionLadder } from "./version-ladder";

export const metadata: Metadata = createMetadata({
  title: "Changelog",
  description:
    "Release notes for QRdx: dynamic QR codes, hosted pages, integrations, library and CLI updates, and fixes.",
  path: "/changelogs",
  ownOgImage: true,
});

/**
 * The timing line down the entries' date column: half-module cells on a
 * one-module pitch (frame.ts), in the frame's ornament ink.
 */
const TIMING_LINE =
  "bg-[repeating-linear-gradient(to_bottom,currentColor_0_calc(var(--spacing)*1),transparent_calc(var(--spacing)*1)_calc(var(--spacing)*2))]";

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

const Page = async () => {
  const entries = changelogEntries();

  // An entry that releases npm packages says "Coming to npm" until npm has
  // them (checked hourly; nothing is claimed when npm can't be reached).
  const npmLags = new Map<string, NpmLag[]>(
    await Promise.all(
      entries.map(async (entry) => {
        const lags = await Promise.all(
          (entry.data.npm ?? []).map(({ name, version }) =>
            getNpmLag(name, version),
          ),
        );
        return [
          entry.url,
          lags.filter((lag): lag is NpmLag => lag !== null),
        ] as const;
      }),
    ),
  );

  const [t, tCommon] = await Promise.all([
    getTranslations({ locale: "en", namespace: "contentPages.changelog" }),
    getTranslations({ locale: "en", namespace: "common" }),
  ]);
  // The latest versions on the hero's ladder, newest first.
  const versions = entries
    .filter((entry) => entry.data.version)
    .slice(0, 3)
    .map((entry) => ({
      version: entry.data.version ?? "",
      anchor: changelogAnchor(entry.slugs),
    }));

  return (
    <main className="flex w-full min-h-screen flex-col divide-y divide-border">
      <ContentHero
        below={<VersionLadder versions={versions} />}
        crumbs={[
          { name: tCommon("home"), path: "/" },
          { name: t("title"), path: "/changelogs" },
        ]}
        intro={t("intro")}
        title={t("title")}
      />

      <section aria-label={t("releases")} className="flex w-full flex-col">
        <SectionStrip label={t("releases")} />
        {/* Ruled rows rail to rail, on a timing line down the date column. */}
        <ol className="mx-6">
          {entries.map((entry) => {
            const lags = npmLags.get(entry.url) ?? [];

            return (
              <li
                key={entry.url}
                // The app's "What's new" links here (/changelogs#<slug>).
                id={changelogAnchor(entry.slugs)}
                className="grid min-w-0 scroll-mt-24 border-b last:border-b-0 md:grid-cols-[14rem_minmax(0,1fr)]"
              >
                <div className="relative px-4 pt-8 pb-4 md:py-14 md:pr-0">
                  <span
                    aria-hidden
                    className={cn(
                      TIMING_LINE,
                      ORNAMENT_INK,
                      "absolute inset-y-0 right-0 hidden w-1 translate-x-1/2 md:block",
                    )}
                  />
                  <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1 md:sticky md:top-24 md:flex-col md:items-start md:pr-8">
                    {/* The entry's mark on the timing line, level with its date. */}
                    <span
                      aria-hidden
                      className={cn(
                        strip.mark,
                        "top-1.5 right-0 hidden translate-x-1/2 md:block",
                      )}
                    />
                    <time
                      dateTime={entry.data.date}
                      className="text-sm font-medium text-foreground"
                    >
                      {formatDate(entry.data.date)}
                    </time>
                    {entry.data.version && (
                      <span className="font-mono text-xs text-muted-foreground">
                        v{entry.data.version}
                      </span>
                    )}
                    {lags.length > 0 && (
                      <span
                        className={cn(FRAME_LABEL, "text-muted-foreground")}
                      >
                        {t("comingToNpm")}
                      </span>
                    )}
                  </div>
                </div>

                <article className="min-w-0 px-4 pb-10 md:px-8 md:py-14">
                  <div className="max-w-3xl">
                    {entry.data.image && (
                      <div className="relative mb-8 aspect-video overflow-hidden border bg-muted">
                        <ChangelogPicture
                          alt={entry.data.imageAlt ?? ""}
                          darkSrc={
                            entry.data.imageDark &&
                            pictureUrl(entry.data.imageDark)
                          }
                          sizes="(min-width: 1024px) 768px, 100vw"
                          src={pictureUrl(entry.data.image)}
                        />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-col gap-2">
                      <h2
                        className={cn(
                          ITEM_TITLE,
                          "text-xl text-balance md:text-2xl",
                        )}
                      >
                        {entry.data.title}
                      </h2>
                      {entry.data.description && (
                        <p className="text-muted-foreground text-pretty">
                          {entry.data.description}
                        </p>
                      )}
                    </div>
                    {entry.data.tags && entry.data.tags.length > 0 && (
                      <ul
                        className={cn(
                          FRAME_LABEL,
                          "mt-4 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground",
                        )}
                      >
                        {entry.data.tags.map((tag: string) => (
                          <li key={tag}>{tag}</li>
                        ))}
                      </ul>
                    )}
                    <div className="my-8 h-px bg-border" />
                    <NpmLagNotice lags={lags} />
                    <ChangelogBody entry={entry} />
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
};

export default Page;
