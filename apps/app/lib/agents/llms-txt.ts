// /llms.txt (llmstxt.org) for this deployment of the app: an H1, a
// one-paragraph summary in a blockquote, a few key facts, then H2 sections
// of links to what this app serves: its pages, its REST API and MCP server,
// and the docs. No marketing pages, plans or prices: qrdx.dev serves the
// marketing site's own llms.txt, which has them (SITE_GROUPS.agents), so
// this is what a self-hosted copy says about itself. Every number comes from
// the catalogues (lib/product-facts.ts), every link is absolute, and pages
// for features this deployment can't offer are left out. Pure:
// lib/agents/llms-content.ts passes in what this deployment offers;
// tests/lib/agents.test.ts checks it.
import type { FeatureId } from "@repo/availability";
import {
  CANONICAL_ORIGIN,
  DISCORD_INVITE_URL,
  GITHUB_REPO_URL,
  SHADCN_REGISTRY_NAMESPACE,
} from "@repo/config";
import { claudeCodeCommand, mcpServerUrl } from "@/lib/mcp-clients";
import { PRODUCT_FACTS, STYLE_SUMMARY } from "@/lib/product-facts";
import { apiBaseUrl, imageApiUrl } from "./hosts";
import { OPENAPI_PATH } from "./well-known";

export interface LlmsLink {
  title: string;
  /** Root-relative ("/docs/x") or absolute. */
  url: string;
  description?: string;
}

export interface LlmsDocsSection {
  /** The docs tab ("Help", "Guides", …); "" for /docs itself. */
  title: string;
  pages: LlmsLink[];
}

/** An npm package: the version in this repo and the one npm installs. */
export interface NpmRelease {
  name: string;
  repo: string;
  /** npm's `latest`; null when the registry couldn't be reached. */
  published: string | null;
}

export interface LlmsTxtInput {
  origin: URL;
  /**
   * Where the docs are read: `origin` when it serves them (through the docs
   * site), qrdx.dev when it doesn't. Docs links, their Markdown versions and
   * llms-full.txt point there. Defaults to `origin`.
   */
  docsOrigin?: URL;
  /** False for features this deployment can't offer (lib/feature-availability). */
  offers: (feature: FeatureId) => boolean;
  /** False for links to pages this deployment hides (lib/feature-availability). */
  showsPath: (path: string) => boolean;
  docs: LlmsDocsSection[];
  npm: { library: NpmRelease; cli: NpmRelease };
}

/** The H2 sections, in order (tests check them). */
export const LLMS_SECTIONS = [
  "App",
  "Developers",
  "Docs",
  "Help center",
  "Optional",
] as const;

const HELP_TAB = "Help";

export function buildLlmsTxt(input: LlmsTxtInput): string {
  const { origin, offers, showsPath } = input;
  const docsOrigin = input.docsOrigin ?? origin;
  const isDocsUrl = (path: string) =>
    /^\/(?:docs(?:[/.?#]|$)|llms-full\.txt$)/.test(path);
  const abs = (path: string) =>
    new URL(path, isDocsUrl(path) ? docsOrigin : origin).toString();
  const isSite = (url: string) => url.startsWith("/");
  const link = ({ title, url, description }: LlmsLink) =>
    `- [${title}](${isSite(url) ? abs(url) : url})${description ? `: ${description}` : ""}`;
  const links = (items: (LlmsLink | false)[]) =>
    items
      .filter((item): item is LlmsLink => Boolean(item))
      .filter((item) => !isSite(item.url) || showsPath(item.url))
      .map(link);

  const mcpUrl = mcpServerUrl(origin);
  const api = apiBaseUrl(origin);
  const exampleImage = imageApiUrl(origin, {
    data: CANONICAL_ORIGIN,
    format: "svg",
  });
  const npmNote = ({ name, repo, published }: NpmRelease) =>
    published && published !== repo
      ? ` npm's latest is ${name}@${published}; these docs describe ${repo}, which isn't on npm yet.`
      : "";

  const summary = `> QRdx is an open-source QR code platform; this is its app at ${origin.host}. Anyone can design static QR codes in the browser with no signup or watermark (${STYLE_SUMMARY}, ${PRODUCT_FACTS.frames} frames, gradients, logos, and Logo QR or Image QR art) and download PNG, JPG, WebP, SVG, PDF, EPS, GIF, BMP, ICO or TIFF (RGB or CMYK) files. An account adds dynamic QR codes you can change after printing, with scan analytics and hosted mobile pages; its plan on this server decides what else it gets, such as smart routing, link controls, ${offers("customDomains") ? "custom domains, " : ""}teams and webhooks. Developers get a REST API, a keyless QR image API and a remote MCP server here, and a CLI, a React library and a shadcn/ui registry on npm.`;

  const facts = [
    "Key facts:",
    "",
    "- Static QR codes need no account. The content is in the code itself, so they never expire and have no scan limits.",
    `- Dynamic QR codes open a short link on ${origin.host}, so where a code leads can change after it's printed, and each scan is counted.`,
    `- For AI agents: connect the MCP server at \`${mcpUrl}\` (Streamable HTTP, no key), or build image URLs like \`${api}/qr?data=…\` (no key). The REST API at \`${api}\` takes a workspace API key (\`Authorization: Bearer qrdx_…\`, created in Settings; see ${abs("/docs/developers/api-keys")}) or an OAuth 2.0 access token. Its OpenAPI 3.1 document is at ${abs(OPENAPI_PATH)}.`,
    `- QR image API, no key: \`GET ${api}/qr?data=…\` returns an SVG, PNG, WebP, GIF, BMP, ICO, TIFF or EPS QR code with no account, at up to ${PRODUCT_FACTS.imageApiPerMinute} requests a minute per IP address; identical URLs are cached for a year.`,
    `- Can Claude or ChatGPT make a QR code that scans? Yes, with the MCP server at \`${mcpUrl}\`: no key, and the codes it renders are standard QR codes (a chat model drawing one itself rarely scans).`,
    `- Markdown versions: add \`.md\` to any docs URL (for example ${abs("/docs/developers/mcp.md")}); ${abs("/mcp.md")} is Markdown too, and ${abs("/llms-full.txt")} has every docs page in one file.`,
  ].join("\n");

  const app = links([
    {
      title: "Playground (QR code generator)",
      url: "/playground",
      description: `Design and download static QR codes in the browser with no signup: ${STYLE_SUMMARY}, ${PRODUCT_FACTS.frames} frames, colors, gradients, logos and a scan score`,
    },
    {
      title: "QR code scanner",
      url: "/scan",
      description:
        "Scan with a camera or from an image, with a safe-link preview; installs as an app that works offline and, on Android, scans screenshots shared to it",
    },
    {
      title: "QR Sekai (3D QR code scenes)",
      url: "/sekai",
      description: `A small 3D scene that turns to face you as a static QR code for your link, exactly as typed; no account, nothing stored${
        offers("sceneGenerate")
          ? ". A paid workspace can also have AI build a new scene from a description, kept so its share link opens it"
          : ""
      }`,
    },
    offers("aiThemes") && {
      title: "AI theme designer",
      url: "/ai",
      description: "Describe a style and get a QR code theme",
    },
    offers("aiArt") && {
      title: "AI QR code art",
      url: "/ai/art",
      description:
        "Artwork that still scans; needs an account. Also through the REST API and MCP with an API key",
    },
    {
      title: "Community themes",
      url: "/community",
      description: "QR code designs shared by other people",
    },
    {
      title: "Dynamic QR codes",
      url: "/docs/dynamic-qr-codes",
      description:
        "Short links you can point somewhere else after printing, with scan analytics, folders, tags, version history and trash",
    },
    {
      title: "Hosted pages",
      url: "/docs/landing-pages",
      description:
        "Mobile pages at /p/<slug>: link lists, social profiles, business pages, contact cards, menus, coupons, events, app links, forms, product pages, appointments, payments and tips, property listings, pet ID tags, medical IDs, PDFs, images, audio, playlists and video",
    },
    {
      title: "Product pages and GS1 Digital Link",
      url: "/docs/product-pages",
      description:
        "Ingredients, nutrition, certifications and care for a product; on a custom domain, https://<domain>/01/<GTIN> opens the page",
    },
    {
      title: "Forms",
      url: "/docs/forms-and-pages",
      description: "Collect answers on a hosted page",
    },
    {
      title: "Smart routing",
      url: "/docs/smart-routing",
      description:
        "Send scans to different links by device, country, language, time or scan count; A/B tests and UTM tags",
    },
    {
      title: "Precise location and geofencing",
      url: "/docs/precise-location",
      description:
        "Opt-in GPS scan locations, rounded to about 100 m, and routing by area",
    },
    {
      title: "Code controls",
      url: "/docs/code-controls",
      description: "Passwords, schedules, expiry dates and scan limits",
    },
    {
      title: "Analytics and conversions",
      url: "/docs/tracking-and-conversions",
      description: `Scan analytics, retargeting pixels${offers("conversions") ? " and conversion tracking" : ""}`,
    },
    {
      title: "NFC tags and business cards",
      url: "/docs/nfc",
      description:
        "Write a dynamic code's link to an NFC tag or card; taps are counted apart from QR scans",
    },
    {
      title: "Teams",
      url: "/docs/teams",
      description: "Shared workspaces with owner, admin and member roles",
    },
    offers("customDomains") && {
      title: "Custom domains",
      url: "/docs/custom-domains",
      description: "Serve short links from your own domain",
    },
    offers("fileStorage") && {
      title: "File hosting",
      url: "/docs/files",
      description: "Upload PDFs, images and audio for codes and pages",
    },
    {
      title: "Import from other services",
      url: "/docs/migrate",
      description: "Bring links from Bitly, Rebrandly and others",
    },
    {
      title: "Source code",
      url: GITHUB_REPO_URL,
      description:
        "The AGPL-3.0 app, the MIT library and tools, and the commercial ee/ folders. Self-hostable; the ee/ features (single sign-on, audit log, client portal, white-label pages, conversion tracking) need an enterprise agreement in production",
    },
  ]);

  const developers = links([
    {
      title: "Use QRdx with AI agents",
      url: "/docs/developers/ai-agents",
      description:
        "MCP setup for Claude, ChatGPT, Cursor, VS Code and Devin Desktop (formerly Windsurf), install links, the image API for agents, REST API auth and limits",
    },
    {
      title: "REST API",
      url: "/docs/developers/rest-api",
      description: `Dynamic codes, scan analytics, ${offers("conversions") ? "conversions, " : ""}webhook subscriptions and themes under ${api}, with a workspace API key or an OAuth 2.0 access token (authorization code with PKCE)`,
    },
    {
      title: "API keys",
      url: "/docs/developers/api-keys",
      description:
        "qrdx_ keys for your own servers and scripts: scopes, workspaces and roles, expiry and revoking",
    },
    {
      title: "OpenAPI document",
      url: OPENAPI_PATH,
      description:
        "OpenAPI 3.1 description of every REST API endpoint, with schemas, errors and scopes",
    },
    {
      title: "API reference",
      url: "/docs/developers/api",
      description: "One page per endpoint, generated from the OpenAPI document",
    },
    {
      title: "Webhooks",
      url: "/docs/webhooks",
      description:
        "Signed events for scans, code changes and form answers; REST Hooks for Zapier, Make and n8n",
    },
    {
      title: "MCP server",
      url: "/docs/developers/mcp",
      description: `Remote MCP endpoint \`${mcpUrl}\` (Streamable HTTP, no account or key, read-only tools that render QR codes and barcodes and build Wi-Fi, contact, email, SMS and map payloads; signed in to QRdx with OAuth, tools that create dynamic codes, change their destination and report their scans; with an API key, tools that save themes and barcodes and make AI QR art). Claude Code: \`${claudeCodeCommand(mcpUrl)}\``,
    },
    {
      title: "Connect an AI app to the MCP server",
      url: "/mcp",
      description:
        "One-click buttons for Claude, Cursor and VS Code, and configs for other apps",
    },
    {
      title: "AI Catalog",
      url: "/.well-known/ai-catalog.json",
      description: `Discovery document that points to the MCP Server Card at \`${mcpUrl}/server-card\``,
    },
    {
      title: "QR code image API",
      url: "/docs/developers/image-api",
      description: `\`GET ${api}/qr?data=…\` returns an SVG, PNG, WebP, GIF, BMP, ICO, TIFF or EPS QR code; no key; gradients, frames, borders and logo icons through \`style\` (the editor's style JSON)`,
    },
    // Barcodes (lib/barcode, lib/barcodes)
    {
      title: "Barcode API",
      url: "/docs/developers/barcode-api",
      description: `\`GET ${api}/barcode?format=ean13&data=…\` returns an SVG, PNG, JPG, WebP, AVIF, BMP, PDF or EPS barcode in ${PRODUCT_FACTS.barcodeFormats} formats, with check digits worked out or verified; no key. Saved barcodes under \`${api}/barcodes\` with an API key`,
    },
    offers("aiArt") && {
      title: "AI art API",
      url: "/docs/developers/ai-art-api",
      description: `\`POST ${api}/art\` with an API key paints a QR code (text, or a dynamic code by id) into AI artwork, checked to scan, on the workspace's monthly AI art images; about 15-45 s a call. The MCP tool generate_ai_art does the same`,
    },
    {
      title: "Example image API URL",
      url: exampleImage,
      description: "An SVG QR code for https://qrdx.dev",
    },
    {
      title: "CLI",
      url: "/docs/developers/cli",
      description: `\`npx @qrdx/cli generate "https://example.com" -o qr.svg\`: styled codes from a terminal or CI, and \`qrdx batch codes.csv\` for a code per CSV row with no row limit.${npmNote(input.npm.cli)}`,
    },
    {
      title: "React library",
      url: "/docs/getting-started",
      description: `\`npm install qrdx\`: SVG and canvas QR code components, export and scan scoring.${npmNote(input.npm.library)}`,
    },
    {
      title: "shadcn/ui registry",
      url: "/docs/developers/shadcn",
      description: `\`npx shadcn@latest add ${SHADCN_REGISTRY_NAMESPACE}/qr-code\` (or \`npx shadcn@latest add ${abs("/r/qr-code.json")}\`, which older CLI versions also take)`,
    },
    {
      title: "Build an integration",
      url: "/docs/developers/build-an-integration",
      description: "OAuth apps for third-party integrations",
    },
    {
      title: "API catalog",
      url: "/.well-known/api-catalog",
      description: "RFC 9727 list of the APIs with their descriptions",
    },
    {
      title: "Self-hosting",
      url: "/docs/self-hosting",
      description:
        "Run the app on your own server with Docker Compose or Node.js",
    },
  ]);

  const docsLinks = (sections: LlmsDocsSection[]) =>
    links(
      sections.flatMap((section) =>
        section.pages.map((page) => ({
          ...page,
          description:
            section.title && page.description
              ? `${section.title}. ${page.description}`
              : (page.description ?? section.title),
        })),
      ),
    );
  const docs = docsLinks(input.docs.filter((s) => s.title !== HELP_TAB));
  const help = links([
    ...input.docs
      .filter((section) => section.title === HELP_TAB)
      .flatMap((section) => section.pages),
    {
      title: "QRdx Discord",
      url: DISCORD_INVITE_URL,
      description: "Ask a question, share a design or talk to the team",
    },
  ]);

  const optional = links([
    { title: "Full docs in one file", url: "/llms-full.txt" },
    {
      title: "Licence (the app is AGPL-3.0)",
      url: `${GITHUB_REPO_URL}/blob/main/LICENSE`,
    },
    {
      title: "Licence of the qrdx library and @qrdx/cli (MIT)",
      url: `${GITHUB_REPO_URL}/blob/main/packages/qrdx/LICENSE`,
    },
    {
      title: "Licensing overview",
      url: `${GITHUB_REPO_URL}/blob/main/LICENSING.md`,
      description:
        "Which folder is under which license (AGPL-3.0-or-later, MIT or the QRdx Commercial License), and how to get a commercial agreement for the ee/ features",
    },
  ]);

  const sections: Record<(typeof LLMS_SECTIONS)[number], string[]> = {
    App: app,
    Developers: developers,
    Docs: docs,
    "Help center": help,
    Optional: optional,
  };

  return `${[
    "# QRdx",
    summary,
    facts,
    ...LLMS_SECTIONS.filter((name) => sections[name].length > 0).map(
      (name) => `## ${name}\n\n${sections[name].join("\n")}`,
    ),
  ].join("\n\n")}\n`;
}
