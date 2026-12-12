"use client";

import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import type { Meter } from "@/app/(app)/settings/usage/_lib/meters";
import { AppSidebar } from "./app-sidebar";
import { AppTopBar } from "./app-topbar";
import type { ShellData } from "./shell-data";
import { useDarkDefault } from "./use-dark-default";

const COLLAPSED_KEY = "qrdx:sidebar-collapsed";

/** Below this width the side column is the icon rail whatever was chosen (styles/clean-app.css). */
const RAIL_QUERY = "(max-width: 1179px)";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Whether the window is narrow enough that the side column is a rail. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(RAIL_QUERY);
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return narrow;
}

/**
 * The app's frame, in the clean look (styles/clean-app.css): the side column
 * (full height: the logo and the workspace switcher on top, the areas'
 * links, the notices, Collapse) beside the page column (a 56px top bar,
 * then the page). The column is 248px, a 64px rail of icons below 1180px
 * or when collapsed (remembered in this browser); below 768px it opens as
 * a drawer from the top bar instead. The root carries .qx-clean and
 * .qx-app, so every page in it and what they portal share the tokens.
 */
export function AppFrame({
  shell,
  limitWarnings = null,
  docsSearch,
  notice = null,
  children,
}: {
  shell: ShellData | null;
  /** Limits at 90% or more, streamed from the server */
  limitWarnings?: Promise<Meter[]> | null;
  /** The command menu searches the docs (a docs site serves them). */
  docsSearch: boolean;
  /** Above every page: a failed payment's banner (past-due-banner.tsx) */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const [collapsed, setCollapsedState] = useState(false);
  useEffect(() => setCollapsedState(readCollapsed()), []);
  const setCollapsed = useCallback((next: boolean) => {
    setCollapsedState(next);
    try {
      window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      // Blocked storage: it stays as chosen until the page reloads.
    }
  }, []);
  const narrow = useNarrow();
  const rail = collapsed || narrow;
  useDarkDefault();

  return (
    // From 768px the frame is exactly the screen: the side column and the top
    // bar stay put and only the page scrolls, inside <main>. Phones scroll the
    // window (the column is a drawer there). --app-sidebar-width (set by the
    // stylesheet for each shape) is what the column takes, so fixed layers
    // over the page (the lists' selection bar) centre on the page beside it.
    <div
      className={cn(cleanFonts, "qx-clean qx-app qa-calm qa-frame")}
      data-rail={collapsed ? "on" : "off"}
    >
      <aside
        className={cn("qa-side", rail && "qa-rail")}
        data-state={rail ? "collapsed" : "expanded"}
      >
        <AppSidebar
          collapsed={rail}
          limitWarnings={limitWarnings}
          // The rail below 1180px isn't a choice: no toggle to expand into.
          onCollapsedChange={setCollapsed}
          shell={shell}
        />
      </aside>
      <div className="qa-main">
        <AppTopBar
          docsSearch={docsSearch}
          limitWarnings={limitWarnings}
          shell={shell}
        />
        {/* Room at the bottom, so the last row and the pager scroll clear of
            what floats over the page: a list's selection bar while it's open
            (dashboard/_components/selection-bar.tsx) and the "Get set up"
            launcher while it's on screen (setup-guide.tsx sets
            --setup-guide-clearance, which already counts a bar under it).
            Focusable from script only (tabIndex -1, no ring): where focus
            lands when the control holding it goes away (focus-page.ts). */}
        <main
          className={cn(
            "qa-page px-4 pt-6 pb-[max(1.25rem,var(--setup-guide-clearance,0px))] md:overflow-y-auto md:overscroll-contain md:px-8 md:pt-10 md:pb-[max(2rem,var(--setup-guide-clearance,0px))]",
            "has-[[data-selection-bar=open]]:pb-[max(calc(env(safe-area-inset-bottom)+5.5rem),var(--setup-guide-clearance,0px))] md:has-[[data-selection-bar=open]]:pb-[max(calc(env(safe-area-inset-bottom)+6.5rem),var(--setup-guide-clearance,0px))]",
          )}
          data-app-scroll=""
          tabIndex={-1}
        >
          <div className="qa-in">
            {notice}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
