"use client";

import { Tick } from "@repo/design-system/components/icons";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { PageSection } from "@/components/app-shell/page-section";
import { DarkTheme } from "./dark-theme";
import { LightTheme } from "./light-theme";
import { SystemTheme } from "./system-theme";

const themes = [
  {
    id: "light",
    icon: LightTheme,
  },
  {
    id: "dark",
    icon: DarkTheme,
  },
  {
    id: "system",
    icon: SystemTheme,
  },
] as const;

export function AppearanceForm() {
  const t = useTranslations("app.settings.general.appearanceForm");
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // The theme is known only once mounted (next-themes): until then the
  // same cells, nothing chosen and the buttons off.
  return (
    <PageSection
      description={t("customizeHowTheInterfaceLooks")}
      id="appearance"
      title={t("appearance")}
    >
      {/* Three cells that share their borders (styles/clean-account-settings.css .qs-themes) */}
      <div className="qs-flush">
        <div className="qs-themes">
          {themes.map((themeOption) => {
            const Icon = themeOption.icon;
            const isSelected = mounted && theme === themeOption.id;
            return (
              <button
                aria-pressed={mounted ? isSelected : undefined}
                className="qs-theme"
                data-on={isSelected ? "" : undefined}
                disabled={!mounted}
                key={themeOption.id}
                onClick={() => setTheme(themeOption.id)}
                type="button"
              >
                {/* Theme preview: a drawing of the app, side column first,
                    so it mirrors right to left like the app */}
                <span className="qs-theme-pic">
                  <span className="block size-full rtl:-scale-x-100">
                    <Icon />
                  </span>
                  {isSelected && (
                    <span aria-hidden className="qs-theme-tick">
                      <Tick />
                    </span>
                  )}
                </span>
                <span className="qs-theme-name">
                  {t(`themes.${themeOption.id}.name`)}
                </span>
                <span className="qs-theme-desc hidden sm:block">
                  {t(`themes.${themeOption.id}.description`)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </PageSection>
  );
}
