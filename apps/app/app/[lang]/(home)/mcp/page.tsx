import { localizeHref } from "@repo/i18n/paths";
import { Add, ArrowRight, TickCircle } from "iconsax-reactjs";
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
import { QRCodeSVG } from "qrdx";
import { CodeSnippet } from "@/components/sections/integrations/code-snippet";
import { McpHeroStory } from "@/components/sections/mcp/mcp-hero-story";
import { McpSteps } from "@/components/sections/mcp/mcp-steps";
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
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import { encodeEmail } from "@/utils/qr-content-encoder";
import {
  MCP_FAQS,
  MCP_INTRO,
  MCP_PROMPTS,
  MCP_STEPS,
  MCP_TOOL_GROUPS,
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

/** The steps' prompt ("Feedback by email") and the code it gets back. */
const STEPS_PROMPT = 7;
const MCP_STEPS_CODE = encodeEmail({
  type: "email",
  recipient: "feedback@example.com",
  subject: "Store feedback",
});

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
      {
        intro: MCP_INTRO,
        steps: MCP_STEPS,
        tools: MCP_TOOLS,
        faqs: MCP_FAQS,
        prompts: MCP_PROMPTS.map((item) => item.prompt),
      },
      locale,
      MCP_RULES,
    ),
  ]);
  const pageUrl = new URL(localizeHref("/mcp", locale), baseUrl).toString();
  return (
    <main className="flex w-full flex-col">
      <PageHero
        aside={<McpHeroStory prompts={content.prompts} />}
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/mcp" },
        ]}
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
          title={t("howTitle")}
          sub={t("howDescription")}
        />
        {/* The three steps, each with what it looks like, played in turn. */}
        <Row>
          <McpSteps
            code={
              <QRCodeSVG
                aria-hidden="true"
                bgColor="#ffffff"
                bodyPattern={QR_DEFAULTS.body}
                cornerEyeDotPattern={QR_DEFAULTS.dot}
                cornerEyePattern={QR_DEFAULTS.eye}
                fgColor="#0b0b0c"
                level="Q"
                margin={2}
                size={132}
                value={MCP_STEPS_CODE}
              />
            }
            command={claudeCodeCommand(MCP_URL)}
            connected={t("story.connected")}
            prompt={content.prompts[STEPS_PROMPT] ?? ""}
            steps={content.steps}
          />
        </Row>
      </section>
      <Band />

      <section aria-labelledby="setup">
        <SectionHead
          id="setup"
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
          title={t("toolsTitle")}
          sub={t.rich("toolsDescription", {
            count: MCP_TOOLS.length,
            signIn: MCP_TOOLS.filter((tool) => tool.needsSignIn).length,
            keyed: MCP_TOOLS.filter((tool) => tool.needsKey).length,
            link: (chunks) => (
              <LocaleLink href="/docs/developers/mcp">{chunks}</LocaleLink>
            ),
          })}
        />
        {/* The tools by what they're for: a line each, the details under it. */}
        {MCP_TOOL_GROUPS.map((group) => (
          <Row inner="qx-tg" key={group}>
            <div className="qx-tg-head">
              <h3>{t(`toolGroups.${group}.title`)}</h3>
              <p>{t(`toolGroups.${group}.text`)}</p>
            </div>
            <ul className="qx-tg-list">
              {content.tools
                .filter((tool) => tool.group === group)
                .map((tool) => (
                  <li key={tool.name}>
                    <details>
                      <summary>
                        <tool.icon aria-hidden className="hc-ix" />
                        <span className="qx-tg-name">
                          <b>{tool.title}</b>
                          <code>{tool.name}</code>
                          {(tool.needsKey || tool.needsSignIn) && (
                            <span className="qx-tag" data-strong="">
                              {tool.needsKey
                                ? t("toolNeedsKey")
                                : t("toolNeedsSignIn")}
                            </span>
                          )}
                        </span>
                        <span className="qx-tg-line">{tool.summary}</span>
                        <Add aria-hidden className="qx-tg-x" />
                      </summary>
                      <p>{tool.description}</p>
                    </details>
                  </li>
                ))}
            </ul>
          </Row>
        ))}
      </section>
      <Band />

      <Faq title={t("faqTitle")} faqs={content.faqs} />
    </main>
  );
}
