import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight, Book1, Home2 } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { NotFoundCode } from "@/components/not-found-code";
import { ScreenFrame } from "@/components/screen-frame";
import { TrackOnMount } from "@/lib/analytics/react";
import { playgroundHref, withHandoffRef } from "@/lib/playground-links";

/** The 404 screen: app/(app)/not-found.tsx, app/[lang]/not-found.tsx and app/global-not-found.tsx. */
export async function NotFoundScreen() {
  const t = await getTranslations("contentPages.notFound");
  return (
    <ScreenFrame index={404} label={t("label")} scatter>
      <TrackOnMount event="404_viewed" props={{ area: "site" }} />
      <div className="flex flex-col items-center gap-8 text-center">
        <NotFoundCode hint={t("scanHint")} />
        <div className="flex max-w-md flex-col items-center gap-4">
          <h1 className="text-balance text-3xl font-semibold tracking-tighter md:text-4xl">
            {t("title")}
          </h1>
          <p className="text-pretty text-muted-foreground">{t("lede")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild>
            <Link href="/">
              <Home2 className="size-4" />
              {t("home")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={withHandoffRef(playgroundHref(), "not-found")}>
              {t("playground")}
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/docs">
              <Book1 className="size-4" />
              {t("docs")}
            </Link>
          </Button>
        </div>
      </div>
    </ScreenFrame>
  );
}
