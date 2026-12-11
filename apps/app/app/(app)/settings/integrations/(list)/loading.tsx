import {
  getIntegrationRegistry,
  initializeIntegrations,
} from "@repo/integrations";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { getIntegrationAvailability } from "@/lib/integration-availability";
import { isVisible, setupNeeded } from "@/lib/integration-availability-rules";
import { localizeIntegrations } from "@/lib/integration-copy-server";
import { isIntegrationConfigured } from "@/lib/integration-oauth";
import { SettingsHeader } from "../../components/settings-header";
import {
  IntegrationsClient,
  type IntegrationWithStatus,
} from "../components/integrations-client";

initializeIntegrations();

/**
 * The list while it loads: the page's own list (IntegrationsClient) drawn
 * as bars, from the integrations this deployment offers, none of them
 * connected (most people have connected none, and the page reads which
 * are from the database, which is what takes the time). The header is the
 * page's real one: nothing in it waits on data.
 */
export default async function IntegrationsLoading() {
  const t = await getAppTranslations("app.settings.integrations.loading");
  const availability = getIntegrationAvailability();
  const sample: IntegrationWithStatus[] = getIntegrationRegistry()
    .getAll()
    .filter((integration) => isVisible(availability, integration.slug))
    .map((integration) => ({
      ...integration,
      needsSetup: setupNeeded(availability, integration.slug),
      isConfigured: isIntegrationConfigured(integration.slug),
      isConnected: false,
    }));

  return (
    <div className="qs space-y-6">
      <SettingsHeader
        title={t("integrations")}
        description={t("connectThirdPartyServicesTo")}
      />
      <LoadingRegion className="space-y-0">
        <IntegrationsClient
          integrations={await localizeIntegrations(sample)}
          hiddenSlugs={Object.keys(availability.needsSetup).filter(
            (slug) => !isVisible(availability, slug),
          )}
        />
      </LoadingRegion>
    </div>
  );
}
