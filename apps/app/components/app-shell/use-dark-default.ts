"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

/** next-themes' key (packages/design-system/providers/theme.tsx). */
const THEME_KEY = "theme";

/**
 * Dark is the signed-in app's default (owner, 4 Dec 2026): the provider
 * starts dark on the app's own addresses (app/providers.tsx). A visit that
 * started elsewhere and came in by a link keeps the theme it started with,
 * so this turns it dark once, for someone who never picked one. A choice
 * made in Preferences (Light, Dark or System) is stored and always wins.
 */
export function useDarkDefault() {
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme === "dark") return;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(THEME_KEY);
    } catch {
      return;
    }
    if (stored === null) setTheme("dark");
  }, [theme, setTheme]);
}
