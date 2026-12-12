// "Open in QRdx": a link into the QRdx playground in the format the site
// reads (apps/app/lib/playground-links.ts, which this extension can't import).
// apps/app/tests/plugins/playground-links.test.ts checks this file against
// that reader, and apps/app/tests/affiliates/handoff-tags.test.ts checks that
// every tag below is registered in the app's PLUGIN_REFS.
//
// Only a web address goes in the link, after the `#`, which browsers never
// send to a server. Selected text and anything else that isn't a web address
// stay in the browser.

export const PLAYGROUND_URL = "https://qrdx.dev/playground";
/** The longest address the playground takes from a link. */
const MAX_LINK_URL_LENGTH = 2048;

/**
 * Names the browser as the source in the playground's hand-off analytics. The
 * same build runs in every browser: Chrome and any Chromium browser not
 * listed here (Vivaldi, Arc) are `chrome-extension`.
 */
export const BROWSER_REFS = [
  "chrome-extension",
  "edge-extension",
  "brave-extension",
  "opera-extension",
  "firefox-extension",
  "safari-extension",
] as const;

export type BrowserRef = (typeof BROWSER_REFS)[number];

/** What the browser says about itself (navigator and the page's address). */
export interface BrowserSignals {
  userAgent: string;
  /** `navigator.userAgentData.brands` (Chromium only). */
  brands?: readonly { brand: string }[];
  /** `navigator.brave` is there: Brave sends Chrome's user agent. */
  brave?: boolean;
  /** The extension page's `location.protocol`, e.g. "moz-extension:". */
  protocol?: string;
}

/** The `ref` tag for the browser the extension runs in. */
export function browserRef({
  userAgent,
  brands = [],
  brave = false,
  protocol = "",
}: BrowserSignals): BrowserRef {
  if (protocol === "moz-extension:") return "firefox-extension";
  if (protocol === "safari-web-extension:") return "safari-extension";
  const names = brands.map((entry) => entry.brand);
  if (brave || names.includes("Brave")) return "brave-extension";
  if (names.includes("Microsoft Edge") || /\bEdg\//.test(userAgent)) {
    return "edge-extension";
  }
  if (names.includes("Opera") || /\bOPR\//.test(userAgent)) {
    return "opera-extension";
  }
  if (/\bFirefox\//.test(userAgent)) return "firefox-extension";
  const safari =
    /\bVersion\/\d/.test(userAgent) &&
    /\bSafari\//.test(userAgent) &&
    !/\b(Chrome|Chromium|CriOS|FxiOS|EdgiOS)\//.test(userAgent);
  return safari ? "safari-extension" : "chrome-extension";
}

/** An http(s) address without a user name or password, normalized, or null. */
export function webAddress(text: string): string | null {
  const value = text.trim();
  if (!value || value.length > MAX_LINK_URL_LENGTH) return null;
  let url: URL;
  try {
    // The same check as the other plugins' copies (Figma, Canva, Raycast).
    url = new URL(value);
  } catch {
    return null;
  }
  const ok =
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.hostname !== "" &&
    url.username === "" &&
    url.password === "" &&
    url.href.length <= MAX_LINK_URL_LENGTH;
  return ok ? url.href : null;
}

/** The playground, opened with `value` when it is a web address. */
export function playgroundLink(value: string, ref: BrowserRef): string {
  const query = new URLSearchParams({ ref });
  const url = webAddress(value);
  const fragment = url ? `#${new URLSearchParams({ url })}` : "";
  return `${PLAYGROUND_URL}?${query}${fragment}`;
}
