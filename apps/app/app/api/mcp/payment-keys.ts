/**
 * Payment keys the MCP tools don't take: a Pix key that is a CPF or CNPJ,
 * PromptPay's national/tax ID ("id"), and a VietQR card number ("card").
 * Each is the payee's own receiving key, and the editor and REST API still
 * take them (lib/qr-design/content.ts), but app directories (OpenAI's plugin
 * directory for one) refuse tools that ask for government-issued identifiers
 * or card numbers. So qr_payload_payment (./payloads.ts) and design_qr
 * (./design.ts) refuse them, and their schemas don't describe them
 * (mcpContentInputSchema in lib/qr-design/content.ts, paymentPayloadSchema).
 */

const USE_INSTEAD =
  "Use a +55 phone number, an email address or a random key for Pix, a mobile number or e-wallet ID for PromptPay, a mobile number or UEN for PayNow, and a bank account number for VietQR.";

/** A Pix key of 11 (CPF) or 14 (CNPJ) digits, with or without its . - / separators. */
function isPixTaxIdKey(key: string): boolean {
  const trimmed = key.trim();
  if (trimmed.startsWith("+") || trimmed.includes("@")) return false;
  if (!/^[\d.\-/\s]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length === 11 || digits.length === 14;
}

/**
 * Why these payment fields can't go through the MCP tools, or null when they
 * can. `type` is the scheme (qr_payload_payment) or the content type
 * (design_qr); the other fields are named as both tools name them.
 */
export function refusedPaymentKey(input: {
  type?: unknown;
  pixKey?: unknown;
  proxyType?: unknown;
  accountType?: unknown;
}): string | null {
  const { type } = input;
  if (
    type === "pix" &&
    typeof input.pixKey === "string" &&
    isPixTaxIdKey(input.pixKey)
  ) {
    return `QRdx's MCP tools don't take a CPF or CNPJ as a Pix key. ${USE_INSTEAD}`;
  }
  if ((type === "promptpay" || type === "paynow") && input.proxyType === "id") {
    return `QRdx's MCP tools don't take a national or tax ID as a PromptPay key. ${USE_INSTEAD}`;
  }
  if (type === "vietqr" && input.accountType === "card") {
    return `QRdx's MCP tools don't take card numbers for VietQR. ${USE_INSTEAD}`;
  }
  return null;
}
