"use client";

import { useTranslations } from "next-intl";

interface DeleteThemeDescriptionProps {
  /** A workspace's shared theme ("team") or your own ("personal") */
  isTeamTheme: boolean;
  /** Also listed in the community, which deleting removes it from */
  isPublished: boolean;
}

/** The delete dialog's description: what deleting a saved theme changes and what it leaves alone. */
export function DeleteThemeDescription({
  isTeamTheme,
  isPublished,
}: DeleteThemeDescriptionProps) {
  const t = useTranslations("app.dashboard.themes.themeCard");
  return (
    <>
      {isTeamTheme ? t("deleteThemeTeam") : t("deleteThemePersonal")}
      {isPublished && ` ${t("itIsAlsoRemovedFrom")}`}
    </>
  );
}
