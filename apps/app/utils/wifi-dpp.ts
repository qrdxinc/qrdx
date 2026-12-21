// Wi-Fi Easy Connect (DPP) bootstrapping URIs, in the Wi-Fi Alliance's
// format as hostap's dpp_parse_uri/dpp_gen_uri read and write it:
//
//   DPP:[C:<class>/<chan>[,<chan>]…;][M:<mac>;][I:<info>;][V:<1|2|3>;]
//       [H:<ip>[:<port>];]K:<base64 DER public key>;;
//
// The code belongs to the device: K: is its bootstrapping public key, and
// only the device holds the private half. C: lists operating classes and
// channels it listens on (81/1 is 2.4 GHz channel 1), M: its MAC address
// (12 hex digits), I: free text without ";". K: must be a DER
// SubjectPublicKeyInfo on a curve DPP uses: P-256, P-384, P-521 or
// brainpoolP256r1/384r1/512r1. Fields may come in any order; unknown ones
// are ignored.

import type { WifiDppContent } from "@/types/qr-content";

export interface DppIssue {
  field?: string;
  message: string;
}

const issue = (field: string, message: string): DppIssue => ({
  field,
  message,
});

/** Curve OIDs (DER contents, hex) and their field size in bytes. */
const DPP_CURVES: Record<string, { name: string; size: number }> = {
  "2a8648ce3d030107": { name: "P-256", size: 32 },
  "2b81040022": { name: "P-384", size: 48 },
  "2b81040023": { name: "P-521", size: 66 },
  "2b2403030208010107": { name: "brainpoolP256r1", size: 32 },
  "2b240303020801010b": { name: "brainpoolP384r1", size: 48 },
  "2b240303020801010d": { name: "brainpoolP512r1", size: 64 },
};
const EC_PUBLIC_KEY = "2a8648ce3d0201";

const hex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

interface Tlv {
  tag: number;
  start: number;
  end: number;
}

/** One DER element at `offset`; null when it runs past `limit`. */
function readTlv(bytes: Uint8Array, offset: number, limit: number): Tlv | null {
  if (offset + 2 > limit) return null;
  const tag = bytes[offset] as number;
  let length = bytes[offset + 1] as number;
  let start = offset + 2;
  if (length & 0x80) {
    const count = length & 0x7f;
    if (count < 1 || count > 2 || start + count > limit) return null;
    length = 0;
    for (let i = 0; i < count; i++)
      length = length * 256 + (bytes[start + i] as number);
    start += count;
  }
  const end = start + length;
  return end <= limit ? { tag, start, end } : null;
}

function base64Bytes(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4 === 1) {
    return null;
  }
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/** The curve of a base64 DER EC public key; null when it isn't one DPP takes. */
export function dppKeyCurve(base64: string): string | null {
  const bytes = base64Bytes(base64.trim());
  if (!bytes) return null;
  const spki = readTlv(bytes, 0, bytes.length);
  if (spki?.tag !== 0x30 || spki.end !== bytes.length) return null;
  const algorithm = readTlv(bytes, spki.start, spki.end);
  if (algorithm?.tag !== 0x30) return null;
  const type = readTlv(bytes, algorithm.start, algorithm.end);
  const curve = type && readTlv(bytes, type.end, algorithm.end);
  if (
    !(type && curve) ||
    type.tag !== 0x06 ||
    curve.tag !== 0x06 ||
    hex(bytes.subarray(type.start, type.end)) !== EC_PUBLIC_KEY
  ) {
    return null;
  }
  const params = DPP_CURVES[hex(bytes.subarray(curve.start, curve.end))];
  const key = readTlv(bytes, algorithm.end, spki.end);
  if (!(params && key) || key.tag !== 0x03 || key.end !== spki.end) return null;
  if (bytes[key.start] !== 0) return null;
  const point = bytes.subarray(key.start + 1, key.end);
  const compressed =
    (point[0] === 2 || point[0] === 3) && point.length === params.size + 1;
  const uncompressed = point[0] === 4 && point.length === 2 * params.size + 1;
  return compressed || uncompressed ? params.name : null;
}

const CHANNELS =
  /^\d{1,3}\/\d{1,3}(?:,\d{1,3})*(?:,\d{1,3}\/\d{1,3}(?:,\d{1,3})*)*$/;
const IPV4 =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?::\d{1,5})?$/;
const IPV6 = /^\[[0-9a-f:.]+\](?::\d{1,5})?$|^[0-9a-f:]*:[0-9a-f:.]*$/i;

/** "52:54:00:58:28:e5" → "5254005828e5"; null unless 6 bytes of hex. */
export function compactMac(raw: string): string | null {
  const mac = raw
    .trim()
    .replace(/[:\-.\s]/g, "")
    .toLowerCase();
  return /^[0-9a-f]{12}$/.test(mac) ? mac : null;
}

export interface DppFields {
  publicKey: string;
  mac?: string;
  channels?: string;
  info?: string;
  version?: string;
  host?: string;
}

/** The fields of a "DPP:…;;" URI (first of each); null without K:. */
export function parseDppUri(raw: string): DppFields | null {
  const text = raw.trim();
  if (!text.startsWith("DPP:")) return null;
  const fields: Record<string, string> = {};
  for (const part of text.slice(4).split(";")) {
    const match = /^([A-Z]):(.*)$/s.exec(part);
    if (match && !((match[1] as string) in fields)) {
      fields[match[1] as string] = match[2] as string;
    }
  }
  if (!fields.K) return null;
  return {
    publicKey: fields.K,
    mac: fields.M,
    channels: fields.C,
    info: fields.I,
    version: fields.V,
    host: fields.H,
  };
}

function fieldsIssue(fields: DppFields, paste: boolean): DppIssue | null {
  const where = (field: string) => (paste ? "uri" : field);
  if (!fields.publicKey.trim()) {
    return issue(where("publicKey"), "The device's public key is required");
  }
  if (!dppKeyCurve(fields.publicKey)) {
    return issue(
      where("publicKey"),
      "This isn't a DPP public key: base64 of a DER EC key on P-256, P-384, P-521 or a brainpool curve",
    );
  }
  if (fields.mac?.trim() && !compactMac(fields.mac)) {
    return issue(where("mac"), "Enter a MAC address, like 52:54:00:58:28:E5");
  }
  if (fields.channels?.trim() && !CHANNELS.test(fields.channels.trim())) {
    return issue(
      where("channels"),
      "Write channels as class/channel, like 81/1 or 81/1,6,11",
    );
  }
  if (fields.info && !/^[\x20-\x3a\x3c-\x7e]*$/.test(fields.info)) {
    return issue(where("info"), 'Information is plain ASCII text without ";"');
  }
  if (fields.version?.trim() && !/^[123]$/.test(fields.version.trim())) {
    return issue(where("version"), "The version is 1, 2 or 3");
  }
  const host = fields.host?.trim();
  if (host && !(IPV4.test(host) || IPV6.test(host))) {
    return issue(where("host"), "The host is an IP address, like 192.168.1.20");
  }
  return null;
}

function contentFields(content: Partial<WifiDppContent>): DppFields | null {
  if (content.uri?.trim()) return parseDppUri(content.uri);
  return {
    publicKey: content.publicKey?.replace(/\s/g, "") ?? "",
    mac: content.mac,
    channels: content.channels?.replace(/\s/g, ""),
    info: content.info,
    version: content.version,
    host: content.host,
  };
}

export function wifiDppIssue(
  content: Partial<WifiDppContent>,
): DppIssue | null {
  const paste = Boolean(content.uri?.trim());
  const fields = contentFields(content);
  if (!fields) {
    return issue("uri", "A DPP code starts DPP: and holds a K: public key");
  }
  return fieldsIssue(fields, paste);
}

/** "DPP:…;;" in hostap's order; "" while the content has a problem. */
export function encodeWifiDpp(content: WifiDppContent): string {
  if (wifiDppIssue(content)) return "";
  if (content.uri?.trim()) return content.uri.trim();
  const fields = contentFields(content) as DppFields;
  const parts = [
    fields.channels?.trim() && `C:${fields.channels.trim()}`,
    fields.mac?.trim() && `M:${compactMac(fields.mac)}`,
    fields.info && `I:${fields.info}`,
    fields.version?.trim() && `V:${fields.version.trim()}`,
    fields.host?.trim() && `H:${fields.host.trim()}`,
    `K:${fields.publicKey.trim()}`,
  ].filter(Boolean);
  return `DPP:${parts.join(";")};;`;
}
