"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Barcode,
  Brush2,
  Calendar1 as CalendarDays,
  CalendarAdd as CalendarPlus,
  Personalcard as Contact,
  Cpu,
  Import as Download,
  Eye,
  EyeSlash as EyeOff,
  HomeWifi,
  Link2,
  type Icon as LucideIcon,
  Sms as Mail,
  Location as MapPin,
  MessageSquare,
  Music,
  Box as Package,
  Call as Phone,
  SearchNormal1 as Search,
  ShieldTick,
  Simcard,
  Text as Type,
  Video,
  Wallet,
  Wifi,
} from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { useContext, useMemo, useState } from "react";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { parseLinkUrl, playgroundHref } from "@/lib/playground-links";
import { OpenButton } from "./confirm-open";
import { formatLabel } from "./detector";
import { downloadText, fileSlug } from "./download";
import { keepInHistory } from "./history";
import { LinkPreview } from "./link-preview";
import {
  type CalendarEvent,
  type ParsedScan,
  type PaymentScheme,
  parseScan,
  type ScanKind,
} from "./parse";
import { ResultActions } from "./result-actions";
import { ControlText, CopyButton, FieldList, LinkButton } from "./ui";

export const KIND_ICONS: Record<ScanKind, LucideIcon> = {
  url: Link2,
  wifi: Wifi,
  contact: Contact,
  event: CalendarDays,
  geo: MapPin,
  phone: Phone,
  facetime: Video,
  sms: MessageSquare,
  email: Mail,
  payment: Wallet,
  gs1: Package,
  product: Barcode,
  text: Type,
  // Added 2026-12-21 (devices & security)
  esim: Simcard,
  otp: ShieldTick,
  matter: HomeWifi,
  dpp: Cpu,
  audio: Music,
};

const PAYMENT_NAMES: Record<PaymentScheme, string> = {
  upi: "UPI",
  bitcoin: "Bitcoin",
  ethereum: "Ethereum",
  paypal: "PayPal",
  venmo: "Venmo",
  epc: "SEPA transfer (EPC)",
  pix: "Pix",
  paynow: "PayNow",
  promptpay: "PromptPay",
  vietqr: "VietQR",
  emv: "Payment code (EMV)",
  litecoin: "Litecoin",
  dogecoin: "Dogecoin",
  bitcoincash: "Bitcoin Cash",
  solana: "Solana Pay",
  monero: "Monero",
  // Added 2026-11-22 (payments)
  "swiss-qr-bill": "Swiss QR-bill",
  "czech-spd": "QR Platba",
  swish: "Swish",
  khqr: "KHQR",
  lightning: "Lightning",
  xrp: "XRP",
  cardano: "Cardano",
  tron: "Tron",
  ton: "TON",
  stellar: "Stellar",
};

/** The copy button's label: scanner.result.<key>. */
const COPY_LABELS = {
  upi: "copyUpi",
  bitcoin: "copyAddress",
  ethereum: "copyAddress",
  paypal: "copyLink",
  venmo: "copyUsername",
  epc: "copyIban",
  pix: "copyPixKey",
  paynow: "copyNumber",
  promptpay: "copyNumber",
  vietqr: "copyAccount",
  emv: "copyMerchant",
  litecoin: "copyAddress",
  dogecoin: "copyAddress",
  bitcoincash: "copyAddress",
  solana: "copyAddress",
  monero: "copyAddress",
  // Added 2026-11-22 (payments)
  "swiss-qr-bill": "copyIban",
  "czech-spd": "copyIban",
  swish: "copyNumber",
  khqr: "copyAccount",
  lightning: "copyText",
  xrp: "copyAddress",
  cardano: "copyAddress",
  tron: "copyAddress",
  ton: "copyAddress",
  stellar: "copyAddress",
} as const satisfies Record<PaymentScheme, string>;

type Translate = ReturnType<typeof useTranslations<"scanner.result">>;

/** Bank codes paid by scanning them in a banking app (no link to open). */
const BANK_APP_SCHEMES = new Set<PaymentScheme>([
  "pix",
  "paynow",
  "promptpay",
  "vietqr",
  "emv",
  // Added 2026-11-22 (payments)
  "swiss-qr-bill",
  "czech-spd",
  "khqr",
]);

/**
 * "Restyle in the playground" for a scanned web address: the address goes
 * after the `#`, so it never reaches a server. Null for anything that isn't
 * http(s). No analytics: the scanner tracks nothing.
 */
export function restyleHref(url: string): string | null {
  return parseLinkUrl(url) ? playgroundHref({ url }) : null;
}

/** mailto: address part, percent-encoded except the characters addresses need. */
function mailtoAddress(value: string): string {
  return encodeURIComponent(value).replace(/%40/g, "@").replace(/%2C/gi, ",");
}

function formatWhen(
  value: string | undefined,
  allDay: boolean,
  locale: string,
): string | null {
  if (!value) return null;
  const date = new Date(allDay ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return allDay
    ? date.toLocaleDateString(locale, { dateStyle: "full" })
    : date.toLocaleString(locale, { dateStyle: "full", timeStyle: "short" });
}

function eventFields(event: CalendarEvent, t: Translate, locale: string) {
  const start = formatWhen(event.start, event.allDay, locale);
  const end = formatWhen(event.end, event.allDay, locale);
  return [
    start && { label: t("starts"), value: start },
    end && { label: t("ends"), value: end },
    event.location && { label: t("where"), value: event.location },
    event.description && { label: t("details"), value: event.description },
  ].filter((field): field is { label: string; value: string } =>
    Boolean(field),
  );
}

function WifiDetails({
  parsed,
}: {
  parsed: Extract<ParsedScan, { kind: "wifi" }>;
}) {
  const t = useTranslations("scanner.result");
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <FieldList
        fields={[
          { label: t("ssid"), value: parsed.ssid },
          { label: t("security"), value: parsed.security },
          ...(parsed.enterprise?.method
            ? [{ label: t("eapMethod"), value: parsed.enterprise.method }]
            : []),
          ...(parsed.enterprise?.phase2
            ? [{ label: t("phase2"), value: parsed.enterprise.phase2 }]
            : []),
          ...(parsed.enterprise?.identity
            ? [
                {
                  label: t("identity"),
                  value: parsed.enterprise.identity,
                  mono: true,
                },
              ]
            : []),
          ...(parsed.enterprise?.anonymousIdentity
            ? [
                {
                  label: t("anonymousIdentity"),
                  value: parsed.enterprise.anonymousIdentity,
                  mono: true,
                },
              ]
            : []),
          ...(parsed.hidden ? [{ label: t("hidden"), value: t("yes") }] : []),
          ...(parsed.password
            ? [
                {
                  label: t("password"),
                  mono: true,
                  value: (
                    <span className="inline-flex items-center gap-2">
                      <span>
                        {revealed
                          ? parsed.password
                          : "•".repeat(Math.min(parsed.password.length, 16))}
                      </span>
                      <button
                        aria-label={t(
                          revealed ? "hidePassword" : "showPassword",
                        )}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => setRevealed((value) => !value)}
                        type="button"
                      >
                        {revealed ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      <div className="flex flex-wrap gap-2">
        {parsed.password && (
          <CopyButton label={t("copyPassword")} value={parsed.password} />
        )}
        <CopyButton label={t("copyNetwork")} value={parsed.ssid} />
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {parsed.enterprise
          ? t("wifiEnterpriseNote", { ssid: parsed.ssid })
          : t("wifiNote", { ssid: parsed.ssid })}
      </p>
    </div>
  );
}

function PaymentDetails({
  parsed,
}: {
  parsed: Extract<ParsedScan, { kind: "payment" }>;
}) {
  const t = useTranslations("scanner.result");
  const name = PAYMENT_NAMES[parsed.scheme];
  const confirm = {
    title: t("payTitle", { name, payee: parsed.payee }),
    description: (
      <>
        <p>
          {parsed.amount
            ? t("payBodyAmount", { name, amount: parsed.amount })
            : t("payBody", { name })}
        </p>
        <p>{t("payCheck")}</p>
      </>
    ),
    action: t("payOpen", { name }),
  };
  return (
    <div className="flex flex-col gap-3">
      <FieldList
        fields={parsed.fields.map((field) => ({
          ...field,
          mono: /address|iban|upi id|recipient|contract|pix key|account|uen/i.test(
            field.label,
          ),
        }))}
      />
      {parsed.openUrl && /^https:/i.test(parsed.openUrl) ? (
        <LinkPreview
          confirm={confirm}
          openLabel={t("payWith", { name })}
          url={parsed.openUrl}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {parsed.openUrl && (
            <OpenButton confirm={confirm} href={parsed.openUrl}>
              <Wallet className="size-3.5" />
              {t("payWith", { name })}
            </OpenButton>
          )}
          <CopyButton
            label={t(COPY_LABELS[parsed.scheme])}
            value={parsed.copyValue}
          />
        </div>
      )}
      {parsed.scheme === "epc" && (
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("epcNote")}
        </p>
      )}
      {BANK_APP_SCHEMES.has(parsed.scheme) && (
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("bankAppNote", { name })}
        </p>
      )}
      {parsed.scheme === "upi" && (
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("upiNote")}
        </p>
      )}
    </div>
  );
}

function Details({ parsed }: { parsed: ParsedScan }) {
  const t = useTranslations("scanner.result");
  const locale = useLocale();
  switch (parsed.kind) {
    case "url": {
      const restyle = restyleHref(parsed.url);
      return (
        <div className="flex flex-col gap-4">
          {parsed.gs1 && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                GS1 Digital Link
              </p>
              <FieldList
                fields={parsed.gs1.fields.map((field) => ({
                  ...field,
                  mono: true,
                }))}
              />
            </div>
          )}
          <LinkPreview url={parsed.url} />
          {restyle && (
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-xs underline-offset-4 transition-colors hover:underline"
              href={restyle}
              // A phone camera tool: don't fetch the editor until asked.
              prefetch={false}
            >
              <Brush2 aria-hidden className="size-3.5 shrink-0" />
              {t("restyle")}
            </Link>
          )}
        </div>
      );
    }
    case "wifi":
      return <WifiDetails parsed={parsed} />;
    case "contact": {
      const { contact } = parsed;
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              { label: t("name"), value: contact.name },
              ...(contact.reading
                ? [{ label: t("nameReading"), value: contact.reading }]
                : []),
              ...(contact.nickname
                ? [{ label: t("nickname"), value: contact.nickname }]
                : []),
              ...(contact.organization
                ? [{ label: t("organization"), value: contact.organization }]
                : []),
              ...(contact.title
                ? [{ label: t("jobTitle"), value: contact.title }]
                : []),
              ...contact.phones.map((phone, index) => ({
                label: index === 0 ? t("phone") : t("phoneN", { n: index + 1 }),
                value: (
                  <a
                    className="underline underline-offset-4"
                    href={`tel:${phone.replace(/[^\d+*#,;]/g, "")}`}
                  >
                    {phone}
                  </a>
                ),
              })),
              ...contact.emails.map((email, index) => ({
                label: index === 0 ? t("email") : t("emailN", { n: index + 1 }),
                value: (
                  <a
                    className="underline underline-offset-4"
                    href={`mailto:${mailtoAddress(email)}`}
                  >
                    {email}
                  </a>
                ),
              })),
              ...contact.urls.map((url, index) => ({
                label:
                  index === 0 ? t("website") : t("websiteN", { n: index + 1 }),
                value: url,
                mono: true,
              })),
              ...(contact.address
                ? [{ label: t("address"), value: contact.address }]
                : []),
              ...(contact.birthday
                ? [
                    {
                      label: t("birthday"),
                      value:
                        formatWhen(contact.birthday, true, locale) ??
                        contact.birthday,
                    },
                  ]
                : []),
              ...(contact.note
                ? [{ label: t("note"), value: contact.note }]
                : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() =>
                downloadText(
                  parsed.vcard,
                  `${fileSlug(contact.name, "contact")}.vcf`,
                  "text/vcard;charset=utf-8",
                )
              }
              size="sm"
              type="button"
            >
              <Download className="size-3.5" />
              {t("saveContact")}
            </Button>
          </div>
        </div>
      );
    }
    case "event":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              { label: t("event"), value: parsed.event.summary },
              ...eventFields(parsed.event, t, locale),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() =>
                downloadText(
                  parsed.ics,
                  `${fileSlug(parsed.event.summary, "event")}.ics`,
                  "text/calendar;charset=utf-8",
                )
              }
              size="sm"
              type="button"
            >
              <CalendarPlus className="size-3.5" />
              {t("addToCalendar")}
            </Button>
          </div>
        </div>
      );
    case "geo": {
      const coords = `${parsed.lat},${parsed.lon}`;
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              ...(parsed.label
                ? [{ label: t("place"), value: parsed.label }]
                : []),
              {
                label: t("coordinates"),
                value: `${parsed.lat}, ${parsed.lon}`,
                mono: true,
              },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton
              external
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`}
            >
              <MapPin className="size-3.5" />
              Google Maps
            </LinkButton>
            <LinkButton
              external
              href={`https://www.openstreetmap.org/?mlat=${parsed.lat}&mlon=${parsed.lon}#map=16/${parsed.lat}/${parsed.lon}`}
            >
              <MapPin className="size-3.5" />
              OpenStreetMap
            </LinkButton>
            <CopyButton label={t("copyCoordinates")} value={coords} />
          </div>
        </div>
      );
    }
    case "phone":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[{ label: t("number"), value: parsed.number, mono: true }]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton
              href={`tel:${parsed.number.replace(/[^\d+*#,;]/g, "")}`}
            >
              <Phone className="size-3.5" />
              {t("call")}
            </LinkButton>
            <CopyButton label={t("copyNumber")} value={parsed.number} />
          </div>
        </div>
      );
    case "facetime":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[{ label: t("to"), value: parsed.target, mono: true }]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton href={parsed.url}>
              <Video className="size-3.5" />
              {parsed.audio ? t("startFaceTimeAudio") : t("startFaceTime")}
            </LinkButton>
            <CopyButton label={t("copyText")} value={parsed.target} />
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {t("faceTimeNote")}
          </p>
        </div>
      );
    case "sms":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              ...(parsed.number
                ? [{ label: t("to"), value: parsed.number, mono: true }]
                : []),
              ...(parsed.body
                ? [{ label: t("message"), value: parsed.body }]
                : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton
              href={`sms:${parsed.number.replace(/[^\d+*#]/g, "")}${parsed.body ? `?body=${encodeURIComponent(parsed.body)}` : ""}`}
            >
              <MessageSquare className="size-3.5" />
              {t("writeText")}
            </LinkButton>
            {parsed.number && (
              <CopyButton label={t("copyNumber")} value={parsed.number} />
            )}
          </div>
          <p className="text-muted-foreground text-xs">{t("smsNote")}</p>
        </div>
      );
    case "email": {
      const query = new URLSearchParams();
      if (parsed.subject) query.set("subject", parsed.subject);
      if (parsed.body) query.set("body", parsed.body);
      const search = query.toString().replace(/\+/g, "%20");
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              { label: t("to"), value: parsed.to, mono: true },
              ...(parsed.subject
                ? [{ label: t("subject"), value: parsed.subject }]
                : []),
              ...(parsed.body
                ? [{ label: t("message"), value: parsed.body }]
                : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton
              href={`mailto:${mailtoAddress(parsed.to)}${search ? `?${search}` : ""}`}
            >
              <Mail className="size-3.5" />
              {t("writeEmail")}
            </LinkButton>
            <CopyButton label={t("copyAddress")} value={parsed.to} />
          </div>
        </div>
      );
    }
    case "payment":
      return <PaymentDetails parsed={parsed} />;
    case "gs1":
      return (
        <FieldList
          fields={parsed.data.fields.map((field) => ({ ...field, mono: true }))}
        />
      );
    case "product":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              { label: t("number"), value: parsed.code, mono: true },
              ...(parsed.checkDigitValid === false
                ? [{ label: t("checkDigit"), value: t("checkDigitBad") }]
                : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton
              external
              href={`https://www.google.com/search?q=${encodeURIComponent(parsed.code)}`}
            >
              <Search className="size-3.5" />
              {t("searchWeb")}
            </LinkButton>
            <CopyButton label={t("copyNumber")} value={parsed.code} />
          </div>
        </div>
      );
    // Added 2026-12-21 (devices & security)
    case "esim":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              {
                label: t("smdpAddress"),
                value: parsed.smdpAddress,
                mono: true,
              },
              ...(parsed.matchingId
                ? [
                    {
                      label: t("matchingId"),
                      value: parsed.matchingId,
                      mono: true,
                    },
                  ]
                : []),
              ...(parsed.oid
                ? [{ label: t("smdpOid"), value: parsed.oid, mono: true }]
                : []),
              ...(parsed.confirmationCode
                ? [
                    {
                      label: t("confirmationCode"),
                      value: t("confirmationCodeAsked"),
                    },
                  ]
                : []),
            ]}
          />
          <p className="text-muted-foreground text-xs">{t("esimHow")}</p>
        </div>
      );
    case "otp":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              ...(parsed.issuer
                ? [{ label: t("service"), value: parsed.issuer }]
                : []),
              { label: t("account"), value: parsed.account },
              {
                label: t("otpCodes"),
                value:
                  parsed.otpType === "hotp"
                    ? t("otpCounted", {
                        digits: parsed.digits,
                        counter: parsed.counter ?? "0",
                        algorithm: parsed.algorithm,
                      })
                    : t("otpTimed", {
                        digits: parsed.digits,
                        period: parsed.period ?? "30",
                        algorithm: parsed.algorithm,
                      }),
              },
            ]}
          />
          <p className="text-muted-foreground text-xs">{t("otpHow")}</p>
        </div>
      );
    case "matter": {
      const hex = (id: number) =>
        id.toString(16).toUpperCase().padStart(4, "0");
      const found = [
        parsed.discovery & 2 ? "Bluetooth LE" : null,
        parsed.discovery & 1 ? "Wi-Fi (SoftAP)" : null,
        parsed.discovery & 4 ? t("ipNetwork") : null,
      ].filter(Boolean);
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              {
                label: t("vendorProduct"),
                value: `${hex(parsed.vendorId)} / ${hex(parsed.productId)}`,
                mono: true,
              },
              {
                label: t("discriminator"),
                value: String(parsed.discriminator),
                mono: true,
              },
              ...(found.length > 0
                ? [{ label: t("foundOver"), value: found.join(", ") }]
                : []),
              {
                label: t("manualCode"),
                value: parsed.manualCode.replace(
                  /^(\d{4})(\d{3})(\d{4})/,
                  "$1-$2-$3",
                ),
                mono: true,
              },
            ]}
          />
          <p className="text-muted-foreground text-xs">{t("matterHow")}</p>
          <div>
            <CopyButton label={t("copyManualCode")} value={parsed.manualCode} />
          </div>
        </div>
      );
    }
    case "dpp":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              ...(parsed.info
                ? [{ label: t("information"), value: parsed.info }]
                : []),
              ...(parsed.mac
                ? [{ label: t("macAddress"), value: parsed.mac, mono: true }]
                : []),
              ...(parsed.channels
                ? [
                    {
                      label: t("channels"),
                      value: parsed.channels,
                      mono: true,
                    },
                  ]
                : []),
              ...(parsed.version
                ? [{ label: t("dppVersion"), value: parsed.version }]
                : []),
              ...(parsed.host
                ? [{ label: t("ipAddress"), value: parsed.host, mono: true }]
                : []),
              ...(parsed.curve
                ? [{ label: t("publicKey"), value: parsed.curve }]
                : []),
            ]}
          />
          <p className="text-muted-foreground text-xs">{t("dppHow")}</p>
        </div>
      );
    case "audio":
      return (
        <div className="flex flex-col gap-3">
          <FieldList
            fields={[
              { label: t("broadcastName"), value: parsed.name },
              ...(parsed.code
                ? [
                    {
                      label: t("broadcastCode"),
                      value: parsed.code,
                      mono: true,
                    },
                  ]
                : []),
              ...(parsed.address
                ? [
                    {
                      label: t("transmitter"),
                      value: parsed.address,
                      mono: true,
                    },
                  ]
                : []),
              ...(parsed.broadcastId
                ? [
                    {
                      label: t("broadcastId"),
                      value: parsed.broadcastId,
                      mono: true,
                    },
                  ]
                : []),
              ...(parsed.standardQuality || parsed.highQuality
                ? [
                    {
                      label: t("quality"),
                      value: [
                        parsed.standardQuality ? t("qualityStandard") : null,
                        parsed.highQuality ? t("qualityHigh") : null,
                      ]
                        .filter(Boolean)
                        .join(", "),
                    },
                  ]
                : []),
            ]}
          />
          <p className="text-muted-foreground text-xs">{t("audioHow")}</p>
        </div>
      );
    case "text":
      return (
        <div className="flex flex-col gap-3">
          <p className="bg-muted/50 max-h-60 overflow-auto rounded-md p-3 text-sm break-words whitespace-pre-wrap">
            <ControlText text={parsed.text} />
          </p>
          <div>
            <CopyButton label={t("copyText")} value={parsed.text} />
          </div>
        </div>
      );
  }
}

export function ResultCard({
  value,
  format,
}: {
  value: string;
  format: string;
}) {
  const t = useTranslations("scanner");
  const parsed = useMemo(() => parseScan(value, format), [value, format]);
  const actions = useContext(ResultActions);
  const Icon = KIND_ICONS[parsed.kind];
  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-xl border bg-background p-4 md:p-5">
      <header className="flex items-center gap-3">
        <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-full">
          <Icon aria-hidden className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="font-medium leading-tight">
            {t(`kinds.${parsed.kind}`)}
          </h3>
          <p className="text-muted-foreground text-xs">{formatLabel(format)}</p>
        </div>
        {actions && (
          <div className="ms-auto flex shrink-0 items-center gap-1">
            {actions({ value, format })}
          </div>
        )}
      </header>
      <Details parsed={parsed} />
      {!keepInHistory({ value }) && (
        <p className="text-muted-foreground text-xs">
          {t("result.notSavedCredential")}
        </p>
      )}
      {/* A 2FA code's raw text is its secret key: never on screen. */}
      {parsed.kind !== "text" && parsed.kind !== "otp" && (
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">
            {t("result.raw")}
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            <p className="bg-muted/50 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs break-all whitespace-pre-wrap">
              <ControlText text={value} />
            </p>
            <div>
              <CopyButton label={t("result.copyRaw")} value={value} />
            </div>
          </div>
        </details>
      )}
    </article>
  );
}
