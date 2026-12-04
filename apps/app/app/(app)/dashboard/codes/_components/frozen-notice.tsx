import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { FREEZE_EFFECTIVE_AT } from "@/lib/freeze/rule";
import type { FreezeStatus } from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { can, type WorkspaceRole } from "@/lib/permissions";
import { formatDate } from "./format";

/** The help page behind "How it works" (apps/docs). */
const HOW_IT_WORKS_HREF = "/docs/help/account-and-billing/never-hostage";

/**
 * Above the codes list and on Plan & usage when codes are frozen over a
 * Free limit (lib/freeze): how many, why in two sentences, a link to the
 * rest, and the two ways out (upgrade, or choose which codes to keep), both
 * in the workspace on screen. Each way out is offered only to a role that
 * can take it (lib/permissions.ts: billing.manage upgrades, content.write
 * chooses); the others read who can. A plain block on the page, not a box
 * (SURFACES.md). Nothing when none are frozen.
 */
export async function FrozenNotice({
  freeze,
  role,
  chooseHref,
  upgradeHref,
}: {
  freeze: FreezeStatus;
  /** The reader's role in the workspace (ActiveScope.role) */
  role: WorkspaceRole | null | undefined;
  /** "Choose which codes to keep" (/dashboard/<workspace>/codes/keep) */
  chooseHref: string;
  /** Plan & usage of the same workspace (/dashboard/<workspace>/settings/usage) */
  upgradeHref: string;
}) {
  const locale = await getAppLocale();
  if (freeze.frozen === 0 || freeze.limit === null) return null;
  const t = await getAppTranslations("app.dashboard.codes.frozenNotice");
  const canChoose = can(role, "content.write");
  const canUpgrade = can(role, "billing.manage");
  return (
    <section aria-labelledby="frozen-codes" className="space-y-3 text-sm">
      <h2 className="font-medium" id="frozen-codes">
        {t("title", { frozen: freeze.frozen })}
      </h2>
      <p className="text-muted-foreground max-w-2xl text-pretty">
        {t("body", { limit: freeze.limit })}{" "}
        {freeze.exempt && (
          <>
            {t("exempt", {
              active: freeze.active,
              counted: freeze.counted,
              always: freeze.active - freeze.counted,
              date: formatDate(FREEZE_EFFECTIVE_AT, locale),
            })}{" "}
          </>
        )}
        {!canUpgrade && <>{t("askUpgrade")} </>}
        {!canChoose && <>{t("askChoose")} </>}
        <Link
          className="text-foreground underline underline-offset-4"
          href={HOW_IT_WORKS_HREF}
        >
          {t("howItWorks")}
        </Link>
      </p>
      {(canChoose || canUpgrade) && (
        <div className="flex flex-wrap gap-2">
          {canChoose && (
            <Button asChild size="sm">
              <Link href={chooseHref}>{t("choose")}</Link>
            </Button>
          )}
          {canUpgrade && (
            <Button
              asChild
              size="sm"
              variant={canChoose ? "outline" : "default"}
            >
              <Link href={upgradeHref}>{t("upgrade")}</Link>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
