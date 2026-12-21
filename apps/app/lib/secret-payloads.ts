// Content that is a credential: a 2FA key (otpauth://, whose secret makes
// the one-time codes) and an eSIM activation code (LPA:, a one-use code
// that downloads a mobile plan). The playground draws these codes in the
// browser and never sends them to QRdx:
//
// - the AI chat's editor context leaves out their value and fields
//   (lib/hooks/chat-engine.tsx),
// - AI art doesn't take them (components/editor/art/ai-art-intent.ts),
// - the editor's saved state (localStorage) drops them
//   (store/editor-store.ts),
// - the Get code dialog's MCP arguments use the sample instead
//   (components/editor/action-bar/code-snippets.ts).
//
// The same text typed into another type (a Text or URL code holding an
// otpauth:// URI) counts too, so the guards check the value as well.

import type { ContentType } from "@/types/qr-content";

/** Content types whose fields hold a credential. */
export const SECRET_CONTENT_TYPES = [
  "totp",
  "esim",
] as const satisfies readonly ContentType[];

const SECRET_TYPES: ReadonlySet<string> = new Set(SECRET_CONTENT_TYPES);

/** otpauth:// and otpauth-migration:// (exported 2FA accounts), and LPA: */
const SECRET_PAYLOAD = /^\s*(?:otpauth(?:-migration)?:|lpa:)/i;

export function isSecretContentType(type: string | undefined): boolean {
  return type !== undefined && SECRET_TYPES.has(type);
}

/** True for a payload that carries a 2FA key or an eSIM activation code. */
export function isSecretPayload(value: string | undefined): boolean {
  return typeof value === "string" && SECRET_PAYLOAD.test(value);
}

/** True when the editor's content must stay in the browser. */
export function holdsSecret(
  type: string | undefined,
  value: string | undefined,
): boolean {
  return isSecretContentType(type) || isSecretPayload(value);
}

/**
 * The content configs to keep in saved state: without the secret types,
 * and without any config whose text is a secret payload.
 */
export function withoutSecretConfigs<T extends Record<string, unknown>>(
  configs: T,
): T {
  return Object.fromEntries(
    Object.entries(configs).filter(
      ([type, config]) =>
        !(
          isSecretContentType(type) ||
          Object.values((config ?? {}) as Record<string, unknown>).some(
            (field) => typeof field === "string" && isSecretPayload(field),
          )
        ),
    ),
  ) as T;
}
