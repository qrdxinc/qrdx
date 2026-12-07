import { debugLog, isAnalyticsRuntime } from "./config";
import type { AnalyticsEventName, AnalyticsPropsArg } from "./events";
import {
  capturePostHog,
  capturePostHogPageview,
  resetPostHog,
} from "./posthog";
import { isUntrackedAnalyticsPath, sanitizeProps } from "./privacy";
import { sendUmamiEvent, sendUmamiPageview } from "./umami";

function canTrackHere(): boolean {
  return (
    isAnalyticsRuntime() && !isUntrackedAnalyticsPath(window.location.pathname)
  );
}

/**
 * Records a product event. Properties are sanitized (see privacy.ts), then
 * sent to Umami (cookieless; skipped under Do Not Track / GPC) and to
 * PostHog (only with the visitor's analytics consent). Never throws.
 *
 * @example track("qr_downloaded", { format: "png", source: "playground" })
 */
export function track<E extends AnalyticsEventName>(
  event: E,
  ...[props]: AnalyticsPropsArg<E>
): void {
  try {
    if (!canTrackHere()) return;
    const clean = sanitizeProps(props);
    debugLog("track", event, clean);
    sendUmamiEvent(event, clean);
    capturePostHog(event, clean);
  } catch (error) {
    console.error("Analytics event failed:", event, error);
  }
}

// What trackOncePerPageview already sent on this page view: an App Router
// navigation to another path starts a new one (trackPageview, or the first
// call that sees the new path, whichever runs first).
let oncePath: string | null = null;
const sentOnce = new Set<string>();

function startPageviewIfNew(pathname: string) {
  if (pathname === oncePath) return;
  oncePath = pathname;
  sentOnce.clear();
}

/**
 * track(), at most once per page view for the same event and properties: an
 * offer that re-renders, or a dialog opened twice, counts once. Never throws.
 *
 * @example trackOncePerPageview("pro_preview_offer_shown", { source: "home_card" })
 */
export function trackOncePerPageview<E extends AnalyticsEventName>(
  event: E,
  ...[props]: AnalyticsPropsArg<E>
): void {
  try {
    if (typeof window === "undefined") return;
    startPageviewIfNew(window.location.pathname);
    const key = `${event} ${JSON.stringify(props ?? {})}`;
    if (sentOnce.has(key)) return;
    sentOnce.add(key);
    track(event, ...([props] as AnalyticsPropsArg<E>));
  } catch (error) {
    console.error("Analytics event failed:", event, error);
  }
}

/** One pageview, sent on every App Router navigation. */
export function trackPageview(): void {
  try {
    if (typeof window !== "undefined") {
      startPageviewIfNew(window.location.pathname);
    }
    if (!canTrackHere()) return;
    sendUmamiPageview();
    capturePostHogPageview();
  } catch (error) {
    console.error("Analytics pageview failed:", error);
  }
}

/** Forget the signed-in user (call after signing out). */
export function resetAnalytics(): void {
  try {
    resetPostHog();
  } catch (error) {
    console.error("Analytics reset failed:", error);
  }
}
