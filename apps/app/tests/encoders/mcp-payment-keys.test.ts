// The MCP tools don't take a CPF/CNPJ Pix key, PromptPay's national/tax ID
// or a VietQR card number, and their schemas don't describe them: app
// directories (OpenAI's plugin directory for one) refuse tools that ask for
// government-issued identifiers or card numbers. The editor and REST API
// still take them (lib/qr-design/content.ts).
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { designQr, designQrInputSchema } from "@/app/api/mcp/design";
import {
  buildPaymentPayload,
  paymentPayloadSchema,
} from "@/app/api/mcp/payloads";
import { refusedPaymentKey } from "@/app/api/mcp/payment-keys";
import { contentInputSchema } from "@/lib/qr-design/content";

const RESTRICTED = /\bCPF\b|\bCNPJ\b|national|tax ID|card number|\bcard\b/i;

const pix = (pixKey: string) => ({
  scheme: "pix" as const,
  name: "Cafe Rio",
  city: "Rio de Janeiro",
  pixKey,
});

describe("refusedPaymentKey", () => {
  it("refuses CPF and CNPJ Pix keys, with or without separators", () => {
    for (const key of [
      "12345678909",
      "123.456.789-09",
      "12345678000195",
      "12.345.678/0001-95",
    ]) {
      expect(refusedPaymentKey({ type: "pix", pixKey: key })).toMatch(/CPF/);
    }
  });

  it("lets phone, email and random Pix keys through", () => {
    for (const key of [
      "+5521987654321",
      "pagamentos@example.com",
      "123e4567-e89b-12d3-a456-426614174000",
    ]) {
      expect(refusedPaymentKey({ type: "pix", pixKey: key })).toBeNull();
    }
  });

  it("refuses PromptPay's national ID and VietQR cards, and nothing else", () => {
    expect(refusedPaymentKey({ type: "promptpay", proxyType: "id" })).toMatch(
      /national or tax ID/,
    );
    expect(refusedPaymentKey({ type: "vietqr", accountType: "card" })).toMatch(
      /card numbers/,
    );
    expect(
      refusedPaymentKey({ type: "promptpay", proxyType: "mobile" }),
    ).toBeNull();
    expect(
      refusedPaymentKey({ type: "vietqr", accountType: "account" }),
    ).toBeNull();
    expect(refusedPaymentKey({ type: "sepa" })).toBeNull();
  });
});

describe("qr_payload_payment", () => {
  const build = (input: unknown) =>
    buildPaymentPayload(paymentPayloadSchema.parse(input));

  it("refuses a CPF Pix key and still builds a phone one", () => {
    expect(build(pix("123.456.789-09"))).toMatchObject({
      ok: false,
      message: expect.stringMatching(/CPF or CNPJ/),
    });
    expect(build(pix("+5521987654321"))).toMatchObject({ ok: true });
  });

  it("has no PromptPay id or VietQR card choice", () => {
    expect(
      paymentPayloadSchema.safeParse({
        scheme: "promptpay",
        proxyType: "id",
        proxy: "1234567890123",
      }).success,
    ).toBe(false);
    expect(
      paymentPayloadSchema.safeParse({
        scheme: "vietqr",
        bankBin: "970436",
        accountType: "card",
        accountNumber: "9704000000000018",
      }).success,
    ).toBe(false);
  });

  it("describes no government-issued identifier or card number", () => {
    expect(JSON.stringify(z.toJSONSchema(paymentPayloadSchema))).not.toMatch(
      RESTRICTED,
    );
  });
});

describe("design_qr", () => {
  it("refuses a CPF Pix key before designing anything", async () => {
    const result = await designQr(
      designQrInputSchema.parse({
        content: {
          type: "pix",
          name: "Cafe Rio",
          city: "Rio",
          pixKey: "12345678909",
        },
      }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringMatching(/CPF or CNPJ/),
    });
  });

  it("refuses PromptPay's national ID and VietQR cards", async () => {
    for (const content of [
      { type: "promptpay", proxyType: "id", proxy: "1234567890123" },
      {
        type: "vietqr",
        bankBin: "970436",
        accountType: "card",
        accountNumber: "9704000000000018",
      },
    ]) {
      const result = await designQr(designQrInputSchema.parse({ content }));
      expect(result).toMatchObject({
        ok: false,
        message: expect.stringMatching(/national or tax ID|card numbers/),
      });
    }
  });

  it("describes the payment keys without them, while the editor's schema keeps them", () => {
    const mcp = JSON.stringify(
      z.toJSONSchema(designQrInputSchema, {
        io: "input",
        unrepresentable: "any",
      }),
    );
    for (const word of ["pixKey", "proxyType", "accountNumber"]) {
      expect(mcp).toContain(word);
    }
    expect(mcp).not.toMatch(/\bCPF\b|\bCNPJ\b|national\/tax|card number/i);
    // The in-app designer and code builder still describe them.
    expect(JSON.stringify(z.toJSONSchema(contentInputSchema))).toMatch(/CPF/);
  });
});
