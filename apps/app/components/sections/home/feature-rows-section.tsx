import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LocaleLink } from "@/components/i18n/locale-link";
import { McpTerminal } from "@/components/mockups/mcp-terminal";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
  TEXT_MEASURE,
} from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { MAX_BULK_ROWS } from "@/components/sections/tools/bulk-utils";
import { cellClass } from "@/components/sections/tools/cards";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { mcpServerUrl } from "@/lib/mcp-clients";
import { baseUrl } from "@/lib/metadata";
import { PLAN_LIMITS } from "@/lib/plans";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import { DeveloperTabs } from "./developer-tabs";
import { FeatureOrnament, type OrnamentName } from "./feature-ornament";
import { LiveDemo, type LiveDemoName } from "./live-demos";

// The three numbered feature sections of the home page, in the story's
// order (DECISIONS 10): keep it working (the dynamic code), measure (scan
// score, print size, analytics), build with it (bulk, hosted pages, the
// API and MCP). Every feature is a ruled cell rail to rail with its real
// demo playing a loop (demos/*), its ornament from generated/ascii under
// the demo (feature-ornament.tsx), a mono label, a title, a line and a link.

const MCP_URL = mcpServerUrl(baseUrl);
const FREE = PLAN_LIMITS.free;

/**
 * The numbers the features' copy quotes, from code, never the catalog:
 * Free's dynamic codes (lib/plans), its scan history in years
 * (lib/scan-history), the bulk tool's rows and the hosted page types.
 */
const VALUES = {
  count: FREE.dynamicCodes,
  years: PRODUCT_FACTS.freeScanHistoryYears,
  max: MAX_BULK_ROWS,
  types: PRODUCT_FACTS.hostedPageTypes,
};

/** A feature's copy and demo: messages (home.features.<key>). */
type FeatureKey =
  | "scanScore"
  | "printSize"
  | "dynamic"
  | "analytics"
  | "bulk"
  | "hostedPages"
  | "developers";

interface Feature {
  key: FeatureKey;
  demo: LiveDemoName;
  ornament: OrnamentName;
  href: string;
}

const KEEP: Feature = {
  key: "dynamic",
  demo: "dynamic",
  ornament: "dynamic",
  href: "/dynamic-qr-code",
};

const MEASURE: Feature[] = [
  {
    key: "scanScore",
    demo: "scan-score",
    ornament: "scan-score",
    href: "/tools/scan-checker",
  },
  {
    key: "printSize",
    demo: "print-size",
    ornament: "print-size",
    href: "/tools/print-size",
  },
  {
    key: "analytics",
    demo: "analytics",
    ornament: "analytics",
    href: "/docs/help/dynamic-codes/scans",
  },
];

const BULK: Feature = {
  key: "bulk",
  demo: "bulk",
  ornament: "bulk",
  href: "/tools/bulk",
};
const HOSTED: Feature = {
  key: "hostedPages",
  demo: "hosted-page",
  ornament: "hosted-page",
  href: "/templates",
};
const DEVELOPERS: Feature = {
  key: "developers",
  demo: "api",
  ornament: "api",
  href: "/docs/developers",
};

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <LocaleLink
      href={href}
      className="group/link inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
      <ArrowRight
        aria-hidden="true"
        className="size-3.5 transition-transform duration-200 ease-[cubic-bezier(.32,.72,0,1)] group-hover/link:translate-x-0.5 motion-reduce:transition-none"
      />
    </LocaleLink>
  );
}

/** Names the feature above its title, in the same place in rows and tiles. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-xs text-muted-foreground">{children}</span>
  );
}

/** The words of a feature: label, title, one line, link. */
function Copy({
  feature,
  titleClass,
}: {
  feature: Feature;
  titleClass: string;
}) {
  const t = useTranslations("home.features");
  return (
    <>
      <Eyebrow>{t(`${feature.key}.eyebrow`)}</Eyebrow>
      <h3 className={cn(ITEM_TITLE, titleClass)}>
        {t(`${feature.key}.title`)}
      </h3>
      <p
        className={cn(
          TEXT_MEASURE,
          "text-sm text-muted-foreground text-pretty leading-relaxed md:text-base",
        )}
      >
        {t(`${feature.key}.description`, VALUES)}
      </p>
      <div className="pt-1">
        <MoreLink href={feature.href}>{t(`${feature.key}.link`)}</MoreLink>
      </div>
    </>
  );
}

/**
 * A feature as a row of two cells: the words (two fifths from lg) and the
 * demo (three fifths), the ornament under the words. `reverse` puts the
 * demo first from lg; below lg the words always come first. Each row is
 * its own grid, so reordering its cells never moves them into another row.
 */
function FeatureRow({
  feature,
  demo,
  reverse = false,
}: {
  feature: Feature;
  demo: ReactNode;
  reverse?: boolean;
}) {
  return (
    <div className="grid gap-px bg-border lg:grid-cols-5">
      <div
        className={cn(
          cellClass,
          TEXT_CELL_PAD,
          "flex flex-col gap-3 lg:col-span-2",
          reverse && "lg:order-last",
        )}
      >
        <Copy
          feature={feature}
          titleClass="text-2xl tracking-tighter text-balance md:text-3xl"
        />
        <FeatureOrnament name={feature.ornament} className="mt-auto pt-8" />
      </div>
      <div className={cn(cellClass, "flex flex-col lg:col-span-3")}>{demo}</div>
    </div>
  );
}

/** A feature as one tile: the demo, the ornament, then the words. */
function FeatureTile({ feature }: { feature: Feature }) {
  return (
    <li className={cn(cellClass, "flex flex-col")}>
      <LiveDemo name={feature.demo} className="h-[19rem] border-b" />
      <div className={cn(CELL_PAD, "flex flex-1 flex-col gap-1.5")}>
        <FeatureOrnament name={feature.ornament} className="pb-6" />
        <Copy feature={feature} titleClass="text-lg" />
      </div>
    </li>
  );
}

/** A section's rows, rail to rail, under the header's rule, a hairline apart. */
const ROWS = cn(RAIL_INSET, "grid gap-px bg-border");

/** Keep it working: the dynamic code, printed once, its link edited after. */
export function KeepWorkingSection() {
  const t = useTranslations("home.features");
  return (
    <section
      id="keep-working"
      aria-labelledby="keep-working-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader eyebrow={t("keep.eyebrow")} align="start">
        <h2 id="keep-working-heading" className={SECTION_TITLE}>
          {t("keep.title")}
        </h2>
        <p className={SECTION_LEDE}>{t("keep.description")}</p>
      </SectionHeader>
      <div className={ROWS}>
        <FeatureRow
          feature={KEEP}
          demo={<LiveDemo name="dynamic" className="h-[22rem] flex-1" />}
        />
      </div>
    </section>
  );
}

/** Measure: the scan score, the print size, the scans that come in. */
export function MeasureSection() {
  const t = useTranslations("home.features");
  return (
    <section
      id="measure"
      aria-labelledby="measure-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader eyebrow={t("measure.eyebrow")} align="start">
        <h2 id="measure-heading" className={SECTION_TITLE}>
          {t("measure.title")}
        </h2>
        <p className={SECTION_LEDE}>{t("measure.description")}</p>
      </SectionHeader>
      <ul
        className={cn(
          RAIL_INSET,
          "grid gap-px bg-border md:grid-cols-2 md:[&>*:last-child]:col-span-2 lg:grid-cols-3 lg:[&>*:last-child]:col-span-1",
        )}
      >
        {MEASURE.map((feature) => (
          <FeatureTile key={feature.key} feature={feature} />
        ))}
      </ul>
    </section>
  );
}

/** Build with it: bulk, hosted pages, the image API and the MCP server. */
export function BuildSection() {
  const t = useTranslations("home.features");
  return (
    <section
      id="build"
      aria-labelledby="build-heading"
      className="flex w-full flex-col"
    >
      <SectionHeader eyebrow={t("build.eyebrow")} align="start">
        <h2 id="build-heading" className={SECTION_TITLE}>
          {t("build.title")}
        </h2>
        <p className={SECTION_LEDE}>{t("build.description")}</p>
      </SectionHeader>
      <div className={ROWS}>
        <FeatureRow
          feature={BULK}
          demo={<LiveDemo name="bulk" className="h-[22rem] flex-1" />}
        />
        <FeatureRow
          reverse
          feature={HOSTED}
          demo={<LiveDemo name="hosted-page" className="h-[22rem] flex-1" />}
        />
        <FeatureRow
          feature={DEVELOPERS}
          demo={
            <DeveloperTabs
              label={t("developers.tabs.label")}
              labels={{
                api: t("developers.tabs.api"),
                mcp: t("developers.tabs.mcp"),
              }}
              captions={{
                api: t("developers.apiCaption"),
                mcp: t("developers.mcpCaption"),
              }}
              api={<LiveDemo name="api" className="h-[19rem] flex-1" />}
              mcp={<McpTerminal mcpUrl={MCP_URL} />}
            />
          }
        />
      </div>
    </section>
  );
}

/** All three, in order, for a page that wants them together. */
export function FeatureRowsSection() {
  return (
    <>
      <KeepWorkingSection />
      <MeasureSection />
      <BuildSection />
    </>
  );
}
