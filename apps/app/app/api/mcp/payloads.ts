import { z } from "zod";
import { validateDesignContent } from "@/lib/qr-design/content";
import { wifiIssue } from "@/utils/qr-content-encoder";
import { ENTERPRISE_WIFI_REFUSAL } from "./enterprise-wifi";
import { refusedPaymentKey } from "./payment-keys";

// QR payload builders for structured content. Each follows the format that
// scanner apps (iOS Camera, Google Lens, ZXing) recognize:
// - Wi-Fi: "WIFI:" URI (Wi-Fi Alliance WPA3 spec §7 / ZXing); not
//   WPA2/WPA3-Enterprise networks, whose codes hold a person's own sign-in
//   (./enterprise-wifi.ts)
// - vCard 3.0: RFC 2426
// - Email: mailto: URI, RFC 6068
// - SMS: sms: URI, RFC 5724 (or the common SMSTO: form)
// - Location: geo: URI, RFC 5870
// - Devices (2026-12-21): a Matter onboarding payload (MT:, Matter Core
//   §5.1.3), a Wi-Fi Easy Connect URI (DPP:, Wi-Fi Alliance DPP §5.2.1) or a
//   Bluetooth Broadcast Audio URI (BLUETOOTH:, Bluetooth SIG BAU 1.0). Not
//   2FA keys or eSIM activation codes, which are credentials
//   (./secret-content.ts)

const utf8Length = (value: string) => new TextEncoder().encode(value).length;

const phoneNumber = z
  .string()
  .transform((value) => value.replace(/[\s().-]/g, ""))
  .pipe(
    z
      .string()
      .regex(
        /^\+?\d{3,15}$/,
        "Must be a phone number with 3-15 digits, optionally starting with + (international format recommended)",
      ),
  );

// ── Wi-Fi ───────────────────────────────────────────────────────────────────

export const wifiPayloadSchema = z
  .object({
    ssid: z
      .string()
      .min(1)
      .refine((value) => utf8Length(value) <= 32, "Must be at most 32 bytes")
      .describe("Network name (SSID)"),
    password: z
      .string()
      .max(64)
      .optional()
      .describe(
        "The network's shared password, the one every guest types. Leave out for open networks.",
      ),
    security: z
      .enum(["WPA", "WEP", "nopass", "SAE"], {
        // Enterprise networks: say why, not just which values are allowed.
        error: (issue) =>
          issue.input === "WPA2-EAP" ? ENTERPRISE_WIFI_REFUSAL : undefined,
      })
      .default("WPA")
      .describe(
        "WPA covers WPA and WPA2 personal networks and WPA2/WPA3 transition networks (every phone joins those); SAE is a WPA3-only network; nopass is an open network",
      ),
    hidden: z
      .boolean()
      .default(false)
      .describe("True when the network does not broadcast its SSID"),
  })
  .superRefine((value, ctx) => {
    if (value.security === "SAE") {
      const found = wifiIssue({
        ...value,
        encryption: value.security,
        password: value.password ?? "",
      });
      if (found) {
        ctx.addIssue({
          code: "custom",
          path: found.field ? [found.field] : [],
          message: found.message,
        });
      }
      return;
    }
    const length = value.password?.length ?? 0;
    if (value.security === "WPA" && (length < 8 || length > 63)) {
      if (!(length === 64 && /^[0-9a-f]+$/i.test(value.password ?? ""))) {
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message:
            "WPA passwords are 8-63 characters (or 64 hex digits). Use security nopass for open networks.",
        });
      }
    }
    if (value.security === "WEP" && length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "A WEP network needs a password",
      });
    }
  });

const escapeWifi = (value: string) => value.replace(/([\\;,":])/g, "\\$1");

export function buildWifiPayload(
  input: z.output<typeof wifiPayloadSchema>,
): string {
  const fields = [`T:${input.security}`, `S:${escapeWifi(input.ssid)}`];
  if (input.hidden) fields.push("H:true");
  if (input.security !== "nopass" && input.password) {
    fields.push(`P:${escapeWifi(input.password)}`);
  }
  return `WIFI:${fields.join(";")};;`;
}

// ── vCard 3.0 ───────────────────────────────────────────────────────────────

const optionalText = (max: number, description: string) =>
  z.string().trim().min(1).max(max).optional().describe(description);

export const vcardPayloadSchema = z
  .object({
    firstName: optionalText(100, "Given name"),
    lastName: optionalText(100, "Family name"),
    organization: optionalText(200, "Company or organization"),
    title: optionalText(200, "Job title"),
    phone: phoneNumber.optional().describe("Mobile phone number"),
    workPhone: phoneNumber.optional().describe("Work phone number"),
    email: z.email().optional().describe("Email address"),
    url: z.url().optional().describe("Website URL"),
    street: optionalText(200, "Street address"),
    city: optionalText(100, "City"),
    region: optionalText(100, "State, province or region"),
    postalCode: optionalText(20, "Postal code"),
    country: optionalText(100, "Country"),
    note: optionalText(500, "Free-form note"),
  })
  .refine(
    (value) => value.firstName || value.lastName || value.organization,
    "Provide at least firstName, lastName or organization",
  );

/** RFC 2426 §4 text escaping: backslash, comma, semicolon and newlines. */
const escapeVcard = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
    .replace(/\r\n|\r|\n/g, "\\n");

const singleLine = (value: string) => value.replace(/[\r\n]+/g, " ");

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

export function buildVcardPayload(
  input: z.output<typeof vcardPayloadSchema>,
): string {
  const fullName =
    [input.firstName, input.lastName].filter(Boolean).join(" ") ||
    input.organization ||
    "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcard(input.lastName ?? "")};${escapeVcard(input.firstName ?? "")};;;`,
    `FN:${escapeVcard(fullName)}`,
  ];
  if (input.organization) lines.push(`ORG:${escapeVcard(input.organization)}`);
  if (input.title) lines.push(`TITLE:${escapeVcard(input.title)}`);
  if (input.phone) lines.push(`TEL;TYPE=CELL:${input.phone}`);
  if (input.workPhone) lines.push(`TEL;TYPE=WORK,VOICE:${input.workPhone}`);
  if (input.email) lines.push(`EMAIL;TYPE=INTERNET:${input.email}`);
  if (input.url) lines.push(`URL:${singleLine(input.url)}`);
  if (
    input.street ||
    input.city ||
    input.region ||
    input.postalCode ||
    input.country
  ) {
    const parts = [
      "",
      "",
      input.street,
      input.city,
      input.region,
      input.postalCode,
      input.country,
    ].map((part) => escapeVcard(part ?? ""));
    lines.push(`ADR:${parts.join(";")}`);
  }
  if (input.note) lines.push(`NOTE:${escapeVcard(input.note)}`);
  lines.push("END:VCARD");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

// ── MeCard (added 2026-11-22, payments) ───────────────────────────────────
// The compact MECARD: contact, built by the playground's own encoder
// (utils/mecard.ts).

export const mecardPayloadSchema = z.object({
  firstName: z.string().trim().min(1).max(100).describe("Given name"),
  lastName: optionalText(100, "Family name"),
  reading: optionalText(
    100,
    "How the name is read, like kana for a Japanese name (SOUND)",
  ),
  nickname: optionalText(100, "Nickname"),
  phone: optionalText(30, "Phone number, international format recommended"),
  email: optionalText(254, "Email address"),
  url: optionalText(500, "Website URL"),
  birthday: optionalText(10, "Birthday, YYYY-MM-DD"),
  address: optionalText(300, "Postal address, one line"),
  note: optionalText(500, "Free-form note"),
});

export function buildMecardPayload(
  input: z.output<typeof mecardPayloadSchema>,
): PaymentPayloadResult {
  return fromDesignContent(validateDesignContent({ type: "mecard", ...input }));
}

// ── Email (mailto:) ────────────────────────────────────────────────────────

export const emailPayloadSchema = z.object({
  to: z.email().describe("Recipient address"),
  cc: z.array(z.email()).max(10).optional().describe("Cc addresses"),
  bcc: z.array(z.email()).max(10).optional().describe("Bcc addresses"),
  subject: z.string().max(255).optional().describe("Subject line"),
  body: z.string().max(1500).optional().describe("Message body"),
});

const encodeAddress = (address: string) =>
  encodeURIComponent(address).replace(/%40/g, "@");

export function buildEmailPayload(
  input: z.output<typeof emailPayloadSchema>,
): string {
  const query: string[] = [];
  if (input.cc?.length) {
    query.push(`cc=${input.cc.map(encodeAddress).join(",")}`);
  }
  if (input.bcc?.length) {
    query.push(`bcc=${input.bcc.map(encodeAddress).join(",")}`);
  }
  if (input.subject) {
    query.push(`subject=${encodeURIComponent(input.subject)}`);
  }
  if (input.body) {
    // RFC 6068 §5: line breaks in the body are encoded as %0D%0A.
    const body = input.body.replace(/\r\n|\r|\n/g, "\r\n");
    query.push(`body=${encodeURIComponent(body)}`);
  }
  const suffix = query.length > 0 ? `?${query.join("&")}` : "";
  return `mailto:${encodeAddress(input.to)}${suffix}`;
}

// ── SMS ────────────────────────────────────────────────────────────────────

export const smsPayloadSchema = z.object({
  phone: phoneNumber.describe(
    "Recipient phone number, international format recommended (e.g. +14155550123)",
  ),
  message: z.string().max(1000).optional().describe("Prefilled message text"),
  format: z
    .enum(["sms", "smsto"])
    .default("sms")
    .describe(
      "sms: RFC 5724 URI (sms:+1...?body=...). smsto: the older SMSTO:number:message form some scanners expect.",
    ),
});

export function buildSmsPayload(
  input: z.output<typeof smsPayloadSchema>,
): string {
  if (input.format === "smsto") {
    return `SMSTO:${input.phone}:${input.message ?? ""}`;
  }
  return input.message
    ? `sms:${input.phone}?body=${encodeURIComponent(input.message)}`
    : `sms:${input.phone}`;
}

// ── Location (geo:) ────────────────────────────────────────────────────────

export const geoPayloadSchema = z.object({
  latitude: z.number().min(-90).max(90).describe("Latitude in decimal degrees"),
  longitude: z
    .number()
    .min(-180)
    .max(180)
    .describe("Longitude in decimal degrees"),
  altitude: z.number().optional().describe("Altitude in meters"),
  uncertainty: z
    .number()
    .min(0)
    .optional()
    .describe("Location uncertainty in meters"),
});

/** Fixed-point number without exponent or trailing zeros. */
function formatNumber(value: number): string {
  const text = value.toFixed(7).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
}

export function buildGeoPayload(
  input: z.output<typeof geoPayloadSchema>,
): string {
  const coordinates = [input.latitude, input.longitude];
  if (input.altitude !== undefined) coordinates.push(input.altitude);
  const uncertainty =
    input.uncertainty === undefined
      ? ""
      : `;u=${formatNumber(input.uncertainty)}`;
  return `geo:${coordinates.map(formatNumber).join(",")}${uncertainty}`;
}

// ── Bank payments (2026-11-11) ──────────────────────────────────────────────
// Pix, SEPA (EPC069-12), PayNow, PromptPay and VietQR, built by the same
// encoders and checks as the playground's forms (utils/payment-qr-codes.ts).

export const PAYMENT_SCHEMES = [
  "pix",
  "sepa",
  "paynow",
  "promptpay",
  "vietqr",
  // Added 2026-11-22 (payments)
  "swiss-qr-bill",
  "czech-spd",
  "swish",
  "khqr",
  "lightning",
  "xrp",
  "cardano",
  "tron",
  "ton",
  "stellar",
] as const;

const optionalField = (description: string) =>
  z.string().optional().describe(description);

export const paymentPayloadSchema = z.object({
  scheme: z
    .enum(PAYMENT_SCHEMES)
    .describe(
      "pix (Brazil), sepa (euro credit transfer, EPC069-12), paynow (Singapore), promptpay (Thailand), vietqr (Vietnam), swiss-qr-bill (Swiss QR-bill, SPC 0200), czech-spd (Czech QR Platba), swish (Sweden), khqr (Cambodia, Bakong), or a crypto request: lightning (BOLT 11 invoice, LNURL or Lightning Address), xrp, cardano (CIP-13), tron (plain address), ton, stellar (SEP-0007)",
    ),
  name: optionalField(
    "pix: receiver name (required, up to 25 characters); sepa: beneficiary name (required); paynow: name shown to the payer; swiss-qr-bill: creditor name (required); czech-spd: recipient name; khqr: account holder's name (required)",
  ),
  amount: optionalField(
    "Amount in the scheme's currency (BRL, EUR, SGD, THB, whole VND, CHF/EUR, CZK, SEK, KHR/USD) or coin (ADA, TON or USDT, XLM or USDC). Leave out to let the payer choose.",
  ),
  pixKey: optionalField("pix: +55 phone, email or random key"),
  city: optionalField(
    "pix: receiver city, up to 15 characters; khqr: city (default Phnom Penh)",
  ),
  txid: optionalField("pix: transaction ID, up to 25 letters and digits"),
  message: optionalField("pix or vietqr: message for the payer"),
  iban: optionalField("sepa: IBAN; swiss-qr-bill: CH or LI IBAN or QR-IBAN"),
  bic: optionalField("sepa: BIC, optional inside the EEA"),
  reference: optionalField(
    "sepa: structured RF creditor reference; paynow: bill reference; swiss-qr-bill: QR reference (QR-IBAN) or RF creditor reference (IBAN)",
  ),
  remittance: optionalField(
    "sepa: payment reference text, up to 140 characters (not with reference)",
  ),
  // No PromptPay "id" (national/tax ID) here: app directories refuse tools
  // that ask for government-issued identifiers (./payment-keys.ts).
  proxyType: z
    .enum(["mobile", "uen", "ewallet"])
    .optional()
    .describe("paynow: mobile or uen; promptpay: mobile or ewallet"),
  proxy: optionalField(
    "paynow or promptpay: the mobile number, UEN (paynow) or e-wallet ID (promptpay)",
  ),
  editable: z
    .boolean()
    .optional()
    .describe("paynow: whether the payer may change the amount (default true)"),
  expiry: optionalField(
    "paynow: last day the code works; khqr: required with an amount. YYYY-MM-DD",
  ),
  bankBin: optionalField("vietqr: the bank's 6-digit BIN"),
  // Bank accounts only, no cards, for the same reason (./payment-keys.ts).
  accountType: z
    .enum(["account"])
    .optional()
    .describe("vietqr: account, the default"),
  accountNumber: optionalField("vietqr: bank account number"),
  // Added 2026-11-22 (payments)
  street: optionalField("swiss-qr-bill: creditor street"),
  buildingNumber: optionalField("swiss-qr-bill: creditor building number"),
  postalCode: optionalField("swiss-qr-bill: creditor postcode (required)"),
  town: optionalField("swiss-qr-bill: creditor town (required)"),
  country: optionalField(
    "swiss-qr-bill: creditor 2-letter country code, e.g. CH (required)",
  ),
  currency: z
    .enum(["CHF", "EUR", "KHR", "USD"])
    .optional()
    .describe(
      "swiss-qr-bill: CHF (default) or EUR; khqr: KHR (default) or USD",
    ),
  billingInfo: optionalField(
    "swiss-qr-bill: structured billing information, //S1/…",
  ),
  payableBy: z
    .boolean()
    .optional()
    .describe("swiss-qr-bill: true to name the payer in the debtor* fields"),
  debtorName: optionalField("swiss-qr-bill: payer's name"),
  debtorStreet: optionalField("swiss-qr-bill: payer's street"),
  debtorBuildingNumber: optionalField("swiss-qr-bill: payer's building number"),
  debtorPostalCode: optionalField("swiss-qr-bill: payer's postcode"),
  debtorTown: optionalField("swiss-qr-bill: payer's town"),
  debtorCountry: optionalField("swiss-qr-bill: payer's 2-letter country code"),
  account: optionalField(
    "czech-spd: Czech IBAN or account number like 19-2000145399/0800",
  ),
  variableSymbol: optionalField("czech-spd: variable symbol, up to 10 digits"),
  specificSymbol: optionalField("czech-spd: specific symbol, up to 10 digits"),
  constantSymbol: optionalField("czech-spd: constant symbol, up to 10 digits"),
  dueDate: optionalField("czech-spd: due date, YYYY-MM-DD"),
  instant: z
    .boolean()
    .optional()
    .describe("czech-spd: ask for an instant payment (PT:IP)"),
  payee: optionalField("swish: Swedish mobile number or 123 business number"),
  amountEditable: z
    .boolean()
    .optional()
    .describe("swish: whether the payer may change the amount"),
  messageEditable: z
    .boolean()
    .optional()
    .describe("swish: whether the payer may change the message"),
  bakongId: optionalField("khqr: Bakong account ID, name@bank"),
  billNumber: optionalField("khqr: bill number"),
  mobile: optionalField("khqr: mobile number with country code"),
  request: optionalField(
    "lightning: a BOLT 11 invoice (lnbc…), an LNURL (lnurl1…) or a Lightning Address (name@domain)",
  ),
  address: optionalField(
    "xrp, cardano, tron, ton, stellar: the wallet address",
  ),
  destinationTag: optionalField(
    "xrp: destination tag (the code then holds an X-address)",
  ),
  memo: optionalField("stellar: text memo, up to 28 bytes"),
  token: z
    .enum(["TON", "USDT", "XLM", "USDC"])
    .optional()
    .describe("ton: TON (default) or USDT; stellar: XLM (default) or USDC"),
});

export type PaymentPayloadResult =
  | { ok: true; value: string }
  | { ok: false; message: string };

/** A design-content check as a tool result: the payload, or every issue. */
function fromDesignContent(
  result: ReturnType<typeof validateDesignContent>,
): PaymentPayloadResult {
  if (result.ok) return { ok: true, value: result.value };
  return {
    ok: false,
    message: result.issues
      .map((issue) =>
        issue.field ? `${issue.field}: ${issue.message}` : issue.message,
      )
      .join("; "),
  };
}

export function buildPaymentPayload(
  input: z.output<typeof paymentPayloadSchema>,
): PaymentPayloadResult {
  const { scheme, ...fields } = input;
  const refused = refusedPaymentKey({ type: scheme, ...fields });
  if (refused) return { ok: false, message: refused };
  return fromDesignContent(validateDesignContent({ type: scheme, ...fields }));
}

// ── Devices (2026-12-21) ──

export const DEVICE_KINDS = ["matter", "wifi-dpp", "bluetooth-audio"] as const;

export const devicePayloadSchema = z.object({
  kind: z
    .enum(DEVICE_KINDS)
    .describe(
      "matter (a Matter smart-home setup code, MT:), wifi-dpp (a Wi-Fi Easy Connect URI, DPP:) or bluetooth-audio (a Bluetooth LE Audio broadcast, BLUETOOTH:)",
    ),
  vendorId: optionalField(
    "matter: vendor ID, 4 hex digits like FFF1 (required)",
  ),
  productId: optionalField(
    "matter: product ID, 4 hex digits like 8000 (required)",
  ),
  discriminator: optionalField(
    "matter: 12-bit discriminator, 0 to 4095 (required)",
  ),
  passcode: optionalField(
    "matter: 8-digit setup passcode, 00000001 to 99999998, not a trivial one like 12345678 (required)",
  ),
  flow: z
    .enum(["0", "1", "2"])
    .optional()
    .describe(
      "matter: commissioning flow, 0 standard (default), 1 user action first, 2 custom",
    ),
  discoveryBle: z
    .boolean()
    .optional()
    .describe("matter: the device is found over Bluetooth LE"),
  discoverySoftAp: z
    .boolean()
    .optional()
    .describe("matter: the device opens its own Wi-Fi access point"),
  discoveryOnNetwork: z
    .boolean()
    .optional()
    .describe("matter: the device is already on the network"),
  publicKey: optionalField(
    "wifi-dpp: the device's bootstrapping public key, base64 DER (required). It comes from the device: printed on it or shown by it",
  ),
  mac: optionalField("wifi-dpp: the device's MAC address"),
  channels: optionalField(
    "wifi-dpp: operating class/channel pairs, like 81/1,115/36",
  ),
  info: optionalField("wifi-dpp: information, plain ASCII text without ;"),
  version: z
    .enum(["1", "2", "3"])
    .optional()
    .describe("wifi-dpp: the DPP version the device supports"),
  host: optionalField("wifi-dpp: the device's IP address, for DPP over TCP"),
  broadcastName: optionalField(
    "bluetooth-audio: the broadcast's name (required)",
  ),
  broadcastCode: optionalField(
    "bluetooth-audio: the code a protected broadcast needs, up to 16 bytes",
  ),
  address: optionalField(
    "bluetooth-audio: the transmitter's public or static random Bluetooth address, 12 hex digits",
  ),
  addressType: z
    .enum(["0", "1"])
    .optional()
    .describe("bluetooth-audio: 0 public, 1 random static (with address)"),
  broadcastId: optionalField(
    "bluetooth-audio: the 24-bit Broadcast ID, 6 hex digits",
  ),
  standardQuality: z
    .boolean()
    .optional()
    .describe("bluetooth-audio: the broadcast has standard-quality audio"),
  highQuality: z
    .boolean()
    .optional()
    .describe("bluetooth-audio: the broadcast has high-quality audio"),
});

/**
 * qr_payload_device, for when it's registered (HELD in ./tools.ts until the
 * app directories' review of the tool list clears).
 */
export const DEVICE_PAYLOAD_TOOL = {
  name: "qr_payload_device",
  title: "Device setup QR payload",
  description:
    "Build a device payload: a Matter setup code (MT:, Matter Core §5.1.3) from the vendor and product IDs, discriminator and passcode; a Wi-Fi Easy Connect URI (DPP:) from the device's public key, which comes from the device itself; or a Bluetooth LE Audio broadcast URI (BLUETOOTH:, Broadcast Audio URI 1.0) that joins a broadcast. Fields depend on the kind. Not for 2FA keys or eSIM activation codes, which the tools never take. Pass the result as `data` to generate_qr_code.",
} as const;

export function buildDevicePayload(
  input: z.output<typeof devicePayloadSchema>,
): PaymentPayloadResult {
  const { kind, ...fields } = input;
  return fromDesignContent(validateDesignContent({ type: kind, ...fields }));
}
