// The scanner reads the device & security codes the editor makes
// (components/scanner/parse.ts), and a 2FA code's secret is never part of
// what it shows. The forms' copy is in messages/en.json.

import { describe, expect, it } from "vitest";
import { DEVICE_FORM_COPY } from "@/components/editor/content-forms/device-form-fields";
import { keepInHistory } from "@/components/scanner/history";
import {
  KIND_LABELS,
  parseScan,
  summarizeScan,
} from "@/components/scanner/parse";
import { KIND_ICONS } from "@/components/scanner/result-card";
import { englishKey } from "@/lib/i18n/english-key";
import en from "@/messages/en.json";
import { encodeQRContent } from "@/utils/qr-content-encoder";
import { SAMPLES } from "../support/samples";

describe("device & security scans", () => {
  it("reads an eSIM activation code", () => {
    expect(parseScan(encodeQRContent(SAMPLES.esim))).toEqual({
      kind: "esim",
      smdpAddress: "SMDP.GSMA.COM",
      matchingId: "04386-AGYFT-A74Y8-3F815",
      oid: "1.3.6.1.4.1.31746",
      confirmationCode: true,
    });
  });

  it("reads a 2FA key without its secret", () => {
    const value = encodeQRContent(SAMPLES.totp);
    const parsed = parseScan(value);
    expect(parsed).toEqual({
      kind: "otp",
      otpType: "totp",
      issuer: "ACME Co",
      account: "john.doe@email.com",
      algorithm: "SHA1",
      digits: "6",
      period: "30",
    });
    expect(JSON.stringify(parsed)).not.toContain(SAMPLES.totp.secret);
  });

  it("reads a Matter code and shows its manual pairing code", () => {
    // The Matter SDK's Linux example apps print this pair for their test
    // device (vendor FFF1, product 8001, on-network, 3840, 20202021).
    const parsed = parseScan("MT:-24J0AFN00KA0648G00");
    expect(parsed).toMatchObject({
      kind: "matter",
      vendorId: 0xfff1,
      productId: 0x8001,
      discriminator: 3840,
      manualCode: "34970112332",
    });
    expect(parseScan(encodeQRContent(SAMPLES.matter))).toEqual(parsed);
  });

  it("reads a Wi-Fi Easy Connect URI", () => {
    expect(parseScan(encodeQRContent(SAMPLES["wifi-dpp"]))).toEqual({
      kind: "dpp",
      mac: "5254005828e5",
      channels: "81/1,115/36",
      info: "SN=4774LH2b4044",
      curve: "P-256",
    });
  });

  it("reads a Broadcast Audio URI, the spec's own example too", () => {
    expect(
      parseScan(
        "BLUETOOTH:UUID:184F;BN:SG9ja2V5;SQ:1;AT:0;AD:AABBCC001122;AS:1;BI:DE51E9;PI:FFFF;NS:1;BS:1;;",
      ),
    ).toEqual({
      kind: "audio",
      name: "Hockey",
      address: "AABBCC001122",
      broadcastId: "DE51E9",
      standardQuality: true,
      highQuality: false,
    });
  });

  it("falls back to text for a broken code", () => {
    expect(parseScan("MT:XYZ").kind).toBe("text");
    expect(parseScan("LPA:2$x$y").kind).toBe("text");
  });
});

describe("the scanner's lists", () => {
  it("give every kind an icon, and each device scan a summary without its secret", () => {
    for (const kind of Object.keys(KIND_LABELS)) {
      expect(KIND_ICONS[kind as keyof typeof KIND_ICONS], kind).toBeDefined();
    }
    for (const type of [
      "esim",
      "totp",
      "matter",
      "wifi-dpp",
      "bluetooth-audio",
    ] as const) {
      const summary = summarizeScan(parseScan(encodeQRContent(SAMPLES[type])));
      expect(typeof summary, type).toBe("string");
      expect(summary.length, type).toBeGreaterThan(0);
      expect(summary, type).not.toContain("HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ");
    }
  });
});

describe("the scanner's history", () => {
  it("leaves out 2FA keys and eSIM activation codes, and says why", () => {
    for (const type of ["totp", "esim"] as const) {
      expect(
        keepInHistory({ value: encodeQRContent(SAMPLES[type]) }),
        type,
      ).toBe(false);
    }
    expect(keepInHistory({ value: "lpa:1$smdp.example.com$X" })).toBe(false);
    for (const type of ["matter", "wifi-dpp", "bluetooth-audio"] as const) {
      expect(
        keepInHistory({ value: encodeQRContent(SAMPLES[type]) }),
        type,
      ).toBe(true);
    }
    expect(keepInHistory({ value: "https://example.com" })).toBe(true);
    expect(en.scanner.result.notSavedCredential).toMatch(/credential/);
  });
});

describe("the device forms' copy", () => {
  it("has every label and hint in en.json", () => {
    const fields = en.editor.contentForms.schemaForm.fields as Record<
      string,
      string
    >;
    const copy = [
      ...DEVICE_FORM_COPY.fields.flatMap((list) =>
        list.flatMap((field) => [
          field.label,
          typeof field.hint === "string" ? field.hint : undefined,
          field.fill?.label,
          ...(field.options ?? []).map((option) => option.label),
        ]),
      ),
      ...DEVICE_FORM_COPY.modes.flatMap((modes) => [
        modes.label,
        ...modes.options.map((option) => option.label),
      ]),
    ].filter(
      (text): text is string =>
        typeof text === "string" && /[a-z]/.test(text) && text.includes(" "),
    );
    for (const text of copy) expect(fields[englishKey(text)], text).toBe(text);
  });
});
