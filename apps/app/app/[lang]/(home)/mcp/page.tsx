import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight2, TickCircle } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ClientContent } from "@/components/i18n/client-content";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link, LocaleLink } from "@/components/i18n/locale-link";
import { McpTerminal } from "@/components/mockups/mcp-terminal";
import { CodeSnippet } from "@/components/sections/integrations/code-snippet";
import { SectionHeader } from "@/components/sections/section-header";
import {
  IconTile,
  ruledGridClass,
  textLinkClass,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { MCP_RULES } from "@/lib/i18n/content-rules";
import { localizeContent } from "@/lib/i18n/content-server";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import {
  claudeCodeCommand,
  mcpConfigSnippets,
  mcpLocalUrl,
  mcpMoreClients,
  mcpServerUrl,
} from "@/lib/mcp-clients";
import { baseUrl } from "@/lib/metadata";
import { playgroundHref } from "@/lib/playground-links";
import {
  MCP_FAQS,
  MCP_INTRO,
  MCP_PROMPTS,
  MCP_STEPS,
  MCP_TOOLS,
} from "./content";
import {
  McpConnect,
  McpConnectView,
  McpPromptGallery,
  McpPromptGalleryView,
} from "./mcp-connect";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "mcp" });
  return localizedMetadata({
    locale,
    path: "/mcp",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
    alternates: {
      types: { "text/markdown": new URL("/mcp.md", baseUrl).toString() },
    },
  });
}

/** Copy the client components show from ./content.ts and lib/mcp-clients. */
const CLIENT_CONTENT = {
  prompts: MCP_PROMPTS,
  clients: mcpMoreClients(mcpServerUrl(baseUrl)),
};

const MCP_URL = mcpServerUrl(baseUrl);
/** Only in local dev: this instance's own endpoint, shown as a hint. */
const LOCAL_MCP_URL = mcpLocalUrl(baseUrl);

/** Setup for the most-used apps, in the page's HTML (the docs show the same). */
const CONFIGS = mcpConfigSnippets(MCP_URL);
const SETUP_SNIPPETS = [
  { label: "Claude Code · Terminal", code: claudeCodeCommand(MCP_URL) },
  { label: `Cursor · ${CONFIGS.cursor.file}`, code: CONFIGS.cursor.code },
  { label: `VS Code · ${CONFIGS.vscode.file}`, code: CONFIGS.vscode.code },
  { label: `mcp-remote · ${CONFIGS.bridge.file}`, code: CONFIGS.bridge.code },
];

export default async function McpPage() {
  const locale = await requireLocale();
  const [t, common, content] = await Promise.all([
    getTranslations({ locale, namespace: "mcp" }),
    getTranslations({ locale, namespace: "common" }),
    localizeContent(
      { intro: MCP_INTRO, steps: MCP_STEPS, tools: MCP_TOOLS, faqs: MCP_FAQS },
      locale,
      MCP_RULES,
    ),
  ]);
  const pageUrl = new URL(localizeHref("/mcp", locale), baseUrl).toString();
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="qr"
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/mcp" },
        ]}
        title={t("title")}
        intro={[content.intro]}
      >
        <ClientMessages namespaces={["mcp.connect"]}>
          <ClientContent data={CLIENT_CONTENT}>
            <Suspense
              fallback={
                <McpConnectView
                  url={MCP_URL}
                  localUrl={LOCAL_MCP_URL}
                  tab="claude"
                />
              }
            >
              <McpConnect url={MCP_URL} localUrl={LOCAL_MCP_URL} />
            </Suspense>
          </ClientContent>
        </ClientMessages>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <ul className="contents">
            {(["free", "noKey", "readOnly"] as const).map((fact) => (
              <li key={fact} className="inline-flex items-center gap-1.5">
                <TickCircle aria-hidden className="size-3.5" />
                {t(`facts.${fact}`)}
              </li>
            ))}
          </ul>
          <Link
            href="/docs/developers/mcp"
            className="inline-flex items-center gap-1 font-medium text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            {t("docs")}
            <ArrowRight2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
          </Link>
          <LocaleLink
            href={playgroundHref({ open: "code", lang: "mcp" })}
            className="inline-flex items-center gap-1 font-medium text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            {t("playground")}
            <ArrowRight2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
          </LocaleLink>
        </div>
      </ToolHero>

      <section aria-labelledby="prompts" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={t("promptsEyebrow")}
          pattern="scan"
          align="start"
        >
          <h2 id="prompts" className={SECTION_TITLE}>
            {t("promptsTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("promptsDescription")}</p>
        </SectionHeader>
        <div className="px-10 py-12 md:py-16">
          <ClientMessages namespaces={["mcp.connect"]}>
            <ClientContent data={CLIENT_CONTENT}>
              <Suspense
                fallback={
                  <McpPromptGalleryView
                    url={MCP_URL}
                    pageUrl={pageUrl}
                    tab="claude"
                  />
                }
              >
                <McpPromptGallery url={MCP_URL} pageUrl={pageUrl} />
              </Suspense>
            </ClientContent>
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="how" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("howEyebrow")} pattern="qr" align="start">
          <h2 id="how" className={SECTION_TITLE}>
            {t("howTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("howDescription")}</p>
        </SectionHeader>
        <div className="grid w-full gap-10 px-10 py-12 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
          <ol className="flex min-w-0 flex-col border-t">
            {content.steps.map((step, index) => (
              <li key={step.title} className="flex gap-4 border-b py-5">
                <span className="pt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className={ITEM_TITLE}>{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <McpTerminal mcpUrl={MCP_URL} />
        </div>
      </section>

      <section aria-labelledby="setup" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("setupEyebrow")} pattern="topo" align="start">
          <h2 id="setup" className={SECTION_TITLE}>
            {t("setupTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("setupDescription")}</p>
        </SectionHeader>
        <ClientMessages namespaces={["codeSnippet"]}>
          <div className="flex flex-col gap-4 px-10 py-12 md:py-16">
            <CodeSnippet code={MCP_URL} label={t("setupUrl")} wrap />
            <div className="grid gap-4 lg:grid-cols-2">
              {SETUP_SNIPPETS.map((snippet) => (
                <CodeSnippet
                  key={snippet.label}
                  code={snippet.code}
                  label={snippet.label}
                  wrap={!snippet.code.includes("\n")}
                />
              ))}
            </div>
          </div>
        </ClientMessages>
      </section>

      <section aria-labelledby="tools" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("toolsEyebrow")} pattern="ramp" align="start">
          <h2 id="tools" className={SECTION_TITLE}>
            {t("toolsTitle")}
          </h2>
          <p className={SECTION_LEDE}>
            {t.rich("toolsDescription", {
              count: MCP_TOOLS.length,
              link: (chunks) => (
                <Link href="/docs/developers/mcp" className={textLinkClass}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </SectionHeader>
        {/* One ruled grid of tools, rail to rail; the first spans the row. */}
        <ul className={cn("mx-6", ruledGridClass(content.tools.length - 1))}>
          {content.tools.map((tool, index) => (
            <li
              key={tool.name}
              className={cn(
                "flex h-full min-w-0 flex-col gap-3 bg-background p-5",
                index === 0 &&
                  "sm:col-span-2 lg:col-span-3 lg:flex-row lg:items-start lg:gap-5",
              )}
            >
              <IconTile icon={tool.icon} />
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <h3 className={ITEM_TITLE}>{tool.title}</h3>
                  <code className="rounded-full border bg-muted/40 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {tool.name}
                  </code>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs",
                      tool.needsKey || tool.needsSignIn
                        ? "border-foreground/20 text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {tool.needsKey
                      ? t("toolNeedsKey")
                      : tool.needsSignIn
                        ? t("toolNeedsSignIn")
                        : t("toolNoKey")}
                  </span>
                </div>
                <p
                  className={cn(
                    "text-sm leading-relaxed text-muted-foreground text-pretty",
                    index === 0 && "max-w-3xl",
                  )}
                >
                  {tool.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <FaqList title={t("faqTitle")} faqs={content.faqs} />
    </main>
  );
}
