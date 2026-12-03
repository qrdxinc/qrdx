// The TypeScript copy scripts/i18n-translate.ts translates into
// messages/content/<locale>.json (lib/i18n/content.ts). Read by the scripts
// and tests only, never by pages: a page passes its own data to
// localizeContent().
//
// Only the copy of this app's own pages: the app's navigation, the editor,
// /mcp, /ai/art, the page types' names the app's search shows and the
// integrations' copy in Settings → Integrations. The marketing pages' copy
// (the generators, the landing pages, barcodes, templates, the integrations
// pages, plugins) is the marketing site's to translate, in its own memories.

import {
  ALLOWANCES as ART_ALLOWANCES,
  STEPS as ART_STEPS,
  VECTOR_STEPS as ART_VECTOR_STEPS,
} from "@/app/[lang]/(home)/ai/art/content";
import {
  MCP_FAQS,
  MCP_INTRO,
  MCP_PROMPTS,
  MCP_STEPS,
  MCP_TOOLS,
} from "@/app/[lang]/(home)/mcp/content";
import { faqItems as artFaqItems } from "@/components/sections/ai-art/faq-items";
import { allIntegrationCopy } from "@/lib/integration-copy";
import { listTemplates } from "@/lib/landing/templates";
import { mcpMoreClients, mcpServerUrl } from "@/lib/mcp-clients";
import { baseUrl } from "@/lib/metadata";
import { type ContentRules, contentStrings } from "./content";
import {
  APP_NAV_CONTENT,
  APP_NAV_RULES,
  EDITOR_CONTENT,
  EDITOR_CONTENT_RULES,
  MCP_RULES,
} from "./content-rules";

export interface ContentSource {
  /** The first segment of each string's context path. */
  namespace: string;
  /** Where the strings appear, for the translator. */
  surface: string;
  /** The English data, with every variant a deployment can render. */
  data: () => unknown;
  rules?: ContentRules;
}

export const CONTENT_SOURCES: readonly ContentSource[] = [
  // i18n-play lane: the signed-in app's navigation (components/app-shell).
  {
    namespace: "appNav",
    surface:
      "the signed-in app's navigation: sidebar group headings and items (1 to 3 words, like menu items: 'Codes', 'Pages & forms', 'Plan & usage'), area titles and 'back to' links. Product names stay in English",
    data: APP_NAV_CONTENT,
    rules: APP_NAV_RULES,
  },
  // i18n-play lane: the editor's type picker (components/editor/content-type-*).
  {
    namespace: "contentTypes",
    surface:
      "the QR code editor's type picker: each content type's short name (1 to 3 words, like a menu item) with a one-line description of what the code opens, and the picker's group names. Brand and product names stay in English",
    data: () => EDITOR_CONTENT,
    rules: EDITOR_CONTENT_RULES,
  },
  {
    namespace: "mcp",
    surface:
      "the MCP server page: connecting QRdx to AI assistants, the steps, each tool's title and description, example prompts people send to their assistant (keep every URL, email, phone number, color code and value exactly), setup steps for more MCP apps, and the FAQ. Tool names in code (design_qr) and app names stay in English",
    // Setup steps quote the server URL: the production one is translated;
    // a self-hosted server's own URL shows its steps in English.
    data: () => ({
      intro: MCP_INTRO,
      steps: MCP_STEPS,
      tools: MCP_TOOLS,
      faqs: MCP_FAQS,
      prompts: MCP_PROMPTS,
      clients: mcpMoreClients(mcpServerUrl(baseUrl)),
    }),
    rules: MCP_RULES,
  },
  {
    namespace: "aiArt",
    surface:
      "the AI QR code art page: how a QR code is repainted by an image model and checked to scan, the vector Logo QR and Image QR modes, and the FAQ. Model and product names stay in English",
    data: () => ({
      steps: ART_STEPS,
      vectorSteps: ART_VECTOR_STEPS,
      faqs: artFaqItems(ART_ALLOWANCES),
    }),
  },
  // The workspace search (components/app-shell/search-actions.ts) names a
  // hosted page's type, e.g. "Menu", through localizeContent().
  {
    namespace: "pageTypes",
    surface:
      "the names of the hosted page types (1 to 3 words, like 'Menu' or 'Coupon'), shown next to each page in the signed-in app's search",
    data: () =>
      Object.fromEntries(
        listTemplates().map((template) => [template.type, template.label]),
      ),
  },
  // Settings → Integrations and each integration's page put the registry's
  // copy in the reader's language (lib/integration-copy-server.ts).
  {
    namespace: "integrations",
    surface:
      "Settings → Integrations in the signed-in app: each connected tool's one-line description, its feature list, what each capability does in QRdx and where to create an API key. Tool, product and plan names (Stripe, Payment Links, HubSpot), API scopes, key prefixes and field values stay exactly as written; menu paths in a tool (Settings → Developer → API keys) keep the tool's English menu names",
    data: allIntegrationCopy,
  },
];

export interface ContentString {
  english: string;
  /** Where it first appears: "<namespace>.<path>". */
  context: string;
  namespace: string;
}

/** Every English string the sources hold, once each, in source order. */
export function contentEnglish(
  sources: readonly ContentSource[] = CONTENT_SOURCES,
): ContentString[] {
  const seen = new Set<string>();
  const out: ContentString[] = [];
  for (const source of sources) {
    const strings = contentStrings(
      source.namespace,
      source.data(),
      source.rules,
    );
    for (const [english, context] of strings) {
      if (seen.has(english)) continue;
      seen.add(english);
      out.push({ english, context, namespace: source.namespace });
    }
  }
  return out;
}
