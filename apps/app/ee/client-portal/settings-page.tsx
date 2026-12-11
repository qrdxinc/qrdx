import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { ExportSquare } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import {
  daysAgo,
  SAMPLE_WORKSPACE,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/loading-samples";
import {
  SettingsNotice,
  SettingsStack,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { listFolders } from "@/app/(app)/dashboard/codes/_lib/organize";
import {
  buildFolderTree,
  flattenFolderTree,
} from "@/app/(app)/dashboard/codes/_lib/organize-shared";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getTeam } from "@/app/(app)/dashboard/team/_lib/queries";
import { UpgradePlanButton } from "@/app/(app)/dashboard/webhooks/_components/upgrade-plan-button";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PageSection } from "@/components/app-shell/page-section";
import { CopyButton } from "@/components/copy-button";
import {
  clientTools,
  isClientPortalAvailable,
} from "@/ee/client-portal/access";
import {
  ClientBrandsUnavailableError,
  findPortalBrand,
} from "@/ee/client-portal/brands";
import {
  listPortalClients,
  type PortalClientView,
  PortalUnavailableError,
  portalUrlFor,
} from "@/ee/client-portal/manage";
import { portalPath } from "@/ee/client-portal/paths";
import { PortalBrandingForm } from "@/ee/client-portal/portal-branding-form";
import { PortalClientsManager } from "@/ee/client-portal/portal-clients-manager";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { baseUrl } from "@/lib/metadata";
import { can, forbiddenMessage } from "@/lib/permissions";
import { getOwnerPlanForOrganization, getPlanLimits } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return { title: t("clientPortal"), robots: { index: false, follow: false } };
}

const DOCS_HREF = "/docs/client-portal";

/**
 * Settings → Client portal (agency tools, Business): the portal's address
 * and branding, and the clients invited to it with their folders. On a
 * server without the licence key the page is not found, unless the workspace
 * still has clients stored from when it had one: it then lists them so they
 * can be removed, and nothing else.
 */
export default async function ClientPortalSettingsPage() {
  const t = await getAppTranslations("app.dashboard.settings.clients.page");
  const scope = await requireDashboardScope();
  const [team, plan] = await Promise.all([
    getTeam(scope.organizationId),
    getOwnerPlanForOrganization(scope.organizationId),
  ]);
  if (!team) notFound();
  const licensed = isClientPortalAvailable();
  const allowed = clientTools(getPlanLimits(plan)).clientPortal;
  const canManage = can(scope.role, "members.manage");

  const header = (
    <SettingsHeader
      description={t("giveClientsAReadOnly")}
      title={t("clientPortal")}
    />
  );

  let clients: PortalClientView[] = [];
  let brand = null;
  let unavailable = false;
  if (canManage) {
    try {
      [clients, brand] = await Promise.all([
        listPortalClients(scope),
        findPortalBrand(scope.organizationId),
      ]);
    } catch (error) {
      if (
        error instanceof PortalUnavailableError ||
        error instanceof ClientBrandsUnavailableError
      ) {
        unavailable = true;
      } else {
        throw error;
      }
    }
  }

  if (unavailable) {
    return (
      <>
        {header}
        <SettingsStack>
          <SettingsNotice>{t("theClientPortalIsntAvailable")}</SettingsNotice>
        </SettingsStack>
      </>
    );
  }

  if (!licensed) {
    // Nothing stored (or nothing this person may manage): no page at all.
    if (clients.length === 0) notFound();
    const stored = flattenFolderTree(
      buildFolderTree(await listFolders(scope)),
    ).map((row) => ({ id: row.id, name: row.name, depth: row.depth }));
    return (
      <>
        {header}
        <SettingsStack>
          <SettingsNotice>{t("theClientPortalIsOff")}</SettingsNotice>
          <PageSection title={t("clients")}>
            <PortalClientsManager
              canEdit={false}
              canInvite={false}
              clients={clients}
              folders={stored}
            />
          </PageSection>
        </SettingsStack>
      </>
    );
  }

  if (!allowed && clients.length === 0) {
    return (
      <>
        {header}
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              {t("theClientPortalIsPart", { business: PLAN_NAMES.business })}
            </EmptyTitle>
            <EmptyDescription className="text-pretty">
              {t("inviteAClientByEmail")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {can(scope.role, "billing.manage") ? (
              <UpgradePlanButton plan="business" />
            ) : (
              <p className="text-muted-foreground text-sm">
                {t("askAWorkspaceOwnerOr")}
              </p>
            )}
            <Link
              className="text-muted-foreground text-xs underline"
              href={DOCS_HREF}
            >
              {t("howTheClientPortalWorks")}
            </Link>
          </EmptyContent>
        </Empty>
      </>
    );
  }

  if (!canManage) {
    return (
      <>
        {header}
        <SettingsStack>
          <SettingsNotice tone="info">
            {forbiddenMessage(scope.role, "members.manage")}
          </SettingsNotice>
        </SettingsStack>
      </>
    );
  }

  const [portalUrl, folderRows] = await Promise.all([
    portalUrlFor(scope),
    listFolders(scope),
  ]);
  const folders = flattenFolderTree(buildFolderTree(folderRows)).map((row) => ({
    id: row.id,
    name: row.name,
    depth: row.depth,
  }));
  const canEditBrand = can(scope.role, "workspace.update");

  return (
    <>
      {header}
      <SettingsStack>
        {!allowed && (
          <SettingsNotice
            action={
              can(scope.role, "billing.manage") && (
                <UpgradePlanButton plan="business" size="sm" />
              )
            }
          >
            {t("thisWorkspacesPlanNoLonger", { business: PLAN_NAMES.business })}
          </SettingsNotice>
        )}

        <PageSection
          className="qs-row"
          description={t("clientsSignInHereWith")}
          title={t("portalAddress")}
        >
          <div className="flex items-center gap-1">
            <code className="qs-mono bg-muted/50 min-w-0 flex-1 truncate border px-3 py-2">
              {portalUrl}
            </code>
            <CopyButton
              className="size-9 shrink-0 [&>svg]:size-4"
              successMessage={{ title: t("portalLinkCopied") }}
              textToCopy={portalUrl}
            />
            <Button asChild size="icon" variant="ghost">
              <a
                aria-label={t("openThePortal")}
                href={portalUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                <ExportSquare />
              </a>
            </Button>
          </div>
        </PageSection>

        <PageSection
          className="qs-row"
          description={`${t("thePortalShowsThisName")}${
            canEditBrand
              ? ""
              : ` ${forbiddenMessage(scope.role, "workspace.update")}`
          }`}
          title={t("branding")}
        >
          <PortalBrandingForm
            brand={brand}
            canEdit={canEditBrand && allowed}
            fallback={{ name: team.name, logo: team.logo }}
          />
        </PageSection>

        <PageSection
          description={t("clientsArentMembersOfThe")}
          title={t("clients")}
        >
          <PortalClientsManager
            canInvite={allowed}
            clients={clients}
            folders={folders}
          />
        </PageSection>
      </SettingsStack>
    </>
  );
}

// What the page's loading.tsx draws as bars while it loads (never shown,
// only measured): the page's own parts as an owner on Business sees them,
// with sample data shaped like a workspace in use.
const SAMPLE_FOLDERS = [
  { id: "sample-folder-menus", name: "Menus", depth: 0 },
  { id: "sample-folder-events", name: "Events", depth: 0 },
  { id: "sample-folder-tables", name: "Table cards", depth: 1 },
];

/**
 * The client portal settings from sample data: the portal's address, its
 * branding and two clients with their folders, for
 * app/(app)/dashboard/[workspace]/settings/clients/loading.tsx. The plan
 * wall and notices aren't drawn.
 */
export function ClientPortalSettingsSample() {
  const t = use(getAppTranslations("app.dashboard.settings.clients.page"));
  const portalUrl = new URL(
    portalPath(SAMPLE_WORKSPACE.slug),
    baseUrl.origin,
  ).toString();
  return (
    <>
      <SettingsHeader
        description={t("giveClientsAReadOnly")}
        title={t("clientPortal")}
      />
      <SettingsStack>
        <PageSection
          className="qs-row"
          description={t("clientsSignInHereWith")}
          title={t("portalAddress")}
        >
          <div className="flex items-center gap-1">
            <code className="qs-mono bg-muted/50 min-w-0 flex-1 truncate border px-3 py-2">
              {portalUrl}
            </code>
            <CopyButton
              className="size-9 shrink-0 [&>svg]:size-4"
              successMessage={{ title: t("portalLinkCopied") }}
              textToCopy={portalUrl}
            />
            <Button aria-label={t("openThePortal")} size="icon" variant="ghost">
              <ExportSquare />
            </Button>
          </div>
        </PageSection>

        <PageSection
          className="qs-row"
          description={t("thePortalShowsThisName")}
          title={t("branding")}
        >
          <PortalBrandingForm
            brand={null}
            canEdit
            fallback={{ name: SAMPLE_WORKSPACE.name, logo: null }}
          />
        </PageSection>

        <PageSection
          description={t("clientsArentMembersOfThe")}
          title={t("clients")}
        >
          <PortalClientsManager
            canInvite
            clients={[
              {
                id: "sample-client-1",
                email: "marta@harborevents.example",
                name: "Marta Lindqvist",
                folderIds: ["sample-folder-events"],
                invitedAt: daysAgo(30).toISOString(),
                acceptedAt: daysAgo(29).toISOString(),
                lastSeenAt: daysAgo(2).toISOString(),
              },
              {
                id: "sample-client-2",
                email: "owen@baysidecatering.example",
                name: "Owen Mbeki",
                folderIds: ["sample-folder-menus", "sample-folder-tables"],
                invitedAt: daysAgo(6).toISOString(),
                acceptedAt: null,
                lastSeenAt: null,
              },
            ]}
            folders={SAMPLE_FOLDERS}
          />
        </PageSection>
      </SettingsStack>
    </>
  );
}
