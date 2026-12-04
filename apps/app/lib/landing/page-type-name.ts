import "server-only";

import type { Locale } from "@repo/i18n/config";
import { getTranslations } from "next-intl/server";
import { localizeContent } from "@/lib/i18n/content-server";
import { getTemplate } from "@/lib/landing/templates";

/**
 * A hosted page type's name ("Menu") in `locale`, for what the dashboard
 * shows: the page editor's chip, the code page's hosted-page line, the
 * change-type dialog. The names are the templates' (lib/landing/templates),
 * translated through the content memory (pageTypes in
 * lib/i18n/content-sources.ts); English where it has none. Analytics keep
 * the English label.
 */
export async function pageTypeName(
  type: string | null | undefined,
  locale: Locale,
): Promise<string> {
  const label = getTemplate(type ?? "")?.label;
  if (label) return localizeContent(label, locale);
  const t = await getTranslations({
    locale,
    namespace: "app.dashboard.pages.pageEditor",
  });
  return t("pageTypeFallback");
}
