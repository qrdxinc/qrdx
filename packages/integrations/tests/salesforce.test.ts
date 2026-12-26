import { describe, expect, it } from "vitest";
import {
  fetchDataAccountMetadata,
  revokeDataProviderToken,
} from "../src/capabilities/data-factory";
import { getCatalogEntry } from "../src/catalog";
import {
  createSalesforceClient,
  parseSalesforceInstanceUrl,
  soqlString,
} from "../src/integrations/salesforce/client";
import { salesforceIntegration } from "../src/integrations/salesforce/config";
import {
  salesforceLeads,
  scanTask,
  sendScansToSalesforce,
  upsertResponsesToSalesforce,
  withRequiredLeadFields,
} from "../src/integrations/salesforce/sink";
import { getIntegrationConfigWithEnv } from "../src/registry/loader";
import type { SinkFormResponse, SinkScan } from "../src/sinks/types";
import { SINK_PROVIDERS, SINK_STREAMS } from "../src/sinks/types";
import { json, mockFetch } from "./helpers";

const INSTANCE = "https://na1.salesforce.com";

const response = (
  n: number,
  email: string,
  extra: SinkFormResponse["answers"] = []
): SinkFormResponse => ({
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
    ...extra,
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

describe("Salesforce connector", () => {
  it("is registered as a dual-stream CRM sink", () => {
    expect(SINK_PROVIDERS).toContain("salesforce");
    expect(SINK_STREAMS.salesforce).toEqual([
      { stream: "scans", key: "scansSync" },
      { stream: "responses", key: "sync" },
    ]);
    expect(salesforceIntegration.oauth?.scopes).toContain("api");
    expect(getCatalogEntry("salesforce")?.kind).toBe("connect");
  });

  it("needs OAuth credentials", () => {
    expect(() => getIntegrationConfigWithEnv("salesforce", {})).toThrow(
      /SALESFORCE_CLIENT_ID/
    );
  });

  it("accepts only Salesforce instance hosts", () => {
    expect(parseSalesforceInstanceUrl(INSTANCE)).toBe(INSTANCE);
    expect(parseSalesforceInstanceUrl("https://evil.example")).toBeNull();
    expect(parseSalesforceInstanceUrl("http://na1.salesforce.com")).toBeNull();
  });

  it("escapes SOQL strings", () => {
    expect(soqlString("a'b")).toBe("'a\\'b'");
  });

  it("maps responses to leads and fills required fields", () => {
    const { leads, skipped } = salesforceLeads(
      [
        response(1, "ada@example.com", [
          {
            id: "name",
            label: "Full name",
            type: "text",
            value: "Ada Lovelace",
            text: "Ada Lovelace",
          },
        ]),
        response(2, "not-an-email"),
      ],
      { pageIds: null, forms: {} }
    );
    expect(skipped).toBe(1);
    expect(leads).toHaveLength(1);
    expect(leads[0]?.Email).toBe("ada@example.com");
    expect(withRequiredLeadFields(leads[0]!)).toMatchObject({
      LastName: "Lovelace",
      Company: "Unknown",
    });
  });

  it("upserts leads by email", async () => {
    mockFetch(
      json({
        totalSize: 1,
        done: true,
        records: [{ Id: "00Q1", Email: "ada@example.com" }],
      }),
      json([{ success: true, id: "00Q1" }]),
      json([{ success: true, id: "00Q2" }])
    );
    const result = await upsertResponsesToSalesforce(
      createSalesforceClient("token", INSTANCE),
      { pageIds: null, forms: {} },
      [response(1, "ada@example.com"), response(2, "new@example.com")]
    );
    expect(result.delivered).toBe(2);
    expect(result.cursor?.id).toBe("resp_2");
  });

  it("logs scans as completed Tasks without visitor identity", async () => {
    const task = scanTask(scan(1));
    expect(task.Subject).toContain("Demo");
    expect(task.Description).not.toMatch(/visitor|ip/i);
    mockFetch(json([{ success: true, id: "00T1" }]));
    const result = await sendScansToSalesforce(
      createSalesforceClient("token", INSTANCE),
      [scan(1)]
    );
    expect(result.delivered).toBe(1);
  });

  it("stores the instance URL from the token response", async () => {
    await expect(
      fetchDataAccountMetadata("salesforce", "token", {
        instance_url: INSTANCE,
      })
    ).resolves.toEqual({
      name: "Salesforce (na1.salesforce.com)",
      instanceUrl: INSTANCE,
    });
  });

  it("revokes the refresh token", async () => {
    mockFetch(new Response(null, { status: 200 }));
    await expect(
      revokeDataProviderToken("salesforce", {
        accessToken: "a",
        refreshToken: "r",
      })
    ).resolves.toBe(true);
  });
});
