// Settings → Integrations in the reader's language: the registry's copy
// (description, features, capabilities, the API key field) goes through the
// translation memory (lib/integration-copy.ts, lib/i18n/content-sources.ts)
// and comes back in place, while names, ids, URLs and placeholders stay as
// written.
import type { IntegrationDefinition } from "@repo/integrations";
import { getIntegrationRegistry } from "@repo/integrations/src/registry/index";
import { registerAllIntegrations } from "@repo/integrations/src/registry/loader";
import { describe, expect, it, vi } from "vitest";
import { contentEnglish } from "@/lib/i18n/content-sources";
import {
  allIntegrationCopy,
  integrationCopy,
  withIntegrationCopy,
} from "@/lib/integration-copy";
import esMemory from "@/messages/content/es.json";

vi.mock("@/lib/i18n/app-locale", () => ({
  getAppLocale: async () => "es",
}));

const { localizeIntegration, localizeIntegrations } = await import(
  "@/lib/integration-copy-server"
);

registerAllIntegrations();
const integrations = getIntegrationRegistry().getAll();
const stripe = getIntegrationRegistry().get("stripe") as IntegrationDefinition;

/** The Spanish memory's text for `english`, if it has one. */
const spanish = (english: string) =>
  Object.values(esMemory as Record<string, { source: string; text: string }>)
    .filter((entry) => entry.source === english)
    .map((entry) => entry.text)[0];

describe("the integrations' copy", () => {
  it("covers every integration in the registry", () => {
    expect(Object.keys(allIntegrationCopy()).sort()).toEqual(
      integrations.map((integration) => integration.slug).sort(),
    );
  });

  it("is listed for translation", () => {
    const listed = new Set(
      contentEnglish()
        .filter((string) => string.namespace === "integrations")
        .map((string) => string.english),
    );
    expect(listed.has(stripe.description)).toBe(true);
    expect(listed.has(stripe.apiKey?.helpText ?? "")).toBe(true);
    // Names, placeholders and URLs aren't copy
    expect(listed.has(stripe.name)).toBe(false);
    expect(listed.has(stripe.apiKey?.placeholder ?? "")).toBe(false);
    expect(listed.has(stripe.apiKey?.helpUrl ?? "")).toBe(false);
  });

  it("puts back exactly what it took out", () => {
    for (const integration of integrations) {
      expect(
        withIntegrationCopy(integration, integrationCopy(integration)),
      ).toEqual(integration);
    }
  });
});

describe("Settings → Integrations in Spanish", () => {
  it("shows the description, features, capabilities and key field in Spanish", async () => {
    const localized = await localizeIntegration(stripe);
    const capability = stripe.capabilities[0];
    const apiKey = stripe.apiKey;
    if (!(capability && apiKey))
      throw new Error("Stripe has a key and a picker");

    for (const english of [
      stripe.description,
      ...stripe.features,
      capability.label,
      capability.description,
      apiKey.label,
      apiKey.helpText,
    ]) {
      // A translation that is the English would prove nothing
      expect(spanish(english), english).toBeTruthy();
      expect(spanish(english)).not.toBe(english);
    }
    expect(localized.description).toBe(spanish(stripe.description));
    expect(localized.features).toEqual(stripe.features.map(spanish));
    expect(localized.capabilities[0]?.label).toBe(spanish(capability.label));
    expect(localized.capabilities[0]?.description).toBe(
      spanish(capability.description),
    );
    expect(localized.apiKey?.label).toBe(spanish(apiKey.label));
    expect(localized.apiKey?.helpText).toBe(spanish(apiKey.helpText));
  });

  it("keeps names, ids, URLs and placeholders as written", async () => {
    const localized = await localizeIntegration(stripe);
    expect(localized.name).toBe(stripe.name);
    expect(localized.slug).toBe(stripe.slug);
    expect(localized.website).toBe(stripe.website);
    expect(localized.logos).toEqual(stripe.logos);
    expect(localized.apiKey?.placeholder).toBe(stripe.apiKey?.placeholder);
    expect(localized.apiKey?.helpUrl).toBe(stripe.apiKey?.helpUrl);
    expect(localized.capabilities[0]).toMatchObject({
      id: stripe.capabilities[0]?.id,
      kind: stripe.capabilities[0]?.kind,
    });
  });

  it("keeps each integration's own fields on the list page's rows", async () => {
    const rows = integrations.map((integration) => ({
      ...integration,
      isConnected: integration.slug === "stripe",
    }));
    const localized = await localizeIntegrations(rows);
    expect(localized.map((row) => row.slug)).toEqual(
      rows.map((row) => row.slug),
    );
    expect(localized.find((row) => row.slug === "stripe")?.isConnected).toBe(
      true,
    );
  });
});
