import { isSecretContentType, isSecretPayload } from "@/lib/secret-payloads";

/**
 * 2FA keys (otpauth://) and eSIM activation codes (LPA:), which the MCP
 * tools don't make. Each is a credential: the 2FA secret makes the account's
 * one-time codes, and an activation code downloads a mobile plan once. App
 * directories don't allow tools to collect credentials (as with enterprise
 * Wi-Fi, ./enterprise-wifi.ts), so design_qr's schema has no such types
 * (MCP_OMITTED_TYPES in lib/qr-design/content.ts), and design_qr,
 * generate_qr_code and generate_ai_art refuse the payloads passed as text.
 * The editor makes them in the browser (lib/secret-payloads.ts).
 */
export const SECRET_CONTENT_REFUSAL =
  "QRdx's MCP tools don't make 2FA (otpauth://) or eSIM (LPA:) codes: the secret key and the activation code are credentials. Make them in the QRdx editor at qrdx.dev, which draws them in the browser without sending them to QRdx.";

/** Why design_qr won't make this content, or null when it can. */
export function refusedSecretContent(content: {
  type?: unknown;
}): string | null {
  return typeof content.type === "string" && isSecretContentType(content.type)
    ? SECRET_CONTENT_REFUSAL
    : null;
}

export { isSecretPayload };
