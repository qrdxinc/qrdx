import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { use } from "react";
import {
  CODE_TABS,
  type CodeTab,
  codeTabHref,
} from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import { getAppTranslations } from "@/lib/i18n/app-locale";

/** Overview · Analytics · Settings. Each tab is its own URL. */
export function CodeTabsNav({
  slug,
  codeId,
  current,
}: {
  /** The workspace's slug */
  slug: string;
  codeId: string;
  current: CodeTab;
}) {
  const t = use(getAppTranslations("app.dashboard.codes.codeTabsNav"));
  return (
    <nav aria-label={t("codeSections")} className="border-b">
      <ul className="-mb-px flex gap-1">
        {CODE_TABS.map((tab) => {
          const active = tab === current;
          return (
            <li key={tab}>
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  // The open tab: ink on the one blue underline (the clean look).
                  "focus-visible:ring-ring/50 inline-flex h-11 items-center border-b-2 px-3 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
                  active
                    ? "border-primary text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
                href={codeTabHref(slug, codeId, tab)}
                scroll={false}
              >
                {t(`tabs.${tab}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
