// Bluetooth Broadcast Audio URIs, as the Bluetooth SIG's Broadcast Audio
// Uniform Resource Identifier 1.0 specification defines them, so a phone
// (a Broadcast Assistant) can join a broadcast audio stream:
//
//   BLUETOOTH:UUID:184F;BN:<base64 name>;[AT:<0|1>;AD:<12 hex>;]
//     [BI:<hex>;][BC:<base64 code>;][SQ:1;][HQ:1;];
//
// Identifiers are uppercase and end with ";"; a ";" on its own ends the URI.
// BN, the broadcast name, is 4 to 32 characters of UTF-8 in Base64 and
// required. AD (12 uppercase hex) needs AT (0 public, 1 random); printed
// codes should only carry a public or static random address. BI is the
// 3-octet Broadcast_ID in hex. BC, the Broadcast_Code, is needed when the
// stream is encrypted. Fields follow the order of the spec's Table 3.1.

import type { BluetoothAudioContent } from "@/types/qr-content";

export interface BluetoothAudioIssue {
  field?: string;
  message: string;
}

const issue = (field: string, message: string): BluetoothAudioIssue => ({
  field,
  message,
});

export const BLUETOOTH_AUDIO_PREFIX = "BLUETOOTH:UUID:184F;";

const utf8 = new TextEncoder();

function base64Utf8(text: string): string {
  let binary = "";
  for (const byte of utf8.encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function utf8FromBase64(text: string): string | null {
  try {
    const bytes = Uint8Array.from(atob(text.trim()), (char) =>
      char.charCodeAt(0),
    );
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** "AA:BB:CC:00:11:22" → "AABBCC001122"; null unless 6 bytes of hex. */
export function bluetoothAddress(raw: string): string | null {
  const address = raw
    .trim()
    .replace(/[:\-\s]/g, "")
    .toUpperCase();
  return /^[0-9A-F]{12}$/.test(address) ? address : null;
}

export function bluetoothAudioIssue(
  content: Partial<BluetoothAudioContent>,
): BluetoothAudioIssue | null {
  const name = content.broadcastName?.trim() ?? "";
  if (!name) return issue("broadcastName", "Broadcast name is required");
  const length = [...name].length;
  if (length < 4 || length > 32) {
    return issue("broadcastName", "Broadcast names are 4 to 32 characters");
  }
  const code = content.broadcastCode ?? "";
  if (code) {
    const bytes = utf8.encode(code).length;
    if (bytes < 4 || bytes > 16) {
      return issue(
        "broadcastCode",
        "Broadcast codes are 4 to 16 characters (16 bytes)",
      );
    }
  }
  if (content.address?.trim() && !bluetoothAddress(content.address)) {
    return issue(
      "address",
      "Enter the address as 12 hex digits, like AA:BB:CC:00:11:22",
    );
  }
  if (
    content.address?.trim() &&
    !["0", "1"].includes(content.addressType ?? "")
  ) {
    return issue("addressType", "Pick the address type");
  }
  if (
    content.broadcastId?.trim() &&
    !/^[0-9a-f]{1,6}$/i.test(content.broadcastId.trim())
  ) {
    return issue(
      "broadcastId",
      "The Broadcast ID is up to 6 hex digits, like DE51E9",
    );
  }
  return null;
}

/** The Broadcast Audio URI; "" while the content has a problem. */
export function encodeBluetoothAudio(content: BluetoothAudioContent): string {
  if (bluetoothAudioIssue(content)) return "";
  const parts = [`BN:${base64Utf8(content.broadcastName.trim())}`];
  const address = content.address?.trim() && bluetoothAddress(content.address);
  if (address) parts.push(`AT:${content.addressType}`, `AD:${address}`);
  if (content.broadcastId?.trim()) {
    parts.push(`BI:${content.broadcastId.trim().toUpperCase()}`);
  }
  if (content.broadcastCode) {
    parts.push(`BC:${base64Utf8(content.broadcastCode)}`);
  }
  if (content.standardQuality) parts.push("SQ:1");
  if (content.highQuality) parts.push("HQ:1");
  return `${BLUETOOTH_AUDIO_PREFIX}${parts.join(";")};;`;
}

/** What a scanner shows of a Broadcast Audio URI; null when it isn't one. */
export interface BluetoothAudioInfo {
  broadcastName: string;
  encrypted: boolean;
  address?: string;
  addressType?: string;
  broadcastId?: string;
  broadcastCode?: string;
  standardQuality: boolean;
  highQuality: boolean;
}

export function parseBluetoothAudio(raw: string): BluetoothAudioInfo | null {
  const text = raw.trim();
  if (!/^BLUETOOTH:/i.test(text)) return null;
  const fields: Record<string, string> = {};
  let uuid = "";
  for (const part of text.slice("BLUETOOTH:".length).split(";")) {
    if (part.trim() === "") break;
    const colon = part.indexOf(":");
    if (colon < 0) return null;
    const id = part.slice(0, colon).trim();
    const value = part.slice(colon + 1);
    if (id === "UUID") uuid ||= value.trim();
    else if (!(id in fields)) fields[id] = value;
  }
  if (uuid.toUpperCase() !== "184F" || !fields.BN) return null;
  const broadcastName = utf8FromBase64(fields.BN);
  if (!broadcastName) return null;
  const code = fields.BC ? utf8FromBase64(fields.BC) : null;
  return {
    broadcastName,
    encrypted: Boolean(fields.BC),
    address: fields.AD?.trim() || undefined,
    addressType: fields.AT?.trim() || undefined,
    broadcastId: fields.BI?.trim() || undefined,
    broadcastCode: code ?? undefined,
    standardQuality: fields.SQ?.trim() === "1",
    highQuality: fields.HQ?.trim() === "1",
  };
}
