import { MAX_BULK_TOOL_ROWS } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowRight,
  Barcode,
  Camera,
  Category,
  Code1,
  Personalcard,
  Ruler,
  TableDocument,
  Verify,
  Wifi,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/sections/section-header";
import {
  type CardIcon,
  cellClass,
  cellLinkClass,
  IconTile,
  ruledGridClass,
} from "@/components/sections/tools/cards";
import {
  type OrnamentName,
  SectionOrnament,
} from "@/components/sections/tools/ornament";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import { QR_TYPES } from "@/lib/qr-types-content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "tools.hub" });
  return localizedMetadata({
    locale,
    path: "/tools",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

type ToolKey =
  | "scanner"
  | "bulk"
  | "scanChecker"
  | "printSize"
  | "barcode"
  | "wifi"
  | "vcard"
  | "types"
  | "imageApi";

interface Tool {
  /** Its copy: tools.hub.items.<key>. */
  key: ToolKey;
  href: string;
  icon: CardIcon;
  /** The tool's own fact, drawn above its title (spec 6.3). */
  ornament?: OrnamentName;
}

/** The tools for the jobs around a code: make many, size, check. */
const jobTools: Tool[] = [
  {
    key: "bulk",
    href: "/tools/bulk",
    icon: TableDocument,
    ornament: "bulk",
  },
  {
    key: "printSize",
    href: "/tools/print-size",
    icon: Ruler,
    ornament: "print-size",
  },
  {
    key: "scanChecker",
    href: "/tools/scan-checker",
    icon: Verify,
    ornament: "scan-score",
  },
];

/** One code at a time, the scanner and the API. */
const moreTools: Tool[] = [
  { key: "scanner", href: "/scan", icon: Camera },
  { key: "wifi", href: "/qr-code-generator/wifi", icon: Wifi },
  { key: "vcard", href: "/qr-code-generator/vcard", icon: Personalcard },
  { key: "barcode", href: "/barcode-generator", icon: Barcode },
  { key: "types", href: "/qr-code-generator", icon: Category },
  { key: "imageApi", href: "/docs/developers/image-api", icon: Code1 },
];

/** Counts in the copy come from code. */
const VALUES = {
  rows: MAX_BULK_TOOL_ROWS,
  count: PRODUCT_FACTS.barcodeFormats,
  types: QR_TYPES.length,
};

type ToolText = (tool: Tool) => { title: string; description: string };

/** One cell of a ruled grid; the whole cell is the link. */
function ToolCard({ tool, text }: { tool: Tool; text: ToolText }) {
  const { title, description } = text(tool);
  return (
    <SpotlightLink
      href={tool.href}
      className={cn(
        cellClass,
        cellLinkClass,
        "flex h-full min-w-0 flex-col gap-6 p-6 md:p-8",
      )}
    >
      {tool.ornament && <SectionOrnament name={tool.ornament} />}
      <div className="flex flex-1 items-start gap-3.5">
        <IconTile icon={tool.icon} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className={cn("flex items-start gap-2 leading-snug", ITEM_TITLE)}
          >
            <span className="min-w-0 text-pretty">{title}</span>
            <ArrowRight
              aria-hidden
              className="mt-0.5 ml-auto size-3.5 shrink-0 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
            />
          </span>
          <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
            {description}
          </p>
        </div>
      </div>
    </SpotlightLink>
  );
}

export default async function ToolsPage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "tools.hub" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const text: ToolText = ({ key }) => {
    switch (key) {
      case "bulk":
        return {
          title: t("items.bulk.title"),
          description: t("items.bulk.description", { rows: VALUES.rows }),
        };
      case "barcode":
        return {
          title: t("items.barcode.title"),
          description: t("items.barcode.description", { count: VALUES.count }),
        };
      case "types":
        return {
          title: t("items.types.title", { count: VALUES.types }),
          description: t("items.types.description"),
        };
      default:
        return {
          title: t(`items.${key}.title`),
          description: t(`items.${key}.description`),
        };
    }
  };
  const groups = [
    {
      id: "jobs",
      strip: sections("tools"),
      title: t("jobsTitle"),
      lede: t("jobsLede"),
      tools: jobTools,
    },
    {
      id: "more",
      strip: sections("moreTools"),
      title: t("moreTitle"),
      lede: t("moreLede"),
      tools: moreTools,
    },
  ];
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="scan"
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
        ]}
        title={t("title")}
        intro={[t("intro")]}
      />

      {/* Each group: its heading block, then its tools as one ruled grid,
          rail to rail: hairlines between the cells, no cards. */}
      {groups.map((group) => (
        <section
          key={group.id}
          aria-labelledby={`tools-${group.id}`}
          className="flex w-full flex-col"
        >
          <SectionHeader eyebrow={group.strip}>
            <h2 id={`tools-${group.id}`} className={SECTION_TITLE}>
              {group.title}
            </h2>
            <p className={SECTION_LEDE}>{group.lede}</p>
          </SectionHeader>
          <ul className={cn("mx-6", ruledGridClass(group.tools.length))}>
            {group.tools.map((tool) => (
              <li key={tool.href} className="min-w-0">
                <ToolCard tool={tool} text={text} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
