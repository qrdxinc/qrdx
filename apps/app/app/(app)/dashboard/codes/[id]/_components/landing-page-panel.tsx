import { database as db, landingPage, qrCode } from "@repo/database";
import { Button } from "@repo/design-system/components/ui/button";
import { and, eq } from "drizzle-orm";
import { ExportSquare as ExternalLink, Edit2 as Pencil } from "iconsax-reactjs";
import Link from "next/link";
import {
  requireDashboardScope,
  scopeWhere,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { PageSection } from "@/components/app-shell/page-section";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { pageTypeName } from "@/lib/landing/page-type-name";
import { can } from "@/lib/permissions";
import { requestWorkspaceSlug } from "@/lib/scope";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { workspaceLink } from "@/lib/workspace-paths";

/** For codes that open a hosted page (kind 'page'): what it shows + edit link. */
export async function LandingPagePanel({ codeId }: { codeId: string }) {
  const t = await getAppTranslations("app.dashboard.codes.landingPagePanel");
  const [scope, slug] = await Promise.all([
    requireDashboardScope(),
    requestWorkspaceSlug(),
  ]);
  const [row] = await db
    .select({
      slug: qrCode.slug,
      kind: qrCode.kind,
      pageId: landingPage.id,
      title: landingPage.title,
      type: landingPage.type,
    })
    .from(qrCode)
    .leftJoin(landingPage, eq(landingPage.id, qrCode.pageId))
    .where(and(eq(qrCode.id, codeId), scopeWhere(scope)))
    .limit(1);
  if (row?.kind !== "page") return null;

  if (!row.pageId) {
    return (
      <PageSection
        description={t("thePageThisCodeOpened")}
        title={t("hostedPage")}
      />
    );
  }

  const label = await pageTypeName(row.type, await getAppLocale());
  return (
    <PageSection
      action={
        <div className="flex shrink-0 gap-2">
          <Button asChild size="sm" variant="outline">
            <a
              href={`${SHORT_LINK_BASE}/p/${encodeURIComponent(row.slug)}`}
              rel="noopener"
              target="_blank"
            >
              <ExternalLink />
              {t("view")}
            </a>
          </Button>
          {/* Outlined: the page head's Edit link is the screen's one filled button. */}
          <Button asChild size="sm" variant="outline">
            <Link
              href={workspaceLink(
                slug,
                `/pages/${encodeURIComponent(row.pageId)}`,
              )}
            >
              <Pencil />
              {can(scope.role, "content.write") ? t("editPage") : t("openPage")}
            </Link>
          </Button>
        </div>
      }
      description={
        <>
          {row.title
            ? t("scansOpenTitle", { title: row.title, label })
            : t("scansOpenYourPage", { label })}{" "}
          {can(scope.role, "content.write")
            ? t("editItAnytimeThePrinted")
            : t("thePrintedCodeAlwaysOpens")}
        </>
      }
      title={t("hostedPage")}
    />
  );
}
