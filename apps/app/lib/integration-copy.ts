// The words Settings → Integrations shows from each integration's registry
// entry (packages/integrations/src/integrations/*/config.ts): its one-line
// description, features, what each capability does and the API key field.
// lib/i18n/content-sources.ts lists them for the translation memory, and the
// settings pages put them back in the reader's language
// (lib/integration-copy-server.ts). Names, URLs, placeholders and ids stay
// as written.

import type { IntegrationDefinition } from "@repo/integrations";
import { getIntegrationRegistry } from "@repo/integrations/src/registry/index";
import { registerAllIntegrations } from "@repo/integrations/src/registry/loader";

export interface IntegrationCopy {
  description: string;
  features: string[];
  capabilities: { label: string; description: string }[];
  apiKey?: { label: string; helpText: string };
}

/** The English copy of one integration. */
export function integrationCopy(
  integration: IntegrationDefinition,
): IntegrationCopy {
  return {
    description: integration.description,
    features: integration.features,
    capabilities: integration.capabilities.map(({ label, description }) => ({
      label,
      description,
    })),
    ...(integration.apiKey && {
      apiKey: {
        label: integration.apiKey.label,
        helpText: integration.apiKey.helpText,
      },
    }),
  };
}

/** `integration` with its copy replaced by `copy` (from integrationCopy). */
export function withIntegrationCopy<T extends IntegrationDefinition>(
  integration: T,
  copy: IntegrationCopy,
): T {
  return {
    ...integration,
    description: copy.description,
    features: copy.features,
    capabilities: integration.capabilities.map((capability, index) => ({
      ...capability,
      label: copy.capabilities[index]?.label ?? capability.label,
      description:
        copy.capabilities[index]?.description ?? capability.description,
    })),
    ...(integration.apiKey && {
      apiKey: {
        ...integration.apiKey,
        label: copy.apiKey?.label ?? integration.apiKey.label,
        helpText: copy.apiKey?.helpText ?? integration.apiKey.helpText,
      },
    }),
  };
}

/**
 * Every integration's copy by slug, for the translation memory. Read from
 * the registry's own loader, not the package's index, so the i18n scripts
 * can load it outside Next.js.
 */
export function allIntegrationCopy(): Record<string, IntegrationCopy> {
  // Registering again only sets the same entries
  registerAllIntegrations();
  return Object.fromEntries(
    getIntegrationRegistry()
      .getAll()
      .map((integration) => [integration.slug, integrationCopy(integration)]),
  );
}
