// Writes src/test/resources/webhook-cases.json: signature headers with what
// QRdx's own check (apps/app/lib/events/signature.ts, verifySignature)
// answers for each, signatures from Node's crypto as the server signs, and
// how JavaScript writes large timestamps. WebhooksTest checks the JVM client
// gives the same answers, and CI runs this again and fails on a difference.
//
//   node --experimental-strip-types sdks/jvm/scripts/webhook-cases.ts
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  signPayload,
  verifySignature,
} from "../../../apps/app/lib/events/signature.ts";

const secret = "whsec_test_0123456789abcdef";
const timestamp = 1_765_000_000;
const body =
  '{"id":"evt_1","type":"scan.created","created_at":"2025-12-06T05:46:40.000Z","data":{"code_id":"abc123","country":"DE"}}';
const nowMs = (timestamp + 10) * 1000;
const sig = signPayload(secret, timestamp, body);

interface Case {
  name: string;
  // The whole header is header + repeat × times + tail, so the huge ones
  // stay small in the JSON file
  header: string;
  repeat?: string;
  times?: number;
  tail?: string;
  body: string;
  secret: string;
  nowMs: number;
  toleranceSeconds: number;
}

const base = { body, secret, nowMs, toleranceSeconds: 300 };
const at = (t: number, text = body, key = secret) => signPayload(key, t, text);

const cases: Case[] = [
  { name: "valid", header: `t=${timestamp},v1=${sig}`, ...base },
  { name: "v1 before t", header: `v1=${sig},t=${timestamp}`, ...base },
  {
    name: "second v1 matches",
    header: `t=${timestamp},v1=${"0".repeat(64)},v1=${sig}`,
    ...base,
  },
  {
    name: "first v1 matches",
    header: `t=${timestamp},v1=${sig},v1=${"0".repeat(64)}`,
    ...base,
  },
  {
    name: "spaces around parts",
    header: ` t=${timestamp} , v1=${sig} `,
    ...base,
  },
  {
    name: "tabs, line breaks and no-break spaces around parts",
    header: `\tt=${timestamp}\r\n,\u00a0v1=${sig}\u3000`,
    ...base,
  },
  {
    name: "byte order mark trimmed",
    header: `\ufefft=${timestamp},v1=${sig}`,
    ...base,
  },
  {
    name: "figure space trimmed",
    header: `\u2007t=${timestamp},v1=${sig}\u2028`,
    ...base,
  },
  {
    name: "next line not trimmed",
    header: `\u0085t=${timestamp},v1=${sig}`,
    ...base,
  },
  {
    name: "zero-width space not trimmed",
    header: `\u200bt=${timestamp},v1=${sig}`,
    ...base,
  },
  {
    name: "leading zeros in t",
    header: `t=000${timestamp},v1=${sig}`,
    ...base,
  },
  { name: "plus sign in t", header: `t=+${timestamp},v1=${sig}`, ...base },
  { name: "decimal t", header: `t=${timestamp}.0,v1=${sig}`, ...base },
  { name: "negative t", header: `t=-${timestamp},v1=${sig}`, ...base },
  {
    name: "full-width digits in t",
    header: `t=１７６５０００００００,v1=${sig}`,
    ...base,
  },
  {
    name: "text after a second = in t",
    header: `t=${timestamp}=9,v1=${sig}`,
    ...base,
  },
  {
    name: "text after a second = in v1",
    header: `t=${timestamp},v1=${sig}=x`,
    ...base,
  },
  {
    name: "upper-case hex",
    header: `t=${timestamp},v1=${sig.toUpperCase()}`,
    ...base,
  },
  { name: "upper-case t key", header: `T=${timestamp},v1=${sig}`, ...base },
  { name: "upper-case v1 key", header: `t=${timestamp},V1=${sig}`, ...base },
  { name: "no v1", header: `t=${timestamp}`, ...base },
  { name: "empty v1", header: `t=${timestamp},v1=`, ...base },
  { name: "no t", header: `v1=${sig}`, ...base },
  { name: "empty t", header: `t=,v1=${sig}`, ...base },
  { name: "t without =", header: `t,v1=${sig}`, ...base },
  { name: "letters in t", header: `t=abc,v1=${sig}`, ...base },
  { name: "only commas", header: ",,,", ...base },
  { name: "empty header", header: "", ...base },
  {
    name: "non-ASCII part elsewhere",
    header: `t=${timestamp},v1=${sig},x=é`,
    ...base,
  },
  {
    name: "non-ASCII v1",
    header: `t=${timestamp},v1=é${sig.slice(1)}`,
    ...base,
  },
  {
    name: "63-character v1",
    header: `t=${timestamp},v1=${sig.slice(1)}`,
    ...base,
  },
  { name: "65-character v1", header: `t=${timestamp},v1=${sig}0`, ...base },
  {
    name: "400-digit t",
    header: `t=${"9".repeat(400)},v1=${sig}`,
    ...base,
  },
  {
    name: "later t wins",
    header: `t=1,t=${timestamp},v1=${sig}`,
    ...base,
  },
  {
    name: "a later out-of-date t wins",
    header: `t=${timestamp},t=1,v1=${sig}`,
    ...base,
  },
  {
    name: "letters in a later t are skipped",
    header: `t=${timestamp},t=abc,v1=${sig}`,
    ...base,
  },
  {
    name: "10,000 wrong v1s before the right one",
    header: `t=${timestamp},`,
    repeat: `v1=${"f".repeat(64)},`,
    times: 10_000,
    tail: `v1=${sig}`,
    ...base,
  },
  {
    name: "a megabyte of commas",
    header: "",
    repeat: ",",
    times: 1_000_000,
    tail: `t=${timestamp},v1=${sig}`,
    ...base,
  },
  {
    name: "300 seconds old",
    header: `t=${timestamp - 290},v1=${at(timestamp - 290)}`,
    ...base,
  },
  {
    name: "300.5 seconds old",
    header: `t=${timestamp - 290},v1=${at(timestamp - 290)}`,
    ...base,
    nowMs: nowMs + 500,
  },
  {
    name: "301 seconds old",
    header: `t=${timestamp - 291},v1=${at(timestamp - 291)}`,
    ...base,
  },
  {
    name: "299 seconds ahead",
    header: `t=${timestamp + 309},v1=${at(timestamp + 309)}`,
    ...base,
  },
  {
    name: "301 seconds ahead",
    header: `t=${timestamp + 311},v1=${at(timestamp + 311)}`,
    ...base,
  },
  {
    name: "a tolerance of 0 at the same second",
    header: `t=${timestamp},v1=${sig}`,
    ...base,
    nowMs: timestamp * 1000,
    toleranceSeconds: 0,
  },
  {
    name: "a tolerance of 0, a millisecond later",
    header: `t=${timestamp},v1=${sig}`,
    ...base,
    nowMs: timestamp * 1000 + 1,
    toleranceSeconds: 0,
  },
  {
    name: "t=0 when the clock reads 1970",
    header: `t=0,v1=${at(0)}`,
    ...base,
    nowMs: 0,
  },
  {
    name: "other secret",
    header: `t=${timestamp},v1=${at(timestamp, body, "whsec_other")}`,
    ...base,
  },
  {
    name: "tampered body",
    header: `t=${timestamp},v1=${sig}`,
    ...base,
    body: body.replace("DE", "FR"),
  },
  {
    name: "non-ASCII body",
    header: `t=${timestamp},v1=${at(timestamp, '{"city":"München","emoji":"🎉"}')}`,
    ...base,
    body: '{"city":"München","emoji":"🎉"}',
  },
  {
    name: "empty body",
    header: `t=${timestamp},v1=${at(timestamp, "")}`,
    ...base,
    body: "",
  },
  {
    name: "a lone surrogate in the body",
    header: `t=${timestamp},v1=${at(timestamp, "a\ud800b")}`,
    ...base,
    body: "a\ud800b",
  },
  {
    name: "non-ASCII secret",
    header: `t=${timestamp},v1=${at(timestamp, body, "whsec_sécret_ü")}`,
    ...base,
    secret: "whsec_sécret_ü",
  },
];

// Signatures straight from Node's crypto, not through signature.ts
const vectors = [
  { secret, timestamp, body },
  {
    secret: "whsec_x",
    timestamp: 1_700_000_000,
    body: '{"city":"Zürich","note":"✓"}',
  },
  { secret: "whsec_empty_body", timestamp: 1_765_000_001, body: "" },
].map((vector) => ({
  ...vector,
  signature: createHmac("sha256", vector.secret)
    .update(`${vector.timestamp}.${vector.body}`)
    .digest("hex"),
}));

// How `${timestamp}` writes a t of only digits once Number() has read it
const numbers = [
  "0",
  "0001765000000",
  "9007199254740991",
  "9007199254740992",
  "9007199254740993",
  "9007199254740995",
  "12345678901234567890",
  "99999999999999999999",
  "100000000000000000000",
  "123456789012345678901",
  "999999999999999999999",
  "1000000000000000000000",
  "18446744073709551615",
  "295147905179352825856",
  "1".padEnd(30, "0"),
  "123".padEnd(40, "7"),
].map((digits) => ({ digits, js: `${Number(digits)}` }));

const whole = (c: Case) =>
  c.header + (c.repeat ?? "").repeat(c.times ?? 0) + (c.tail ?? "");

const out = {
  cases: cases.map((c) => ({
    ...c,
    valid: verifySignature(c.secret, whole(c), c.body, {
      now: new Date(c.nowMs),
      toleranceSeconds: c.toleranceSeconds,
    }),
  })),
  vectors,
  numbers,
};

writeFileSync(
  join(import.meta.dirname, "../src/test/resources/webhook-cases.json"),
  `${JSON.stringify(out, null, 2)}\n`
);
