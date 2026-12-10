import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import { Add } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import {
  SettingsNotice,
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { UpgradePlanButton } from "@/app/(app)/dashboard/webhooks/_components/upgrade-plan-button";
import { PageSection } from "@/components/app-shell/page-section";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import type { OAuthAppsOverview } from "@/lib/oauth-apps/service";
import { PLAN_NAMES } from "@/lib/pricing";
import type { WorkspaceSlackLinksState } from "@/lib/slack-bot/admin";
import { SettingsHeader } from "../../components/settings-header";
import { ApiKeysSection, type ApiKeysState } from "./api-keys-section";
import { OAuthAppList } from "./oauth-app-list";
import { SlackLinksSection } from "./slack-links-section";

const QUICKSTART_HREF = "/docs/developers/quickstart";
const INTEGRATION_DOCS_HREF = "/docs/developers/build-an-integration";

/** The open workspace's OAuth apps, for integrations other people install. */
function OAuthAppsSection({
  overview,
  base,
}: {
  overview: OAuthAppsOverview;
  base: string;
}) {
  const t = use(getAppTranslations("app.settings.developers.developersView"));
  const { apps, limit, plan, canManage, isTeam } = overview;
  const atLimit = apps.length >= limit;

  return (
    <PageSection
      action={
        canManage &&
        (atLimit ? (
          <Button disabled size="sm" variant="outline">
            <Add />
            {t("newApp")}
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline">
            <Link href={`${base}/new`}>
              <Add />
              {t("newApp")}
            </Link>
          </Button>
        ))
      }
      aside={
        <>
          <SettingsTag>
            {apps.length} / {limit} {limit === 1 ? t("app") : t("apps")}
          </SettingsTag>
          <SettingsTag>{PLAN_NAMES[plan]}</SettingsTag>
        </>
      }
      description={t.rich("letOtherPeopleConnectTheir", {
        link: (chunks) => (
          <Link
            className="text-foreground underline underline-offset-4"
            href={INTEGRATION_DOCS_HREF}
          >
            {chunks}
          </Link>
        ),
      })}
      id="oauth-apps"
      title={t("oauthApps")}
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          {t("onlyTeamOwnersCanCreate")}
        </p>
      )}

      {canManage && atLimit && apps.length > 0 && (
        <SettingsNotice
          action={
            !isTeam &&
            plan !== "business" && (
              <UpgradePlanButton
                plan={plan === "free" ? "pro" : "business"}
                size="sm"
              />
            )
          }
        >
          {isTeam
            ? `This team's plan includes ${limit === 1 ? "1 app" : `${limit} apps`}. A team owner on a higher plan raises the limit.`
            : `Your ${PLAN_NAMES[plan]} plan includes ${limit === 1 ? "1 app" : `${limit} apps`}. Upgrade for more.`}
        </SettingsNotice>
      )}

      {apps.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("noOauthAppsYetYou")}
        </p>
      ) : (
        <OAuthAppList apps={apps} base={base} />
      )}
    </PageSection>
  );
}

/**
 * Settings → API keys & apps: API keys, then OAuth apps, of the open
 * workspace, and for owners and admins the Slack accounts linked to it
 * (where the Slack bot is set up). Creating a key asks "Confirm it's you"
 * first (one dialog for the page).
 */
export function DevelopersView({
  overview,
  keys,
  slackLinks,
  apiBase,
  base,
  openCreate,
}: {
  overview: OAuthAppsOverview;
  keys: ApiKeysState;
  /** Null: not shown (no Slack bot here, or not an owner or admin) */
  slackLinks: WorkspaceSlackLinksState | null;
  apiBase: string;
  /** This page: /dashboard/<workspace>/settings/developers */
  base: string;
  openCreate: boolean;
}) {
  const t = use(getAppTranslations("app.settings.developers.developersView"));
  return (
    <ConfirmIdentityProvider>
      <SettingsHeader
        description={t("apiKeysAndOauthApps")}
        title={t("apiKeysApps")}
      >
        <Button asChild size="sm" variant="outline">
          <Link href={QUICKSTART_HREF}>{t("docs")}</Link>
        </Button>
      </SettingsHeader>

      <SettingsStack>
        <ApiKeysSection
          apiBase={apiBase}
          emptyFigure={
            <HairlineFigure className="mx-auto h-24 w-36" figure="Terminal" />
          }
          isTeam={overview.isTeam}
          openCreate={openCreate}
          state={keys}
          workspaceName={overview.workspaceName}
        />

        <OAuthAppsSection base={base} overview={overview} />

        {slackLinks && (
          <SlackLinksSection
            state={slackLinks}
            workspaceName={overview.workspaceName}
          />
        )}
      </SettingsStack>
    </ConfirmIdentityProvider>
  );
}
