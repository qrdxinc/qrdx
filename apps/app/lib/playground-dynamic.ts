// Which Playground codes can become Dynamic, and how: a short-link redirect
// (the payload is already a web address) or a hosted page scaffolded from
// the fields the visitor typed. Pure, so the toggle, the More menu and the
// tests share one list.

import {
  DYNAMIC_CONTENT_TYPES,
  isDynamicContentType,
  dynamicDestination as redirectDestination,
} from "@/lib/dynamic-content";
import { FILE_PAGE_TYPES } from "@/lib/landing/file-page-types";
import {
  PAGE_TYPE_IDS,
  type PageTypeIdentifier,
} from "@/lib/landing/page-type-ids";
import type {
  AppStoreContent,
  CalendarEventContent,
  ContentType,
  GoogleDriveContent,
  GooglePlayContent,
  QRContentConfig,
  VCardContent,
  WifiContent,
} from "@/types/qr-content";
import { encodeQRContent, normalizeWebUrl } from "@/utils/qr-content-encoder";

/** Hosted page types the Playground can draft and turn Dynamic. */
export const PLAYGROUND_PAGE_TYPES = [
  "vcard",
  "menu",
  "pdf",
  "event",
  "apps",
  "feedback",
  "form",
  "wifi",
  "coupon",
  "links",
  "social",
] as const satisfies readonly PageTypeIdentifier[];

export type PlaygroundPageType = (typeof PLAYGROUND_PAGE_TYPES)[number];

const PAGE_TYPES = new Set<string>(PLAYGROUND_PAGE_TYPES);
const PAGE_TYPE_SET = new Set<string>(PAGE_TYPE_IDS);

export function isPlaygroundPageType(
  type: string | null | undefined,
): type is PlaygroundPageType {
  return typeof type === "string" && PAGE_TYPES.has(type);
}

/** QR types whose static payload is stored in the pattern and become a hosted page. */
export const PAGE_FROM_QR_TYPES = [
  "vcard",
  "wifi",
  "calendar-event",
  "app-store",
  "google-play",
] as const satisfies readonly ContentType[];

const PAGE_FROM_QR = new Set<string>(PAGE_FROM_QR_TYPES);

export interface PlaygroundPageDraft {
  type: PlaygroundPageType;
  fields: Record<string, string>;
}

export type PlaygroundDynamicPlan =
  | { kind: "redirect"; destination: string }
  | {
      kind: "page";
      pageType: PlaygroundPageType;
      title: string | null;
      fields: Record<string, string>;
    }
  | { kind: "incomplete"; reason: string }
  | { kind: "blocked"; reason: string };

const BLOCKED: Partial<Record<ContentType, string>> = {
  phone: "The phone number is stored in the code itself.",
  email: "The email is stored in the code itself.",
  sms: "The text message is stored in the code itself.",
  text: "The text is stored in the code itself.",
  upi: "Payment details are stored in the code itself.",
  bitcoin: "Payment details are stored in the code itself.",
  ethereum: "Payment details are stored in the code itself.",
  dubsh: "Dub links are already dynamic. Change where they point in Dub.",
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function wifiGuestPlan(config: WifiContent | undefined): PlaygroundDynamicPlan {
  if (!config?.ssid?.trim()) {
    return { kind: "incomplete", reason: "Add the network name first." };
  }
  if (config.encryption === "WPA2-EAP") {
    return {
      kind: "blocked",
      reason: "Enterprise Wi-Fi stays in the code itself.",
    };
  }
  if (config.encryption !== "nopass" && !config.password) {
    return { kind: "incomplete", reason: "Add the Wi-Fi password first." };
  }
  return {
    kind: "page",
    pageType: "wifi",
    title: config.ssid.trim(),
    fields: {
      ssid: config.ssid.trim(),
      password: config.password ?? "",
      encryption: config.encryption,
      hidden: config.hidden ? "true" : "false",
    },
  };
}

function vcardPlan(config: VCardContent | undefined): PlaygroundDynamicPlan {
  if (!config?.firstName?.trim()) {
    return { kind: "incomplete", reason: "Add a first name first." };
  }
  const name = [config.firstName, config.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return {
    kind: "page",
    pageType: "vcard",
    title: name || config.organization?.trim() || null,
    fields: {
      firstName: config.firstName.trim(),
      lastName: text(config.lastName),
      organization: text(config.organization),
      phone: text(config.phone),
      email: text(config.email),
      url: text(config.url),
      address: text(config.address),
      note: text(config.note),
    },
  };
}

function eventPlan(
  config: CalendarEventContent | undefined,
): PlaygroundDynamicPlan {
  if (!(config?.title?.trim() && config.startDate?.trim())) {
    return {
      kind: "incomplete",
      reason: "Add the event name and start date first.",
    };
  }
  const startTime = config.allDay ? "" : text(config.startTime);
  const start = startTime
    ? `${config.startDate.trim()}T${startTime}`
    : config.startDate.trim();
  const endDate = text(config.endDate);
  const endTime = config.allDay ? "" : text(config.endTime);
  const end = endDate ? (endTime ? `${endDate}T${endTime}` : endDate) : "";
  return {
    kind: "page",
    pageType: "event",
    title: config.title.trim(),
    fields: {
      title: config.title.trim(),
      start,
      end,
      allDay: config.allDay ? "true" : "false",
      timeZone: text(config.timeZone) || "UTC",
      location: text(config.location),
      description: text(config.description),
      url: text(config.url),
    },
  };
}

function storeUrl(
  kind: "app-store" | "google-play",
  app: string,
): string | null {
  const raw = app.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return normalizeWebUrl(raw) || raw;
  if (kind === "app-store") {
    const id = raw.replace(/^id/i, "");
    return /^\d+$/.test(id) ? `https://apps.apple.com/app/id${id}` : null;
  }
  return /^[a-zA-Z][\w.]*$/.test(raw)
    ? `https://play.google.com/store/apps/details?id=${raw}`
    : null;
}

function appsPlan(
  type: "app-store" | "google-play",
  config: AppStoreContent | GooglePlayContent | undefined,
): PlaygroundDynamicPlan {
  const url = storeUrl(type, config?.app ?? "");
  if (!url) {
    return { kind: "incomplete", reason: "Add the store link first." };
  }
  return {
    kind: "page",
    pageType: "apps",
    title: null,
    fields: type === "app-store" ? { appStoreUrl: url } : { playStoreUrl: url },
  };
}

function redirectPlan(
  type: ContentType,
  config: QRContentConfig | undefined,
): PlaygroundDynamicPlan {
  if (!isDynamicContentType(type) || !config) {
    return { kind: "incomplete", reason: "Fill in the form first." };
  }
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === "string") fields[key] = value;
  }
  const result = redirectDestination(type, fields);
  if (!result.ok) {
    return {
      kind: "incomplete",
      reason: result.issues[0]?.message ?? "Fill in the form first.",
    };
  }
  return { kind: "redirect", destination: result.url };
}

function pageDraftReady(
  draft: PlaygroundPageDraft,
  fileStorage: boolean,
): PlaygroundDynamicPlan {
  if (!PAGE_TYPE_SET.has(draft.type)) {
    return { kind: "blocked", reason: "Unknown page type." };
  }
  // PDF drafts take a URL, so they don't need uploads. Other file pages do.
  if (!fileStorage && FILE_PAGE_TYPES.has(draft.type) && draft.type !== "pdf") {
    return {
      kind: "blocked",
      reason: "File pages need file storage on this deployment.",
    };
  }
  const title = text(draft.fields.title) || text(draft.fields.headline) || null;
  if (draft.type === "pdf" && !text(draft.fields.url)) {
    return { kind: "incomplete", reason: "Add the PDF link first." };
  }
  if (draft.type === "coupon" && !(title && text(draft.fields.code))) {
    return {
      kind: "incomplete",
      reason: "Add the offer and the coupon code first.",
    };
  }
  if (draft.type === "wifi" && !text(draft.fields.ssid)) {
    return { kind: "incomplete", reason: "Add the network name first." };
  }
  if (draft.type === "vcard" && !text(draft.fields.firstName)) {
    return { kind: "incomplete", reason: "Add a first name first." };
  }
  if (
    (draft.type === "links" || draft.type === "social") &&
    !text(draft.fields.url)
  ) {
    return { kind: "incomplete", reason: "Add a link first." };
  }
  if (
    draft.type === "apps" &&
    !(text(draft.fields.appStoreUrl) || text(draft.fields.playStoreUrl))
  ) {
    return { kind: "incomplete", reason: "Add a store link first." };
  }
  if (draft.type === "event" && !title) {
    return { kind: "incomplete", reason: "Add the event name first." };
  }
  if (
    (draft.type === "menu" ||
      draft.type === "feedback" ||
      draft.type === "form") &&
    !title
  ) {
    return { kind: "incomplete", reason: "Add a title first." };
  }
  return {
    kind: "page",
    pageType: draft.type,
    title,
    fields: draft.fields,
  };
}

/**
 * How this Playground draft becomes Dynamic, or why it can't yet.
 * `pageDraft` wins when the visitor picked a hosted page type.
 */
export function playgroundDynamicPlan(input: {
  contentType: ContentType;
  config: QRContentConfig | undefined;
  pageDraft: PlaygroundPageDraft | null;
  fileStorage?: boolean;
}): PlaygroundDynamicPlan {
  if (input.pageDraft) {
    return pageDraftReady(input.pageDraft, input.fileStorage !== false);
  }
  const blocked = BLOCKED[input.contentType];
  if (blocked) return { kind: "blocked", reason: blocked };
  if (input.contentType === "wifi") {
    return wifiGuestPlan(input.config as WifiContent | undefined);
  }
  if (input.contentType === "vcard") {
    return vcardPlan(input.config as VCardContent | undefined);
  }
  if (input.contentType === "calendar-event") {
    return eventPlan(input.config as CalendarEventContent | undefined);
  }
  if (
    input.contentType === "app-store" ||
    input.contentType === "google-play"
  ) {
    return appsPlan(
      input.contentType,
      input.config as AppStoreContent | GooglePlayContent | undefined,
    );
  }
  if (input.contentType === "google-drive") {
    const url = text((input.config as GoogleDriveContent | undefined)?.url);
    if (!url) {
      return { kind: "incomplete", reason: "Add the file link first." };
    }
    return {
      kind: "page",
      pageType: "pdf",
      title:
        text((input.config as GoogleDriveContent | undefined)?.name) || null,
      fields: { url, title: text((input.config as GoogleDriveContent)?.name) },
    };
  }
  if (
    isDynamicContentType(input.contentType) ||
    (DYNAMIC_CONTENT_TYPES as readonly string[]).includes(input.contentType)
  ) {
    return redirectPlan(input.contentType, input.config);
  }
  if (PAGE_FROM_QR.has(input.contentType)) {
    return { kind: "incomplete", reason: "Fill in the form first." };
  }
  return {
    kind: "blocked",
    reason:
      BLOCKED[input.contentType] ??
      "This type stays in the code itself. Use a hosted page to change it later.",
  };
}

/** Null when the type can become Dynamic (fields may still be incomplete). */
export function playgroundDynamicBlockedReason(
  type: ContentType,
  pageDraft: PlaygroundPageDraft | null,
): string | null {
  if (pageDraft) return null;
  const plan = playgroundDynamicPlan({
    contentType: type,
    config: undefined,
    pageDraft: null,
  });
  return plan.kind === "blocked" ? plan.reason : null;
}

/** Fingerprint of the destination or page fields, for sign-in resume. */
export function playgroundDynamicKey(
  plan: PlaygroundDynamicPlan,
): string | null {
  if (plan.kind === "redirect") return plan.destination;
  if (plan.kind === "page") {
    return `${plan.pageType}:${JSON.stringify(plan.fields)}`;
  }
  return null;
}

/** Preview text for a hosted-page draft: the first filled name field, or empty. */
export function pageDraftPreview(draft: PlaygroundPageDraft): string {
  return (
    text(draft.fields.title) ||
    text(draft.fields.headline) ||
    text(draft.fields.ssid) ||
    text(draft.fields.firstName) ||
    ""
  );
}

/** The static payload the QR encodes when Dynamic is off. */
export function staticPlaygroundValue(input: {
  contentType: ContentType;
  config: QRContentConfig | undefined;
  pageDraft: PlaygroundPageDraft | null;
}): string {
  if (input.pageDraft) {
    return pageDraftPreview(input.pageDraft) || input.pageDraft.type;
  }
  if (!input.config) return "";
  return encodeQRContent(input.config);
}

/** A stand-in short link used to compare density before the code exists. */
export const PREVIEW_SHORT_LINK = "https://qrdx.dev/q/preview";
