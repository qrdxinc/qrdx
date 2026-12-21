// The fields of the device & security forms (device-forms.tsx): data only,
// so their English can be listed for editor.contentForms.schemaForm.fields
// in messages/en.json (tests/editor/device-forms.test.ts checks every one).

import { generateOtpSecret } from "@/utils/otpauth";
import type { FormField, FormModes } from "./schema-form";

type Values = Record<string, string | boolean>;

const filled = (name: string) => (values: Values) =>
  typeof values[name] === "string" && (values[name] as string).trim() !== "";

// ─── eSIM ──────────────────────────────────────────────────────────────────

export const ESIM_MODES: FormModes = {
  label: "How to enter it",
  options: [
    {
      value: "parts",
      label: "Enter the details",
      fields: ["smdpAddress", "matchingId", "oid", "confirmationCode"],
    },
    {
      value: "paste",
      label: "Paste an activation code",
      fields: ["activationCode"],
    },
  ],
};

export const ESIM_FIELDS: FormField[] = [
  {
    name: "smdpAddress",
    label: "SM-DP+ address",
    required: true,
    placeholder: "smdp.example.com",
    hint: "The server your operator names in its eSIM details.",
    mono: true,
  },
  {
    name: "matchingId",
    label: "Matching ID",
    placeholder: "04386-AGYFT-A74Y8-3F815",
    hint: "Capital letters, digits and dashes. Some operators leave it empty.",
    mono: true,
  },
  {
    name: "oid",
    label: "SM-DP+ OID",
    placeholder: "Optional, like 1.3.6.1.4.1.31746",
    mono: true,
  },
  {
    name: "confirmationCode",
    label: "Ask for a confirmation code",
    kind: "switch",
    initial: false,
    hint: "Turn on when the operator gives one: the phone asks for it while it downloads the plan. The code itself isn't in the QR code.",
  },
  {
    name: "activationCode",
    label: "Activation code",
    required: true,
    placeholder: "LPA:1$SMDP.EXAMPLE.COM$04386-AGYFT-A74Y8-3F815",
    hint: "The whole code, starting LPA:1$ or 1$.",
    mono: true,
  },
];

// ─── 2FA ───────────────────────────────────────────────────────────────────

const hotp = (values: Values) => values.otpType === "hotp";

export const TOTP_FIELDS: FormField[] = [
  {
    name: "issuer",
    label: "Service name",
    placeholder: "Bloom Café",
    hint: "Shown in the authenticator app above the account.",
  },
  {
    name: "account",
    label: "Account name",
    required: true,
    placeholder: "alex@example.com",
  },
  {
    name: "secret",
    label: "Secret key",
    required: true,
    placeholder: "JBSWY3DPEHPK3PXP",
    hint: "Base32 (A to Z, 2 to 7), from the service's 2FA setup page.",
    mono: true,
    fill: { label: "Make a new key", value: generateOtpSecret },
  },
  {
    name: "otpType",
    label: "Codes change",
    kind: "select",
    initial: "totp",
    options: [
      { value: "totp", label: "Every few seconds (TOTP)" },
      { value: "hotp", label: "Each time one is used (HOTP)" },
    ],
  },
  {
    name: "algorithm",
    label: "Algorithm",
    kind: "select",
    initial: "SHA1",
    row: "format",
    options: [
      { value: "SHA1", label: "SHA1" },
      { value: "SHA256", label: "SHA256" },
      { value: "SHA512", label: "SHA512" },
    ],
  },
  {
    name: "digits",
    label: "Digits",
    kind: "select",
    initial: "6",
    row: "format",
    options: [
      { value: "6", label: "6" },
      { value: "8", label: "8" },
    ],
  },
  {
    name: "period",
    label: "Seconds per code",
    initial: "30",
    inputMode: "numeric",
    hint: "Keep SHA1, 6 digits and 30 seconds unless the service says otherwise: some apps read nothing else.",
    when: (values) => !hotp(values),
  },
  {
    name: "counter",
    label: "Starting counter",
    initial: "0",
    inputMode: "numeric",
    when: hotp,
  },
];

// ─── Matter ────────────────────────────────────────────────────────────────

export const MATTER_MODES: FormModes = {
  label: "How to enter it",
  options: [
    {
      value: "fields",
      label: "Enter the device's details",
      fields: [
        "vendorId",
        "productId",
        "discriminator",
        "passcode",
        "flow",
        "discoveryBle",
        "discoverySoftAp",
        "discoveryOnNetwork",
      ],
    },
    { value: "paste", label: "Paste a setup code", fields: ["setupCode"] },
  ],
};

export const MATTER_FIELDS: FormField[] = [
  {
    name: "vendorId",
    label: "Vendor ID (hex)",
    required: true,
    placeholder: "FFF1",
    row: "ids",
    mono: true,
  },
  {
    name: "productId",
    label: "Product ID (hex)",
    required: true,
    placeholder: "8000",
    row: "ids",
    mono: true,
  },
  {
    name: "discriminator",
    label: "Discriminator",
    required: true,
    placeholder: "3840",
    inputMode: "numeric",
    row: "pairing",
  },
  {
    name: "passcode",
    label: "Setup passcode",
    required: true,
    placeholder: "20202021",
    inputMode: "numeric",
    row: "pairing",
    mono: true,
  },
  {
    name: "flow",
    label: "Pairing starts",
    kind: "select",
    initial: "0",
    options: [
      { value: "0", label: "When the device is powered on" },
      { value: "1", label: "After an action on the device, like a button" },
      { value: "2", label: "As the maker's instructions say" },
    ],
  },
  {
    name: "discoveryBle",
    label: "Found over Bluetooth LE",
    kind: "switch",
    initial: true,
  },
  {
    name: "discoverySoftAp",
    label: "Found over its own Wi-Fi access point",
    kind: "switch",
    initial: false,
  },
  {
    name: "discoveryOnNetwork",
    label: "Already on the network",
    kind: "switch",
    initial: false,
    hint: "Use the device's own details from its label or its maker: a code with other values won't pair.",
  },
  {
    name: "setupCode",
    label: "Setup code",
    required: true,
    placeholder: "MT:-24J0AFN00KA0648G00",
    hint: "The MT: text a device's QR code holds. The 11-digit manual code can't become a QR code: it leaves out part of the device's details.",
    mono: true,
  },
];

// ─── Wi-Fi Easy Connect ────────────────────────────────────────────────────

export const WIFI_DPP_MODES: FormModes = {
  label: "How to enter it",
  options: [
    {
      value: "fields",
      label: "Enter the fields",
      fields: ["publicKey", "mac", "channels", "info", "version", "host"],
    },
    { value: "paste", label: "Paste a DPP URI", fields: ["uri"] },
  ],
};

export const WIFI_DPP_FIELDS: FormField[] = [
  {
    name: "publicKey",
    label: "Public key (K)",
    kind: "textarea",
    required: true,
    placeholder: "MDkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDIgAD…",
    hint: "Base64, from the device or its maker. Only the device holds the matching private key.",
    mono: true,
  },
  {
    name: "mac",
    label: "MAC address (M)",
    placeholder: "52:54:00:58:28:E5",
    row: "radio",
    mono: true,
  },
  {
    name: "channels",
    label: "Channels (C)",
    placeholder: "81/1,6,11",
    hint: "Class/channel it listens on: 81/1 is 2.4 GHz channel 1.",
    row: "radio",
    mono: true,
  },
  {
    name: "info",
    label: "Information (I)",
    placeholder: "Serial number, for example",
  },
  {
    name: "version",
    label: "Version (V)",
    placeholder: "1, 2 or 3",
    inputMode: "numeric",
    row: "extra",
  },
  {
    name: "host",
    label: "IP address (H)",
    placeholder: "192.168.1.20",
    inputMode: "decimal",
    row: "extra",
    mono: true,
  },
  {
    name: "uri",
    label: "DPP URI",
    kind: "textarea",
    required: true,
    placeholder: "DPP:C:81/1;M:5254005828e5;K:MDkw…;;",
    hint: "The whole URI, from DPP: to the closing ;;",
    mono: true,
  },
];

// ─── Bluetooth audio ───────────────────────────────────────────────────────

export const BLUETOOTH_AUDIO_FIELDS: FormField[] = [
  {
    name: "broadcastName",
    label: "Broadcast name",
    required: true,
    placeholder: "Bloom Café TV",
    hint: "4 to 32 characters, as the transmitter names its broadcast.",
  },
  {
    name: "broadcastCode",
    label: "Broadcast code",
    placeholder: "Only for a protected broadcast",
    hint: "The stream's password, 4 to 16 characters. Anyone who scans the code can listen.",
  },
  {
    name: "address",
    label: "Transmitter address",
    placeholder: "AA:BB:CC:00:11:22",
    hint: "Optional. Only a public or static random address: other kinds change.",
    mono: true,
  },
  {
    name: "addressType",
    label: "Address type",
    kind: "select",
    initial: "0",
    options: [
      { value: "0", label: "Public" },
      { value: "1", label: "Random static" },
    ],
    when: filled("address"),
  },
  {
    name: "broadcastId",
    label: "Broadcast ID",
    placeholder: "DE51E9",
    hint: "Optional, 6 hex digits.",
    mono: true,
  },
  {
    name: "standardQuality",
    label: "Standard-quality stream",
    kind: "switch",
    initial: false,
  },
  {
    name: "highQuality",
    label: "High-quality stream",
    kind: "switch",
    initial: false,
  },
];

/** Every field list and mode list above, for the copy check. */
export const DEVICE_FORM_COPY = {
  fields: [
    ESIM_FIELDS,
    TOTP_FIELDS,
    MATTER_FIELDS,
    WIFI_DPP_FIELDS,
    BLUETOOTH_AUDIO_FIELDS,
  ],
  modes: [ESIM_MODES, MATTER_MODES, WIFI_DPP_MODES],
};
