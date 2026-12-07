// The webhook check against vectors signed with Node's crypto, as the server
// signs, and against QRdx's own check (apps/app/lib/events/signature.ts) on
// the same headers: it must accept and refuse what the server does.
import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifySignature } from "../../../apps/app/lib/events/signature";
import * as root from "../src/index";
import {
  constructEvent,
  InvalidSignatureError,
  QrdxError,
  signWebhook,
  verifyWebhook,
} from "../src/index";
import * as webhooks from "../src/webhooks";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A header signed as the server signs: HMAC-SHA256 of `<t>.<body>`, hex. */
function nodeHeader(body: string, secret: string, timestamp: number): string {
  const v1 = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

// The Python SDK's vectors (sdks/python/tests/test_webhooks.py), computed with
// the docs' own check; checked against Node's crypto below too.
const VECTORS: [string, string, number, string][] = [
  [
    '{"id":"evt_cm3x8c1a20001","type":"code.created","created_at":"2026-10-31T09:30:00.000Z","data":{"code":{"id":"cm3x7q2l40000"}}}',
    "whsec_test_4f1c",
    1_793_431_800,
    "t=1793431800,v1=f90833848035708059c3c8d1a7bb3b1130b4c3fb6aa60322498eb5deb6674219",
  ],
  [
    '{"type":"form.submitted","data":{"name":"Zoë – café ☕","emoji":"🎉"}}',
    "s3cr3t",
    1_793_431_860,
    "t=1793431860,v1=e231d40a7baee06a8227ce873c7f4f39c070bf976424dac44500c38a2ae29505",
  ],
  [
    "",
    "x",
    1_700_000_000,
    "t=1700000000,v1=a2f1c2cbe7f3c35379fc5782d5d52ee02fac3f454edfa656544d35ab3910cdf9",
  ],
];

describe("signing", () => {
  it.each(VECTORS)(
    "matches Node's crypto for %j",
    async (body, secret, timestamp, header) => {
      expect(nodeHeader(body, secret, timestamp)).toBe(header);
      expect(await signWebhook(body, secret, timestamp)).toBe(header);
      expect(
        await signWebhook(new TextEncoder().encode(body), secret, timestamp)
      ).toBe(header);
    }
  );

  it("signs with the current time by default", async () => {
    const header = await signWebhook('{"id":"evt_1"}', "secret");
    const timestamp = Number(/^t=(\d+),/.exec(header)?.[1]);
    expect(Math.abs(timestamp - Date.now() / 1000)).toBeLessThan(5);
    expect(await verifyWebhook('{"id":"evt_1"}', header, "secret")).toBe(true);
  });
});

describe("verifying", () => {
  it.each(VECTORS)(
    "accepts %j as a string, bytes or an ArrayBuffer",
    async (body, secret, timestamp, header) => {
      const now = timestamp + 10;
      const bytes = new TextEncoder().encode(body);
      expect(await verifyWebhook(body, header, secret, { now })).toBe(true);
      expect(await verifyWebhook(bytes, header, secret, { now })).toBe(true);
      expect(await verifyWebhook(bytes.buffer, header, secret, { now })).toBe(
        true
      );
      expect(
        await verifyWebhook(body, header, secret, { now: new Date(now * 1000) })
      ).toBe(true);
    }
  );

  it.each(VECTORS)(
    "refuses %j when old, re-signed or edited",
    async (body, secret, timestamp, header) => {
      expect(
        await verifyWebhook(body, header, secret, { now: timestamp + 301 })
      ).toBe(false);
      expect(
        await verifyWebhook(body, header, `${secret}x`, { now: timestamp + 10 })
      ).toBe(false);
      expect(
        await verifyWebhook(`${body} `, header, secret, { now: timestamp + 10 })
      ).toBe(false);
    }
  );

  it("takes a tolerance in seconds", async () => {
    const [body, secret, timestamp, header] = VECTORS[0] as (typeof VECTORS)[0];
    expect(
      await verifyWebhook(body, header, secret, {
        tolerance: 600,
        now: timestamp + 500,
      })
    ).toBe(true);
    expect(
      await verifyWebhook(body, header, secret, {
        tolerance: 60,
        now: timestamp + 61,
      })
    ).toBe(false);
    expect(
      await verifyWebhook(body, header, secret, {
        tolerance: 60,
        now: timestamp - 61,
      })
    ).toBe(false);
  });

  it("is exported from the package root and from @qrdx/api/webhooks", () => {
    expect(webhooks.verifyWebhook).toBe(root.verifyWebhook);
    expect(webhooks.constructEvent).toBe(root.constructEvent);
    expect(webhooks.InvalidSignatureError).toBe(root.InvalidSignatureError);
  });
});

describe("the same answers as QRdx's own check", () => {
  const [body, secret, ts] = VECTORS[0] as (typeof VECTORS)[0];
  const v1 = nodeHeader(body, secret, ts).split(",")[1] as string;
  const good = v1.slice(3);
  const fullwidth = [...String(ts)]
    .map((digit) => String.fromCharCode(0xff_10 + Number(digit)))
    .join("");
  const headers: [string, string][] = [
    ["a good header", `t=${ts},${v1}`],
    ["spaces after commas", `t=${ts}, ${v1}`],
    ["spaces around parts", `  t=${ts} ,  ${v1}  `],
    ["the good v1 second", `t=${ts},v1=${"0".repeat(64)},${v1}`],
    ["the good v1 first", `t=${ts},${v1},v1=${"0".repeat(64)}`],
    ["v1 before t", `${v1},t=${ts}`],
    ["other keys", `t=${ts},v0=abc,${v1},x=y`],
    ["the last t wins", `t=${ts - 10_000},t=${ts},${v1}`],
    ["a stale last t", `t=${ts},t=${ts - 10_000},${v1}`],
    ["t with more after =", `t=${ts}=junk,${v1}`],
    ["v1 with more after =", `t=${ts},v1=${good}=junk`],
    ["no v1", `t=${ts}`],
    ["no t", v1],
    ["an empty header", ""],
    ["garbage", "garbage"],
    ["only commas", ",,,"],
    ["an empty v1", `t=${ts},v1=`],
    ["an empty t", `t=,${v1}`],
    ["t with letters", `t=abc,${v1}`],
    ["t with a sign", `t=+${ts},${v1}`],
    ["t with underscores", `t=1793_431_800,${v1}`],
    ["t in fullwidth digits", `t=${fullwidth},${v1}`],
    ["t as a decimal", `t=${ts}.0,${v1}`],
    ["t with spaces around =", `t = ${ts},${v1}`],
    ["upper-case keys", `T=${ts},V1=${good}`],
    ["upper-case hex", `t=${ts},v1=${good.toUpperCase()}`],
    ["a truncated v1", `t=${ts},v1=${good.slice(0, 63)}`],
    ["a longer v1", `t=${ts},v1=${good}0`],
    ["non-ASCII v1", `t=${ts},v1=${"é".repeat(64)}`],
    ["lone surrogates", `t=${ts},v1=${"\ud800".repeat(64)}`],
    ["a non-ASCII part elsewhere", `t=${ts},${v1},note=café`],
    ["a huge t", `t=${"9".repeat(400)},${v1}`],
    ["t of 0", `t=0,${v1}`],
  ];
  const times: [string, number][] = [
    ["at signing", ts],
    ["300 s after", ts + 300],
    ["301 s after", ts + 301],
    ["300 s before", ts - 300],
    ["301 s before", ts - 301],
  ];

  for (const [name, header] of headers) {
    it(`${name}: ${JSON.stringify(header).slice(0, 60)}`, async () => {
      for (const [, now] of times) {
        const server = verifySignature(secret, header, body, {
          now: new Date(now * 1000),
        });
        expect(
          await verifyWebhook(body, header, secret, { now }),
          `${name} at ${now}`
        ).toBe(server);
      }
    });
  }

  it("accepts the good headers and refuses the rest", async () => {
    const accepted: string[] = [];
    for (const [name, header] of headers) {
      if (await verifyWebhook(body, header, secret, { now: ts }))
        accepted.push(name);
    }
    expect(accepted).toEqual([
      "a good header",
      "spaces after commas",
      "spaces around parts",
      "the good v1 second",
      "the good v1 first",
      "v1 before t",
      "other keys",
      "the last t wins",
      "t with more after =",
      "v1 with more after =",
      "a non-ASCII part elsewhere",
    ]);
  });
});

describe("where the SDK is stricter than the server", () => {
  const [body, secret, ts, header] = VECTORS[0] as (typeof VECTORS)[0];

  it("refuses an empty secret", async () => {
    const signed = nodeHeader(body, "", ts);
    expect(await verifyWebhook(body, signed, "", { now: ts })).toBe(false);
    await expect(constructEvent(body, signed, "", { now: ts })).rejects.toThrow(
      "no signing secret given"
    );
  });

  it("refuses a header over 8 KB without reading it", async () => {
    const long = `${header},x=${"a".repeat(8192)}`;
    expect(
      verifySignature(secret, long, body, { now: new Date(ts * 1000) })
    ).toBe(true);
    expect(await verifyWebhook(body, long, secret, { now: ts })).toBe(false);
  });
});

describe("constructEvent", () => {
  const [body, secret, ts, header] = VECTORS[0] as (typeof VECTORS)[0];

  it("returns the parsed event", async () => {
    const event = await constructEvent(
      new TextEncoder().encode(body),
      header,
      secret,
      { now: ts }
    );
    expect(event.type).toBe("code.created");
    expect(event.data).toEqual({ code: { id: "cm3x7q2l40000" } });
  });

  it.each([
    [null, "no X-QRdx-Signature header"],
    [undefined, "no X-QRdx-Signature header"],
    ["", "no X-QRdx-Signature header"],
    [`v1=${"0".repeat(64)}`, "X-QRdx-Signature has no timestamp"],
    [`t=${ts}`, "X-QRdx-Signature has no v1 signature"],
    [
      `t=${ts - 1000},v1=${"0".repeat(64)}`,
      "the timestamp is outside the tolerance (check the server's clock)",
    ],
    [
      `t=${ts},v1=${"0".repeat(64)}`,
      "the signature doesn't match (hash the raw body, with the current secret)",
    ],
    [7 as unknown as string, "X-QRdx-Signature isn't a signature header"],
  ])("refuses %j: %s", async (bad, reason) => {
    const error = await constructEvent(body, bad, secret, { now: ts }).catch(
      (caught: unknown) => caught
    );
    expect(error).toBeInstanceOf(InvalidSignatureError);
    expect(error).toBeInstanceOf(QrdxError);
    expect((error as Error).message).toBe(reason);
    expect(await verifyWebhook(body, bad, secret, { now: ts })).toBe(false);
  });
});

describe("without Web Crypto", () => {
  it("says so", async () => {
    const [body, secret, ts, header] = VECTORS[0] as (typeof VECTORS)[0];
    vi.stubGlobal("crypto", undefined);
    await expect(
      verifyWebhook(body, header, secret, { now: ts })
    ).rejects.toThrow(/Web Crypto/);
  });
});
