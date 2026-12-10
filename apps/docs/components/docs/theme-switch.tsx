"use client";

import { cn } from "@repo/design-system/lib/utils";
import { Moon, Sun1 } from "iconsax-reactjs";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Light or dark: two square cells that share a hairline, the open theme
 * filled. fumadocs' switch (the layout's `slots.themeSwitch`) as a
 * segmented control in the clean look, with the same labels and the same
 * one-click toggle; it follows the system theme until a reader picks one.
 * The colours change at once: no view transition.
 */
export function DocsThemeSwitch({ className }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const value = mounted ? resolvedTheme : null;
  return (
    <button
      aria-label="Toggle Theme"
      className={cn("dx-theme", className)}
      data-theme-toggle=""
      onClick={() => setTheme(value === "light" ? "dark" : "light")}
      type="button"
    >
      <span data-on={value === "light" || undefined}>
        <Sun1 aria-hidden />
      </span>
      <span data-on={value === "dark" || undefined}>
        <Moon aria-hidden />
      </span>
    </button>
  );
}
