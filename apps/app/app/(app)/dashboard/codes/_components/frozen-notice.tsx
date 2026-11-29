import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import type { FreezeStatus } from "@/lib/freeze/server";
import { getAppTranslations } from "@/lib/i18n/app-locale";

/**
 * Above the codes list and on Plan & usage when codes are frozen over a
 * Free limit (lib/freeze): how many, why, and the two ways out (upgrade,
 * or choose which codes to keep), both in the workspace on screen.
 * Nothing when none are.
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
    <section
      aria-labelledby="frozen-codes"
      className="space-y-3 rounded-xl border p-4 text-sm"
    >
      <h2 className="font-medium" id="frozen-codes">
        {t("title", { frozen: freeze.frozen })}
      </h2>
      <p className="text-muted-foreground">
        {t("body", { counted: freeze.counted, limit: freeze.limit })}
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
