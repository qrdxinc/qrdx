import type { IntegrationCapabilityKind } from "@repo/integration-kit";
import { useTranslations } from "next-intl";

/** Each capability kind's message (`capabilityKinds` in messages/en.json). */
const CAPABILITY_KIND_KEYS = {
  "manual-url-parser": "manualUrlParser",
  "short-link-provider": "shortLinkProvider",
  "qr-content-source": "qrContentSource",
  "asset-picker": "assetPicker",
  "event-sink": "eventSink",
} as const satisfies Record<IntegrationCapabilityKind, string>;

/**
 * A capability kind's badge ("Short links", "Data out") in the page's
 * language, for the integration cards and pages.
 */
export function useCapabilityKindLabel(): (
  kind: IntegrationCapabilityKind,
) => string {
  const t = useTranslations("app.settings.integrations.capabilityKinds");
  return (kind) => t(CAPABILITY_KIND_KEYS[kind]);
}
