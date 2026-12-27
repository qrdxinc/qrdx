import { describe, expect, it } from "vitest";
import { getCatalogEntry } from "../src/catalog";
import {
  createMarketoClient,
  parseMarketoCredentials,
  parseMunchkinId,
  verifyMarketoCredentials,
} from "../src/integrations/marketo/client";
import { marketoIntegration } from "../src/integrations/marketo/config";
import {
  marketoLeads,
  scanLeadEmail,
  sendScansToMarketo,
  upsertResponsesToMarketo,
} from "../src/integrations/marketo/sink";
import type { SinkFormResponse, SinkScan } from "../src/sinks/types";
import { SINK_PROVIDERS, SINK_STREAMS } from "../src/sinks/types";
import { json, mockFetch } from "./helpers";

const CREDS = {
  munchkinId: "123-ABC-456",
  clientId: "cid",
  clientSecret: "csecret",
};

const response = (n: number, email: string): SinkFormResponse => ({
  id: `resp_${n}`,
  createdAt: `2026-12-01T09:0${n}:00.000Z`,
  pageId: "page_1",
  pageTitle: "Demo",
  formId: "form_1",
  codeSlug: "demo",
  answers: [
    {
      id: "email",
      label: "Email",
      type: "email",
      value: email,
      text: email,
    },
  ],
});

const scan = (n: number): SinkScan => ({
  id: `scan_${n}`,
  scannedAt: `2026-12-01T10:0${n}:00.000Z`,
  code: { id: "code_1", slug: "demo", title: "Demo" },
  country: "US",
  city: "Austin",
  deviceType: "mobile",
  os: "iOS",
  browser: "Safari",
  referer: null,
  language: "en",
});

describe("Marketo connector", () => {
  it("is a pasted-credentials dual-stream sink", () => {
    expect(marketoIntegration.type).toBe("api_key");
    expect(SINK_PROVIDERS).toContain("marketo");
    expect(SINK_STREAMS.marketo).toEqual([
      { stream: "scans", key: "scansSync" },
      { stream: "responses", key: "sync" },
    ]);
    expect(getCatalogEntry("marketo")?.kind).toBe("connect");
  });

  it("parses Munchkin IDs and credentials", () => {
    expect(parseMunchkinId("123-abc-456")).toBe("123-ABC-456");
    expect(parseMunchkinId("nope")).toBeNull();
    expect(parseMarketoCredentials(CREDS)).toEqual(CREDS);
    expect(parseMarketoCredentials({ munchkinId: "123-ABC-456" })).toBeNull();
  });

  it("mints a token and describes leads", async () => {
    mockFetch(
      json({ access_token: "tok", expires_in: 3600 }),
      json({ success: true, result: [] })
    );
    const verified = await verifyMarketoCredentials(CREDS);
    expect(verified.accessToken).toBe("tok");
    expect(verified.munchkinId).toBe("123-ABC-456");
  });

  it("upserts leads by email", async () => {
    const { leads, skipped } = marketoLeads(
      [response(1, "ada@example.com"), response(2, "bad")],
      { pageIds: null, forms: {} }
    );
    expect(skipped).toBe(1);
    expect(leads[0]?.email).toBe("ada@example.com");
    mockFetch(
      json({
        success: true,
        result: [{ id: 1, status: "created" }],
      })
    );
    const result = await upsertResponsesToMarketo(
      createMarketoClient("tok", CREDS.munchkinId),
      { pageIds: null, forms: {} },
      [response(1, "ada@example.com")]
    );
    expect(result.delivered).toBe(1);
  });

  it("logs scans as custom activities on a placeholder lead", async () => {
    expect(scanLeadEmail("code_1")).toBe("scan-code1@qrdx.invalid");
    mockFetch(
      json({ success: true, result: [{ id: 42, status: "created" }] }),
      json({ success: true, result: [{ id: 9, status: "created" }] })
    );
    const result = await sendScansToMarketo(
      createMarketoClient("tok", CREDS.munchkinId),
      [scan(1)],
      1001
    );
    expect(result.delivered).toBe(1);
  });
});
