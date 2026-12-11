import { useTranslations } from "next-intl";
import { AppSketch, DARK_SKETCH } from "./app-sketch";

/** Preferences' System choice: light and dark across one drawing. */
export const SystemTheme = () => {
  const t = useTranslations("app.settings.general.systemTheme");
  return <AppSketch label={t("systemTheme")} palette={DARK_SKETCH} split />;
};
