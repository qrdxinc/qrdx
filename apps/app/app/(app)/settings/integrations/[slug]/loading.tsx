import { Button } from "@repo/design-system/components/ui/button";
import {
  getIntegrationRegistry,
  initializeIntegrations,
} from "@repo/integrations";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { localizeIntegration } from "@/lib/integration-copy-server";
import {
  BackToIntegrations,
  IntegrationAbout,
  IntegrationHead,
} from "./components/integration-overview";

initializeIntegrations();

/**
 * Stands in for an integration while it isn't connected, the page most
 * visits open from the list: one sign-in to connect, one thing it adds,
 * three features. Without this, the list's loading.tsx (one folder up,
 * which wraps this page too) drew the list while an integration loaded.
 */
const SAMPLE_SLUG = "shopify";

/**
 * An integration's page while it loads: its head and about panels
 * (integration-overview.tsx, the parts the page itself is made of) from a
 * sample integration, drawn as bars. A loading.tsx doesn't know which
 * integration is coming, so the sample is a typical one; the back link is
 * real.
 */
export default async function IntegrationLoading() {
  const t = await getAppTranslations(
    "app.settings.integrations.integrationDetail",
  );
  const registry = getIntegrationRegistry();
  const found = registry.get(SAMPLE_SLUG) ?? registry.getAll()[0];
  const sample = found ? await localizeIntegration(found) : null;

  return (
    <div className="qs space-y-6">
      <BackToIntegrations />
      {sample && (
        // The region's own class doesn't reach the parts: the skeleton
        // lays them out a few boxes down, so they're spaced in their own div.
        <LoadingRegion className="space-y-0">
          <div className="space-y-6">
            <IntegrationHead
              actions={<Button size="sm">{t("enable")}</Button>}
              capabilities={sample.capabilities}
              category={sample.category}
              description={sample.description}
              developedBy={sample.developedBy}
              logos={sample.logos}
              name={sample.name}
              slug={sample.slug}
              website={sample.website}
            />
            <IntegrationAbout
              canOAuth
              capabilities={sample.capabilities}
              features={sample.features}
              howTo
              name={sample.name}
            />
          </div>
        </LoadingRegion>
      )}
    </div>
  );
}
