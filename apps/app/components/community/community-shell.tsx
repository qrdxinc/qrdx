"use client";

import { useSearchParams, useSelectedLayoutSegments } from "next/navigation";
import {
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CommunitySearch } from "./community-search";
import styles from "./community-shell.module.css";
import { ViewSkeleton } from "./community-skeletons";
import { CommunityTabs } from "./community-tabs";
import {
  type CommunityTab,
  HEADINGS,
  type TabSpec,
  viewOf,
} from "./community-views";

// The frame every tabbed community view shares (the overview, "All" and the
// galleries), drawn by app/(app)/(home)/community/layout.tsx so it stays
// mounted while the views change under it: the header (its eyebrow, title,
// line, search and buttons), the tab row, then the view, then the licence
// line, each a row of the public pages' clean frame
// (styles/clean-community.css). The title and its line change in place, in
// a block that keeps one height whatever they say, so the search, the
// buttons and the tabs never move. The tab row stays under the site header
// as the page scrolls. Choosing a tab underlines it at once and shows that
// view's loading placeholder until the view arrives; the view then fades
// in. Other pages under /community (an item, a profile, "Made with QRdx",
// the new collection form) get none of it.

/** The site header's height when the frame can't read it (--header-height). */
const HEADER_PX = 64;

export function CommunityShell({
  tabs,
  actions,
  field,
  footer,
  children,
}: {
  /** The tab row: the same on every view */
  tabs: readonly TabSpec[];
  /** The header's buttons, after the search */
  actions: ReactNode;
  /** The header's ASCII field (./header-field-art.tsx), on its far side */
  field?: ReactNode;
  /** Under every view: the licence line */
  footer: ReactNode;
  children: ReactNode;
}) {
  const segments = useSelectedLayoutSegments();
  const routeKey = segments.join("/");
  const route = viewOf(segments);
  // A tab chosen on this route, shown until the route changes.
  const [chosen, setChosen] = useState<{
    tab: CommunityTab;
    from: string;
  } | null>(null);
  const pending = chosen?.from === routeKey ? chosen.tab : null;
  const view = pending ?? route;
  const main = useRef<HTMLElement>(null);
  const firstRoute = useRef(routeKey);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the route changes
  useEffect(() => {
    setChosen(null);
  }, [routeKey]);

  // From the first navigation on, views fade in as they arrive.
  useLayoutEffect(() => {
    if (routeKey !== firstRoute.current) {
      main.current?.classList.add(styles.navigated);
    }
  }, [routeKey]);

  if (!view) return children;

  const choose = (tab: CommunityTab) => {
    if (tab === view) return;
    // Scrolled past the header: bring the tabs back to where they sit
    // under it, so the new view starts in sight instead of the page jumping
    // to the top (the tab row itself stays pinned under the site header).
    const header = main.current?.querySelector("header");
    if (header && main.current) {
      const pinned =
        Number.parseFloat(
          getComputedStyle(main.current).getPropertyValue("--header-height"),
        ) || HEADER_PX;
      const bottom = header.getBoundingClientRect().bottom;
      if (bottom < pinned) {
        window.scrollTo({ top: window.scrollY + bottom - pinned });
      }
    }
    setChosen({ tab, from: routeKey });
  };

  const heading = HEADINGS[view];
  return (
    <main className="w-full" ref={main}>
      <header className="hc-row">
        <div className="hc-in relative">
          {field && (
            <div aria-hidden className="qx-cm-field">
              {field}
            </div>
          )}
          <div className="qx-cm-hero">
            {/* One height for every view's title and line, so nothing under
                it moves: the tallest heading's (the overview's title, or
                the page templates' line) at each width, measured from 320
                to 1440 px (the title's size steps down at 720 px,
                styles/clean-community.css); check them when HEADINGS
                change. */}
            <div
              className="flex min-h-[15.5rem] flex-col sm:min-h-[11.5rem] min-[721px]:min-h-[13.5rem] lg:min-h-[11.75rem]"
              data-community-heading
            >
              <p className="hc-eye">
                <i aria-hidden className="hc-sq" />
                Community
              </p>
              <h1>{heading.title}</h1>
              <p className="qx-cm-lede">{heading.lede}</p>
            </div>
          </div>
          <div className="qx-cm-bar">
            <Suspense fallback={<CommunitySearch />}>
              <HeaderSearch all={view === "all"} />
            </Suspense>
            {actions}
          </div>
        </div>
      </header>

      <CommunityTabs active={view} onSelect={choose} tabs={tabs} />

      <div hidden={pending !== null}>{children}</div>
      {pending && <ViewSkeleton view={pending} />}

      {footer}
    </main>
  );
}

/** The search box: on "All", it holds the search being shown. */
function HeaderSearch({ all }: { all: boolean }) {
  const query = useSearchParams().get("q");
  return <CommunitySearch defaultValue={all ? (query ?? "") : undefined} />;
}
