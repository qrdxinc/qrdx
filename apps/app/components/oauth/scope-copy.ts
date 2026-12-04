import { useTranslations } from "next-intl";
import type { Translator } from "@/lib/i18n/translator";
import { MCP_SCOPE_INFO, type OAuthScope } from "@/lib/oauth-scopes";

// The OAuth scopes' names and consent lines (lib/oauth-scopes.ts) in the
// page's language: app.oauthScopes. The API reference and the protocol keep
// the English in lib/oauth-scopes.ts.

const KEYS = {
  "profile:read": "profileRead",
  "themes:read": "themesRead",
  "codes:read": "codesRead",
  "codes:write": "codesWrite",
} as const satisfies Record<OAuthScope, string>;

export type ScopeCopy = ReturnType<typeof scopeCopy>;

/** From a translator for app.oauthScopes (useTranslations or getAppTranslations). */
export function scopeCopy(t: Translator<"app.oauthScopes">) {
  /** An app that registered itself through the MCP server reads its own lines. */
  const mcp = (scope: OAuthScope, only: boolean) =>
    only && scope in MCP_SCOPE_INFO
      ? (KEYS[scope] as "codesRead" | "codesWrite")
      : null;
  return {
    label(scope: OAuthScope, mcpOnly = false): string {
      const key = mcp(scope, mcpOnly);
      return key ? t(`mcp.${key}.label`) : t(`${KEYS[scope]}.label`);
    },
    consent(scope: OAuthScope, mcpOnly = false): string {
      const key = mcp(scope, mcpOnly);
      return key ? t(`mcp.${key}.consent`) : t(`${KEYS[scope]}.consent`);
    },
    fullAccess: () => t("fullAccess"),
    readOnly: () => t("readOnly"),
  };
}

export function useScopeCopy(): ScopeCopy {
  return scopeCopy(useTranslations("app.oauthScopes"));
}
