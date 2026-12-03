import "server-only";

import type { IntegrationDefinition } from "@repo/integrations";
import { getAppLocale } from "@/lib/i18n/app-locale";
import { localizeContent } from "@/lib/i18n/content-server";
import { integrationCopy, withIntegrationCopy } from "./integration-copy";

/**
 * `integrations` with their registry copy in the signed-in app's language
 * (lib/integration-copy.ts); strings without a translation stay English.
 */
export async function localizeIntegrations<T extends IntegrationDefinition>(
  integrations: T[],
): Promise<T[]> {
  const locale = await getAppLocale();
  return Promise.all(
    integrations.map(async (integration) =>
      withIntegrationCopy(
        integration,
        await localizeContent(integrationCopy(integration), locale),
      ),
    ),
  );
}

/** One integration, as localizeIntegrations. */
export async function localizeIntegration<T extends IntegrationDefinition>(
  integration: T,
): Promise<T> {
  const [localized] = await localizeIntegrations([integration]);
  return localized ?? integration;
}
