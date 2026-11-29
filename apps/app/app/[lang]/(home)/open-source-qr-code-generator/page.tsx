import { ENTERPRISE_EMAIL } from "@repo/config";
import { GithubLogo } from "@repo/design-system/components/icons";
import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import {
  ArrangeHorizontal,
  Book1,
  Code1,
  Driver,
  Edit2,
  Global,
  MessageProgramming,
  ShieldTick,
  TickCircle,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
  TEXT_MEASURE,
} from "@/components/sections/frame";
import { CodeSnippet } from "@/components/sections/integrations/code-snippet";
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
import { siteConfig } from "@/config/site";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { getPlanLimits } from "@/lib/plans";
import { organizationId } from "@/lib/seo-schema";

// /open-source-qr-code-generator: the landing page for "open source QR code
// generator", "self-hosted QR code generator" and "QR code generator
// GitHub". It explains what's open and under which license, and links the
// self-hosting guide (/docs/self-hosting) for the steps instead of repeating
// them. Sources:
// - licenses: LICENSING.md, LICENSE, the LICENSE files in packages/qrdx,
//   packages/cli, plugins/*, skills/generate-qr and
//   packages/docs-assets/registry/qrdx, the LICENSE.md files in the ee/
//   folders, and the README's License section (MIT from qrdx 0.0.47 and
//   @qrdx/cli 0.0.5)
// - enterprise agreements for the ee/ features: /enterprise and
//   ENTERPRISE_EMAIL (@repo/config)
// - self-hosting: apps/docs/content/docs/self-hosting.mdx and the README; the Free
//   limits without payments: apps/docs/content/docs/plans-and-limits.mdx
// - the name and logo: TRADEMARK.md; contributing: CONTRIBUTING.md
// - the shutdown promise: the Never-Hostage Guarantee (/guarantee)

const PATH = "/open-source-qr-code-generator";

const REPO = siteConfig.links.github;
const blob = (file: string) => `${REPO}/blob/main/${file}`;

const FREE = getPlanLimits("free");

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "openSource" });
  return localizedMetadata({
    locale,
    path: PATH,
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

const PARTS = [
  {
    key: "app",
    folder: "apps/app",
    license: "AGPL-3.0-or-later",
    href: blob("LICENSE"),
  },
  {
    key: "library",
    folder: "packages/qrdx",
    license: "MIT",
    href: blob("packages/qrdx/LICENSE"),
  },
  {
    key: "cli",
    folder: "packages/cli",
    license: "MIT",
    href: blob("packages/cli/LICENSE"),
  },
  {
    key: "plugins",
    folder: "plugins/*",
    license: "MIT",
    href: `${REPO}/tree/main/plugins`,
  },
  {
    key: "skill",
    folder: "skills/generate-qr",
    license: "MIT",
    href: blob("skills/generate-qr/LICENSE"),
  },
  {
    key: "registry",
    folder: "packages/docs-assets/registry/qrdx",
    license: "MIT",
    href: blob("packages/docs-assets/registry/qrdx/LICENSE"),
  },
  {
    key: "ee",
    folder: "apps/app/ee, packages/auth/ee",
    license: null,
    href: blob("apps/app/ee/LICENSE.md"),
  },
] as const;

const DOCKER = [
  `git clone ${REPO}.git && cd qrdx`,
  "cp .env.example .env   # set BETTER_AUTH_SECRET and a sign-in method",
  "docker compose up -d --build",
].join("\n");

const LIBRARY = [
  "# React components",
  "npm install qrdx",
  "",
  "# A QR code from a terminal or CI",
  'npx @qrdx/cli generate "https://example.com" -o qr.svg',
].join("\n");

export default async function OpenSourcePage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "openSource" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const pageUrl = new URL(localizeHref(PATH, locale), baseUrl).toString();
  const values = { count: FREE.dynamicCodes, pages: FREE.landingPages };

  const facts = [
    t("facts.agpl"),
    t("facts.mit"),
    t("facts.selfHost"),
    t("facts.noAccount"),
  ];

  const ways = [
    {
      key: "hosted",
      icon: Global,
      links: [
        { href: "/playground", label: t("ways.hostedLink") },
        { href: "/pricing", label: t("ways.hostedLink2") },
      ],
    },
    {
      key: "selfHost",
      icon: Driver,
      links: [{ href: "/docs/self-hosting", label: t("ways.selfHostLink") }],
    },
    {
      key: "library",
      icon: Code1,
      links: [
        { href: "/docs/getting-started", label: t("ways.libraryLink") },
        { href: "/docs/developers/cli", label: t("ways.libraryLink2") },
      ],
    },
  ] as const;

  const licenses = [
    { key: "agpl", href: blob("LICENSE") },
    { key: "mit", href: blob("packages/qrdx/LICENSE") },
    { key: "ee", href: blob("apps/app/ee/LICENSE.md") },
    { key: "trademark", href: blob("TRADEMARK.md") },
  ] as const;

  const contributeLinks = [
    { key: "contributing", href: blob("CONTRIBUTING.md") },
    {
      key: "goodFirst",
      href: `${REPO}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`,
    },
    { key: "discussions", href: `${REPO}/discussions/categories/q-a` },
    { key: "security", href: blob("SECURITY.md") },
  ] as const;

  const more = [
    { href: "/dynamic-qr-code", key: "dynamic", icon: Edit2 },
    { href: "/qr-code-api", key: "api", icon: Code1 },
    { href: "/mcp", key: "mcp", icon: MessageProgramming },
    { href: "/compare", key: "compare", icon: ArrangeHorizontal },
    { href: "/guarantee", key: "guarantee", icon: ShieldTick },
  ] as const satisfies readonly { href: string; key: string; icon: CardIcon }[];

  const faqs = (
    [
      "open",
      "github",
      "free",
      "need",
      "closed",
      "changes",
      "name",
      "shutdown",
    ] as const
  ).map((key) => ({
    question: t(`faq.${key}Question`),
    answer: t(`faq.${key}Answer`),
  }));

  const externalLink = (href: string, label: ReactNode) => (
    <a
      href={href}
      className={textLinkClass}
      rel="noopener noreferrer"
      target="_blank"
    >
      {label}
    </a>
  );

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareSourceCode",
          name: "QRdx",
          description: t("metaDescription"),
          url: pageUrl,
          codeRepository: REPO,
          license: "https://www.gnu.org/licenses/agpl-3.0.html",
          programmingLanguage: "TypeScript",
          runtimePlatform: "Node.js 22",
          isAccessibleForFree: true,
          author: { "@id": organizationId },
          publisher: { "@id": organizationId },
        }}
      />
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: PATH },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2")]}
        below={<HeroFacts facts={facts} />}
      >
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <a href={REPO} rel="noopener" target="_blank">
              <GithubLogo aria-hidden className="size-4" />
              {t("githubCta")}
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link href="/docs/self-hosting">
              <Book1 aria-hidden className="size-4" />
              {t("selfHostCta")}
            </Link>
          </Button>
        </div>
      </ToolHero>

      <section aria-labelledby="parts" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("partsEyebrow")}>
          <h2 id="parts" className={SECTION_TITLE}>
            {t("partsTitle")}
          </h2>
          <p className={SECTION_LEDE}>
            {t.rich("partsDescription", {
              link: (chunks) => externalLink(blob("LICENSING.md"), chunks),
            })}
          </p>
        </SectionHeader>
        {/* One table ruled by hairlines, rail to rail, with no box around it. */}
        <div className={cn(RAIL_INSET, "overflow-x-auto")}>
          <table className="w-full text-left text-sm md:min-w-[40rem]">
            <thead className="font-mono text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-6 py-3 font-normal md:px-8">
                  {t("partsHeader.part")}
                </th>
                <th
                  scope="col"
                  className="hidden px-6 py-3 font-normal md:table-cell md:px-8"
                >
                  {t("partsHeader.folder")}
                </th>
                <th scope="col" className="px-6 py-3 font-normal md:px-8">
                  {t("partsHeader.license")}
                </th>
              </tr>
            </thead>
            <tbody className="border-t [&>tr+tr]:border-t">
              {PARTS.map((part) => (
                <tr key={part.key} className="align-top">
                  <th scope="row" className="px-6 py-4 font-normal md:px-8">
                    <span className="block font-medium text-foreground">
                      {t(`parts.${part.key}Name`)}
                    </span>
                    <span className="mt-0.5 block leading-relaxed text-muted-foreground text-pretty">
                      {t(`parts.${part.key}Body`)}
                    </span>
                    {/* Phones drop the folder column; it shows here. */}
                    <span className="mt-1 block font-mono text-xs text-muted-foreground md:hidden">
                      {part.folder}
                    </span>
                  </th>
                  <td className="hidden px-6 py-4 font-mono text-xs text-muted-foreground md:table-cell md:px-8">
                    {part.folder}
                  </td>
                  <td className="px-6 py-4 md:whitespace-nowrap md:px-8">
                    {externalLink(part.href, part.license ?? t("eeLicense"))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={cn(RAIL_INSET, "border-t")}>
          <p className="max-w-3xl px-6 py-6 text-sm leading-relaxed text-muted-foreground text-pretty md:px-8">
            {t("eeNote")}{" "}
            {t.rich("eeAgreement", {
              email: ENTERPRISE_EMAIL,
              link: (chunks) => (
                <Link href="/enterprise" className={textLinkClass}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </div>
      </section>

      <section aria-labelledby="ways" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("waysEyebrow")}>
          <h2 id="ways" className={SECTION_TITLE}>
            {t("waysTitle")}
          </h2>
        </SectionHeader>
        <CardGrid count={ways.length} className={RAIL_INSET}>
          {ways.map((way) => (
            <div
              key={way.key}
              className={cn(cellClass, "flex h-full flex-col gap-3", CELL_PAD)}
            >
              <IconTile icon={way.icon} />
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className={ITEM_TITLE}>{t(`ways.${way.key}Title`)}</h3>
                <p
                  className={cn(
                    "text-sm leading-relaxed text-muted-foreground text-pretty",
                    TEXT_MEASURE,
                  )}
                >
                  {t(`ways.${way.key}Body`, values)}
                </p>
              </div>
              <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {way.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={textLinkClass}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="run" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={t("runEyebrow")}
          action={
            <SectionLink href="/docs/self-hosting">{t("runLink")}</SectionLink>
          }
        >
          <h2 id="run" className={SECTION_TITLE}>
            {t("runTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("runDescription")}</p>
        </SectionHeader>
        <ClientMessages namespaces={["codeSnippet"]}>
          {/* The two ways to run it, then what to know, as one ruled grid. */}
          <div
            className={cn(RAIL_INSET, "grid gap-px bg-border lg:grid-cols-2")}
          >
            {(
              [
                [DOCKER, t("runLabels.docker")],
                [LIBRARY, t("runLabels.library")],
              ] as const
            ).map(([code, label]) => (
              <div
                key={label}
                className={cn("min-w-0 bg-background", CELL_PAD)}
              >
                <CodeSnippet
                  code={code}
                  label={label}
                  className="h-full rounded-none"
                />
              </div>
            ))}
            <ul
              className={cn(
                "flex flex-col gap-2 bg-background text-sm text-muted-foreground lg:col-span-2",
                CELL_PAD,
              )}
            >
              {(["signIn", "postgres", "limits"] as const).map((note) => (
                <li key={note} className="flex items-start gap-2">
                  <TickCircle
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-foreground/70"
                  />
                  <span className="max-w-3xl text-pretty">
                    {t(`runNotes.${note}`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </ClientMessages>
      </section>

      <section aria-labelledby="licenses" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("licenseEyebrow")}>
          <h2 id="licenses" className={SECTION_TITLE}>
            {t("licenseTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("licenseNote")}</p>
        </SectionHeader>
        <CardGrid count={licenses.length} className={RAIL_INSET}>
          {licenses.map((license) => (
            <div
              key={license.key}
              className={cn(cellClass, "flex h-full flex-col gap-2", CELL_PAD)}
            >
              <h3 className={ITEM_TITLE}>
                {t(`licenses.${license.key}Title`)}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {license.key === "trademark"
                  ? t.rich("licenses.trademarkBody", {
                      link: (chunks) => externalLink(license.href, chunks),
                    })
                  : t(`licenses.${license.key}Body`)}
              </p>
            </div>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="contribute" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("contributeEyebrow")}>
          <h2 id="contribute" className={SECTION_TITLE}>
            {t("contributeTitle")}
          </h2>
        </SectionHeader>
        <div className={cn(RAIL_INSET, "grid gap-px bg-border lg:grid-cols-2")}>
          <div
            className={cn("flex flex-col gap-4 bg-background", TEXT_CELL_PAD)}
          >
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              {t("contributeBody")}
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {contributeLinks.map((link) => (
                <li key={link.key}>
                  {externalLink(link.href, t(`contributeLinks.${link.key}`))}
                </li>
              ))}
            </ul>
          </div>
          <div
            className={cn("flex flex-col gap-2 bg-background", TEXT_CELL_PAD)}
          >
            <h3 className={ITEM_TITLE}>{t("stackTitle")}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              {t("stackBody")}
            </p>
          </div>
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
