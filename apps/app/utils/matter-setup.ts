// Matter onboarding payloads, as the Matter Core specification defines them
// (§5.1.3 QR code, §5.1.4 manual pairing code). The QR code holds "MT:"
// and 88 bits, packed least significant bit first, then Base-38 encoded:
//
//   version 3 | vendor ID 16 | product ID 16 | commissioning flow 2 |
//   discovery capabilities 8 | discriminator 12 | passcode 27 | padding 4
//
// Base-38 turns each 3 bytes (little-endian) into 5 characters of
// "0-9A-Z-.", least significant first; 2 bytes take 4 characters, 1 byte 2.
// The manual pairing code is 11 digits (21 with vendor and product IDs)
// ending in a Verhoeff check digit.

import type { MatterContent } from "@/types/qr-content";

export interface MatterIssue {
  field?: string;
  message: string;
}

const issue = (field: string, message: string): MatterIssue => ({
  field,
  message,
});

export const MATTER_PREFIX = "MT:";
const BASE38 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.";

/** Passcodes the specification forbids (§5.1.7.1), besides 0. */
const INVALID_PASSCODES = new Set([
  11_111_111, 22_222_222, 33_333_333, 44_444_444, 55_555_555, 66_666_666,
  77_777_777, 88_888_888, 99_999_999, 12_345_678, 87_654_321,
]);

export function isValidMatterPasscode(passcode: number): boolean {
  return (
    Number.isInteger(passcode) &&
    passcode >= 1 &&
    passcode <= 99_999_998 &&
    !INVALID_PASSCODES.has(passcode)
  );
}

export const MATTER_DISCOVERY = { softAp: 1, ble: 2, onNetwork: 4 } as const;

export interface MatterPayload {
  version: number;
  vendorId: number;
  productId: number;
  /** 0 standard, 1 user action, 2 custom */
  flow: number;
  /** Bit 0 SoftAP, bit 1 BLE, bit 2 on IP network */
  discovery: number;
  discriminator: number;
  passcode: number;
}

export function base38Encode(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = bytes.subarray(i, i + 3);
    let value = 0;
    chunk.forEach((byte, j) => {
      value += byte * 256 ** j;
    });
    const chars = chunk.length === 3 ? 5 : chunk.length === 2 ? 4 : 2;
    for (let c = 0; c < chars; c++) {
      out += BASE38[value % 38];
      value = Math.floor(value / 38);
    }
  }
  return out;
}

/** Bytes from Base-38; null on a bad character or length. */
export function base38Decode(text: string): Uint8Array | null {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 5) {
    const chunk = text.slice(i, i + 5);
    const size = { 5: 3, 4: 2, 2: 1 }[chunk.length];
    if (!size) return null;
    let value = 0;
    for (let c = chunk.length - 1; c >= 0; c--) {
      const digit = BASE38.indexOf(chunk[c] as string);
      if (digit < 0) return null;
      value = value * 38 + digit;
    }
    if (value >= 256 ** size) return null;
    for (let j = 0; j < size; j++) {
      bytes.push(value % 256);
      value = Math.floor(value / 256);
    }
  }
  return new Uint8Array(bytes);
}

/** The 11 payload bytes, least significant bit first. */
function packPayload(payload: MatterPayload): Uint8Array {
  let bits =
    BigInt(payload.version) |
    (BigInt(payload.vendorId) << 3n) |
    (BigInt(payload.productId) << 19n) |
    (BigInt(payload.flow) << 35n) |
    (BigInt(payload.discovery) << 37n) |
    (BigInt(payload.discriminator) << 45n) |
    (BigInt(payload.passcode) << 57n);
  const bytes = new Uint8Array(11);
  for (let i = 0; i < 11; i++) {
    bytes[i] = Number(bits & 0xffn);
    bits >>= 8n;
  }
  return bytes;
}

export function encodeMatterPayload(payload: MatterPayload): string {
  return `${MATTER_PREFIX}${base38Encode(packPayload(payload))}`;
}

/**
 * The payload of an "MT:" code (the first one, when several are joined
 * with "*"); extra bytes after the 11 (optional TLV data) are allowed.
 */
export function parseMatterQr(raw: string): MatterPayload | null {
  const text = raw.trim();
  if (!text.toUpperCase().startsWith(MATTER_PREFIX)) return null;
  const bytes = base38Decode(
    (text.slice(MATTER_PREFIX.length).split("*")[0] ?? "").toUpperCase(),
  );
  if (!bytes || bytes.length < 11) return null;
  let bits = 0n;
  for (let i = 10; i >= 0; i--) bits = (bits << 8n) | BigInt(bytes[i] ?? 0);
  const take = (shift: bigint, width: bigint) =>
    Number((bits >> shift) & ((1n << width) - 1n));
  if (take(84n, 4n) !== 0) return null;
  return {
    version: take(0n, 3n),
    vendorId: take(3n, 16n),
    productId: take(19n, 16n),
    flow: take(35n, 2n),
    discovery: take(37n, 8n),
    discriminator: take(45n, 12n),
    passcode: take(57n, 27n),
  };
}

// Verhoeff check digits (dihedral group D5).
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
const VERHOEFF_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

export function verhoeffCheckDigit(digits: string): number {
  let c = 0;
  const reversed = [...digits].reverse();
  reversed.forEach((digit, i) => {
    c = VERHOEFF_D[c]?.[VERHOEFF_P[(i + 1) % 8]?.[Number(digit)] ?? 0] ?? 0;
  });
  return VERHOEFF_INV[c] ?? 0;
}

/** The manual pairing code for a payload: 21 digits with a custom flow. */
export function matterManualCode(payload: MatterPayload): string {
  const withIds = payload.flow === 2;
  const short = payload.discriminator >> 8;
  const body =
    String(((withIds ? 1 : 0) << 2) | (short >> 2)) +
    String(((short & 3) << 14) | (payload.passcode & 0x3fff)).padStart(5, "0") +
    String(payload.passcode >> 14).padStart(4, "0") +
    (withIds
      ? String(payload.vendorId).padStart(5, "0") +
        String(payload.productId).padStart(5, "0")
      : "");
  return body + verhoeffCheckDigit(body);
}

export interface MatterManualCode {
  /** The discriminator's top 4 bits */
  shortDiscriminator: number;
  passcode: number;
  vendorId?: number;
  productId?: number;
}

/** An 11- or 21-digit manual pairing code (dashes and spaces allowed). */
export function parseMatterManualCode(raw: string): MatterManualCode | null {
  const digits = raw.replace(/[\s-]/g, "");
  if (!/^(\d{11}|\d{21})$/.test(digits)) return null;
  const body = digits.slice(0, -1);
  if (verhoeffCheckDigit(body) !== Number(digits.at(-1))) return null;
  const first = Number(body[0]);
  if (first > 7) return null;
  const withIds = (first & 4) !== 0;
  if (withIds !== (digits.length === 21)) return null;
  const chunk2 = Number(body.slice(1, 6));
  const chunk3 = Number(body.slice(6, 10));
  if (chunk2 > 0xffff) return null;
  const code: MatterManualCode = {
    shortDiscriminator: ((first & 3) << 2) | (chunk2 >> 14),
    passcode: (chunk2 & 0x3fff) | (chunk3 << 14),
  };
  if (withIds) {
    code.vendorId = Number(body.slice(10, 15));
    code.productId = Number(body.slice(15, 20));
  }
  return code;
}

/** "FFF1", "0xFFF1" → 65521; null when it isn't 1 to 4 hex digits. */
export function parseHexId(raw: string | undefined): number | null {
  const text = (raw ?? "").trim().replace(/^0x/i, "");
  return /^[0-9a-f]{1,4}$/i.test(text) ? Number.parseInt(text, 16) : null;
}

function fieldsPayload(content: Partial<MatterContent>): MatterPayload {
  return {
    version: 0,
    vendorId: parseHexId(content.vendorId) ?? 0,
    productId: parseHexId(content.productId) ?? 0,
    flow: Number(content.flow || "0"),
    discovery:
      (content.discoverySoftAp ? MATTER_DISCOVERY.softAp : 0) |
      (content.discoveryBle ? MATTER_DISCOVERY.ble : 0) |
      (content.discoveryOnNetwork ? MATTER_DISCOVERY.onNetwork : 0),
    discriminator: Number(content.discriminator?.trim()),
    passcode: Number(content.passcode?.replace(/[\s-]/g, "")),
  };
}

export function matterIssue(
  content: Partial<MatterContent>,
): MatterIssue | null {
  const pasted = content.setupCode?.trim();
  if (pasted) {
    if (parseMatterManualCode(pasted)) {
      return issue(
        "setupCode",
        "That's the manual pairing code. A QR code needs the MT: code: enter the device's details instead",
      );
    }
    const payload = parseMatterQr(pasted);
    if (payload?.version !== 0) {
      return issue("setupCode", "A Matter setup code starts with MT:");
    }
    if (!isValidMatterPasscode(payload.passcode)) {
      return issue("setupCode", "This code's passcode isn't one Matter allows");
    }
    return null;
  }
  if (!content.vendorId?.trim()) {
    return issue("vendorId", "Vendor ID is required");
  }
  if (parseHexId(content.vendorId) === null) {
    return issue("vendorId", "Enter the vendor ID in hex, like FFF1");
  }
  if (parseHexId(content.productId) === null) {
    return issue("productId", "Enter the product ID in hex, like 8000");
  }
  const discriminator = content.discriminator?.trim() ?? "";
  if (!/^\d{1,4}$/.test(discriminator) || Number(discriminator) > 4095) {
    return issue("discriminator", "The discriminator is 0 to 4095");
  }
  const passcode = content.passcode?.replace(/[\s-]/g, "") ?? "";
  if (!/^\d{1,8}$/.test(passcode)) {
    return issue("passcode", "The passcode is 8 digits");
  }
  if (!isValidMatterPasscode(Number(passcode))) {
    return issue(
      "passcode",
      "Matter doesn't allow this passcode (0, repeated digits, 12345678 or 87654321)",
    );
  }
  if (!["0", "1", "2", ""].includes(content.flow ?? "")) {
    return issue("flow", "Pick how the device starts pairing");
  }
  if (fieldsPayload(content).discovery === 0) {
    return issue("discoveryBle", "Pick at least one way the device is found");
  }
  return null;
}

/** "MT:…"; "" while the content has a problem. */
export function encodeMatter(content: MatterContent): string {
  if (matterIssue(content)) return "";
  const pasted = content.setupCode?.trim();
  if (pasted) return pasted.toUpperCase();
  return encodeMatterPayload(fieldsPayload(content));
}
