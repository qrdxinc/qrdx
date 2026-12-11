import { useTranslations } from "next-intl";
import { AppSketch, LIGHT_SKETCH } from "./app-sketch";

/** Preferences' Light choice: the app drawn in the light theme. */
export const LightTheme = () => {
  const t = useTranslations("app.settings.general.lightTheme");
  return <AppSketch label={t("lightTheme")} palette={LIGHT_SKETCH} />;
};
