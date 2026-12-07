// Writes webhook-cases.json: signature headers answered by the server's own
// verifySignature (apps/app/lib/events/signature.ts), and signatures computed
// with Node's crypto, for WebhookTests.cs to match. Run from the
// repository root after a change to the server's check:
//   node --experimental-strip-types sdks/dotnet/tests/Qrdx.Tests/Fixtures/webhook-cases.ts > sdks/dotnet/tests/Qrdx.Tests/Fixtures/webhook-cases.json
import { createHmac } from "node:crypto";
import {
  signatureHeader,
  verifySignature,
} from "../../../../../apps/app/lib/events/signature.ts";

const secret = "whsec_test_0123456789abcdefghijklmnop";
const body =
  '{"id":"evt_1","type":"scan.created","created_at":"2026-01-05T09:30:00.000Z","data":{"codeId":"cmc1"}}';
const t = 1_765_000_000;
const sign = (timestamp: string, payload = body, key = secret) =>
  createHmac("sha256", key).update(`${timestamp}.${payload}`).digest("hex");
const sig = sign(String(t));

interface Case {
  body?: string;
  header: string;
  name: string;
  now?: number;
  repeat?: { text: string; times: number };
  secret?: string;
  tolerance?: number;
}

const cases: Case[] = [
  { name: "valid", header: `t=${t},v1=${sig}` },
  { name: "spaces around parts", header: ` t=${t} , v1=${sig} ` },
  { name: "second v1 matches", header: `t=${t},v1=deadbeef,v1=${sig}` },
  { name: "first v1 matches", header: `t=${t},v1=${sig},v1=zz` },
  { name: "v1 before t", header: `v1=${sig},t=${t}` },
  {
    name: "one hex digit off",
    header: `t=${t},v1=${sig.slice(0, -1)}${sig.endsWith("0") ? "1" : "0"}`,
  },
  { name: "uppercase hex", header: `t=${t},v1=${sig.toUpperCase()}` },
  { name: "no timestamp", header: `v1=${sig}` },
  { name: "no v1", header: `t=${t}` },
  { name: "empty v1", header: `t=${t},v1=` },
  { name: "empty t", header: `t=,v1=${sig}` },
  { name: "no = at all", header: `t${t},v1${sig}` },
  { name: "letters in t", header: `t=17650000x0,v1=${sig}` },
  { name: "negative t", header: `t=-${t},v1=${sig}` },
  { name: "plus sign in t", header: `t=+${t},v1=${sig}` },
  { name: "decimal t", header: `t=${t}.0,v1=${sig}` },
  { name: "leading zeros in t", header: `t=000${t},v1=${sig}` },
  {
    name: "leading zeros signed as written",
    header: `t=000${t},v1=${sign(`000${t}`)}`,
  },
  { name: "t=0 is a timestamp", header: `t=0,v1=${sign("0")}`, now: 100 },
  { name: "t=0 outside the tolerance", header: `t=0,v1=${sign("0")}` },
  { name: "second = in t", header: `t=${t}=9,v1=${sig}` },
  { name: "second = in v1", header: `t=${t},v1=${sig}=junk` },
  { name: "== before v1's value", header: `t=${t},v1==${sig}` },
  { name: "last t wins", header: `t=1,t=${t},v1=${sig}` },
  { name: "last t wins, too old", header: `t=${t},t=1,v1=${sig}` },
  { name: "a bad later t is skipped", header: `t=${t},t=abc,v1=${sig}` },
  { name: "at the tolerance", header: `t=${t},v1=${sig}`, now: t + 300 },
  { name: "past the tolerance", header: `t=${t},v1=${sig}`, now: t + 301 },
  {
    name: "half a second past",
    header: `t=${t},v1=${sig}`,
    now: t + 300.5,
  },
  { name: "from the future", header: `t=${t},v1=${sig}`, now: t - 301 },
  {
    name: "a longer tolerance",
    header: `t=${t},v1=${sig}`,
    now: t + 500,
    tolerance: 600,
  },
  { name: "digits past a float", header: `t=${"9".repeat(400)},v1=${sig}` },
  { name: "sixteen digits", header: `t=1${"0".repeat(15)},v1=${sig}` },
  {
    name: "full-width digits",
    header: `t=${String(t).replace(/\d/g, (d) => String.fromCharCode(0xff_10 + Number(d)))},v1=${sig}`,
  },
  { name: "non-ASCII part", header: `t=${t},v1=${sig},x=café` },
  { name: "non-ASCII in v1", header: `t=${t},v1=${sig}é` },
  { name: "byte order mark", header: `\uFEFFt=${t},v1=${sig}` },
  { name: "no-break spaces", header: `\u00A0t=${t}\u00A0,v1=${sig}` },
  { name: "next line is not trimmed", header: `\u0085t=${t},v1=${sig}` },
  { name: "NUL is not trimmed", header: `\u0000t=${t},v1=${sig}` },
  { name: "trailing NUL", header: `t=${t},v1=${sig}\u0000` },
  { name: "zero-width space is not trimmed", header: `\u200Bt=${t},v1=${sig}` },
  { name: "line separator", header: `t=${t},v1=${sig}\u2028` },
  { name: "vertical tab and form feed", header: `\v\ft=${t},v1=${sig}` },
  { name: "tabs and line breaks", header: `\tt=${t},\nv1=${sig}\r` },
  { name: "ideographic space", header: `t=${t},v1=${sig}\u3000` },
  { name: "empty parts", header: `,,t=${t},,v1=${sig},,` },
  { name: "only commas", header: ",,,," },
  { name: "only spaces", header: "   " },
  { name: "uppercase keys", header: `T=${t},V1=${sig}` },
  { name: "semicolons", header: `t=${t};v1=${sig}` },
  { name: "space before =", header: `t=${t},v1 =${sig}` },
  { name: "tampered body", header: `t=${t},v1=${sig}`, body: `${body} ` },
  {
    name: "another secret",
    header: `t=${t},v1=${sig}`,
    secret: `${secret}x`,
  },
  {
    name: "a megabyte of commas first",
    header: `t=${t},v1=${sig}`,
    repeat: { text: ",", times: 1_000_000 },
  },
  {
    name: "ten thousand wrong v1 first",
    header: `t=${t},v1=${sig}`,
    repeat: { text: `v1=${"0".repeat(64)},`, times: 10_000 },
  },
  {
    name: "a megabyte of spaces inside a part",
    header: `t=${t},v1=${sig}`,
    repeat: { text: " ", times: 1_000_000 },
  },
];

const results = cases.map((item) => {
  const header = item.repeat
    ? item.repeat.text.repeat(item.repeat.times) + item.header
    : item.header;
  const now = item.now ?? t + 10;
  return {
    ...item,
    valid: verifySignature(item.secret ?? secret, header, item.body ?? body, {
      now: new Date(now * 1000),
      toleranceSeconds: item.tolerance ?? 300,
    }),
  };
});

const vectors = [
  body,
  '{"id":"evt_2","type":"code.updated","data":{"title":"Café ☕ 🎉"}}',
  "",
].map((payload) => ({
  body: payload,
  header: signatureHeader(secret, payload, new Date(t * 1000)).header,
  v1: sign(String(t), payload),
}));

process.stdout.write(
  `${JSON.stringify({ body, cases: results, now: t + 10, secret, timestamp: t, vectors }, null, 2)}\n`
);
