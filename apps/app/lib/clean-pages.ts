import { localeFromSegment } from "@repo/i18n/config";

/**
 * The public pages this app serves in the clean look (packages/design-system/
 * styles/clean.css): every page under the marketing layouts, app/[lang]/(home)
 * and app/(app)/(home) (components/sections/marketing-shell.tsx), by its first
 * segment. They are light only, like the marketing site they sit beside: the
 * theme provider forces light on them (app/providers.tsx), so a visitor whose
 * system is dark doesn't see qrdx.dev's home page light and /ai dark.
 * tests/lib/clean-pages.test.ts checks every folder of both layouts is here.
 */
export const CLEAN_PATHS = [
  "/affiliates",
  "/ai",
  "/community",
  "/legal",
  "/mcp",
  "/report-abuse",
  "/scan",
  "/success",
] as const;

/**
 * The pages on the way into an account, in the same clean look and light
 * only too (components/clean/account-frame.tsx): sign-in and its second
 * step, "Confirm it's you", signing out, an app asking for access, team
 * invitations, join links and linking a Slack account. They sit outside the
 * marketing layouts, under app/(app).
 */
export const ACCOUNT_PATHS = [
  "/integrations/slack/link",
  "/invite",
  "/join",
  "/oauth",
  "/session-check",
  "/sign-in",
  "/sign-out",
] as const;

/**
 * The signed-in app: the dashboard, settings, the playground's editor and
 * the admin (/admin), and QR Sekai (/sekai, its embed too) in the
 * playground's shell.
 * Both themes, dark the default (owner, 4 Dec 2026): the theme provider
 * starts dark here unless the person picked a theme (app/providers.tsx).
 */
export const APP_PATHS = [
  "/dashboard",
  "/settings",
  "/playground",
  "/sekai",
  "/admin",
] as const;

/** "/es/scan" → "/scan": any language prefix. */
function withoutLanguage(pathname: string): string {
  const match = /^\/([^/]+)(\/.*)?$/.exec(pathname);
  return match && localeFromSegment(match[1]) ? (match[2] ?? "/") : pathname;
}

/** Whether the page at `pathname` is one of the clean public pages. */
export function isCleanPath(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = withoutLanguage(pathname);
  return [...CLEAN_PATHS, ...ACCOUNT_PATHS].some(
    (clean) => path === clean || path.startsWith(`${clean}/`),
  );
}

/**
 * Whether the theme starts dark at `pathname` for someone who never picked
 * one: the app's pages, and the pages on the way into an account (light
 * whatever the theme, so the default only decides the app after signing in).
 */
export function startsDark(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = withoutLanguage(pathname);
  return [...APP_PATHS, ...ACCOUNT_PATHS].some(
    (start) => path === start || path.startsWith(`${start}/`),
  );
}
