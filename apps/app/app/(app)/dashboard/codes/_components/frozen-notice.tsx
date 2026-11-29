import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { FREEZE_EFFECTIVE_AT } from "@/lib/freeze/rule";
import type { FreezeStatus } from "@/lib/freeze/server";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { formatDate } from "./format";

/** The help page behind "How it works" (apps/docs). */
const HOW_IT_WORKS_HREF = "/docs/help/account-and-billing/never-hostage";

/**
 * Above the codes list and on Plan & usage when codes are frozen over a
 * Free limit (lib/freeze): how many, why in two sentences, a link to the
 * rest, and the two ways out (upgrade, or choose which codes to keep), both
 * in the workspace on screen. A plain block on the page, not a box
 * (SURFACES.md). Nothing when none are frozen.
 */
export async function FrozenNotice({
  freeze,
  chooseHref,
  upgradeHref,
}: {
  freeze: FreezeStatus;
  /** "Choose which codes to keep" (/dashboard/<workspace>/codes/keep) */
  chooseHref: string;
  /** Plan & usage of the same workspace (/dashboard/<workspace>/settings/usage) */
  upgradeHref: string;
}) {
  if (freeze.frozen === 0 || freeze.limit === null) return null;
  const t = await getAppTranslations("app.dashboard.codes.frozenNotice");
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
              date: formatDate(FREEZE_EFFECTIVE_AT),
            })}{" "}
          </>
        )}
        <Link
          className="text-foreground underline underline-offset-4"
          href={HOW_IT_WORKS_HREF}
        >
          {t("howItWorks")}
        </Link>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm">
          <Link href={chooseHref}>{t("choose")}</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href={upgradeHref}>{t("upgrade")}</Link>
        </Button>
      </div>
    </section>
  );
}
