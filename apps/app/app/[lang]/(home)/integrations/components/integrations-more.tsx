import { GITHUB_REPO_URL } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import {
  getCatalogBySurface,
  getCatalogEntry,
  type IntegrationCatalogEntry,
} from "@repo/integrations/src/catalog";
import { ArrowRight, ExportSquare } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { CELL_PAD } from "@/components/sections/frame";
import { IntegrationLogo } from "@/components/sections/integrations/integration-logo";
import { SectionHeader } from "@/components/sections/section-header";
import { cellClass, cellLinkClass } from "@/components/sections/tools/cards";
import { SectionOrnament } from "@/components/sections/tools/ornament";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";

const pick = (slugs: string[]) =>
  slugs
    .map((slug) => getCatalogEntry(slug))
    .filter((entry): entry is IntegrationCatalogEntry => Boolean(entry));

const AI_LOGOS = pick(["claude", "chatgpt", "cursor", "vscode", "windsurf"]);
const PLUGINS = getCatalogBySurface("plugins");

/** Developer tools in the order people reach for them. */
const BUILD = pick([
  "rest-api",
  "webhooks",
  "image-api",
  "react",
  "cli",
  "shadcn",
]);
/** Each tool's line: integrations.more.build.<slug>. */
const BUILD_LABELS = {
  "rest-api": "restApi",
  webhooks: "webhooks",
  "image-api": "imageApi",
  react: "react",
  cli: "cli",
  shadcn: "shadcn",
} as const;

const BUILD_YOUR_OWN = "/docs/developers/build-an-integration";
const REQUEST_URL = `${GITHUB_REPO_URL}/issues/new`;

function LogoStack({ entries }: { entries: IntegrationCatalogEntry[] }) {
  return (
    <span className="flex shrink-0 -space-x-2">
      {entries.map((entry) => (
        <IntegrationLogo
          key={entry.slug}
          logo={entry.logo}
          size="sm"
          className="shadow-[0_0_0_3px_color-mix(in_oklab,var(--foreground)_9%,transparent)] ring-2 ring-background"
        />
      ))}
    </span>
  );
}

/** One cell of the ruled pair: the logos, a line, the title and its text. */
function Tile({
  href,
  eyebrow,
  title,
  description,
  logos,
}: {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  logos: IntegrationCatalogEntry[];
}) {
  return (
    <SpotlightLink
      href={href}
      className={cn(
        cellClass,
        cellLinkClass,
        CELL_PAD,
        "flex h-full min-w-0 flex-col gap-5",
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <LogoStack entries={logos} />
        <span className="truncate font-mono text-xs text-muted-foreground">
          {eyebrow}
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className={cn("flex items-center gap-2 text-lg", ITEM_TITLE)}>
          {title}
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
          />
        </span>
        <span className="text-sm leading-relaxed text-muted-foreground text-pretty">
          {description}
        </span>
      </span>
    </SpotlightLink>
  );
}

/**
 * What used to be mixed into the directory: AI assistants (the MCP page) and
 * plugins for other apps as one ruled pair, then the APIs and libraries to
 * build your own as a ruled grid under its heading.
 */
export function IntegrationsMore() {
  const t = useTranslations("integrations.more");
  return (
    <>
      <section aria-labelledby="more-heading" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("label")}>
          <h2 id="more-heading" className={SECTION_TITLE}>
            {t("title")}
          </h2>
          <p className={SECTION_LEDE}>{t("lede")}</p>
        </SectionHeader>
        <ul className="mx-6 grid gap-px bg-border md:grid-cols-2">
          <li className="min-w-0">
            <Tile
              href="/mcp"
              eyebrow={t("mcpEyebrow")}
              title={t("mcpTitle")}
              description={t("mcpDescription")}
              logos={AI_LOGOS}
            />
          </li>
          <li className="min-w-0">
            <Tile
              href="/plugins"
              eyebrow={t("pluginsEyebrow", { count: PLUGINS.length })}
              title={t("pluginsTitle")}
              description={t("pluginsDescription")}
              logos={PLUGINS}
            />
          </li>
        </ul>
      </section>

      <section
        id="build"
        aria-labelledby="build-heading"
        className="flex w-full scroll-mt-20 flex-col"
      >
        <SectionHeader
          eyebrow={t("buildEyebrow")}
          backdrop={<SectionOrnament name="api" placement="heading" />}
        >
          <h2 id="build-heading" className={SECTION_TITLE}>
            {t("buildTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("buildDescription")}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">
            <Link
              href={BUILD_YOUR_OWN}
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
            >
              {t("buildOwn")}
              <ArrowRight
                aria-hidden
                className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
            <a
              href={REQUEST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("request")}
              <ExportSquare aria-hidden className="size-3.5" />
            </a>
          </div>
        </SectionHeader>
        <ul className="mx-6 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
          {BUILD.map((entry) => (
            <li key={entry.slug} className="min-w-0">
              <SpotlightLink
                href={entry.canonicalPath ?? entry.docs ?? "/docs"}
                className={cn(
                  cellClass,
                  cellLinkClass,
                  "flex h-full min-w-0 items-center gap-3 p-6",
                )}
              >
                <IntegrationLogo logo={entry.logo} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cn("truncate text-sm", ITEM_TITLE)}>
                    {entry.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {entry.slug in BUILD_LABELS
                      ? t(
                          `build.${BUILD_LABELS[entry.slug as keyof typeof BUILD_LABELS]}`,
                        )
                      : entry.tagline}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-3.5 shrink-0 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
                />
              </SpotlightLink>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
