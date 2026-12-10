import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight, TickCircle } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  Band,
  Faq,
  PageHero,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { ClientContent } from "@/components/i18n/client-content";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { McpTerminal } from "@/components/mockups/mcp-terminal";
import { CodeSnippet } from "@/components/sections/integrations/code-snippet";
import { ruledGridClass } from "@/components/sections/tools/cards";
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
    <main className="flex w-full flex-col">
      <PageHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/mcp" },
        ]}
        eyebrow={t("crumb")}
        title={t("title")}
        lede={content.intro}
      >
        <div className="hc-btns">
          <LocaleLink className="hc-b sec" href="/docs/developers/mcp">
            {t("docs")}
          </LocaleLink>
          <LocaleLink
            className="hc-b pri"
            href={playgroundHref({ open: "code", lang: "mcp" })}
          >
            {t("playground")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        </div>
        <ul className="qx-facts">
          {(["free", "noKey", "readOnly"] as const).map((fact) => (
            <li key={fact}>
              <TickCircle aria-hidden />
              {t(`facts.${fact}`)}
            </li>
          ))}
        </ul>
      </PageHero>

      {/* The connection itself, on the stage: a tab per app. */}
      <Row inner="hc-stage qx-stage">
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
      </Row>
      <Band />

      <section aria-labelledby="prompts">
        <SectionHead
          id="prompts"
          eyebrow={t("promptsEyebrow")}
          title={t("promptsTitle")}
          sub={t("promptsDescription")}
        />
        <Row>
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
        </Row>
      </section>
      <Band />

      <section aria-labelledby="how">
        <SectionHead
          id="how"
          eyebrow={t("howEyebrow")}
          title={t("howTitle")}
          sub={t("howDescription")}
        />
        {/* The steps beside what they look like in an assistant. */}
        <Row inner="qx-split">
          <ol className="qx-steps">
            {content.steps.map((step, index) => (
              <li key={step.title}>
                <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="qx-split-panel">
            <McpTerminal mcpUrl={MCP_URL} />
          </div>
        </Row>
      </section>
      <Band />

      <section aria-labelledby="setup">
        <SectionHead
          id="setup"
          eyebrow={t("setupEyebrow")}
          title={t("setupTitle")}
          sub={t("setupDescription")}
        />
        <ClientMessages namespaces={["codeSnippet"]}>
          <Row inner="hc-stage qx-snippets">
            <CodeSnippet code={MCP_URL} label={t("setupUrl")} wrap />
            <div className="qx-snippet-grid">
              {SETUP_SNIPPETS.map((snippet) => (
                <CodeSnippet
                  key={snippet.label}
                  code={snippet.code}
                  label={snippet.label}
                  wrap={!snippet.code.includes("\n")}
                />
              ))}
            </div>
          </Row>
        </ClientMessages>
      </section>
      <Band />

      <section aria-labelledby="tools">
        <SectionHead
          id="tools"
          eyebrow={t("toolsEyebrow")}
          title={t("toolsTitle")}
          sub={t.rich("toolsDescription", {
            count: MCP_TOOLS.length,
            link: (chunks) => (
              <LocaleLink href="/docs/developers/mcp">{chunks}</LocaleLink>
            ),
          })}
        />
        {/* One ruled grid of tools; the first spans the row. */}
        <Row>
          <ul className={ruledGridClass(content.tools.length - 1)}>
            {content.tools.map((tool, index) => (
              <li
                key={tool.name}
                className={cn(
                  "qx-tool",
                  index === 0 && "sm:col-span-2 lg:col-span-3",
                )}
              >
                <tool.icon aria-hidden className="hc-ix" />
                <div className="qx-tool-head">
                  <h3>{tool.title}</h3>
                  <code>{tool.name}</code>
                  <span
                    className="qx-tag"
                    data-strong={
                      tool.needsKey || tool.needsSignIn ? "" : undefined
                    }
                  >
                    {tool.needsKey
                      ? t("toolNeedsKey")
                      : tool.needsSignIn
                        ? t("toolNeedsSignIn")
                        : t("toolNoKey")}
                  </span>
                </div>
                <p>{tool.description}</p>
              </li>
            ))}
          </ul>
        </Row>
      </section>
      <Band />

      <Faq title={t("faqTitle")} faqs={content.faqs} />
    </main>
  );
}
