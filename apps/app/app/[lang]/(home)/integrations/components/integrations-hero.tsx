import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  getUsedCategories,
  type IntegrationCatalogEntry,
} from "@repo/integrations/src/catalog";
import { ArrowDown, ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { IntegrationLogo } from "@/components/sections/integrations/integration-logo";
import { FRAME_LABEL, PAGE_TITLE } from "@/components/sections/type-scale";

/** Logos for the sheet, best known first; the rest fill in when hidden. */
const SHEET_ORDER = [
  "slack",
  "zapier",
  "google-drive",
  "discord",
  "make",
  "hubspot",
  "notion",
  "google-analytics",
  "dub",
  "n8n",
  "stripe",
  "mailchimp",
  "dropbox",
  "google-sheets",
];
/** Five columns by three rows (grid-cols-5); QRdx takes the middle cell. */
const SHEET_CELLS = 15;
const SHEET_MIDDLE = 7;

/** Names for the headline, in order of preference. */
const HEADLINE_ORDER = ["slack", "zapier", "google-drive", "hubspot", "make"];

function byPreference(
  entries: IntegrationCatalogEntry[],
  order: string[],
): IntegrationCatalogEntry[] {
  const rank = (entry: IntegrationCatalogEntry) => {
    const index = order.indexOf(entry.slug);
    return index === -1 ? order.length : index;
  };
  return [...entries].sort((a, b) => rank(a) - rank(b));
}

/**
 * QRdx in the middle of a ruled sheet of the tools it connects to: the
 * logos as the catalog has them, still, with hairlines between the cells.
 * A deployment that lists too few for the sheet shows none.
 */
function LogoSheet({ entries }: { entries: IntegrationCatalogEntry[] }) {
  const shown = byPreference(entries, SHEET_ORDER).slice(0, SHEET_CELLS - 1);
  if (shown.length < SHEET_CELLS - 1) return null;
  const cells: (IntegrationCatalogEntry | null)[] = [...shown];
  cells.splice(SHEET_MIDDLE, 0, null);

  return (
    <ul
      aria-hidden
      className="grid w-full max-w-[27rem] grid-cols-5 gap-px border bg-border lg:w-[27rem]"
    >
      {cells.map((entry) =>
        entry ? (
          <li
            key={entry.slug}
            className="grid aspect-square place-items-center bg-background"
          >
            <IntegrationLogo
              logo={entry.logo}
              className="max-sm:size-9 max-sm:p-2"
            />
          </li>
        ) : (
          <li
            key="qrdx"
            className="grid aspect-square place-items-center bg-background"
          >
            <QrdxLogo className="size-6 fill-foreground sm:size-7" />
          </li>
        ),
      )}
    </ul>
  );
}

export function IntegrationsHero({
  entries,
}: {
  /** The integrations listed on this server. */
  entries: IntegrationCatalogEntry[];
}) {
  const count = (kind: IntegrationCatalogEntry["kind"]) =>
    entries.filter((entry) => entry.kind === kind).length;
  const named = byPreference(entries, HEADLINE_ORDER)
    .slice(0, 3)
    .map((entry) => entry.name);
  const more = entries.length - named.length;
  const t = useTranslations("integrations.hero");

  const stats = [
    { key: "integrations", value: entries.length },
    { key: "categories", value: getUsedCategories(entries).length },
    { key: "builtIn", value: count("native") },
  ] as const;

  return (
    <section className="w-full">
      <div className="grid grid-cols-1 items-center gap-12 px-10 pt-14 pb-14 md:pt-22 md:pb-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
        <div className="flex max-w-2xl flex-col gap-6">
          <p className={cn(FRAME_LABEL, "text-muted-foreground")}>
            {t("eyebrow")}
          </p>
          <h1 className={cn(PAGE_TITLE, "text-secondary-foreground")}>
            {more > 0
              ? t("titleMore", { names: named.join(", "), count: more })
              : t("title", { names: named.join(", ") })}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
            {t("description")}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild>
              <Link href="#directory">
                {t("browse")}
                <ArrowDown aria-hidden className="size-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="#build">
                {t("build")}
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </Button>
          </div>
          <ul className="flex flex-wrap gap-x-8 gap-y-3 pt-2">
            {stats.map((stat) => (
              <li
                key={stat.key}
                className="flex items-baseline gap-1.5 text-sm text-muted-foreground"
              >
                <span className="font-display text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {stat.value}
                </span>
                {t(`stats.${stat.key}`, { count: stat.value })}
              </li>
            ))}
          </ul>
        </div>
        <LogoSheet entries={entries} />
      </div>
    </section>
  );
}
