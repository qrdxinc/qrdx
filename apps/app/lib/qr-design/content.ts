// What a QR code opens, for the AI chat and the MCP `design_qr` tool: every
// content type the editor offers, validated with the same zod schemas its
// forms use (lib/validations/qr-content.ts) and the encoder's own checks
// (field formats, WPA password length, payload size), then encoded exactly
// as the editor encodes it.
import { z } from "zod";
import {
  amazonSchema,
  attendanceSchema,
  bitcoincashSchema,
  bitcoinSchema,
  blueskySchema,
  calcomSchema,
  calendarEventSchema,
  cardanoSchema,
  cashappSchema,
  czechSpdSchema,
  discordSchema,
  dogecoinSchema,
  dubshSchema,
  emailSchema,
  ethereumSchema,
  etsySchema,
  facebookSchema,
  flipkartSchema,
  googleDriveSchema,
  googleMeetSchema,
  googleReviewSchema,
  instagramSchema,
  khqrSchema,
  LINK_TYPE_SCHEMAS,
  lightningSchema,
  lineSchema,
  linkedinSchema,
  litecoinSchema,
  mapsSchema,
  mastodonSchema,
  mecardSchema,
  moneroSchema,
  paynowSchema,
  paypalSchema,
  phoneSchema,
  pinterestSchema,
  pixSchema,
  promptpaySchema,
  redditSchema,
  revolutSchema,
  sepaSchema,
  signalSchema,
  smsSchema,
  snapchatSchema,
  solanaSchema,
  soundcloudSchema,
  spotifySchema,
  stellarSchema,
  swishSchema,
  swissQrBillSchema,
  telegramSchema,
  textSchema,
  threadsSchema,
  tiktokSchema,
  tonSchema,
  tronSchema,
  twitchSchema,
  twitterSchema,
  upiSchema,
  urlSchema,
  vcardSchema,
  venmoSchema,
  vietqrSchema,
  wazeSchema,
  whatsappSchema,
  wifiSchema,
  xrpSchema,
  youtubeSchema,
  zoomSchema,
} from "@/lib/validations/qr-content";
import {
  CONTENT_TYPES_METADATA,
  type ContentType,
  type QRContentConfig,
} from "@/types/qr-content";
import { encodeQRContent, validateContent } from "@/utils/qr-content-encoder";

/** The form schema behind each content type. */
export const CONTENT_FORM_SCHEMAS = {
  url: urlSchema,
  text: textSchema,
  email: emailSchema,
  phone: phoneSchema,
  sms: smsSchema,
  whatsapp: whatsappSchema,
  wifi: wifiSchema,
  vcard: vcardSchema,
  maps: mapsSchema,
  facebook: facebookSchema,
  instagram: instagramSchema,
  reddit: redditSchema,
  tiktok: tiktokSchema,
  twitter: twitterSchema,
  linkedin: linkedinSchema,
  youtube: youtubeSchema,
  pinterest: pinterestSchema,
  snapchat: snapchatSchema,
  threads: threadsSchema,
  upi: upiSchema,
  paypal: paypalSchema,
  "google-review": googleReviewSchema,
  venmo: venmoSchema,
  spotify: spotifySchema,
  bitcoin: bitcoinSchema,
  ethereum: ethereumSchema,
  etsy: etsySchema,
  dubsh: dubshSchema,
  attendance: attendanceSchema,
  amazon: amazonSchema,
  flipkart: flipkartSchema,
  calcom: calcomSchema,
  "google-drive": googleDriveSchema,
  // Added 2026-11-11
  pix: pixSchema,
  sepa: sepaSchema,
  paynow: paynowSchema,
  promptpay: promptpaySchema,
  vietqr: vietqrSchema,
  cashapp: cashappSchema,
  revolut: revolutSchema,
  telegram: telegramSchema,
  signal: signalSchema,
  discord: discordSchema,
  line: lineSchema,
  bluesky: blueskySchema,
  mastodon: mastodonSchema,
  twitch: twitchSchema,
  soundcloud: soundcloudSchema,
  zoom: zoomSchema,
  "google-meet": googleMeetSchema,
  waze: wazeSchema,
  litecoin: litecoinSchema,
  dogecoin: dogecoinSchema,
  bitcoincash: bitcoincashSchema,
  solana: solanaSchema,
  monero: moneroSchema,
  // Added 2026-11-22 (payments)
  mecard: mecardSchema,
  "swiss-qr-bill": swissQrBillSchema,
  "czech-spd": czechSpdSchema,
  swish: swishSchema,
  khqr: khqrSchema,
  lightning: lightningSchema,
  xrp: xrpSchema,
  cardano: cardanoSchema,
  tron: tronSchema,
  ton: tonSchema,
  stellar: stellarSchema,
  // Added 2026-11-22 (links)
  ...LINK_TYPE_SCHEMAS,
  // Added 2026-11-25
  "calendar-event": calendarEventSchema,
} satisfies Record<ContentType, z.ZodType>;

export const CONTENT_TYPE_IDS = Object.keys(CONTENT_FORM_SCHEMAS) as [
  ContentType,
  ...ContentType[],
];

/**
 * Fields the editor fills in itself (Dub and Google Drive pickers), never
 * from typed input.
 */
const INTERNAL_FIELDS = new Set([
  "source",
  "dubLinkId",
  "domain",
  "key",
  "destinationUrl",
  "qrCodeUrl",
  "fileId",
  "mimeType",
]);

/** The object shape of a form schema (refined objects keep it). */
function shapeOf(schema: z.ZodType): Record<string, z.ZodType> {
  return (schema as unknown as { shape: Record<string, z.ZodType> }).shape;
}

export interface ContentField {
  name: string;
  required: boolean;
  /** Allowed values, for enum fields */
  values?: string[];
  kind: "string" | "boolean";
  /** The form sends it even when empty, so a missing value means "" */
  emptyByDefault?: boolean;
}

function fieldsOf(type: ContentType): ContentField[] {
  return Object.entries(shapeOf(CONTENT_FORM_SCHEMAS[type]))
    .filter(([name]) => !INTERNAL_FIELDS.has(name))
    .map(([name, schema]) => {
      const optional = schema.safeParse(undefined).success;
      // An optional choice (PayNow's proxyType) still lists its values.
      const inner = schema instanceof z.ZodOptional ? schema.unwrap() : schema;
      const values =
        inner instanceof z.ZodEnum ? (inner.options as string[]) : undefined;
      const kind = schema.safeParse(true).success ? "boolean" : "string";
      // A field the form always sends, possibly empty (a Wi-Fi password).
      const emptyByDefault = !optional && schema.safeParse("").success;
      return {
        name,
        // Either-or types (Reddit, YouTube) have only optional fields.
        required: !optional && !emptyByDefault,
        kind,
        ...(values ? { values } : {}),
        ...(emptyByDefault ? { emptyByDefault } : {}),
      };
    });
}

export const CONTENT_FIELDS: Record<ContentType, ContentField[]> =
  Object.fromEntries(
    CONTENT_TYPE_IDS.map((type) => [type, fieldsOf(type)]),
  ) as Record<ContentType, ContentField[]>;

const LABELS = new Map(
  CONTENT_TYPES_METADATA.map((item) => [item.type, item.label]),
);

export function contentTypeLabel(type: ContentType): string {
  return LABELS.get(type) ?? type;
}

/** Every content type with its fields, for list_options and tool descriptions. */
export function contentCatalog() {
  return CONTENT_TYPE_IDS.map((type) => ({
    type,
    label: contentTypeLabel(type),
    fields: CONTENT_FIELDS[type],
  }));
}

/** One line per type: `wifi (WiFi): ssid*, password, encryption=WPA|WEP|nopass|SAE|WPA2-EAP, hidden, …` */
export function contentFieldGuide(): string {
  return CONTENT_TYPE_IDS.map((type) => {
    const fields = CONTENT_FIELDS[type]
      .map(
        (field) =>
          `${field.name}${field.required ? "*" : ""}${
            field.values ? `=${field.values.join("|")}` : ""
          }${field.kind === "boolean" ? " (true/false)" : ""}`,
      )
      .join(", ");
    return `${type} (${contentTypeLabel(type)}): ${fields}`;
  }).join("\n");
}

const ALL_FIELD_NAMES = [
  ...new Set(
    CONTENT_TYPE_IDS.flatMap((type) =>
      CONTENT_FIELDS[type].map((field) => field.name),
    ),
  ),
].sort();

/** Fields that are true/false (Wi-Fi's hidden, PayNow's editable, …). */
const BOOLEAN_FIELD_NAMES = new Set(
  CONTENT_TYPE_IDS.flatMap((type) =>
    CONTENT_FIELDS[type]
      .filter((field) => field.kind === "boolean")
      .map((field) => field.name),
  ),
);

const FIELD_DESCRIPTIONS: Record<string, string> = {
  url: "Web address (url, google-drive); website (vcard, mecard); the link copied from the app or site (documents, forms, music, listings, meetings, vk, weibo, kakaotalk, zalo; a FaceTime link; a Teams meeting link); the event's web page (calendar-event)",
  text: "Plain text",
  recipient: "Email address (comma-separate several)",
  subject: "Email subject",
  body: "Email body",
  phoneNumber:
    "Phone number, international format, e.g. +14155550123 (a Viber Business number for viber)",
  message:
    "Prefilled message (sms, whatsapp, viber, microsoft-teams) or payment message (bitcoin, crypto, pix, vietqr)",
  ssid: "Wi-Fi network name",
  password: "Wi-Fi password (8-63 characters for WPA)",
  encryption:
    "Wi-Fi security: WPA (WPA/WPA2, and WPA2/WPA3 transition), SAE (WPA3 only), WPA2-EAP (WPA2/WPA3-Enterprise), WEP or nopass (open)",
  hidden: "Wi-Fi network is hidden",
  // Added 2026-11-22 (payments)
  eapMethod: "Enterprise Wi-Fi EAP method: PEAP, TTLS or PWD (wifi, WPA2-EAP)",
  phase2:
    "Enterprise Wi-Fi inner authentication: MSCHAPV2, GTC, PAP or MSCHAP (wifi, WPA2-EAP with PEAP or TTLS)",
  identity: "Enterprise Wi-Fi identity (username) (wifi, WPA2-EAP)",
  anonymousIdentity:
    "Enterprise Wi-Fi anonymous outer identity, optional (wifi, WPA2-EAP)",
  reading: "How the name is read, e.g. in kana (mecard SOUND)",
  nickname: "Nickname (mecard)",
  birthday: "Birthday, YYYY-MM-DD (mecard)",
  street: "Street (swiss-qr-bill creditor)",
  buildingNumber: "Building number (swiss-qr-bill creditor)",
  postalCode: "Postcode (swiss-qr-bill creditor)",
  town: "Town (swiss-qr-bill creditor)",
  country: "2-letter country code, e.g. CH (swiss-qr-bill creditor)",
  currency:
    "CHF or EUR (swiss-qr-bill, default CHF); KHR or USD (khqr, default KHR)",
  billingInfo: "Structured billing information starting //S1/ (swiss-qr-bill)",
  payableBy: "Whether the bill names who pays (swiss-qr-bill debtor* fields)",
  debtorName: "Payer's name (swiss-qr-bill, with payableBy)",
  debtorStreet: "Payer's street (swiss-qr-bill)",
  debtorBuildingNumber: "Payer's building number (swiss-qr-bill)",
  debtorPostalCode: "Payer's postcode (swiss-qr-bill, with payableBy)",
  debtorTown: "Payer's town (swiss-qr-bill, with payableBy)",
  debtorCountry:
    "Payer's 2-letter country code (swiss-qr-bill, with payableBy)",
  account: "Czech IBAN or account number like 19-2000145399/0800 (czech-spd)",
  variableSymbol: "Variable symbol, up to 10 digits (czech-spd)",
  specificSymbol: "Specific symbol, up to 10 digits (czech-spd)",
  constantSymbol: "Constant symbol, up to 10 digits (czech-spd)",
  dueDate: "Due date, YYYY-MM-DD (czech-spd)",
  instant: "Ask for an instant payment (czech-spd)",
  payee: "Swedish mobile number or 123 business number (swish)",
  amountEditable: "Whether the payer may change the amount (swish)",
  messageEditable: "Whether the payer may change the message (swish)",
  bakongId: "Bakong account ID, name@bank (khqr)",
  expiry:
    "Last day the code works, YYYY-MM-DD (paynow; khqr, required with an amount)",
  billNumber: "Bill number (khqr)",
  mobile: "Mobile number with country code (khqr)",
  request: "BOLT 11 invoice, LNURL or Lightning Address (lightning)",
  destinationTag: "Destination tag, makes an X-address (xrp)",
  memo: "Text memo, up to 28 bytes (stellar)",
  network:
    "EVM chain ID (ethereum): 1, 56, 137, 42161, 10, 8453 or 43114; default 1",
  token:
    "Stablecoin: USDT|USDC (ethereum, network permitting), USDC|USDT (solana), USDT (ton), USDC (stellar)",
  firstName: "Contact first name",
  lastName: "Contact last name",
  organization: "Contact company",
  phone: "Contact phone",
  email: "Contact email",
  address: "Contact street address, or a crypto wallet address",
  note: "Note (vcard, mecard, upi, venmo)",
  // Added 2026-11-11
  pixKey: "Pix key: CPF, CNPJ, +55 phone, email or random key",
  city: "Receiver city (pix), up to 15 characters",
  txid: "Pix transaction ID, up to 25 letters and digits",
  iban: "IBAN (sepa); CH or LI IBAN or QR-IBAN (swiss-qr-bill)",
  bic: "BIC (sepa), optional",
  reference:
    "Structured RF creditor reference (sepa), bill reference (paynow), or QR reference with a QR-IBAN / RF reference with an IBAN (swiss-qr-bill)",
  remittance: "Payment reference text (sepa), up to 140 characters",
  proxyType: "Who gets paid: paynow mobile|uen, promptpay mobile|id|ewallet",
  proxy: "Mobile number, UEN (paynow) or national/tax/e-wallet ID (promptpay)",
  editable: "Whether the payer may change the amount (paynow)",
  bankBin: "The bank's 6-digit BIN (vietqr)",
  accountType: "account or card (vietqr)",
  accountNumber: "Bank account or card number (vietqr)",
  link: "signal.me username link or signal.group link (signal); community or channel invite link (viber)",
  // Added 2026-11-22 (links)
  users:
    "Work or school email addresses to chat with, comma-separated (microsoft-teams)",
  contact: "Phone number or Apple Account email to call (facetime)",
  audioOnly: "Audio call instead of video (facetime), default false",
  app: "App Store link or app ID (app-store); Google Play link or package name (google-play)",
  writeReview:
    "Open the write-a-review form: app-store default false, trustpilot default true",
  website:
    "The business's website domain, without https:// (trustpilot), or its Trustpilot link",
  invite: "Discord invite link or code",
  handle: "Handle: alice.bsky.social (bluesky) or @alice@mastodon.social",
  meeting: "Meeting ID or invite link (zoom), or meeting code (google-meet)",
  navigate: "Start directions right away (waze), default true",
  location:
    "Address or 'lat,long' (maps, waze); where it happens (calendar-event)",
  // Added 2026-11-25
  title: "Event name (calendar-event)",
  allDay:
    "All-day event: dates only, endDate is the last day (calendar-event), default false",
  startDate: "Day the event starts, YYYY-MM-DD (calendar-event)",
  startTime:
    "Time the event starts, HH:mm, 24-hour (calendar-event, required unless allDay)",
  endDate:
    "Day the event ends, YYYY-MM-DD (calendar-event): the last day of an all-day event; with endTime for one that ends on a later day",
  endTime:
    "Time the event ends, HH:mm (calendar-event); without it the event lasts an hour",
  timeZone:
    "IANA time zone the times are in, e.g. Europe/Paris (calendar-event, default UTC); the code holds them in UTC",
  description: "Event details (calendar-event)",
  profileUrl: "Profile URL",
  username:
    "Username or handle, or a profile link; LINE ID (line), $Cashtag (cashapp), SoundCloud profile or link, owner/repo (github), publication name (substack, bandcamp)",
  subreddit: "Subreddit name",
  channelUrl: "YouTube channel URL",
  videoUrl: "YouTube video URL",
  upiId: "UPI ID, e.g. name@bank",
  name: "Payee name (upi, paynow), receiver (pix), beneficiary (sepa), creditor (swiss-qr-bill) or file name (google-drive)",
  amount:
    "Amount in the payment's currency, digits and an optional decimal point",
  paypalUrl: "PayPal.me link",
  placeId: "Google Maps place ID",
  uri: "Spotify URI or URL",
  label: "Payment label (bitcoin and other crypto)",
  gas: "Ethereum gas limit",
  shopUrl: "Etsy shop URL",
  shortUrl: "Dub short link URL",
  formUrl: "Google Form URL",
  productUrl: "Product page URL",
  bookingUrl: "Cal.com booking URL",
};

/**
 * The payment-key fields as the MCP tools describe them: without the key
 * types they refuse (a CPF or CNPJ Pix key, PromptPay's national/tax ID, a
 * VietQR card number; app/api/mcp/payment-keys.ts), which app directories
 * don't allow tools to ask for. Everything else reads as FIELD_DESCRIPTIONS.
 */
const MCP_FIELD_DESCRIPTIONS: Record<string, string> = {
  pixKey: "Pix key: +55 phone, email or random key",
  proxyType: "Who gets paid: paynow mobile|uen, promptpay mobile|ewallet",
  proxy: "Mobile number, UEN (paynow) or e-wallet ID (promptpay)",
  accountType: "account (vietqr), the default",
  accountNumber: "Bank account number (vietqr)",
};

function buildContentInputSchema(
  descriptions: Record<string, string>,
): z.ZodType<ContentInput> {
  return z.object({
    type: z
      .enum(CONTENT_TYPE_IDS)
      .describe("What the code opens. Fields per type are in the description."),
    ...Object.fromEntries(
      ALL_FIELD_NAMES.map((name) => [
        name,
        (BOOLEAN_FIELD_NAMES.has(name) ? z.boolean() : z.string())
          .optional()
          .describe(descriptions[name] ?? name),
      ]),
    ),
  }) as unknown as z.ZodType<ContentInput>;
}

/**
 * Content as tools take it: the type plus a flat set of optional fields.
 * Flat on purpose: no unions or records, so every model provider's tool
 * schema format accepts it. Each type's own schema validates it after.
 */
export const contentInputSchema = buildContentInputSchema(FIELD_DESCRIPTIONS);

/** The same, as the MCP tools (design_qr) describe it: MCP_FIELD_DESCRIPTIONS. */
export const mcpContentInputSchema = buildContentInputSchema({
  ...FIELD_DESCRIPTIONS,
  ...MCP_FIELD_DESCRIPTIONS,
});

export type ContentInput = { type: ContentType } & Record<
  string,
  string | boolean | undefined
>;

export interface ContentIssue {
  field?: string;
  message: string;
}

export type ContentResult =
  | {
      ok: true;
      content: QRContentConfig;
      /** The encoded payload the code holds */
      value: string;
    }
  | { ok: false; type: ContentType; issues: ContentIssue[] };

/** Validates content the way the editor's form for its type does. */
export function validateDesignContent(input: ContentInput): ContentResult {
  const { type, ...raw } = input;
  const schema = CONTENT_FORM_SCHEMAS[type];
  if (!schema) {
    return {
      ok: false,
      type,
      issues: [{ message: `Unknown content type "${type}"` }],
    };
  }
  const allowed = new Set(CONTENT_FIELDS[type].map((field) => field.name));
  const fields: Record<string, string | boolean> = {};
  for (const [name, value] of Object.entries(raw)) {
    if (value === undefined || value === null) continue;
    if (!allowed.has(name)) continue;
    fields[name] = typeof value === "string" ? value.trim() : value;
  }
  // As the form does: an open network's password is sent, empty.
  for (const field of CONTENT_FIELDS[type]) {
    if (field.emptyByDefault && fields[field.name] === undefined) {
      fields[field.name] = "";
    }
  }
  const parsed = schema.safeParse(fields);
  if (!parsed.success) {
    return {
      ok: false,
      type,
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || undefined,
        message: issue.message,
      })),
    };
  }
  const content = { type, ...(parsed.data as object) } as QRContentConfig;
  const checked = validateContent(content);
  if (!checked.valid) {
    return {
      ok: false,
      type,
      issues: [{ message: checked.error ?? "Invalid content" }],
    };
  }
  return { ok: true, content, value: encodeQRContent(content) };
}

/** A short, non-secret description of content: "WiFi · Cafe Guest". */
export function describeContent(content: QRContentConfig): string {
  const label = contentTypeLabel(content.type);
  const detail = (() => {
    switch (content.type) {
      case "wifi":
        return content.ssid;
      case "vcard":
      case "mecard":
        return [content.firstName, content.lastName].filter(Boolean).join(" ");
      // Added 2026-11-25
      case "calendar-event":
        return content.title;
      case "url":
        return content.url;
      case "email":
        return content.recipient;
      case "phone":
      case "sms":
      case "whatsapp":
        return content.phoneNumber;
      case "text":
        return content.text.length > 40
          ? `${content.text.slice(0, 40)}…`
          : content.text;
      // Bank codes: the receiver's name, never the key or account number.
      case "pix":
      case "sepa":
      case "swiss-qr-bill":
      case "khqr":
        return content.name;
      case "czech-spd":
        return content.name ?? "";
      case "swish":
        return "";
      case "paynow":
        return content.name ?? "";
      case "promptpay":
      case "vietqr":
        return "";
      default: {
        const first = Object.entries(content).find(
          ([key, value]) =>
            key !== "type" && typeof value === "string" && value.length > 0,
        );
        return typeof first?.[1] === "string" ? first[1] : "";
      }
    }
  })();
  return detail ? `${label} · ${detail}` : label;
}
