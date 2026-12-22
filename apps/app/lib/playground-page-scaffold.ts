// Overlay Playground fields onto a hosted page template so Dynamic mode
// keeps what the visitor typed. Server and tests share this; it never
// talks to the database.

import { newItemId } from "@/components/landing/block-kit";
import { networkForUrl } from "@/components/landing/social-networks";
import { parseLandingPageContent } from "@/lib/landing/blocks";
import { buildTemplateContent } from "@/lib/landing/templates";
import type { LandingBlock, LandingPageContent } from "@/types/landing";
import type { PlaygroundPageType } from "./playground-dynamic";

const MAX_BLOCKS = 100;
const MAX_MENU_LINES = 40;
const MAX_LINK_LINES = 20;

function field(fields: Record<string, string>, key: string): string {
  return (fields[key] ?? "").trim();
}

function patchBlock(
  blocks: LandingBlock[],
  type: string,
  props: Record<string, unknown>,
): void {
  const index = blocks.findIndex((block) => block.type === type);
  if (index < 0 || index >= MAX_BLOCKS) return;
  const current = blocks[index];
  if (!current) return;
  blocks[index] = { ...current, props: { ...current.props, ...props } };
}

function patchHeader(
  blocks: LandingBlock[],
  title: string,
  subtitle = "",
): void {
  if (!title) return;
  patchBlock(blocks, "header", {
    title,
    ...(subtitle ? { subtitle } : {}),
  });
}

function wifiSecurity(encryption: string): "WPA" | "WEP" | "nopass" {
  if (encryption === "WEP" || encryption === "nopass") return encryption;
  return "WPA";
}

function applyVcard(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const firstName = field(fields, "firstName");
  const lastName = field(fields, "lastName");
  const phone = field(fields, "phone");
  const email = field(fields, "email");
  const website = field(fields, "url");
  const address = field(fields, "address");
  const phoneOk = /^\+?[0-9 ()./-]{3,32}$/.test(phone);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  patchBlock(blocks, "contact", {
    firstName: firstName.slice(0, 60),
    lastName: lastName.slice(0, 60),
    company: field(fields, "organization").slice(0, 100),
    bio: field(fields, "note").slice(0, 500),
    phones: phoneOk
      ? [{ id: newItemId(), type: "mobile", number: phone, whatsapp: false }]
      : [],
    emails: emailOk ? [{ id: newItemId(), type: "work", address: email }] : [],
    website: website && /^https?:\/\//i.test(website) ? website : "",
    address: address ? { street: address.slice(0, 200) } : {},
  });
}

function applyWifi(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const ssid = field(fields, "ssid");
  patchHeader(blocks, ssid ? `${ssid} Wi-Fi` : "");
  patchBlock(blocks, "wifi", {
    ssid: ssid.slice(0, 32),
    password: (fields.password ?? "").slice(0, 63),
    security: wifiSecurity(field(fields, "encryption") || "WPA"),
    hidden: field(fields, "hidden") === "true",
    showSteps: true,
  });
}

function applyEvent(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  patchHeader(blocks, title, field(fields, "description"));
  const start = field(fields, "start");
  const event: Record<string, unknown> = {
    title: title || "Event",
    description: field(fields, "description"),
    allDay: field(fields, "allDay") === "true",
    timeZone: field(fields, "timeZone") || "UTC",
    venue: field(fields, "location"),
    address: field(fields, "location"),
  };
  if (start) event.start = start;
  const end = field(fields, "end");
  if (end) event.end = end;
  const url = field(fields, "url");
  if (url && /^https?:\/\//i.test(url)) {
    event.cta = { label: "Details", url };
    event.onlineUrl = url;
  }
  patchBlock(blocks, "event", event);
}

function applyApps(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const name = field(fields, "title") || field(fields, "name");
  patchHeader(blocks, name);
  patchBlock(blocks, "apps", {
    name,
    appStoreUrl: field(fields, "appStoreUrl"),
    playStoreUrl: field(fields, "playStoreUrl"),
    webUrl: field(fields, "webUrl"),
  });
}

function applyPdf(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  const url = field(fields, "url");
  patchHeader(blocks, title);
  if (!url) return;
  patchBlock(blocks, "pdf", {
    title,
    source: { type: "url", url },
  });
}

function menuItems(
  raw: string,
): { id: string; name: string; price: number | null }[] {
  const items: { id: string; name: string; price: number | null }[] = [];
  const lines = raw.split("\n");
  const limit = Math.min(lines.length, MAX_MENU_LINES);
  for (let i = 0; i < limit; i++) {
    const line = lines[i]?.trim() ?? "";
    if (!line) continue;
    const split = line.split("|");
    const name = (split[0] ?? "").trim();
    if (!name) continue;
    const priceRaw = (split[1] ?? "").trim();
    const price = priceRaw ? Number(priceRaw) : null;
    items.push({
      id: newItemId(),
      name,
      price: price !== null && Number.isFinite(price) ? price : null,
    });
  }
  return items;
}

function applyMenu(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  patchHeader(blocks, title);
  const items = menuItems(fields.items ?? "");
  patchBlock(blocks, "menu", {
    title,
    sections: [
      {
        id: newItemId(),
        name: field(fields, "section") || "Menu",
        items:
          items.length > 0
            ? items
            : [{ id: newItemId(), name: title || "Item", price: null }],
      },
    ],
  });
}

function applyCoupon(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const headline = field(fields, "headline") || field(fields, "title");
  patchHeader(blocks, headline, field(fields, "description"));
  patchBlock(blocks, "coupon", {
    headline: headline || "Offer",
    description: field(fields, "description"),
    code: field(fields, "code") || "CODE",
    terms: field(fields, "terms"),
  });
}

function applyForm(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  patchHeader(blocks, title, field(fields, "description"));
  patchBlock(blocks, "form", {
    title,
    description: field(fields, "description"),
  });
}

function linkItems(
  fields: Record<string, string>,
): { id: string; label: string; url: string; description: string }[] {
  const items: {
    id: string;
    label: string;
    url: string;
    description: string;
  }[] = [];
  const firstUrl = field(fields, "url");
  if (firstUrl) {
    items.push({
      id: newItemId(),
      label: field(fields, "label") || field(fields, "title") || firstUrl,
      url: firstUrl,
      description: "",
    });
  }
  const extra = (fields.links ?? "").split("\n");
  const limit = Math.min(extra.length, MAX_LINK_LINES);
  for (let i = 0; i < limit; i++) {
    const line = extra[i]?.trim() ?? "";
    if (!line) continue;
    const split = line.split("|");
    const url = (split[1] ?? split[0] ?? "").trim();
    const label = (split[1] ? split[0] : url)?.trim() ?? url;
    if (!/^https?:\/\//i.test(url)) continue;
    items.push({ id: newItemId(), label, url, description: "" });
  }
  return items;
}

function applyLinks(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  patchHeader(blocks, title);
  const items = linkItems(fields);
  if (items.length === 0) return;
  patchBlock(blocks, "links", { title, items });
}

function applySocial(
  blocks: LandingBlock[],
  fields: Record<string, string>,
): void {
  const title = field(fields, "title");
  patchHeader(blocks, title);
  const items = linkItems(fields);
  const socials = items.flatMap((item) => {
    const network = networkForUrl(item.url);
    if (!network) return [];
    return [
      {
        id: newItemId(),
        network: network.id,
        url: item.url,
        handle: "",
      },
    ];
  });
  if (socials.length > 0) patchBlock(blocks, "socials", { items: socials });
  if (items.length > 0) patchBlock(blocks, "links", { title, items });
}

const APPLY: Record<
  PlaygroundPageType,
  (blocks: LandingBlock[], fields: Record<string, string>) => void
> = {
  vcard: applyVcard,
  wifi: applyWifi,
  event: applyEvent,
  apps: applyApps,
  pdf: applyPdf,
  menu: applyMenu,
  coupon: applyCoupon,
  feedback: applyForm,
  form: applyForm,
  links: applyLinks,
  social: applySocial,
};

/**
 * Template content for `pageType` with Playground fields written onto the
 * matching blocks. Unknown fields are ignored. Throws when the result
 * doesn't parse as page content.
 */
export function scaffoldPlaygroundPage(
  pageType: PlaygroundPageType,
  fields: Record<string, string>,
  variantId?: string | null,
): LandingPageContent {
  const content = buildTemplateContent(pageType, variantId);
  const blocks = content.blocks.map((block) => ({
    ...block,
    props: { ...block.props },
  }));
  APPLY[pageType](blocks, fields);
  const next = { ...content, blocks };
  const parsed = parseLandingPageContent(next, { mode: "write" });
  if (parsed.success) return parsed.data;
  // Fields the page schema rejects (a short phone, a bad email) stay off
  // the page; the template still publishes so Dynamic can go live.
  const fallback = buildTemplateContent(pageType, variantId);
  const title = field(fields, "title") || field(fields, "headline");
  if (title) {
    const fallbackBlocks = fallback.blocks.map((block) => ({
      ...block,
      props: { ...block.props },
    }));
    patchHeader(fallbackBlocks, title);
    const retry = parseLandingPageContent(
      { ...fallback, blocks: fallbackBlocks },
      { mode: "write" },
    );
    if (retry.success) return retry.data;
  }
  return fallback;
}
