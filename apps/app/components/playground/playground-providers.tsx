"use client";

import { SkeletonProvider } from "@/components/clean/skeleton";
import { KeyboardShortcutsTrigger } from "@/components/keyboard-shortcuts-trigger";
import { KeyboardShortcutProvider } from "@/lib/hooks/use-keyboard-shortcuts";
import { UserSettingsProvider } from "@/lib/hooks/user-settings-provider";

export const Providers = ({ children }: { children: React.ReactNode }) => {
  // Skeletons in the clean look (the editor's loading view, its panels'),
  // as the app shell sets them up for the dashboard.
  return (
    <SkeletonProvider>
      <UserSettingsProvider>
        <KeyboardShortcutProvider>
          <KeyboardShortcutsTrigger>{children}</KeyboardShortcutsTrigger>
        </KeyboardShortcutProvider>
      </UserSettingsProvider>
    </SkeletonProvider>
  );
};
