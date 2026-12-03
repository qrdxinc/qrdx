// What goes inside the code: the text a phone reads when it scans it, for
// each content type the panel offers. The formats are the ones QRdx's MCP
// server builds (apps/app/app/api/mcp/payloads.ts: qr_payload_wifi,
// qr_payload_vcard, qr_payload_email, qr_payload_sms) and the editor's
// (tel: links, web addresses), the same as the Google Workspace add-on's
// (plugins/google-workspace/src/payload.js), so a code made here scans the
// same as one made on qrdx.dev. apps/app/tests/plugins/adobe-express.test.ts
// holds this file to them.

export type ContentType =
  | "url"
  | "text"
  | "wifi"
  | "contact"
  | "email"
  | "phone"
  | "sms";

/** The content types, in the order the panel lists them. */
export const CONTENT_TYPES: readonly { id: ContentType; label: string }[] = [
  { id: "url", label: "Link" },
  { id: "text", label: "Text" },
  { id: "wifi", label: "Wi-Fi network" },
  { id: "contact", label: "Contact card" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone call" },
  { id: "sms", label: "Text message (SMS)" },
];

export type WifiSecurity = "WPA" | "SAE" | "WEP" | "nopass";

/** Wi-Fi security, as the WIFI: format names it (T:). */
export const WIFI_SECURITY: readonly { id: WifiSecurity; label: string }[] = [
  { id: "WPA", label: "WPA or WPA2 (most networks)" },
  { id: "SAE", label: "WPA3 only" },
  { id: "WEP", label: "WEP (old networks)" },
  { id: "nopass", label: "None (open network)" },
];

/** Every field the panel's forms have; each type reads its own. */
export interface ContentFields {
  url?: string;
  text?: string;
  ssid?: string;
  password?: string;
  security?: string;
  hidden?: boolean;
  firstName?: string;
  lastName?: string;
  organization?: string;
  title?: string;
  phone?: string;
  workPhone?: string;
  email?: string;
  website?: string;
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  note?: string;
  to?: string;
  subject?: string;
  body?: string;
  message?: string;
}

export type ContentField = keyof ContentFields | "type";

export type Payload =
  | {
      ok: true;
      /** What the code holds */
      data: string;
      /** A short description for the inserted image's title; never a password */
      description: string;
    }
  | { ok: false; field: ContentField; message: string };

const EMAIL_ADDRESS =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

const PHONE_HINT =
  "Enter a phone number with 3 to 15 digits, with the country code (+1 415 555 0123)";

/** The number of bytes `value` takes in UTF-8. */
export function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function fieldText(fields: ContentFields, name: keyof ContentFields): string {
  const value = fields[name];
  return typeof value === "string" ? value.trim() : "";
}

/** IDN hosts become punycode (RFC 5891), as the editor writes them. */
function asciiHost(url: string): string {
  const match = /^([a-z][a-z\d+.-]*:\/\/)([^/?#@]*)(.*)$/is.exec(url);
  // biome-ignore lint/suspicious/noControlCharactersInRegex: ASCII range check
  if (!match || /^[\x00-\x7f]*$/.test(match[2] as string)) return url;
  try {
    return `${match[1]}${new URL(`${match[1]}${match[2]}`).host}${match[3]}`;
  } catch {
    return url;
  }
}

/**
 * A web address as the QRdx editor writes it: trimmed, with https:// added
 * when no scheme was typed ("example.com/menu"). A host with a dot before
 * the colon ("example.com:8080") or a number after it ("localhost:3000") is
 * a host and port, not a scheme.
 */
export function normalizeLink(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  const scheme = /^([a-z][a-z\d+.-]*):(.*)$/is.exec(value);
  const hasScheme =
    scheme !== null &&
    !(scheme[1] as string).includes(".") &&
    !/^\d+(?:[/?#]|$)/.test(scheme[2] as string);
  return asciiHost(hasScheme ? value : `https://${value}`);
}

/**
 * A phone number for tel: and sms: links and contact cards, as the MCP
 * server's payload tools take it: spaces, dots, dashes and brackets removed,
 * then an optional "+" and 3 to 15 digits. Null when it isn't one.
 */
export function cleanPhone(raw: string): string | null {
  const value = raw.replace(/[\s().-]/g, "");
  return /^\+?\d{3,15}$/.test(value) ? value : null;
}

/** Escapes \ ; , " and : for the WIFI: format. */
function escapeWifi(value: string): string {
  return value.replace(/([\\;,":])/g, "\\$1");
}

/** An address for a mailto: link: encoded, with "@" kept readable. */
function mailtoAddress(address: string): string {
  return encodeURIComponent(address).replace(/%40/g, "@");
}

function problem(field: ContentField, message: string): Payload {
  return { ok: false, field, message };
}

function linkPayload(fields: ContentFields): Payload {
  const link = normalizeLink(fieldText(fields, "url"));
  if (!link) return problem("url", "Enter the link the code should open");
  if (/\s/.test(link)) return problem("url", "A link can't contain spaces");
  return { ok: true, data: link, description: `QR code for ${link}` };
}

function textPayload(fields: ContentFields): Payload {
  // Text keeps its line breaks and inner spaces; only the ends are trimmed.
  const text = (fields.text ?? "").trim();
  if (!text) return problem("text", "Enter the text the code should hold");
  return { ok: true, data: text, description: "QR code with text" };
}

function wifiProblem(
  security: WifiSecurity,
  ssid: string,
  password: string
): Payload | null {
  if (!ssid.trim()) return problem("ssid", "Enter the network name");
  if (utf8Length(ssid) > 32) {
    return problem("ssid", "A network name is at most 32 bytes long");
  }
  if (security === "nopass") return null;
  if (!password) return problem("password", "Enter the network's password");
  const hexKey = /^[0-9a-f]{64}$/i.test(password);
  if (
    security === "WPA" &&
    (password.length < 8 || password.length > 63) &&
    !hexKey
  ) {
    return problem("password", "WPA passwords are 8 to 63 characters long");
  }
  if (security === "SAE" && password.length > 63) {
    return problem("password", "WPA3 passwords are at most 63 characters long");
  }
  return null;
}

function wifiPayload(fields: ContentFields): Payload {
  // A network name's spaces count, as a password's do: a phone looks for
  // the name exactly as written, so neither is trimmed.
  const ssid = fields.ssid ?? "";
  const password = fields.password ?? "";
  const security =
    WIFI_SECURITY.find((option) => option.id === fields.security)?.id ?? "WPA";
  const found = wifiProblem(security, ssid, password);
  if (found) return found;
  const parts = [`T:${security}`, `S:${escapeWifi(ssid)}`];
  if (fields.hidden === true) parts.push("H:true");
  if (security !== "nopass") parts.push(`P:${escapeWifi(password)}`);
  return {
    ok: true,
    data: `WIFI:${parts.join(";")};;`,
    description: `QR code to join the Wi-Fi network ${ssid.trim()}`,
  };
}

/** RFC 2426 §4 text escaping: backslash, comma, semicolon and newlines. */
function escapeVcard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** RFC 6350 §3.2: folds at 75 octets without splitting UTF-8 characters. */
function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = utf8Length(char);
    // Continuation lines start with a space, so they hold 74 octets of content.
    if (bytes + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** The contact fields after checking, as the vCard is built from them. */
export interface ContactCard {
  firstName?: string;
  lastName?: string;
  organization?: string;
  title?: string;
  phone?: string;
  workPhone?: string;
  email?: string;
  url?: string;
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  note?: string;
}

/** Text fields with the MCP server's length limits. */
const CONTACT_TEXT_LIMITS = {
  firstName: 100,
  lastName: 100,
  organization: 200,
  title: 200,
  street: 200,
  city: 100,
  region: 100,
  postalCode: 20,
  country: 100,
  note: 500,
} as const;

const CONTACT_LABELS: Record<keyof typeof CONTACT_TEXT_LIMITS, string> = {
  firstName: "A first name",
  lastName: "A last name",
  organization: "An organization",
  title: "A job title",
  street: "A street",
  city: "A city",
  region: "A region",
  postalCode: "A postal code",
  country: "A country",
  note: "A note",
};

/** The checked contact card, or the first field's problem. */
export function readContact(
  fields: ContentFields
):
  | { ok: true; card: ContactCard }
  | { ok: false; field: ContentField; message: string } {
  const card: ContactCard = {};
  for (const [name, max] of Object.entries(CONTACT_TEXT_LIMITS) as [
    keyof typeof CONTACT_TEXT_LIMITS,
    number,
  ][]) {
    const value = fieldText(fields, name);
    if (value.length > max) {
      return {
        ok: false,
        field: name,
        message: `${CONTACT_LABELS[name]} is at most ${max} characters long`,
      };
    }
    if (value) card[name] = value;
  }
  if (!(card.firstName || card.lastName || card.organization)) {
    return {
      ok: false,
      field: "firstName",
      message: "Enter a name or an organization",
    };
  }
  for (const name of ["phone", "workPhone"] as const) {
    const raw = fieldText(fields, name);
    if (!raw) continue;
    const phone = cleanPhone(raw);
    if (!phone) return { ok: false, field: name, message: PHONE_HINT };
    card[name] = phone;
  }
  const email = fieldText(fields, "email");
  if (email) {
    if (!EMAIL_ADDRESS.test(email)) {
      return {
        ok: false,
        field: "email",
        message: "Enter one email address, like name@example.com",
      };
    }
    card.email = email;
  }
  const website = normalizeLink(fieldText(fields, "website"));
  if (website) {
    if (/\s/.test(website)) {
      return {
        ok: false,
        field: "website",
        message: "A web address can't contain spaces",
      };
    }
    card.url = website;
  }
  return { ok: true, card };
}

/** A vCard 3.0 (RFC 2426), line for line as the MCP server writes it. */
export function buildVcard(card: ContactCard): string {
  const fullName =
    [card.firstName, card.lastName].filter(Boolean).join(" ") ||
    card.organization ||
    "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcard(card.lastName ?? "")};${escapeVcard(card.firstName ?? "")};;;`,
    `FN:${escapeVcard(fullName)}`,
  ];
  if (card.organization) lines.push(`ORG:${escapeVcard(card.organization)}`);
  if (card.title) lines.push(`TITLE:${escapeVcard(card.title)}`);
  if (card.phone) lines.push(`TEL;TYPE=CELL:${card.phone}`);
  if (card.workPhone) lines.push(`TEL;TYPE=WORK,VOICE:${card.workPhone}`);
  if (card.email) lines.push(`EMAIL;TYPE=INTERNET:${card.email}`);
  if (card.url) lines.push(`URL:${card.url.replace(/[\r\n]+/g, " ")}`);
  if (
    card.street ||
    card.city ||
    card.region ||
    card.postalCode ||
    card.country
  ) {
    const parts = [
      "",
      "",
      card.street,
      card.city,
      card.region,
      card.postalCode,
      card.country,
    ].map((part) => escapeVcard(part ?? ""));
    lines.push(`ADR:${parts.join(";")}`);
  }
  if (card.note) lines.push(`NOTE:${escapeVcard(card.note)}`);
  lines.push("END:VCARD");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

function contactPayload(fields: ContentFields): Payload {
  const read = readContact(fields);
  if (!read.ok) return read;
  const { card } = read;
  const name =
    [card.firstName, card.lastName].filter(Boolean).join(" ") ||
    card.organization;
  return {
    ok: true,
    data: buildVcard(card),
    description: `QR code with the contact card of ${name}`,
  };
}

function emailPayload(fields: ContentFields): Payload {
  const to = fieldText(fields, "to");
  if (!to) return problem("to", "Enter the address the email goes to");
  if (!EMAIL_ADDRESS.test(to)) {
    return problem("to", "Enter one email address, like name@example.com");
  }
  const subject = fieldText(fields, "subject");
  if (subject.length > 255) {
    return problem("subject", "A subject is at most 255 characters long");
  }
  const body = (fields.body ?? "").trim();
  if (body.length > 1500) {
    return problem("body", "The message is at most 1,500 characters long");
  }
  const query: string[] = [];
  if (subject) query.push(`subject=${encodeURIComponent(subject)}`);
  if (body) {
    // RFC 6068: line breaks in the body are sent as %0D%0A.
    query.push(
      `body=${encodeURIComponent(body.replace(/\r\n|\r|\n/g, "\r\n"))}`
    );
  }
  const suffix = query.length > 0 ? `?${query.join("&")}` : "";
  return {
    ok: true,
    data: `mailto:${mailtoAddress(to)}${suffix}`,
    description: `QR code to email ${to}`,
  };
}

function phonePayload(fields: ContentFields): Payload {
  const phone = cleanPhone(fieldText(fields, "phone"));
  if (!phone) return problem("phone", PHONE_HINT);
  return {
    ok: true,
    data: `tel:${phone}`,
    description: `QR code to call ${phone}`,
  };
}

function smsPayload(fields: ContentFields): Payload {
  const phone = cleanPhone(fieldText(fields, "phone"));
  if (!phone) return problem("phone", PHONE_HINT);
  const message = (fields.message ?? "").trim();
  if (message.length > 1000) {
    return problem("message", "The message is at most 1,000 characters long");
  }
  return {
    ok: true,
    data: message
      ? `sms:${phone}?body=${encodeURIComponent(message)}`
      : `sms:${phone}`,
    description: `QR code to text ${phone}`,
  };
}

const BUILDERS: Record<ContentType, (fields: ContentFields) => Payload> = {
  url: linkPayload,
  text: textPayload,
  wifi: wifiPayload,
  contact: contactPayload,
  email: emailPayload,
  phone: phonePayload,
  sms: smsPayload,
};

/** The most bytes a code holds at each error correction level (version 40, byte mode). */
export const MAX_BYTES_BY_LEVEL = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
} as const;

export type ErrorLevelLetter = keyof typeof MAX_BYTES_BY_LEVEL;

/**
 * The code's content for a type and the panel's fields, or the first
 * field's problem. `level` is the error correction level the code is drawn
 * at, which sets how much it can hold.
 */
export function buildPayload(
  type: ContentType,
  fields: ContentFields,
  level: ErrorLevelLetter = "Q"
): Payload {
  const build = BUILDERS[type];
  if (!build) return problem("type", "Pick what the code should do");
  const result = build(fields);
  if (!result.ok) return result;
  const bytes = utf8Length(result.data);
  const max = MAX_BYTES_BY_LEVEL[level];
  if (bytes > max) {
    const advice =
      type === "url"
        ? "Shorten it, or make a dynamic code on qrdx.dev, which keeps long links short."
        : "Shorten it.";
    return problem(
      type === "url" ? "url" : "type",
      `That's ${bytes.toLocaleString("en-US")} bytes; a QR code at error correction ${level} holds at most ${max.toLocaleString("en-US")}. ${advice}`
    );
  }
  return result;
}
