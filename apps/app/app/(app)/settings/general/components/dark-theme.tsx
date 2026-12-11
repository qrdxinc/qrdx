import { useTranslations } from "next-intl";
import { AppSketch, DARK_SKETCH } from "./app-sketch";

/** Preferences' Dark choice: the app drawn in the dark theme. */
export const DarkTheme = () => {
  const t = useTranslations("app.settings.general.darkTheme");
  return <AppSketch label={t("darkTheme")} palette={DARK_SKETCH} />;
};
