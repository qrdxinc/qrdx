// Checking that a webhook delivery came from QRdx
// (https://qrdx.dev/docs/webhooks#verify-signatures). Each delivery carries
// `X-QRdx-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is the
// HMAC-SHA256 of `<t>.<raw body>` with the endpoint's signing secret. The
// header is read as QRdx's own check reads it (apps/app/lib/events/signature.ts),
// on Web Crypto, so it runs on edge runtimes too.
import { QrdxError } from "./errors";
import type { WebhookEvent } from "./types";

export const SIGNATURE_HEADER = "X-QRdx-Signature";
/** Seconds a signature's timestamp may be from now (five minutes). */
export const DEFAULT_TOLERANCE = 300;
// Longer headers are refused unread; a real one is about 80 characters
const MAX_HEADER_LENGTH = 8192;

/** The delivery's signature header is missing, malformed, too old or doesn't match. */
export class InvalidSignatureError extends QrdxError {
  override name = "InvalidSignatureError";
}

/** The raw request body: the string or bytes as they arrived, before any JSON parsing. */
export type RawBody = string | Uint8Array | ArrayBuffer;

export interface VerifyOptions {
  /** Seconds the timestamp may be from `now` (300). */
  tolerance?: number;
  /** The current time, as a Date or Unix seconds (the clock by default). */
  now?: Date | number;
}

const encoder = new TextEncoder();

function bytes(body: RawBody): Uint8Array {
  if (typeof body === "string") return encoder.encode(body);
  return body instanceof Uint8Array ? body : new Uint8Array(body);
}

function subtle(): SubtleCrypto {
  const value = globalThis.crypto?.subtle;
  if (!value) {
    throw new QrdxError(
      "Web Crypto (crypto.subtle) isn't available here; browsers have it only on HTTPS pages"
    );
  }
  return value;
}

/** The hex `v1` HMAC-SHA256 of `<timestamp>.<body>`. */
async function signature(
  body: RawBody,
  secret: string,
  timestamp: number
): Promise<string> {
  const crypto = subtle();
  const key = await crypto.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const prefix = encoder.encode(`${timestamp}.`);
  const payload = bytes(body);
  const message = new Uint8Array(prefix.length + payload.length);
  message.set(prefix);
  message.set(payload, prefix.length);
  const mac = new Uint8Array(await crypto.sign("HMAC", key, message));
  return Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Equal strings, in time that depends only on their length. */
function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    // biome-ignore lint/suspicious/noBitwiseOperators: a constant-time comparison
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** The header's timestamp and every `v1` value, read as QRdx's own check reads them. */
function parse(header: string): {
  timestamp: number | null;
  signatures: string[];
} {
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.trim().split("=", 2);
    if (key === "t" && value && /^\d+$/.test(value)) timestamp = Number(value);
    if (key === "v1" && value) signatures.push(value);
  }
  return { timestamp, signatures };
}

/** Why the delivery isn't from QRdx, or null when it is. */
async function problem(
  body: RawBody,
  header: string | null | undefined,
  secret: string,
  { tolerance = DEFAULT_TOLERANCE, now }: VerifyOptions
): Promise<string | null> {
  if (!secret) return "no signing secret given";
  if (!header) return `no ${SIGNATURE_HEADER} header`;
  if (typeof header !== "string" || header.length > MAX_HEADER_LENGTH) {
    return `${SIGNATURE_HEADER} isn't a signature header`;
  }
  const { timestamp, signatures } = parse(header);
  if (timestamp === null) return `${SIGNATURE_HEADER} has no timestamp`;
  if (signatures.length === 0) return `${SIGNATURE_HEADER} has no v1 signature`;
  const current =
    now === undefined
      ? Date.now() / 1000
      : now instanceof Date
        ? now.getTime() / 1000
        : now;
  if (!(Math.abs(current - timestamp) <= tolerance)) {
    return "the timestamp is outside the tolerance (check the server's clock)";
  }
  const expected = await signature(body, secret, timestamp);
  // Any v1 may match, as in QRdx's own check (while a secret is rotated)
  if (!signatures.some((value) => equal(value, expected))) {
    return "the signature doesn't match (hash the raw body, with the current secret)";
  }
  return null;
}

/**
 * Whether `header` (`X-QRdx-Signature`) signs `rawBody` with `secret`, with a
 * timestamp within `tolerance` seconds of now. Pass the raw body, before any
 * JSON parsing: a body parsed and encoded again no longer matches.
 */
export async function verifyWebhook(
  rawBody: RawBody,
  header: string | null | undefined,
  secret: string,
  options: VerifyOptions = {}
): Promise<boolean> {
  return (await problem(rawBody, header, secret, options)) === null;
}

/**
 * Verifies the delivery, then returns its parsed body (`id`, `type`,
 * `created_at`, `data`). Throws an InvalidSignatureError saying why when the
 * delivery isn't from QRdx.
 */
export async function constructEvent(
  rawBody: RawBody,
  header: string | null | undefined,
  secret: string,
  options: VerifyOptions = {}
): Promise<WebhookEvent> {
  const reason = await problem(rawBody, header, secret, options);
  if (reason !== null) throw new InvalidSignatureError(reason);
  const text =
    typeof rawBody === "string"
      ? rawBody
      : new TextDecoder().decode(bytes(rawBody));
  return JSON.parse(text) as WebhookEvent;
}

/**
 * A signature header for `rawBody`, as QRdx sends it, for your own tests.
 * `timestamp` is Unix seconds (now by default).
 */
export async function signWebhook(
  rawBody: RawBody,
  secret: string,
  timestamp: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  return `t=${timestamp},v1=${await signature(rawBody, secret, timestamp)}`;
}
