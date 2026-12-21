// Turns a decoded barcode value into a typed result for the scanner's cards.
// Pure (no DOM), so it runs in tests and on the server alike.

import { vietQrBank } from "@/lib/vietqr-banks";
import { parseBluetoothAudio } from "@/utils/bluetooth-audio";
import { base58CheckDecode, XRPL_ALPHABET } from "@/utils/crypto-checksums";
import {
  evmNetwork,
  isTronAddress,
  lightningRequest,
} from "@/utils/crypto-payments";
import { emvTemplate, parseEmvPayload } from "@/utils/emv-qr";
import { parseEsimActivationCode } from "@/utils/esim-activation";
import { matterManualCode, parseMatterQr } from "@/utils/matter-setup";
import { parseOtpauth } from "@/utils/otpauth";
import { dppKeyCurve, parseDppUri } from "@/utils/wifi-dpp";

export interface Field {
  label: string;
  value: string;
}

export interface Contact {
  name: string;
  organization?: string;
  title?: string;
  phones: string[];
  emails: string[];
  urls: string[];
  address?: string;
  note?: string;
  // Added 2026-11-22 (payments): MeCard fields
  nickname?: string;
  /** YYYY-MM-DD */
  birthday?: string;
  /** How the name is read (MeCard SOUND) */
  reading?: string;
}

export interface CalendarEvent {
  summary: string;
  start?: string;
  /** For an all-day event, its last day (none for a one-day event) */
  end?: string;
  location?: string;
  description?: string;
  allDay: boolean;
}

export type PaymentScheme =
  | "upi"
  | "bitcoin"
  | "ethereum"
  | "paypal"
  | "venmo"
  | "epc"
  // EMV merchant-presented bank codes, and other EMV codes by name
  | "pix"
  | "paynow"
  | "promptpay"
  | "vietqr"
  | "emv"
  // Crypto payment URIs
  | "litecoin"
  | "dogecoin"
  | "bitcoincash"
  | "solana"
  | "monero"
  // Added 2026-11-22 (payments)
  | "swiss-qr-bill"
  | "czech-spd"
  | "swish"
  | "khqr"
  | "lightning"
  | "xrp"
  | "cardano"
  | "tron"
  | "ton"
  | "stellar";

export interface Gs1Data {
  /** Human-readable application identifiers, in the order they appeared. */
  fields: Field[];
  gtin?: string;
}

export type ParsedScan =
  | { kind: "url"; url: string; gs1?: Gs1Data }
  | {
      kind: "wifi";
      ssid: string;
      password: string;
      security: string;
      hidden: boolean;
      /** WPA2/WPA3-Enterprise sign-in (T:WPA2-EAP), when the code has one */
      enterprise?: {
        method?: string;
        phase2?: string;
        identity?: string;
        anonymousIdentity?: string;
      };
    }
  | {
      kind: "contact";
      format: "vcard" | "mecard";
      contact: Contact;
      vcard: string;
    }
  | { kind: "event"; event: CalendarEvent; ics: string }
  | { kind: "geo"; lat: number; lon: number; label?: string }
  | { kind: "phone"; number: string }
  /** Added 2026-11-22 (links): facetime: and facetime-audio: links */
  | { kind: "facetime"; target: string; audio: boolean; url: string }
  | { kind: "sms"; number: string; body: string }
  | { kind: "email"; to: string; subject: string; body: string }
  | {
      kind: "payment";
      scheme: PaymentScheme;
      payee: string;
      amount?: string;
      fields: Field[];
      /** Link that opens a payment app or page (always behind a confirm step). */
      openUrl?: string;
      /** Value worth copying (address, IBAN, UPI ID). */
      copyValue: string;
    }
  | { kind: "gs1"; data: Gs1Data }
  | { kind: "product"; code: string; checkDigitValid: boolean | null }
  // Added 2026-12-21 (devices & security). A 2FA key's secret is never
  // part of what the scanner shows.
  | {
      kind: "esim";
      smdpAddress: string;
      matchingId: string;
      oid?: string;
      confirmationCode: boolean;
    }
  | {
      kind: "otp";
      otpType: string;
      issuer?: string;
      account: string;
      algorithm: string;
      digits: string;
      period?: string;
      counter?: string;
    }
  | {
      kind: "matter";
      vendorId: number;
      productId: number;
      discriminator: number;
      flow: number;
      discovery: number;
      manualCode: string;
    }
  | {
      kind: "dpp";
      mac?: string;
      channels?: string;
      info?: string;
      version?: string;
      host?: string;
      curve: string | null;
    }
  | {
      kind: "audio";
      name: string;
      code?: string;
      address?: string;
      broadcastId?: string;
      standardQuality: boolean;
      highQuality: boolean;
    }
  | { kind: "text"; text: string };

export type ScanKind = ParsedScan["kind"];

export const KIND_LABELS: Record<ScanKind, string> = {
  url: "Link",
  wifi: "Wi-Fi network",
  contact: "Contact",
  event: "Calendar event",
  geo: "Location",
  phone: "Phone number",
  facetime: "FaceTime call",
  sms: "Text message",
  email: "Email",
  payment: "Payment",
  gs1: "GS1 product data",
  product: "Product barcode",
  esim: "eSIM",
  otp: "2FA account",
  matter: "Matter device",
  dpp: "Wi-Fi Easy Connect",
  audio: "Bluetooth audio broadcast",
  text: "Text",
};

const PRODUCT_FORMATS = new Set(["ean_13", "ean_8", "upc_a", "upc_e"]);

/** A product number: EAN/UPC, or the GTIN-14 an ITF-14 carton barcode holds. */
function isProductScan(value: string, format?: string): boolean {
  if (format === "itf") return /^\d{14}$/.test(value);
  return !!format && PRODUCT_FORMATS.has(format) && /^\d{6,14}$/.test(value);
}

export function parseScan(raw: string, format?: string): ParsedScan {
  const value = raw.trim();
  const lower = value.toLowerCase();

  if (isProductScan(value, format)) {
    return {
      kind: "product",
      code: value,
      checkDigitValid: format === "upc_e" ? null : isValidGtin(value),
    };
  }

  // GS1 DataBar carries only GS1 element strings, which its readers report
  // without brackets or a prefix: 0109521234543213 for (01)09521234543213.
  if (format?.startsWith("databar")) {
    const gs1 = parseGs1ElementString(value, { bare: true });
    if (gs1) return { kind: "gs1", data: gs1 };
  }

  if (/^https?:\/\//i.test(value)) {
    return parseWebLink(value) ?? { kind: "text", text: raw };
  }
  if (lower.startsWith("wifi:")) return parseWifi(value) ?? text(raw);
  if (lower.startsWith("begin:vcard")) return parseVcard(value) ?? text(raw);
  if (lower.startsWith("mecard:")) return parseMecard(value) ?? text(raw);
  if (lower.startsWith("begin:vevent") || lower.startsWith("begin:vcalendar")) {
    return parseEvent(value) ?? text(raw);
  }
  if (lower.startsWith("geo:")) return parseGeo(value) ?? text(raw);
  // Added 2026-12-21 (devices & security)
  const device = parseDevice(value, lower);
  if (device) return device;
  // Added 2026-11-22 (links)
  const faceTime = /^facetime(-audio)?:(?:\/\/)?(.+)$/i.exec(value);
  if (faceTime) {
    const target = decodeSafe(faceTime[2] as string).trim();
    return target
      ? { kind: "facetime", target, audio: Boolean(faceTime[1]), url: value }
      : text(raw);
  }
  if (lower.startsWith("tel:")) {
    const number = decodeSafe(value.slice(4)).trim();
    return number ? { kind: "phone", number } : text(raw);
  }
  if (lower.startsWith("sms:") || lower.startsWith("smsto:")) {
    return parseSms(value) ?? text(raw);
  }
  if (lower.startsWith("mailto:")) return parseMailto(value) ?? text(raw);
  if (lower.startsWith("matmsg:")) return parseMatmsg(value) ?? text(raw);
  if (lower.startsWith("upi:")) return parseUpi(value) ?? text(raw);
  if (lower.startsWith("bitcoin:")) return parseBitcoin(value) ?? text(raw);
  if (lower.startsWith("ethereum:")) return parseEthereum(value) ?? text(raw);
  if (lower.startsWith("venmo:")) return parseVenmoApp(value) ?? text(raw);
  if (/^bcd\r?\n/i.test(value)) return parseEpc(value) ?? text(raw);
  // Added 2026-11-22 (payments)
  if (/^SPC\r?\n0200\r?\n/.test(value)) {
    return parseSwissQrBill(value) ?? text(raw);
  }
  if (/^SPD\*\d+\.\d+\*/i.test(value)) return parseSpd(value) ?? text(raw);
  if (/^lightning:|^lnurl1|^lnbc/i.test(value)) {
    return parseLightning(value) ?? text(raw);
  }
  if (lower.startsWith("web+cardano:")) return parseCardano(value) ?? text(raw);
  if (lower.startsWith("ton://transfer/")) return parseTon(value) ?? text(raw);
  if (lower.startsWith("web+stellar:pay")) {
    return parseStellar(value) ?? text(raw);
  }
  const address = parsePlainAddress(value);
  if (address) return address;
  const crypto = /^(litecoin|dogecoin|bitcoincash|solana|monero):/i.exec(value);
  if (crypto) {
    return (
      parseCryptoUri(crypto[1]?.toLowerCase() as CryptoScheme, value) ??
      text(raw)
    );
  }
  // EMV merchant-presented codes (Pix, PayNow, PromptPay, VietQR…). A GS1
  // string can start with the same digits, so one that doesn't parse as
  // EMV falls through.
  const emv = value.startsWith("000201") ? parseEmvPayment(value) : null;
  if (emv) return emv;

  const gs1 = parseGs1ElementString(value);
  if (gs1) return { kind: "gs1", data: gs1 };

  return text(raw);
}

function text(raw: string): ParsedScan {
  return { kind: "text", text: raw };
}

function decodeSafe(value: string): string {
  try {
    // Paths keep "+" literal (tel:+1…); only query strings use it for spaces.
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function params(query: string): URLSearchParams {
  return new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
}

/** Case-insensitive URLSearchParams lookup (payment QR codes vary in case). */
function param(search: URLSearchParams, name: string): string | undefined {
  for (const [key, value] of search) {
    if (key.toLowerCase() === name) return value.trim() || undefined;
  }
  return undefined;
}

// ─── Web links (incl. PayPal, Venmo, GS1 Digital Link) ──────────────────────

function parseWebLink(value: string): ParsedScan | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean).map(decodeSafe);

  // Added 2026-11-22 (payments): Swish payment links
  if (host === "app.swish.nu" && url.pathname.startsWith("/1/p/sw")) {
    const payee = param(url.searchParams, "sw");
    if (payee) {
      const amount = param(url.searchParams, "amt");
      return {
        kind: "payment",
        scheme: "swish",
        payee,
        amount: amount ? `SEK ${amount}` : undefined,
        fields: compactFields([
          ["Swish number", payee],
          ["Amount", amount ? `SEK ${amount}` : undefined],
          ["Message", param(url.searchParams, "msg")],
        ]),
        openUrl: url.toString(),
        copyValue: payee,
      };
    }
  }

  if (
    host === "paypal.me" ||
    (host === "paypal.com" && segments[0]?.toLowerCase() === "paypalme")
  ) {
    const [user, amount] = host === "paypal.me" ? segments : segments.slice(1);
    if (user) {
      return {
        kind: "payment",
        scheme: "paypal",
        payee: user,
        amount,
        fields: compactFields([
          ["PayPal.Me", user],
          ["Amount", amount],
        ]),
        openUrl: url.toString(),
        copyValue: url.toString(),
      };
    }
  }

  if (host === "venmo.com" && segments.length > 0) {
    const user = segments[0]?.toLowerCase() === "u" ? segments[1] : segments[0];
    if (
      user &&
      !["about", "legal", "signup", "login", "account"].includes(
        user.toLowerCase(),
      )
    ) {
      const amount = param(url.searchParams, "amount");
      const note = param(url.searchParams, "note");
      return {
        kind: "payment",
        scheme: "venmo",
        payee: user,
        amount,
        fields: compactFields([
          ["Venmo user", user],
          ["Amount", amount],
          ["Note", note],
        ]),
        openUrl: url.toString(),
        copyValue: user,
      };
    }
  }

  const gs1 = parseGs1DigitalLink(url);
  return { kind: "url", url: url.toString(), ...(gs1 && { gs1 }) };
}

// ─── Wi-Fi ───────────────────────────────────────────────────────────────────

/** Splits "K:v;K:v;;" on unescaped `;`, unescaping `\;` `\,` `\:` `\\` `\"`. */
function splitEscaped(body: string, separator = ";"): string[] {
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < body.length; i++) {
    const char = body[i] as string;
    if (char === "\\" && i + 1 < body.length) {
      current += body[i + 1];
      i++;
    } else if (char === separator) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function keyValues(body: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of splitEscaped(body)) {
    const colon = part.indexOf(":");
    if (colon <= 0) continue;
    const key = part.slice(0, colon).trim().toUpperCase();
    const list = map.get(key) ?? [];
    list.push(part.slice(colon + 1));
    map.set(key, list);
  }
  return map;
}

/** Security types as people know them: T:SAE is WPA3, T:WPA2-EAP enterprise. */
const WIFI_SECURITY_NAMES: Record<string, string> = {
  SAE: "WPA3",
  "WPA2-EAP": "WPA2/WPA3-Enterprise",
};

function parseWifi(value: string): ParsedScan | null {
  const fields = keyValues(value.slice(5));
  const ssid = fields.get("S")?.[0];
  if (!ssid) return null;
  const type = (fields.get("T")?.[0] ?? "").trim().toUpperCase();
  const field = (key: string) => fields.get(key)?.[0]?.trim() || undefined;
  const phase2 = field("PH2");
  // ZXing reads a non-boolean H: as the phase 2 method in older codes.
  const rawHidden = (field("H") ?? "").toLowerCase();
  const legacyPhase2 =
    type === "WPA2-EAP" &&
    !phase2 &&
    rawHidden &&
    !/^(true|false)$/.test(rawHidden)
      ? field("H")
      : undefined;
  return {
    kind: "wifi",
    ssid,
    password: fields.get("P")?.[0] ?? "",
    security:
      type === "" || type === "NOPASS"
        ? "None"
        : (WIFI_SECURITY_NAMES[type] ?? type),
    hidden: rawHidden === "true",
    ...(type === "WPA2-EAP" && {
      enterprise: {
        method: field("E"),
        phase2: phase2 ?? legacyPhase2,
        identity: field("I"),
        anonymousIdentity: field("A"),
      },
    }),
  };
}

// ─── Contacts ────────────────────────────────────────────────────────────────

interface ContentLine {
  name: string;
  params: string;
  value: string;
}

/** RFC 6350/5545 content lines: unfolds continuation lines, splits name;params:value. */
function contentLines(value: string): ContentLine[] {
  const unfolded = value.replace(/\r\n|\r/g, "\n").replace(/\n[ \t]/g, "");
  const lines: ContentLine[] = [];
  for (const line of unfolded.split("\n")) {
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const head = line.slice(0, colon);
    const semicolon = head.indexOf(";");
    // Drop group prefixes ("item1.TEL").
    const name = (semicolon === -1 ? head : head.slice(0, semicolon))
      .replace(/^.*\./, "")
      .toUpperCase();
    lines.push({
      name,
      params: semicolon === -1 ? "" : head.slice(semicolon + 1),
      value: line.slice(colon + 1),
    });
  }
  return lines;
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\:])/g, (_, char: string) =>
    char === "n" || char === "N" ? "\n" : char,
  );
}

/** Components of a structured value (N, ADR, ORG): split on unescaped `;`. */
function components(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < value.length; i++) {
    const char = value[i] as string;
    if (char === "\\" && i + 1 < value.length) {
      current += char + value[i + 1];
      i++;
    } else if (char === ";") {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map((part) => unescapeText(part).trim());
}

function parseVcard(value: string): ParsedScan | null {
  const lines = contentLines(value);
  const first = (name: string) => lines.find((line) => line.name === name);
  const all = (name: string) =>
    lines
      .filter((line) => line.name === name)
      .map((line) => unescapeText(line.value).trim())
      .filter(Boolean);

  const nameLine = first("N");
  const structuredName = nameLine ? components(nameLine.value) : undefined;
  const name =
    unescapeText(first("FN")?.value ?? "").trim() ||
    [
      structuredName?.[3],
      structuredName?.[1],
      structuredName?.[2],
      structuredName?.[0],
    ]
      .filter(Boolean)
      .join(" ");
  const addressLine = first("ADR");
  const address = addressLine
    ? components(addressLine.value).filter(Boolean).join(", ")
    : undefined;

  const contact: Contact = {
    name: name || "Unnamed contact",
    organization:
      components(first("ORG")?.value ?? "")
        .filter(Boolean)
        .join(", ") || undefined,
    title: unescapeText(first("TITLE")?.value ?? "").trim() || undefined,
    phones: all("TEL").map((tel) => tel.replace(/^tel:/i, "")),
    emails: all("EMAIL"),
    urls: all("URL"),
    address: address || undefined,
    note: unescapeText(first("NOTE")?.value ?? "").trim() || undefined,
  };

  let vcard = value.replace(/\r\n|\r|\n/g, "\r\n");
  if (!/END:VCARD\s*$/i.test(vcard)) vcard += "\r\nEND:VCARD";
  return { kind: "contact", format: "vcard", contact, vcard: `${vcard}\r\n` };
}

/**
 * MeCard fields with their escapes kept: "N:Doe\\,Jr,John" stays one value,
 * so the name can be split on its unescaped comma before unescaping.
 */
function rawMeCardFields(body: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  let current = "";
  const push = () => {
    const colon = current.indexOf(":");
    if (colon > 0) {
      const key = current.slice(0, colon).trim().toUpperCase();
      map.set(key, [...(map.get(key) ?? []), current.slice(colon + 1)]);
    }
    current = "";
  };
  for (let i = 0; i < body.length; i++) {
    const char = body[i] as string;
    if (char === "\\" && i + 1 < body.length) {
      current += char + body[i + 1];
      i++;
    } else if (char === ";") {
      push();
    } else {
      current += char;
    }
  }
  push();
  return map;
}

/** Splits on unescaped commas, then unescapes each part. */
function meCardParts(raw: string): string[] {
  return splitEscaped(raw, ",").map((part) => part.trim());
}

const unescapeMeCard = (raw: string) => raw.replace(/\\(.)/gs, "$1");

function parseMecard(value: string): ParsedScan | null {
  const raw = rawMeCardFields(value.slice(7));
  const one = (key: string) => {
    const found = raw.get(key)?.[0];
    return found === undefined
      ? undefined
      : unescapeMeCard(found).trim() || undefined;
  };
  const all = (key: string) =>
    (raw.get(key) ?? [])
      .map((item) => unescapeMeCard(item).trim())
      .filter(Boolean);
  // MeCard names are "Last,First".
  const rawName = raw.get("N")?.[0] ?? "";
  const nameParts = rawName.includes(",") ? meCardParts(rawName) : [];
  const [last = "", firstName = ""] = nameParts.length
    ? nameParts
    : [unescapeMeCard(rawName).trim(), ""];
  const name = (nameParts.length ? [firstName, last] : [last])
    .filter(Boolean)
    .join(" ");
  if (!name && !raw.get("TEL") && !raw.get("EMAIL")) return null;
  const birthday = one("BDAY");

  const contact: Contact = {
    name: name || "Unnamed contact",
    organization: one("ORG"),
    phones: all("TEL"),
    emails: all("EMAIL"),
    urls: all("URL"),
    address: one("ADR"),
    note: one("NOTE"),
    nickname: one("NICKNAME"),
    birthday:
      birthday && /^\d{8}$/.test(birthday)
        ? `${birthday.slice(0, 4)}-${birthday.slice(4, 6)}-${birthday.slice(6)}`
        : birthday,
    reading: one("SOUND"),
  };
  return {
    kind: "contact",
    format: "mecard",
    contact,
    vcard: contactToVcard(contact, { last, first: firstName }),
  };
}

function escapeVcardText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** vCard 3.0 for a contact (MeCard has no file format of its own). */
export function contactToVcard(
  contact: Contact,
  name: { last: string; first: string } = { last: contact.name, first: "" },
): string {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcardText(name.last)};${escapeVcardText(name.first)};;;`,
    `FN:${escapeVcardText(contact.name)}`,
    contact.organization && `ORG:${escapeVcardText(contact.organization)}`,
    contact.title && `TITLE:${escapeVcardText(contact.title)}`,
    ...contact.phones.map((phone) => `TEL:${escapeVcardText(phone)}`),
    ...contact.emails.map((email) => `EMAIL:${escapeVcardText(email)}`),
    ...contact.urls.map((url) => `URL:${escapeVcardText(url)}`),
    contact.address && `ADR:;;${escapeVcardText(contact.address)};;;;`,
    contact.note && `NOTE:${escapeVcardText(contact.note)}`,
    contact.nickname && `NICKNAME:${escapeVcardText(contact.nickname)}`,
    contact.birthday && `BDAY:${contact.birthday}`,
    "END:VCARD",
  ].filter((line): line is string => Boolean(line));
  return `${lines.join("\r\n")}\r\n`;
}

// ─── Calendar events ─────────────────────────────────────────────────────────

/** "20261031T180000Z" / "20261031T180000" / "20261031" → ISO-ish string. */
export function parseIcalDate(
  value: string,
): { iso: string; allDay: boolean } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(
    value.trim(),
  );
  if (!match) return null;
  const [, y, mo, d, h, mi, s, z] = match;
  if (!h) return { iso: `${y}-${mo}-${d}`, allDay: true };
  return {
    iso: `${y}-${mo}-${d}T${h}:${mi}:${s ?? "00"}${z ? "Z" : ""}`,
    allDay: false,
  };
}

/**
 * The last day of an all-day event from its exclusive end date
 * ("2026-11-16" → "2026-11-15"); none when that's the first day.
 */
function lastDayOf(firstDay: string, endExclusive: string): string | undefined {
  const [y, m, d] = endExclusive.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const last = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  return last > firstDay ? last : undefined;
}

function parseEvent(value: string): ParsedScan | null {
  const lines = contentLines(value);
  const begin = lines.findIndex(
    (line) =>
      line.name === "BEGIN" && line.value.trim().toUpperCase() === "VEVENT",
  );
  if (begin === -1) return null;
  const end = lines.findIndex(
    (line, index) =>
      index > begin &&
      line.name === "END" &&
      line.value.trim().toUpperCase() === "VEVENT",
  );
  const eventLines = lines.slice(begin + 1, end === -1 ? undefined : end);
  const get = (name: string) =>
    eventLines.find((line) => line.name === name)?.value;

  const start = parseIcalDate(get("DTSTART") ?? "");
  const finish = parseIcalDate(get("DTEND") ?? "");
  const event: CalendarEvent = {
    summary: unescapeText(get("SUMMARY") ?? "").trim() || "Untitled event",
    start: start?.iso,
    // Added 2026-11-25: an all-day DTEND is the day after the last day
    // (RFC 5545 §3.6.1), so the event shows its last day, and a one-day
    // event no end.
    end:
      start?.allDay && finish?.allDay
        ? lastDayOf(start.iso, finish.iso)
        : finish?.iso,
    location: unescapeText(get("LOCATION") ?? "").trim() || undefined,
    description: unescapeText(get("DESCRIPTION") ?? "").trim() || undefined,
    allDay: start?.allDay ?? false,
  };

  let ics = value.replace(/\r\n|\r|\n/g, "\r\n").trim();
  if (!/^BEGIN:VCALENDAR/i.test(ics)) {
    if (!/END:VEVENT$/i.test(ics)) ics += "\r\nEND:VEVENT";
    ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//QRdx//Scanner//EN\r\n${ics}\r\nEND:VCALENDAR`;
  } else if (!/END:VCALENDAR$/i.test(ics)) {
    ics += "\r\nEND:VCALENDAR";
  }
  return { kind: "event", event, ics: `${ics}\r\n` };
}

// ─── Location, phone, SMS, email ────────────────────────────────────────────

function parseGeo(value: string): ParsedScan | null {
  const [path = "", query = ""] = value.slice(4).split("?");
  const [coords = ""] = path.split(";");
  const [lat, lon] = coords.split(",").map((part) => Number(part.trim()));
  if (
    lat === undefined ||
    lon === undefined ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  ) {
    return null;
  }
  const label = param(params(query), "q");
  return { kind: "geo", lat, lon, ...(label && { label }) };
}

function parseSms(value: string): ParsedScan | null {
  const lower = value.toLowerCase();
  if (lower.startsWith("smsto:")) {
    // SMSTO:<number>:<message>
    const rest = value.slice(6);
    const colon = rest.indexOf(":");
    const number = (colon === -1 ? rest : rest.slice(0, colon)).trim();
    const body = colon === -1 ? "" : rest.slice(colon + 1);
    return number || body ? { kind: "sms", number, body } : null;
  }
  const [path = "", query = ""] = value.slice(4).split("?");
  const number = decodeSafe(path).trim();
  const body = param(params(query), "body") ?? "";
  return number || body ? { kind: "sms", number, body } : null;
}

function parseMailto(value: string): ParsedScan | null {
  const [path = "", query = ""] = value.slice(7).split("?");
  const search = params(query);
  const to = decodeSafe(path).trim() || (param(search, "to") ?? "");
  if (!to) return null;
  return {
    kind: "email",
    to,
    subject: param(search, "subject") ?? "",
    body: param(search, "body") ?? "",
  };
}

function parseMatmsg(value: string): ParsedScan | null {
  const fields = keyValues(value.slice(7));
  const to = fields.get("TO")?.[0]?.trim();
  if (!to) return null;
  return {
    kind: "email",
    to,
    subject: fields.get("SUB")?.[0] ?? "",
    body: fields.get("BODY")?.[0] ?? "",
  };
}

// ─── Payments ────────────────────────────────────────────────────────────────

function compactFields(entries: [string, string | undefined][]): Field[] {
  return entries
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([label, value]) => ({ label, value }));
}

function parseUpi(value: string): ParsedScan | null {
  const query = value.slice(value.indexOf("?") + 1);
  if (!value.includes("?")) return null;
  const search = params(query);
  const vpa = param(search, "pa");
  if (!vpa) return null;
  const amount = param(search, "am");
  const currency = param(search, "cu") ?? "INR";
  const name = param(search, "pn");
  return {
    kind: "payment",
    scheme: "upi",
    payee: name ?? vpa,
    amount: amount ? `${currency} ${amount}` : undefined,
    fields: compactFields([
      ["Payee", name],
      ["UPI ID", vpa],
      ["Amount", amount ? `${currency} ${amount}` : undefined],
      ["Note", param(search, "tn")],
      ["Reference", param(search, "tr")],
    ]),
    openUrl: value,
    copyValue: vpa,
  };
}

function parseBitcoin(value: string): ParsedScan | null {
  const [path = "", query = ""] = value.slice(8).split("?");
  const address = path.replace(/^\/\//, "").trim();
  if (!/^[a-zA-Z0-9]{14,90}$/.test(address)) return null;
  const search = params(query);
  const amount = param(search, "amount");
  return {
    kind: "payment",
    scheme: "bitcoin",
    payee: param(search, "label") ?? address,
    amount: amount ? `${amount} BTC` : undefined,
    fields: compactFields([
      ["Address", address],
      ["Amount", amount ? `${amount} BTC` : undefined],
      ["Label", param(search, "label")],
      ["Message", param(search, "message")],
    ]),
    openUrl: value,
    copyValue: address,
  };
}

/** Wei (integer or scientific notation) as an ETH string. */
export function formatWei(value: string): string | null {
  let wei: bigint;
  try {
    if (/^\d+$/.test(value)) {
      wei = BigInt(value);
    } else {
      const match = /^(\d+)(?:\.(\d+))?e(\d+)$/i.exec(value);
      if (!match) return null;
      const [, whole = "", fraction = "", exponent = "0"] = match;
      const shift = Number(exponent) - fraction.length;
      if (shift < 0) return null;
      wei = BigInt(whole + fraction) * 10n ** BigInt(shift);
    }
  } catch {
    return null;
  }
  const unit = 10n ** 18n;
  const whole = wei / unit;
  const fraction = (wei % unit).toString().padStart(18, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

function parseEthereum(value: string): ParsedScan | null {
  // EIP-681: ethereum:[pay-]<address>[@<chain>][/<function>][?<params>]
  const [path = "", query = ""] = value.slice(9).split("?");
  const match =
    /^(?:pay-)?(0x[0-9a-fA-F]{40}|[a-z0-9.-]+\.eth)(?:@(\d+))?(?:\/(\w+))?$/.exec(
      path,
    );
  if (!match) return null;
  const [, target = "", chainId, fn] = match;
  const search = params(query);
  const isTokenTransfer = fn === "transfer";
  const recipient = isTokenTransfer
    ? (param(search, "address") ?? target)
    : target;
  const rawValue = isTokenTransfer
    ? param(search, "uint256")
    : param(search, "value");
  const eth = !isTokenTransfer && rawValue ? formatWei(rawValue) : null;
  const amount = eth
    ? `${eth} ETH`
    : rawValue
      ? `${rawValue} (token units)`
      : undefined;
  return {
    kind: "payment",
    scheme: "ethereum",
    payee: recipient,
    amount,
    fields: compactFields([
      ["Recipient", recipient],
      ["Token contract", isTokenTransfer ? target : undefined],
      ["Amount", amount],
      ["Chain ID", chainId],
      [
        "Network",
        chainId ? (evmNetwork(chainId)?.name ?? `Chain ${chainId}`) : undefined,
      ],
    ]),
    openUrl: value,
    copyValue: recipient,
  };
}

function parseVenmoApp(value: string): ParsedScan | null {
  const search = params(value.slice(value.indexOf("?") + 1));
  const user = param(search, "recipients");
  if (!value.includes("?") || !user) return null;
  const amount = param(search, "amount");
  return {
    kind: "payment",
    scheme: "venmo",
    payee: user,
    amount,
    fields: compactFields([
      ["Venmo user", user],
      ["Amount", amount],
      ["Note", param(search, "note")],
    ]),
    openUrl: value,
    copyValue: user,
  };
}

/** EPC069-12 "SEPA credit transfer" QR (the "Girocode"). */
function parseEpc(value: string): ParsedScan | null {
  const lines = value.split(/\r\n|\r|\n/);
  if (lines[0]?.trim() !== "BCD" || lines[3]?.trim() !== "SCT") return null;
  const bic = lines[4]?.trim();
  const name = lines[5]?.trim();
  const iban = lines[6]?.replace(/\s+/g, "").toUpperCase();
  if (!name || !iban) return null;
  const rawAmount = lines[7]?.trim();
  const amountMatch = rawAmount
    ? /^([A-Z]{3})(\d+(?:\.\d{1,2})?)$/.exec(rawAmount)
    : null;
  const amount = amountMatch
    ? `${amountMatch[1]} ${amountMatch[2]}`
    : undefined;
  return {
    kind: "payment",
    scheme: "epc",
    payee: name,
    amount,
    fields: compactFields([
      ["Beneficiary", name],
      ["IBAN", iban],
      ["BIC", bic],
      ["Amount", amount],
      ["Reference", lines[9]?.trim()],
      ["Remittance info", lines[10]?.trim()],
    ]),
    copyValue: iban,
  };
}

// ─── EMV bank payment codes and crypto URIs (2026-11-11) ────────────────────

/** ISO 4217 numeric codes of the currencies EMV codes most often carry. */
const EMV_CURRENCIES: Record<string, string> = {
  "036": "AUD",
  "116": "KHR",
  "156": "CNY",
  "344": "HKD",
  "356": "INR",
  "360": "IDR",
  "392": "JPY",
  "410": "KRW",
  "458": "MYR",
  "586": "PKR",
  "608": "PHP",
  "702": "SGD",
  "704": "VND",
  "764": "THB",
  "784": "AED",
  "826": "GBP",
  "840": "USD",
  "978": "EUR",
  "986": "BRL",
};

const PROMPTPAY_AID = "A000000677010111";

/** "0066812345678" → "+66 81 234 5678"-ish: the number as dialled. */
function promptPayMobile(value: string): string {
  return value.startsWith("0066") ? `+66${value.slice(4)}` : value;
}

/** "20261231" → "2026-12-31". */
function isoDate(value: string | undefined): string | undefined {
  return value && /^\d{8}$/.test(value)
    ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}`
    : value;
}

function parseEmvPayment(value: string): ParsedScan | null {
  const parsed = parseEmvPayload(value);
  if (!parsed) return null;
  const { fields } = parsed;
  const currency = fields.get("53");
  const code = currency ? (EMV_CURRENCIES[currency] ?? currency) : undefined;
  const rawAmount = fields.get("54");
  const amount = rawAmount
    ? [code, rawAmount].filter(Boolean).join(" ")
    : undefined;
  const name = fields.get("59")?.trim();
  const city = fields.get("60")?.trim();
  const extra = emvTemplate(fields.get("62"));
  const checksum: [string, string | undefined] = [
    "Checksum",
    parsed.crcValid ? undefined : "Doesn't match: the code may be damaged",
  ];
  const result = (
    scheme: PaymentScheme,
    payee: string,
    copyValue: string,
    entries: [string, string | undefined][],
  ): ParsedScan => ({
    kind: "payment",
    scheme,
    payee,
    amount,
    fields: compactFields([...entries, checksum]),
    copyValue,
  });

  // Merchant account information sits in IDs 26 to 51, each a template
  // whose first object names the scheme.
  for (let id = 26; id <= 51; id++) {
    const template = emvTemplate(fields.get(String(id)));
    const gui = template.get("00")?.trim();
    if (!gui) continue;
    if (gui.toLowerCase() === "br.gov.bcb.pix") {
      const key = template.get("01");
      const url = template.get("25");
      return result("pix", name ?? key ?? "Pix", key ?? url ?? value, [
        ["Receiver", name],
        ["City", city],
        ["Pix key", key],
        ["Charge", url],
        ["Amount", amount],
        ["Message", template.get("02")],
        ["Transaction ID", extra.get("05")],
      ]);
    }
    if (gui.toUpperCase() === "SG.PAYNOW") {
      const proxy = template.get("02") ?? "";
      const isUen = template.get("01") === "2";
      return result("paynow", name && name !== "NA" ? name : proxy, proxy, [
        ["Name", name && name !== "NA" ? name : undefined],
        [isUen ? "UEN" : "Mobile number", proxy],
        ["Amount", amount],
        [
          "Amount can change",
          rawAmount ? (template.get("03") === "0" ? "No" : "Yes") : undefined,
        ],
        ["Reference", extra.get("01")],
        ["Expires", isoDate(template.get("04"))],
      ]);
    }
    if (id === 29 && fields.get("58") === "KH" && gui.includes("@")) {
      return result("khqr", name ?? gui, gui, [
        ["Name", name],
        ["Bakong ID", gui],
        ["City", city],
        ["Amount", amount],
        ["Bill number", extra.get("01")],
      ]);
    }
    if (gui.toUpperCase() === PROMPTPAY_AID) {
      const mobile = template.get("01");
      const id = template.get("02");
      const wallet = template.get("03");
      const proxy = mobile ? promptPayMobile(mobile) : (id ?? wallet ?? "");
      return result("promptpay", proxy, proxy, [
        ["Mobile number", mobile ? promptPayMobile(mobile) : undefined],
        ["National or tax ID", id],
        ["E-wallet ID", wallet],
        ["Amount", amount],
      ]);
    }
    if (gui.toUpperCase() === "A000000727") {
      const beneficiary = emvTemplate(template.get("01"));
      const bin = beneficiary.get("00");
      const account = beneficiary.get("01") ?? "";
      const bank = vietQrBank(bin);
      const isCard = template.get("02") === "QRIBFTTC";
      return result("vietqr", account, account, [
        ["Bank", bank ? `${bank.shortName} (${bin})` : bin],
        [isCard ? "Card number" : "Account number", account],
        ["Amount", amount],
        ["Message", extra.get("08")],
      ]);
    }
  }

  return result("emv", name ?? "Payment code", name ?? value, [
    ["Merchant", name],
    ["City", city],
    ["Amount", amount],
    ["Bill number", extra.get("01")],
    ["Reference", extra.get("05")],
  ]);
}

type CryptoScheme =
  | "litecoin"
  | "dogecoin"
  | "bitcoincash"
  | "solana"
  | "monero";

const CRYPTO_TICKERS: Record<CryptoScheme, string> = {
  litecoin: "LTC",
  dogecoin: "DOGE",
  bitcoincash: "BCH",
  solana: "SOL",
  monero: "XMR",
};

/**
 * BIP-21-style payment URIs: litecoin:, dogecoin:, bitcoincash:, Solana
 * Pay transfer requests and monero: (tx_amount, recipient_name,
 * tx_description).
 */
function parseCryptoUri(
  scheme: CryptoScheme,
  value: string,
): ParsedScan | null {
  const rest = value.slice(scheme.length + 1);
  const [path = "", query = ""] = rest.split("?");
  const address = path.replace(/^\/\//, "").trim();
  if (!/^[a-zA-Z0-9]{25,110}$/.test(address)) return null;
  const search = params(query);
  const isMonero = scheme === "monero";
  const rawAmount = param(search, isMonero ? "tx_amount" : "amount");
  const amount = rawAmount
    ? `${rawAmount} ${CRYPTO_TICKERS[scheme]}`
    : undefined;
  const label = param(search, isMonero ? "recipient_name" : "label");
  const message = param(search, isMonero ? "tx_description" : "message");
  return {
    kind: "payment",
    scheme,
    payee: label ?? address,
    amount,
    fields: compactFields([
      ["Address", address],
      ["Amount", amount],
      [isMonero ? "Name" : "Label", label],
      [isMonero ? "Description" : "Message", message],
      ["Memo", scheme === "solana" ? param(search, "memo") : undefined],
      ["Token", scheme === "solana" ? param(search, "spl-token") : undefined],
    ]),
    openUrl: value,
    copyValue: address,
  };
}

// ─── Payment standards added 2026-11-22 ─────────────────────────────────────

/** "1949.75" with the currency, as the bill shows it. */
const withCurrency = (currency: string | undefined, amount: string) =>
  [currency, amount].filter(Boolean).join(" ");

/**
 * A Swiss QR-bill (SIX Swiss Payments Code): 31 lines up to EPD, then
 * optional billing information. A trailing line break is tolerated, as the
 * guidelines' own example images have one.
 */
function parseSwissQrBill(value: string): ParsedScan | null {
  const lines = value.replace(/(\r?\n)+$/, "").split(/\r?\n/);
  if (lines.length < 31 || lines[30]?.trim() !== "EPD") return null;
  const line = (index: number) => lines[index]?.trim() || undefined;
  const iban = line(3);
  const name = line(5);
  if (!iban || !name) return null;
  const address = (start: number) =>
    [
      [line(start + 2), line(start + 3)].filter(Boolean).join(" "),
      [line(start + 4), line(start + 5)].filter(Boolean).join(" "),
      line(start + 6),
    ]
      .filter(Boolean)
      .join(", ") || undefined;
  const currency = line(19);
  const rawAmount = line(18);
  const amount = rawAmount ? withCurrency(currency, rawAmount) : undefined;
  const debtor = line(21);
  const type = line(27);
  const reference = type === "NON" ? undefined : line(28);
  return {
    kind: "payment",
    scheme: "swiss-qr-bill",
    payee: name,
    amount,
    fields: compactFields([
      ["Creditor", name],
      ["Address", address(4)],
      ["IBAN", iban],
      [
        "Amount",
        amount ??
          (currency ? `${currency}, payer enters the amount` : undefined),
      ],
      [type === "QRR" ? "QR reference" : "Reference", reference],
      ["Message", line(29)],
      [
        "Payable by",
        debtor ? [debtor, address(20)].filter(Boolean).join(", ") : undefined,
      ],
      ["Billing information", line(31)],
    ]),
    copyValue: iban,
  };
}

/** A Czech QR Platba (SPD): KEY:value pairs after the header, "*"-separated. */
function parseSpd(value: string): ParsedScan | null {
  const pairs = new Map<string, string>();
  for (const part of value.split("*").slice(2)) {
    const colon = part.indexOf(":");
    if (colon > 0)
      pairs.set(
        part.slice(0, colon).toUpperCase(),
        decodeSafe(part.slice(colon + 1)),
      );
  }
  const account = pairs.get("ACC")?.split("+")[0];
  if (!account) return null;
  const rawAmount = pairs.get("AM");
  const amount = rawAmount
    ? withCurrency(pairs.get("CC") ?? "CZK", rawAmount)
    : undefined;
  const due = pairs.get("DT");
  return {
    kind: "payment",
    scheme: "czech-spd",
    payee: pairs.get("RN") ?? account,
    amount,
    fields: compactFields([
      ["Recipient", pairs.get("RN")],
      ["IBAN", account],
      ["Amount", amount],
      ["Variable symbol", pairs.get("X-VS")],
      ["Specific symbol", pairs.get("X-SS")],
      ["Constant symbol", pairs.get("X-KS")],
      ["Message", pairs.get("MSG")],
      ["Due", due && /^\d{8}$/.test(due) ? isoDate(due) : due],
      ["Instant payment", pairs.get("PT") === "IP" ? "Requested" : undefined],
    ]),
    copyValue: account,
  };
}

function parseLightning(value: string): ParsedScan | null {
  const request = lightningRequest(value);
  if ("message" in request) return null;
  const sats =
    request.kind === "invoice" && request.msat !== undefined
      ? `${(Number(request.msat) / 1000).toLocaleString("en-US")} sats`
      : undefined;
  return {
    kind: "payment",
    scheme: "lightning",
    payee:
      request.kind === "address"
        ? request.address
        : request.kind === "lnurl"
          ? new URL(request.url).hostname
          : "Lightning invoice",
    amount: sats,
    fields: compactFields([
      [
        "Request",
        request.kind === "invoice"
          ? "Invoice (BOLT 11)"
          : request.kind === "lnurl"
            ? "LNURL"
            : "Lightning Address",
      ],
      [
        "Lightning Address",
        request.kind === "address" ? request.address : undefined,
      ],
      [
        "Service",
        request.kind === "lnurl" ? new URL(request.url).hostname : undefined,
      ],
      ["Amount", sats],
    ]),
    openUrl:
      request.kind === "invoice"
        ? `lightning:${request.invoice}`
        : `lightning:${request.lnurl}`,
    copyValue: request.kind === "invoice" ? request.invoice : request.lnurl,
  };
}

function cryptoPayment(
  scheme: PaymentScheme,
  address: string,
  amount: string | undefined,
  entries: [string, string | undefined][],
  openUrl?: string,
): ParsedScan {
  return {
    kind: "payment",
    scheme,
    payee: address,
    amount,
    fields: compactFields([
      ["Address", address],
      ["Amount", amount],
      ...entries,
    ]),
    ...(openUrl && { openUrl }),
    copyValue: address,
  };
}

function parseCardano(value: string): ParsedScan | null {
  const [path = "", query = ""] = value.slice("web+cardano:".length).split("?");
  if (!/^[a-z0-9_]{20,}$/i.test(path)) return null;
  const amount = param(params(query), "amount");
  return cryptoPayment(
    "cardano",
    path,
    amount ? `${amount} ADA` : undefined,
    [],
    value,
  );
}

function parseTon(value: string): ParsedScan | null {
  const [path = "", query = ""] = value
    .slice("ton://transfer/".length)
    .split("?");
  if (!path) return null;
  const search = params(query);
  const jetton = param(search, "jetton");
  const raw = param(search, "amount");
  const usdt = jetton === "EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs";
  const decimals = jetton ? (usdt ? 6 : null) : 9;
  const amount =
    raw && /^\d+$/.test(raw) && decimals !== null
      ? `${formatUnits(raw, decimals)} ${usdt ? "USDT" : "TON"}`
      : raw
        ? `${raw} (token units)`
        : undefined;
  return cryptoPayment(
    "ton",
    decodeSafe(path),
    amount,
    [
      ["Token", jetton ? (usdt ? "USDT" : jetton) : undefined],
      ["Comment", param(search, "text")],
    ],
    value,
  );
}

function parseStellar(value: string): ParsedScan | null {
  const search = params(value.slice(value.indexOf("?") + 1));
  const destination = param(search, "destination");
  if (!value.includes("?") || !destination) return null;
  const asset = param(search, "asset_code") ?? "XLM";
  const amount = param(search, "amount");
  return cryptoPayment(
    "stellar",
    destination,
    amount ? `${amount} ${asset}` : undefined,
    [
      ["Asset issuer", param(search, "asset_issuer")],
      ["Memo", param(search, "memo")],
    ],
    value,
  );
}

/** Base units as a decimal ("5000", 6 → "0.005"). */
function formatUnits(raw: string, decimals: number): string {
  const padded = raw.padStart(decimals + 1, "0");
  const whole = padded.slice(0, -decimals).replace(/^0+(?=\d)/, "");
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

/** A bare XRP Ledger (r…, X…) or Tron (T…) address, checksum and all. */
function parsePlainAddress(value: string): ParsedScan | null {
  if (/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(value)) {
    const payload = base58CheckDecode(value, XRPL_ALPHABET);
    if (payload?.length === 21 && payload[0] === 0) {
      return cryptoPayment("xrp", value, undefined, []);
    }
  }
  if (/^X[1-9A-HJ-NP-Za-km-z]{46}$/.test(value)) {
    const payload = base58CheckDecode(value, XRPL_ALPHABET);
    if (payload?.length === 31 && payload[0] === 0x05 && payload[1] === 0x44) {
      const tag =
        payload[22] === 1
          ? String(new DataView(payload.buffer).getUint32(23, true))
          : undefined;
      return cryptoPayment("xrp", value, undefined, [["Destination tag", tag]]);
    }
  }
  if (isTronAddress(value)) return cryptoPayment("tron", value, undefined, []);
  return null;
}

// ─── GS1 ─────────────────────────────────────────────────────────────────────

interface AiSpec {
  label: string;
  /** Fixed data length; undefined = variable (ends at GS or end of data). */
  length?: number;
  date?: boolean;
}

const GS1_AIS: Record<string, AiSpec> = {
  "00": { label: "SSCC", length: 18 },
  "01": { label: "GTIN", length: 14 },
  "02": { label: "GTIN of contained items", length: 14 },
  "10": { label: "Batch / lot" },
  "11": { label: "Production date", length: 6, date: true },
  "13": { label: "Packaging date", length: 6, date: true },
  "15": { label: "Best before", length: 6, date: true },
  "16": { label: "Sell by", length: 6, date: true },
  "17": { label: "Expiry date", length: 6, date: true },
  "20": { label: "Variant", length: 2 },
  "21": { label: "Serial number" },
  "22": { label: "Consumer product variant" },
  "30": { label: "Count" },
  "37": { label: "Count of trade items" },
  "240": { label: "Additional product ID" },
  "241": { label: "Customer part number" },
  "400": { label: "Order number" },
  "410": { label: "Ship to (GLN)", length: 13 },
  "414": { label: "Location (GLN)", length: 13 },
  "422": { label: "Country of origin", length: 3 },
  "7003": { label: "Expiry date and time", length: 10 },
  "8110": { label: "Coupon code" },
  "8112": { label: "Paperless coupon code" },
};

const DIGITAL_LINK_ALIASES: Record<string, string> = {
  gtin: "01",
  lot: "10",
  ser: "21",
  exp: "17",
  sscc: "00",
};

function aiSpec(ai: string): AiSpec | undefined {
  if (GS1_AIS[ai]) return GS1_AIS[ai];
  // 310n–369n: measures with n implied decimals (e.g. 3102 = net weight kg, 2 decimals).
  if (/^3[1-6]\d\d$/.test(ai)) {
    return {
      label: ai.startsWith("310") ? "Net weight (kg)" : `Measure (AI ${ai})`,
      length: 6,
    };
  }
  if (/^9\d$/.test(ai)) return { label: "Company internal" };
  return undefined;
}

function formatAiValue(ai: string, spec: AiSpec, value: string): string {
  if (spec.date && /^\d{6}$/.test(value)) {
    const year = `20${value.slice(0, 2)}`;
    const month = value.slice(2, 4);
    const day = value.slice(4, 6);
    return day === "00" ? `${year}-${month}` : `${year}-${month}-${day}`;
  }
  if (/^3[1-6]\d\d$/.test(ai) && /^\d{6}$/.test(value)) {
    const decimals = Number(ai[3]);
    const number = Number(value) / 10 ** decimals;
    return String(number);
  }
  return value;
}

function gs1Result(pairs: [string, string][]): Gs1Data | null {
  const fields: Field[] = [];
  let gtin: string | undefined;
  for (const [ai, value] of pairs) {
    const spec = aiSpec(ai);
    if (!spec || !value) continue;
    if (ai === "01") gtin = value;
    fields.push({ label: spec.label, value: formatAiValue(ai, spec, value) });
  }
  return fields.length > 0 ? { fields, ...(gtin && { gtin }) } : null;
}

const GS = "\u001d";

/**
 * "(01)09506000134352(17)261231(10)ABC" or the GS-separated raw form. With
 * `bare`, the raw form is read without a GS or a symbology prefix too: for
 * values from a symbology that holds nothing else (GS1 DataBar).
 */
export function parseGs1ElementString(
  input: string,
  { bare = false }: { bare?: boolean } = {},
): Gs1Data | null {
  const value = input.replace(/^\][A-Za-z]\d/, "");
  if (/^\(\d{2,4}\)/.test(value)) {
    const pairs: [string, string][] = [];
    for (const match of value.matchAll(/\((\d{2,4})\)([^(]*)/g)) {
      pairs.push([match[1] as string, (match[2] as string).trim()]);
    }
    return gs1Result(pairs);
  }

  // The raw form needs a GS separator or a symbology prefix to be told apart
  // from plain digits.
  if (!(bare || value.includes(GS)) && value === input) return null;
  if (!/^\d{2}/.test(value)) return null;
  const pairs: [string, string][] = [];
  let rest = value.replace(new RegExp(`^${GS}`), "");
  while (rest.length > 0) {
    const ai = [4, 3, 2]
      .map((length) => rest.slice(0, length))
      .find((candidate) => aiSpec(candidate));
    if (!ai) break;
    const spec = aiSpec(ai) as AiSpec;
    rest = rest.slice(ai.length);
    let data: string;
    if (spec.length) {
      data = rest.slice(0, spec.length);
      rest = rest.slice(spec.length);
      if (rest.startsWith(GS)) rest = rest.slice(1);
    } else {
      const end = rest.indexOf(GS);
      data = end === -1 ? rest : rest.slice(0, end);
      rest = end === -1 ? "" : rest.slice(end + 1);
    }
    pairs.push([ai, data]);
  }
  return pairs.length > 0 ? gs1Result(pairs) : null;
}

/** GS1 Digital Link URI: https://<any host>/01/<gtin>[/10/<lot>][/21/<serial>][?17=...]. */
export function parseGs1DigitalLink(url: URL): Gs1Data | null {
  const segments = url.pathname.split("/").filter(Boolean).map(decodeSafe);
  const start = segments.findIndex((segment, index) => {
    const ai = DIGITAL_LINK_ALIASES[segment] ?? segment;
    return (
      (ai === "01" || ai === "00") &&
      /^\d{8,18}$/.test(segments[index + 1] ?? "")
    );
  });
  if (start === -1) return null;
  const pairs: [string, string][] = [];
  for (let i = start; i + 1 < segments.length; i += 2) {
    const ai =
      DIGITAL_LINK_ALIASES[segments[i] as string] ?? (segments[i] as string);
    if (!aiSpec(ai)) break;
    const data = segments[i + 1] as string;
    pairs.push([ai, ai === "01" ? data.padStart(14, "0") : data]);
  }
  for (const [key, data] of url.searchParams) {
    const ai = DIGITAL_LINK_ALIASES[key] ?? key;
    if (/^\d{2,4}$/.test(ai) && aiSpec(ai)) pairs.push([ai, data]);
  }
  return gs1Result(pairs);
}

/** GTIN-8/12/13/14 mod-10 check digit. */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop() as number;
  const sum = digits
    .reverse()
    .reduce(
      (total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1),
      0,
    );
  return (10 - (sum % 10)) % 10 === check;
}

/** A C0 control character (but tab and line breaks) or DEL. */
export function isControlCharacter(char: string): boolean {
  const code = char.charCodeAt(0);
  return (
    char.length === 1 &&
    ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) ||
      code === 0x7f)
  );
}

const CONTROL_NAMES = [
  "NUL",
  "SOH",
  "STX",
  "ETX",
  "EOT",
  "ENQ",
  "ACK",
  "BEL",
  "BS",
  "HT",
  "LF",
  "VT",
  "FF",
  "CR",
  "SO",
  "SI",
  "DLE",
  "DC1",
  "DC2",
  "DC3",
  "DC4",
  "NAK",
  "SYN",
  "ETB",
  "CAN",
  "EM",
  "SUB",
  "ESC",
  "FS",
  "GS",
  "RS",
  "US",
];

/** A control character's ASCII name: GS, RS, EOT. */
export function controlName(char: string): string {
  return CONTROL_NAMES[char.charCodeAt(0)] ?? "DEL";
}

/** Control characters as their Unicode pictures: GS as ␝, RS as ␞, EOT as ␄. */
export function controlPicture(char: string): string {
  const code = char.charCodeAt(0);
  return String.fromCharCode(code === 0x7f ? 0x2421 : 0x2400 + code);
}

/** `text` with its control characters shown as pictures, for one-line lists. */
export function showControlCharacters(text: string): string {
  let shown = "";
  for (const char of text) {
    shown += isControlCharacter(char) ? controlPicture(char) : char;
  }
  return shown;
}

/** One-line summary for lists, history and CSV. */
export function summarizeScan(parsed: ParsedScan): string {
  switch (parsed.kind) {
    case "url":
      return parsed.url;
    case "wifi":
      return parsed.ssid;
    case "contact":
      return parsed.contact.name;
    case "event":
      return parsed.event.summary;
    case "geo":
      return parsed.label ?? `${parsed.lat}, ${parsed.lon}`;
    case "phone":
      return parsed.number;
    case "facetime":
      return parsed.target;
    case "sms":
      return parsed.number || parsed.body;
    case "email":
      return parsed.to;
    case "payment":
      return parsed.amount
        ? `${parsed.payee} · ${parsed.amount}`
        : parsed.payee;
    case "gs1":
      return parsed.data.gtin
        ? `GTIN ${parsed.data.gtin}`
        : (parsed.data.fields[0]?.value ?? "");
    case "product":
      return parsed.code;
    case "text":
      return parsed.text;
    // Added 2026-12-21 (devices & security); never a 2FA key.
    case "esim":
      return parsed.smdpAddress;
    case "otp":
      return parsed.issuer
        ? `${parsed.issuer} · ${parsed.account}`
        : parsed.account;
    case "matter":
      return parsed.manualCode;
    case "dpp":
      return parsed.info ?? parsed.mac ?? "";
    case "audio":
      return parsed.name;
  }
}

// ─── Added 2026-12-21 (devices & security) ─────────────────────────────────

/** eSIM, 2FA, Matter, Wi-Fi Easy Connect and Bluetooth audio codes. */
function parseDevice(value: string, lower: string): ParsedScan | null {
  if (lower.startsWith("lpa:")) {
    const parts = parseEsimActivationCode(value);
    return parts
      ? {
          kind: "esim",
          smdpAddress: parts.smdpAddress,
          matchingId: parts.matchingId,
          ...(parts.oid && { oid: parts.oid }),
          confirmationCode: parts.confirmationCode,
        }
      : null;
  }
  if (lower.startsWith("otpauth://")) {
    const otp = parseOtpauth(value);
    if (!otp) return null;
    return {
      kind: "otp",
      otpType: otp.otpType === "hotp" ? "hotp" : "totp",
      ...(otp.issuer && { issuer: otp.issuer }),
      account: otp.account,
      algorithm: otp.algorithm ?? "SHA1",
      digits: otp.digits ?? "6",
      ...(otp.otpType === "hotp"
        ? otp.counter !== undefined && { counter: otp.counter }
        : { period: otp.period ?? "30" }),
    };
  }
  if (lower.startsWith("mt:")) {
    const payload = parseMatterQr(value);
    return payload
      ? {
          kind: "matter",
          vendorId: payload.vendorId,
          productId: payload.productId,
          discriminator: payload.discriminator,
          flow: payload.flow,
          discovery: payload.discovery,
          manualCode: matterManualCode(payload),
        }
      : null;
  }
  if (value.startsWith("DPP:")) {
    const fields = parseDppUri(value);
    return fields
      ? {
          kind: "dpp",
          ...(fields.mac && { mac: fields.mac }),
          ...(fields.channels && { channels: fields.channels }),
          ...(fields.info && { info: fields.info }),
          ...(fields.version && { version: fields.version }),
          ...(fields.host && { host: fields.host }),
          curve: dppKeyCurve(fields.publicKey),
        }
      : null;
  }
  if (lower.startsWith("bluetooth:")) {
    const audio = parseBluetoothAudio(value);
    return audio
      ? {
          kind: "audio",
          name: audio.broadcastName,
          ...(audio.broadcastCode && { code: audio.broadcastCode }),
          ...(audio.address && { address: audio.address }),
          ...(audio.broadcastId && { broadcastId: audio.broadcastId }),
          standardQuality: audio.standardQuality,
          highQuality: audio.highQuality,
        }
      : null;
  }
  return null;
}
