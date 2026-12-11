import { Button } from "@repo/design-system/components/ui/button";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { use } from "react";
import { getAppTranslations } from "@/lib/i18n/app-locale";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.dashboard.notFound");
  return {
    title: t("workspaceNotFound"),
    robots: { index: false, follow: false },
  };
}

/**
 * A workspace URL that doesn't exist or that you can't open (both alike), in
 * the app's clean look (styles/clean-app.css), outside its frame.
 */
export default function WorkspaceNotFound() {
  const t = use(getAppTranslations("app.dashboard.notFound"));
  return (
    <main
      className={cn(
        cleanFonts,
        "qx-clean qx-app bg-background flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center",
      )}
    >
      <h1 className="font-display text-[30px] leading-9 font-medium tracking-[-0.6px]">
        {t("workspaceNotFound")}
      </h1>
      <p className="text-muted-foreground max-w-sm text-[14.5px] leading-[22px]">
        {t("itMayNotExistOr")}
      </p>
      <Button asChild>
        <Link href="/dashboard">{t("goToYourDashboard")}</Link>
      </Button>
    </main>
  );
}
