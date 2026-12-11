import type { ReactNode } from "react";

/**
 * Every workspace settings page (and its loading state) inside the .qs-set
 * scope of styles/clean-settings.css: the settings' own parts in the clean
 * look, under the app's frame.
 */
export default function WorkspaceSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="qs-set">{children}</div>;
}
