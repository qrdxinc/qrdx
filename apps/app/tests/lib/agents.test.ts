// Agent-facing surfaces (lib/agents): robots.txt rules, the llms.txt
// structure (this app's own, as a self-hosted copy serves it), the discovery
// documents (MCP Server Card, AI Catalog, RFC 9727 API catalog) and the
// Markdown that pages turn into. The docs' Markdown is the docs site's
// (apps/docs/tests/lib/llm-markdown.test.ts).
import { readFileSync } from "node:fs";
import path from "node:path";
import { DISCORD_INVITE_URL } from "@repo/config";
import { describe, expect, it } from "vitest";
import { MCP_TOOLS } from "@/app/[lang]/(home)/mcp/content";
import { MCP_SERVER_INFO } from "@/app/api/mcp/tools";
import robots from "@/app/robots";
import { apiBaseUrl, imageApiUrl, isOfficialOrigin } from "@/lib/agents/hosts";
import {
  buildLlmsTxt,
  LLMS_SECTIONS,
  type LlmsTxtInput,
} from "@/lib/agents/llms-txt";
import { mcpMarkdown } from "@/lib/agents/markdown-pages";
import { AI_CRAWLERS, DISALLOW } from "@/lib/agents/robots-rules";
import {
  aiCatalog,
  apiCatalog,
  jsonDocument,
  SERVER_CARD_SCHEMA,
  serverCard,
} from "@/lib/agents/well-known";
import { MCP_PUBLIC_URL } from "@/lib/mcp-clients";
import { formatPrice, PRICING } from "@/lib/pricing";
import { PRODUCT_FACTS } from "@/lib/product-facts";

const LOCAL = new URL("http://localhost:3000");
const SELF_HOSTED = new URL("https://qr.example.com");
const selfHosted = { appUrl: "https://qr.example.com" };

/** Every Markdown link target in `text`. */
const linkTargets = (text: string) =>
  [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]);

describe("robots.txt", () => {
  const { rules } = robots();
  const groups = Array.isArray(rules) ? rules : [rules];
  const byAgent = new Map(
    groups.flatMap((group) =>
      [group.userAgent].flat().map((agent) => [agent, group] as const),
    ),
  );

  it("welcomes the AI crawlers and assistants by name", () => {
    for (const agent of [
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "Claude-User",
      "Claude-SearchBot",
      "PerplexityBot",
      "Perplexity-User",
      "Google-Extended",
      "Applebot-Extended",
      "CCBot",
    ]) {
      expect(AI_CRAWLERS).toContain(agent);
      expect(byAgent.get(agent)?.allow).toBe("/");
    }
  });

  it("keeps the app, API and machine paths out of every group", () => {
    expect(byAgent.has("*")).toBe(true);
    for (const group of groups) {
      expect(group.disallow).toEqual(DISALLOW);
    }
    for (const privatePath of [
      "/api/",
      "/dashboard",
      "/settings",
      "/admin",
      "/oauth",
      "/q/",
    ]) {
      expect(DISALLOW).toContain(privatePath);
    }
    // Hosted pages carry their own noindex, which a disallow would hide.
    expect(DISALLOW).not.toContain("/p/");
  });
});

const fixture = (overrides: Partial<LlmsTxtInput> = {}): LlmsTxtInput => ({
  origin: LOCAL,
  offers: () => true,
  showsPath: () => true,
  docs: [
    {
      title: "",
      pages: [{ title: "QRdx docs", url: "/docs", description: "Start" }],
    },
    {
      title: "Help",
      pages: [{ title: "Help center", url: "/docs/help" }],
    },
    {
      title: "Guides",
      pages: [{ title: "Custom domains", url: "/docs/custom-domains" }],
    },
  ],
  npm: {
    library: { name: "qrdx", repo: "0.0.47", published: "0.0.47" },
    cli: { name: "@qrdx/cli", repo: "0.0.5", published: "0.0.5" },
  },
  ...overrides,
});

/**
 * The marketing pages, which qrdx.dev serves from the marketing site (its
 * own llms.txt lists them): this app's llms.txt links none of them.
 */
const MARKETING_PATHS = [
  "/pricing",
  "/pricing.md",
  "/guarantee",
  "/enterprise",
  "/security",
  "/blog",
  "/compare",
  "/customers",
  "/press",
  "/tools",
  "/qr-code-generator",
  "/barcode-generator",
  "/qr-codes-for",
  "/qr-codes-on",
  "/qr-code-api",
  "/dynamic-qr-code",
  "/open-source-qr-code-generator",
  "/custom-domain-qr-codes",
  "/white-label-qr-code-generator",
  "/qr-code-with-logo",
  "/qr-code-frames",
  "/custom-qr-code",
  "/qr-code-no-expiration",
  "/static-qr-code",
  "/review-qr-code",
  "/google-review-qr-code",
  "/yelp-qr-code",
  "/trustpilot-qr-code",
  "/tripadvisor-qr-code",
  "/restaurant-review-qr-code",
  "/salon-review-qr-code",
  "/clinic-review-qr-code",
  "/hotel-review-qr-code",
  "/retail-review-qr-code",
  "/teams",
  "/qr-code-tracking",
  "/integrations",
  "/plugins",
  "/templates",
  "/changelogs",
  "/slack",
  "/telegram",
  "/discord",
  "/legal",
];

describe("llms.txt", () => {
  const text = buildLlmsTxt(fixture());

  it("follows the llmstxt.org layout", () => {
    const lines = text.split("\n");
    expect(lines[0]).toBe("# QRdx");
    expect(lines[2]).toMatch(
      /^> QRdx is an open-source QR code platform; this is its app at localhost:3000\. /,
    );
    expect(text.match(/^# /gm)).toHaveLength(1);
    const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(headings).toEqual([...LLMS_SECTIONS]);
    // Sections hold link lists only.
    const body = text.slice(text.indexOf("\n## "));
    for (const line of body.split("\n")) {
      if (line && !line.startsWith("## ")) expect(line).toMatch(/^- \[/);
    }
  });

  it("links absolutely, to this site or QRdx's own hosts", () => {
    const allowed = [
      LOCAL.origin,
      "https://api.qrdx.dev/",
      "https://github.com/qrdxinc/qrdx",
      DISCORD_INVITE_URL,
    ];
    const targets = linkTargets(text);
    for (const target of targets) {
      expect(allowed.some((prefix) => target.startsWith(prefix))).toBe(true);
    }
    for (const path of [
      "/playground",
      "/scan",
      "/sekai",
      "/ai",
      "/ai/art",
      "/community",
      "/mcp",
      "/openapi.json",
      "/docs/developers/ai-agents",
      "/docs/developers/mcp",
      "/docs/developers/rest-api",
      "/docs/developers/image-api",
      "/docs/developers/cli",
      "/docs/getting-started",
      "/docs/developers/shadcn",
      "/.well-known/ai-catalog.json",
      "/docs/help",
      "/llms-full.txt",
    ]) {
      expect(targets).toContain(`${LOCAL.origin}${path}`);
    }
    expect(text).toContain(`\`${MCP_PUBLIC_URL}\``);
    expect(targets).toContain(
      imageApiUrl(LOCAL, { data: "https://qrdx.dev", format: "svg" }),
    );
  });

  it("links no marketing page, plan or price", () => {
    const paths = linkTargets(text)
      .filter((target) => target.startsWith(LOCAL.origin))
      .map((target) => new URL(target).pathname);
    expect(paths).not.toContain("/");
    for (const page of MARKETING_PATHS) {
      expect(
        paths.filter((path) => path === page || path.startsWith(`${page}/`)),
        page,
      ).toEqual([]);
    }
    for (const plan of ["pro", "business"] as const) {
      expect(text).not.toContain(
        formatPrice(PRICING[plan].month.amounts.USD, "USD"),
      );
    }
    expect(text).not.toMatch(/Never-Hostage|When to choose something else/);
  });

  it("describes the deployment it's on", () => {
    const selfHostedText = buildLlmsTxt(fixture({ origin: SELF_HOSTED }));
    expect(selfHostedText).toContain("this is its app at qr.example.com.");
    expect(selfHostedText).toContain(
      "Dynamic QR codes open a short link on qr.example.com,",
    );
    for (const path of ["/playground", "/mcp", "/scan", "/openapi.json"]) {
      expect(linkTargets(selfHostedText)).toContain(
        `${SELF_HOSTED.origin}${path}`,
      );
    }
  });

  it("gives the shadcn install by @qrdx name and by URL", () => {
    expect(text).toContain("`npx shadcn@latest add @qrdx/qr-code`");
    expect(text).toContain(
      `\`npx shadcn@latest add ${LOCAL.origin}/r/qr-code.json\``,
    );
  });

  it("takes product counts from the catalogues, never from the source", () => {
    expect(text).toContain(
      `${PRODUCT_FACTS.bodyPatterns} body patterns, ${PRODUCT_FACTS.eyeShapes} corner-eye shapes and ${PRODUCT_FACTS.eyeCentres} eye centers, ${PRODUCT_FACTS.frames} frames`,
    );
    expect(text).toContain(`in ${PRODUCT_FACTS.barcodeFormats} formats`);
    const source = readFileSync(
      path.resolve(import.meta.dirname, "../../lib/agents/llms-txt.ts"),
      "utf8",
    );
    expect(source).not.toMatch(
      /\b\d+\s+(?:body patterns|corner-eye|eye cent(?:er|re)s|frames|content types|formats|requests a minute)/,
    );
  });

  it("states the image API and the MCP answer as quotable facts", () => {
    expect(text).toContain(
      `at up to ${PRODUCT_FACTS.imageApiPerMinute} requests a minute per IP address`,
    );
    expect(text).toContain("Can Claude or ChatGPT make a QR code that scans?");
  });

  it("leaves out what this deployment can't offer", () => {
    const off = new Set([
      "customDomains",
      "aiArt",
      "aiThemes",
      "conversions",
      "sceneGenerate",
    ]);
    const limited = buildLlmsTxt(
      fixture({
        offers: (feature) => !off.has(feature),
        showsPath: (p) => !p.startsWith("/docs/custom-domains"),
      }),
    );
    expect(limited).not.toMatch(/custom domains/i);
    expect(limited).not.toContain("/ai/art");
    expect(limited).not.toContain(`${LOCAL.origin}/ai)`);
    expect(limited).not.toMatch(/AI art/);
    expect(limited).toContain("): Scan analytics, retargeting pixels\n");
    expect(limited).not.toContain("build a new scene");
    expect(limited).toContain("exactly as typed; no account, nothing stored\n");
    // All of them are there where they're offered.
    expect(text).toMatch(/custom domains/i);
    expect(text).toContain(`${LOCAL.origin}/ai/art)`);
    expect(text).toContain(
      "A paid workspace can also have AI build a new scene from a description",
    );
    expect(text).toContain(
      "): Scan analytics, retargeting pixels and conversion tracking\n",
    );
  });

  it("puts help pages under Help center and the rest under Docs", () => {
    const docs = text.slice(text.indexOf("## Docs"), text.indexOf("## Help"));
    const help = text.slice(
      text.indexOf("## Help center"),
      text.indexOf("## Optional"),
    );
    expect(docs).toContain("/docs/custom-domains");
    expect(docs).not.toContain("/docs/help");
    expect(help).toContain("/docs/help");
  });

  it("says when npm is behind the docs, and only then", () => {
    expect(text).not.toContain("isn't on npm yet");
    const behind = buildLlmsTxt(
      fixture({
        npm: {
          library: { name: "qrdx", repo: "0.0.47", published: "0.0.46" },
          cli: { name: "@qrdx/cli", repo: "0.0.5", published: null },
        },
      }),
    );
    expect(behind).toContain(
      "npm's latest is qrdx@0.0.46; these docs describe 0.0.47",
    );
    expect(behind).not.toContain("@qrdx/cli@");
  });

  it("links the docs on qrdx.dev when this deployment has no docs site", () => {
    const docsElsewhere = buildLlmsTxt(
      fixture({
        origin: SELF_HOSTED,
        docsOrigin: new URL("https://qrdx.dev"),
      }),
    );
    const targets = linkTargets(docsElsewhere);
    for (const path of [
      "/docs",
      "/docs/help",
      "/docs/developers/mcp",
      "/docs/self-hosting",
      "/llms-full.txt",
    ]) {
      expect(targets).toContain(`https://qrdx.dev${path}`);
      expect(targets).not.toContain(`${SELF_HOSTED.origin}${path}`);
    }
    expect(docsElsewhere).toContain("https://qrdx.dev/docs/developers/mcp.md");
    // Everything else stays on the deployment.
    for (const path of ["/playground", "/mcp", "/mcp.md", "/openapi.json"]) {
      expect(docsElsewhere).toContain(`${SELF_HOSTED.origin}${path}`);
    }
  });
});

describe("discovery documents", () => {
  it("serves an MCP Server Card that matches the server", () => {
    const card = serverCard(LOCAL);
    expect(card.$schema).toBe(SERVER_CARD_SCHEMA);
    expect(card.name).toBe(`dev.qrdx/${MCP_SERVER_INFO.name}`);
    expect(card.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(card.version).toBe(MCP_SERVER_INFO.version);
    expect(card.description.length).toBeLessThanOrEqual(100);
    expect(card.remotes).toEqual([
      expect.objectContaining({ type: "streamable-http", url: MCP_PUBLIC_URL }),
    ]);
    expect(card.remotes?.[0].supportedProtocolVersions?.length).toBeGreaterThan(
      0,
    );
  });

  it("points a self-hosted instance at its own endpoints", () => {
    expect(isOfficialOrigin(SELF_HOSTED, selfHosted)).toBe(false);
    expect(apiBaseUrl(SELF_HOSTED, selfHosted)).toBe(
      "https://qr.example.com/api/v1",
    );
    const card = serverCard(SELF_HOSTED, selfHosted);
    expect(card.name).toBe("com.example.qr/qrdx");
    expect(card.remotes?.[0].url).toBe("https://qr.example.com/api/mcp");
    const catalog = aiCatalog(SELF_HOSTED, selfHosted);
    expect(catalog.entries[0]).toMatchObject({
      identifier: "urn:air:qr.example.com:mcp:qrdx",
      url: "https://qr.example.com/api/mcp/server-card",
    });
  });

  it("lists the REST API and the MCP server in the API catalog", () => {
    const { linkset } = apiCatalog(LOCAL);
    expect(linkset.map((entry) => entry.anchor)).toEqual([
      "https://api.qrdx.dev/v1",
      MCP_PUBLIC_URL,
    ]);
    expect(linkset[0]["service-desc"][0].href).toBe(
      "https://qrdx.dev/openapi.json",
    );
  });

  it("answers with CORS, caching and a working ETag", async () => {
    const first = jsonDocument(
      new Request("https://qrdx.dev/x"),
      { a: 1 },
      "application/json",
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("access-control-allow-origin")).toBe("*");
    expect(first.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(JSON.parse(await first.text())).toEqual({ a: 1 });
    const etag = first.headers.get("etag") ?? "";
    expect(etag).toMatch(/^".+"$/);
    const again = jsonDocument(
      new Request("https://qrdx.dev/x", { headers: { "If-None-Match": etag } }),
      { a: 1 },
      "application/json",
    );
    expect(again.status).toBe(304);
  });
});

describe("Markdown versions of pages", () => {
  it("renders the MCP page with every tool and install path", () => {
    const text = mcpMarkdown(LOCAL);
    expect(text).toContain(`\`${MCP_PUBLIC_URL}\``);
    expect(text).toContain("cursor://anysphere.cursor-deeplink/mcp/install");
    expect(text).toContain("claude mcp add --transport http qrdx");
    for (const tool of MCP_TOOLS) expect(text).toContain(`\`${tool.name}\``);
  });
});
