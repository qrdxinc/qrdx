// Which docs section a page belongs to, for the chat's suggested questions
// (components/chat/suggestions.ts) and the analytics `tab` property. Decided
// from the tabs' page URLs, not their titles, which copy edits change.

export type DocsSection =
  | "home"
  | "help"
  | "guides"
  | "developers"
  | "react"
  | "selfHosting";

/** A page each tab is known to hold (the meta.json of each root folder in content/docs). */
const MARKERS: readonly [DocsSection, string][] = [
  ["help", "/docs/help"],
  ["developers", "/docs/developers"],
  ["guides", "/docs/dynamic-qr-codes"],
];

/** The shape of a layout tab this needs (fumadocs-ui LayoutTab). */
export interface SectionTab {
  urls?: Set<string>;
}

/**
 * Pages inside a tab with questions of their own, by URL. The qrdx
 * library's pages (the Web and Mobile SDK groups) sit in the Developers tab
 * at their old URLs, outside /docs/developers; webhooks is the one other
 * Developers page out there. Self-hosting is a page in Guides.
 */
function narrow(section: DocsSection, page: string): DocsSection {
  if (section === "guides" && page === "/docs/self-hosting") {
    return "selfHosting";
  }
  if (section !== "developers") return section;
  const library =
    page === "/docs/developers/shadcn" ||
    !(page === "/docs/webhooks" || page.startsWith("/docs/developers"));
  return library ? "react" : section;
}

/**
 * The section holding `pathname` (a docs URL): its tab, by the pages the tab lists, or the part of that tab `narrow` picks; "home" for /docs itself and for anything no tab lists.
 */
export function docsSectionOf(
  pathname: string,
  tabs: readonly SectionTab[],
): DocsSection {
  const page = pathname.split(/[?#]/, 1)[0] ?? pathname;
  for (const tab of tabs) {
    if (!tab.urls) continue;
    if (!tab.urls.has(page)) continue;
    const { urls } = tab;
    const match = MARKERS.find(([, marker]) => urls.has(marker));
    if (match) return narrow(match[0], page);
  }
  return "home";
}
