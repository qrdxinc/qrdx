import { CANONICAL_ORIGIN } from "@repo/config";
import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import {
  Barcode,
  Cloud,
  Code,
  CommandSquare,
  Global,
  Lock1,
  MagicStar,
  Repeat,
  ScanBarcode,
  TickCircle,
  Timer1,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BODY_PATTERN } from "qrdx/types";
import { qrImageQuerySchema } from "@/app/api/v1/qr/_lib/query";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
  TEXT_MEASURE,
} from "@/components/sections/frame";
import { CodeSnippet } from "@/components/sections/integrations/code-snippet";
import { ApiRequestDemo } from "@/components/sections/product/api-request-demo";
import { symbolSize } from "@/components/sections/product/product-code";
import { SectionHeader } from "@/components/sections/section-header";
import {
  CardGrid,
  type CardIcon,
  cellClass,
  IconTile,
  LinkCard,
  SectionLink,
  textLinkClass,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { HeroFacts, ToolHero } from "@/components/sections/tools/tool-hero";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { apiBaseUrl } from "@/lib/agents/hosts";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { getPlanLimits } from "@/lib/plans";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import { LOGO_ICON_IDS } from "@/lib/qr-design/style";
import {
  QR_DATA_MAX_LENGTH,
  QR_DEFAULTS,
  QR_MARGIN_MAX,
  QR_SIZE_MAX,
  QR_SIZE_MIN,
  qrImageFormats,
} from "@/lib/qr-image-url";
import { renderQrSvg } from "@/lib/qr-render";
import { API_DEFAULTS } from "./snippets";
import { UrlBuilder } from "./url-builder";

const perMinute = PRODUCT_FACTS.imageApiPerMinute;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "qrCodeApi" });
  return localizedMetadata({
    locale,
    path: "/qr-code-api",
    title: t("metaTitle"),
    description: t("metaDescription", { perMinute }),
    ownOgImage: true,
  });
}

/** The public API (api.qrdx.dev/v1, or a self-hosted copy's /api/v1). */
const API = apiBaseUrl(baseUrl);

const EXAMPLES = {
  markdown: `![QR code](${API}/qr?data=https://github.com/you/repo)`,
  html: [
    "<img",
    `  src="${API}/qr?data=${CANONICAL_ORIGIN}&size=256&fg=155dfc"`,
    '  width="256"',
    '  height="256"',
    '  alt="QR code for qrdx.dev"',
    "/>",
  ].join("\n"),
  curl: [
    "# A PNG for slides and documents",
    `curl -o qr.png "${API}/qr?data=${CANONICAL_ORIGIN}&format=png&size=1024"`,
    "",
    "# A vector EPS for print (size is the width in points)",
    `curl -o qr.eps "${API}/qr?data=${CANONICAL_ORIGIN}&format=eps&size=144"`,
  ].join("\n"),
  js: [
    'const link = "https://example.com/menu?table=12&lang=en";',
    "// Encode the data: it holds & and ?",
    "const src =",
    `  "${API}/qr?data=" +`,
    "  encodeURIComponent(link) +",
    '  "&logoIcon=link&level=H";',
    'document.querySelector("#menu-qr").src = src;',
  ].join("\n"),
} as const;

// The request the demo plays (components/sections/product/api-request-demo):
// the image API's real answer, rendered here by the same parsing and
// renderer the route answers with (app/api/v1/qr/route.ts), so the elements
// it streams and the module count in its corner are the response's own.
const DEMO_DATA = CANONICAL_ORIGIN;
const DEMO_QUERY = `data=${DEMO_DATA}&format=svg`;
const { format: _demoFormat, ...DEMO_OPTIONS } = qrImageQuerySchema.parse({
  data: DEMO_DATA,
  format: "svg",
});
const DEMO_RESPONSE = renderQrSvg(DEMO_OPTIONS);
const DEMO_URL = `${API}/qr?${DEMO_QUERY}`;
const DEMO_REQUEST = `GET ${new URL(DEMO_URL).pathname}?${DEMO_QUERY}`;
const DEMO_MODULES = symbolSize({
  value: DEMO_DATA,
  level: DEMO_OPTIONS.level,
});

const LIMIT_ICONS = {
  rate: Timer1,
  cache: Cloud,
  cors: Global,
  private: Lock1,
  scan: ScanBarcode,
  selfHost: Code,
} as const satisfies Record<string, CardIcon>;

export default async function QrCodeApiPage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "qrCodeApi" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const pageUrl = new URL(localizeHref("/qr-code-api", locale), baseUrl);
  const freeDynamicCodes = getPlanLimits("free").dynamicCodes;
  const brands = PRODUCT_FACTS.brandLogos;
  const faqs = [
    {
      question: t("faq.freeQuestion"),
      answer: t("faq.freeAnswer", { perMinute }),
    },
    {
      question: t("faq.logoQuestion"),
      answer: t("faq.logoAnswer", { brands }),
    },
    {
      question: t("faq.formatsQuestion"),
      answer: t("faq.formatsAnswer", { min: QR_SIZE_MIN, max: QR_SIZE_MAX }),
    },
    { question: t("faq.expireQuestion"), answer: t("faq.expireAnswer") },
    {
      question: t("faq.dynamicQuestion"),
      answer: t("faq.dynamicAnswer", { count: freeDynamicCodes }),
    },
    { question: t("faq.googleQuestion"), answer: t("faq.googleAnswer") },
    { question: t("faq.limitQuestion"), answer: t("faq.limitAnswer") },
    { question: t("faq.aiQuestion"), answer: t("faq.aiAnswer") },
  ];
  const facts = [
    t("facts.noKey"),
    t("facts.rateLimit", { perMinute }),
    t("facts.formats"),
    t("facts.openSource"),
  ];
  const limits = [
    {
      icon: LIMIT_ICONS.rate,
      title: t("limits.rateTitle", { perMinute }),
      body: t("limits.rateBody"),
    },
    {
      icon: LIMIT_ICONS.cache,
      title: t("limits.cacheTitle"),
      body: t("limits.cacheBody"),
    },
    {
      icon: LIMIT_ICONS.cors,
      title: t("limits.corsTitle"),
      body: t("limits.corsBody"),
    },
    {
      icon: LIMIT_ICONS.private,
      title: t("limits.privateTitle"),
      body: t("limits.privateBody"),
    },
    {
      icon: LIMIT_ICONS.scan,
      title: t("limits.scanTitle"),
      body: t("limits.scanBody"),
    },
    {
      icon: LIMIT_ICONS.selfHost,
      title: t("limits.selfHostTitle"),
      body: t("limits.selfHostBody"),
    },
  ];
  const cards = [
    {
      title: t("imageCard.title"),
      lines: [
        t("imageCard.noKey"),
        t("imageCard.static"),
        t("imageCard.formats"),
        t("imageCard.limit", { perMinute }),
      ],
      rest: false,
    },
    {
      title: t("restCard.title"),
      lines: [
        t("restCard.key"),
        t("restCard.dynamic"),
        t("restCard.analytics"),
        t("restCard.free", { count: freeDynamicCodes }),
      ],
      rest: true,
    },
  ];

  const params: { name: string; fallback: string; description: string }[] = [
    {
      name: "data",
      fallback: t("paramsRequired"),
      description: t("params.data", { max: QR_DATA_MAX_LENGTH }),
    },
    {
      name: "size",
      fallback: String(QR_DEFAULTS.size),
      description: t("params.size", { min: QR_SIZE_MIN, max: QR_SIZE_MAX }),
    },
    { name: "format", fallback: "svg", description: t("params.format") },
    {
      name: "fg, bg",
      fallback: `${QR_DEFAULTS.fg.slice(1)}, ${QR_DEFAULTS.bg.slice(1)}`,
      description: t("params.colors"),
    },
    {
      name: "body, eye, dot",
      fallback: QR_DEFAULTS.body,
      description: t("params.shapes", { count: PRODUCT_FACTS.bodyPatterns }),
    },
    {
      name: "level",
      fallback: QR_DEFAULTS.level,
      description: t("params.level"),
    },
    {
      name: "margin",
      fallback: String(QR_DEFAULTS.margin),
      description: t("params.margin", { max: QR_MARGIN_MAX }),
    },
    {
      name: "logoIcon",
      fallback: t("paramsNone"),
      description: t("params.logoIcon", { brands }),
    },
    {
      name: "frame, frameText",
      fallback: t("paramsNone"),
      description: t("params.frame"),
    },
    {
      name: "style",
      fallback: t("paramsNone"),
      description: t("params.style"),
    },
  ];

  const more = [
    {
      href: "/docs/developers/google-chart-api",
      key: "googleChart",
      icon: Repeat,
    },
    { href: "/mcp", key: "mcp", icon: MagicStar },
    { href: "/docs/developers/barcode-api", key: "barcode", icon: Barcode },
    { href: "/docs/developers/cli", key: "cli", icon: CommandSquare },
    { href: "/docs/nextjs", key: "react", icon: Code },
  ] as const satisfies readonly { href: string; key: string; icon: CardIcon }[];

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebAPI",
          name: "QRdx QR code image API",
          description: t("metaDescription", { perMinute }),
          url: pageUrl.toString(),
          documentation: new URL(
            "/docs/developers/image-api",
            baseUrl,
          ).toString(),
          isAccessibleForFree: true,
          provider: { "@type": "Organization", name: "QRdx", url: baseUrl },
        }}
      />
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/qr-code-api" },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2")]}
        below={<HeroFacts facts={facts} />}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <SectionLink href="/docs/developers/image-api">
            {t("docs")}
          </SectionLink>
          <SectionLink href="/docs/developers/rest-api">
            {t("restDocs")}
          </SectionLink>
        </div>
      </ToolHero>

      <section aria-labelledby="request" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("demoEyebrow")}>
          <h2 id="request" className={SECTION_TITLE}>
            {t("demoTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("demoDescription")}</p>
        </SectionHeader>
        <div className={RAIL_INSET}>
          <ClientMessages namespaces={["qrCodeApi.demo", "codeSnippet"]}>
            <ApiRequestDemo
              url={DEMO_URL}
              request={DEMO_REQUEST}
              response={DEMO_RESPONSE}
              modules={DEMO_MODULES}
            />
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="builder" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("builderEyebrow")}>
          <h2 id="builder" className={SECTION_TITLE}>
            {t("builderTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("builderDescription")}</p>
        </SectionHeader>
        <div className={RAIL_INSET}>
          <ClientMessages namespaces={["qrCodeApi.builder", "codeSnippet"]}>
            <UrlBuilder
              apiBase={API}
              previewBase="/api/v1"
              formats={qrImageFormats}
              bodies={BODY_PATTERN}
              logoIcons={LOGO_ICON_IDS}
              sizeMin={QR_SIZE_MIN}
              sizeMax={QR_SIZE_MAX}
              dataMax={QR_DATA_MAX_LENGTH}
              perMinute={perMinute}
              initial={{
                ...API_DEFAULTS,
                data: CANONICAL_ORIGIN,
                logoIcon: "none",
              }}
            />
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="examples" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("examplesEyebrow")}>
          <h2 id="examples" className={SECTION_TITLE}>
            {t("examplesTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("examplesDescription")}</p>
        </SectionHeader>
        <ClientMessages namespaces={["codeSnippet"]}>
          {/* Four snippets as one ruled grid, rail to rail. */}
          <div
            className={cn(RAIL_INSET, "grid gap-px bg-border lg:grid-cols-2")}
          >
            {(["markdown", "html", "curl", "js"] as const).map((key) => (
              <div key={key} className={cn("min-w-0 bg-background", CELL_PAD)}>
                <CodeSnippet
                  code={EXAMPLES[key]}
                  label={t(`examples.${key}`)}
                  wrap={key === "markdown"}
                  className="h-full rounded-none"
                />
              </div>
            ))}
          </div>
        </ClientMessages>
      </section>

      <section aria-labelledby="parameters" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("paramsEyebrow")}>
          <h2 id="parameters" className={SECTION_TITLE}>
            {t("paramsTitle")}
          </h2>
          <p className={SECTION_LEDE}>
            {t.rich("paramsDescription", {
              link: (chunks) => (
                <Link
                  href="/docs/developers/image-api#parameters"
                  className={textLinkClass}
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </SectionHeader>
        {/* One table ruled by hairlines, rail to rail, with no box around it. */}
        <div className={cn(RAIL_INSET, "overflow-x-auto")}>
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="font-mono text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-6 py-3 font-normal md:px-8">
                  {t("paramsHeader.name")}
                </th>
                <th scope="col" className="px-6 py-3 font-normal md:px-8">
                  {t("paramsHeader.default")}
                </th>
                <th scope="col" className="px-6 py-3 font-normal md:px-8">
                  {t("paramsHeader.description")}
                </th>
              </tr>
            </thead>
            <tbody className="border-t [&>tr+tr]:border-t">
              {params.map((param) => (
                <tr key={param.name} className="align-top">
                  <th
                    scope="row"
                    className="whitespace-nowrap px-6 py-4 font-mono text-xs font-medium text-foreground md:px-8"
                  >
                    {param.name}
                  </th>
                  <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-muted-foreground md:px-8">
                    {param.fallback}
                  </td>
                  <td className="px-6 py-4 leading-relaxed text-muted-foreground text-pretty md:px-8">
                    {param.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="limits" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("limitsEyebrow")}>
          <h2 id="limits" className={SECTION_TITLE}>
            {t("limitsTitle")}
          </h2>
        </SectionHeader>
        <CardGrid count={limits.length} className={RAIL_INSET}>
          {limits.map(({ icon, title, body }) => (
            <div
              key={title}
              className={cn(cellClass, "flex h-full flex-col gap-3", CELL_PAD)}
            >
              <IconTile icon={icon} />
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className={ITEM_TITLE}>{title}</h3>
                <p
                  className={cn(
                    "text-sm leading-relaxed text-muted-foreground text-pretty",
                    TEXT_MEASURE,
                  )}
                >
                  {body}
                </p>
              </div>
            </div>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="rest" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("restEyebrow")}>
          <h2 id="rest" className={SECTION_TITLE}>
            {t("restTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("restDescription")}</p>
        </SectionHeader>
        {/* The two APIs side by side as one ruled pair, rail to rail. */}
        <div className={cn(RAIL_INSET, "grid gap-px bg-border md:grid-cols-2")}>
          {cards.map((card) => (
            <div
              key={card.title}
              className={cn(
                "flex h-full flex-col gap-4 bg-background",
                TEXT_CELL_PAD,
              )}
            >
              <h3 className={ITEM_TITLE}>{card.title}</h3>
              <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                {card.lines.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <TickCircle
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-foreground/70"
                    />
                    {line}
                  </li>
                ))}
              </ul>
              {card.rest && (
                <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  <Link
                    href="/docs/developers/rest-api"
                    className={textLinkClass}
                  >
                    {t("restLink")}
                  </Link>
                  <Link
                    href="/docs/developers/quickstart"
                    className={textLinkClass}
                  >
                    {t("quickstartLink")}
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="more" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("more")}>
          <h2 id="more" className={SECTION_TITLE}>
            {t("moreTitle")}
          </h2>
        </SectionHeader>
        <CardGrid count={more.length} className={RAIL_INSET}>
          {more.map(({ href, key, icon }) => (
            <LinkCard
              key={key}
              href={href}
              icon={icon}
              title={t(`more.${key}Title`)}
              description={t(`more.${key}Body`)}
              className={CELL_PAD}
            />
          ))}
        </CardGrid>
      </section>

      <FaqList title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}
