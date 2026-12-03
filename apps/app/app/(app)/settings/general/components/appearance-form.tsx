"use client";

import { Tick } from "@repo/design-system/components/icons";
import { Label } from "@repo/design-system/components/ui/label";
import { cn } from "@repo/design-system/lib/utils";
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

  // Avoid hydration mismatch by not rendering until mounted
  if (!mounted) {
    return (
      <PageSection
        description={t("customizeHowTheInterfaceLooks")}
        id="appearance"
        title={t("appearance")}
      >
        <div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {themes.map((themeOption) => (
              <div
                key={themeOption.id}
                className="relative flex flex-col gap-2 rounded-lg p-2 sm:gap-3 sm:p-4"
              >
                <div className="aspect-video overflow-hidden rounded-md border border-border bg-muted">
                  <div className="h-full w-full animate-pulse bg-muted" />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="font-medium">
                    {t(`themes.${themeOption.id}.name`)}
                  </Label>
                </div>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  {t(`themes.${themeOption.id}.description`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </PageSection>
    );
  }

  return (
    <PageSection
      description={t("customizeHowTheInterfaceLooks")}
      id="appearance"
      title={t("appearance")}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {themes.map((themeOption) => {
            const Icon = themeOption.icon;
            const isSelected = theme === themeOption.id;

            // A choice tile: no box at rest, a soft fill on hover, a fill
            // and a ring once chosen.
            return (
              <button
                type="button"
                key={themeOption.id}
                onClick={() => setTheme(themeOption.id)}
                className={cn(
                  "relative flex flex-col gap-2 rounded-lg p-2 transition-colors sm:gap-3 sm:p-4 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  isSelected && "bg-muted ring-2 ring-primary",
                )}
              >
                {/* Selected indicator, above the drawing (which is transformed
                    right to left) */}
                {isSelected && (
                  <div className="absolute inset-e-1.5 top-1.5 z-10 flex h-5 w-5 sm:inset-e-3 sm:top-3 items-center justify-center rounded-full bg-primary">
                    <Tick className="h-3 w-3 text-primary-foreground" />
                  </div>
                )}

                {/* Theme preview: a drawing of the app, sidebar first, so it
                    mirrors right to left like the app */}
                <div className="aspect-video border border-border bg-muted rtl:-scale-x-100">
                  <Icon />
                </div>

                {/* Theme info */}
                <div className="flex flex-col items-start gap-1 text-start">
                  <Label
                    className={cn(
                      "cursor-pointer font-medium",
                      isSelected && "text-primary",
                    )}
                  >
                    {t(`themes.${themeOption.id}.name`)}
                  </Label>
                  <p className="hidden text-xs text-muted-foreground sm:block">
                    {t(`themes.${themeOption.id}.description`)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </PageSection>
  );
}
