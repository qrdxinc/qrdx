import { ArrowRight2 } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { StatusMark } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { OAuthAppLogo } from "@/components/oauth/oauth-app-logo";
import { scopeCopy } from "@/components/oauth/scope-copy";
import { formatCount } from "@/lib/format-count";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import type { Translator } from "@/lib/i18n/translator";
import type { OAuthAppView } from "@/lib/oauth-apps/service";

function usersLabel(
  count: number,
  t: Translator<"app.settings.developers.oauthAppList">,
  locale: string,
): string {
  return count === 1
    ? t("n1User")
    : t("valueUsers", { value: formatCount(count, locale) });
}

export function OAuthAppList({
  apps,
  base,
}: {
  apps: OAuthAppView[];
  /** The workspace's API keys & apps page */
  base: string;
}) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.settings.developers.oauthAppList"));
  const scopeText = scopeCopy(use(getAppTranslations("app.oauthScopes")));
  return (
    <ul className="qs-list">
      {apps.map((app) => (
        <li key={app.id}>
          <Link
            className="hover:bg-muted/40 focus-visible:bg-muted/40 flex items-center gap-4 px-2 py-4 transition-colors outline-none"
            href={`${base}/${encodeURIComponent(app.id)}`}
          >
            <OAuthAppLogo logoUrl={app.logoUrl} name={app.name} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-medium">{app.name}</p>
                {app.verified && (
                  <StatusMark tone="ok">{t("verified")}</StatusMark>
                )}
                {!app.active && (
                  <StatusMark tone="off">{t("paused")}</StatusMark>
                )}
              </div>
              <p className="qs-mono text-muted-foreground truncate">
                {app.clientId}
              </p>
              <p className="text-muted-foreground truncate text-xs">
                {app.scopes.map((scope) => scopeText.label(scope)).join(", ")}
                {" · "}
                {usersLabel(app.userCount, t, locale)}
              </p>
            </div>
            <ArrowRight2
              aria-hidden
              className="text-muted-foreground size-4 shrink-0 rtl:-scale-x-100"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
