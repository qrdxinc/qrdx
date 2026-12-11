"use client";

import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@repo/design-system/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowLeft, HamburgerMenu } from "iconsax-reactjs";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  type ReactElement,
  type ReactNode,
  Suspense,
  use,
  useEffect,
  useState,
} from "react";
import { useDarkDefault } from "@/components/app-shell/use-dark-default";
import { UserProfileDropdown } from "@/components/user-profile-dropdown";
import type { MenuCount } from "../_lib/menu-counts";
import { type AdminNavLink, adminNavLinks } from "../_lib/nav";
import { adminPathOf, groupAdminNav } from "../_lib/nav-groups";

// /admin in the app's clean frame (styles/clean-app.css: .qx-clean .qx-app
// .qa-frame, both themes, dark the default; styles/clean-admin.css for the
// admin's own parts): the side column holds the admin menu, grouped by job
// (../_lib/nav-groups.ts), with what waits on each queue beside its entry;
// the top bar says where you are and holds the search box and the account
// menu; only the page scrolls. 248 px column, a rail of icons below 1180 px,
// a drawer behind the menu button below 768 px.

/** Below this width the side column is the icon rail (styles/clean-app.css). */
const RAIL_QUERY = "(max-width: 1179px)";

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

type Counts = Promise<Record<string, MenuCount>>;

/** What waits on an entry's page: a square and the number, the words for screen readers. */
function NavCount({ counts, path }: { counts: Counts; path: string }) {
  const entry = use(counts)[path];
  if (!entry) return null;
  return (
    <span className="qad-count" title={entry.label}>
      <span aria-hidden className="qad-sq" />
      <span aria-hidden className="qad-count-n">
        {entry.count.toLocaleString("en-US")}
      </span>
      <span className="sr-only">{entry.label}</span>
    </span>
  );
}

/** A thin bar under the entry just pressed, while its page loads. */
function NavPending() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden className="qad-pending" data-on={pending || undefined} />
  );
}

function isActive(pathname: string, item: AdminNavLink): boolean {
  // Another zone's page is never the page open here.
  if (!item.href.startsWith("/") || item.crossZone) return false;
  return item.href === "/admin"
    ? pathname === "/admin"
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** In the rail every row is a square with its label in a tooltip. */
function RailTip({
  label,
  rail,
  children,
}: {
  label: string;
  rail: boolean;
  children: ReactElement;
}) {
  if (!rail) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function AdminMenu({
  links,
  counts,
  rail,
  onNavigate,
}: {
  links: AdminNavLink[];
  counts: Counts;
  rail: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="qa-col">
      <div className="qa-brand">
        <RailTip label="QRdx" rail={rail}>
          <Link
            aria-label="QRdx, back to the app"
            className="qa-logo"
            href="/dashboard"
          >
            <QrdxLogo aria-hidden />
          </Link>
        </RailTip>
        <div className="qad-name">
          <b>Admin</b>
          <small>QRdx</small>
        </div>
      </div>
      <nav aria-label="Admin sections" className="qa-nav qad-nav">
        {groupAdminNav(links).map((group, index) => (
          <div key={group.label ?? index}>
            {group.label && <p className="qa-grp">{group.label}</p>}
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              const content = (
                <>
                  <item.icon aria-hidden />
                  <span>{item.label}</span>
                  <Suspense fallback={null}>
                    <NavCount counts={counts} path={adminPathOf(item)} />
                  </Suspense>
                </>
              );
              // Another zone's page: a full page load (next/link can't cross zones).
              return (
                <RailTip key={item.href} label={item.label} rail={rail}>
                  {item.crossZone ? (
                    <a className="qa-it" href={item.href} onClick={onNavigate}>
                      {content}
                    </a>
                  ) : (
                    <Link
                      aria-current={active ? "page" : undefined}
                      className="qa-it"
                      href={item.href}
                      onClick={onNavigate}
                    >
                      {content}
                      <NavPending />
                    </Link>
                  )}
                </RailTip>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="qa-coll">
        <RailTip label="Back to the app" rail={rail}>
          <Link className="qa-it" href="/dashboard" onClick={onNavigate}>
            <ArrowLeft aria-hidden />
            <span>Back to the app</span>
          </Link>
        </RailTip>
      </div>
    </div>
  );
}

/** Below 768 px the side column opens as a drawer from the menu button. */
function AdminDrawer({
  links,
  counts,
}: {
  links: AdminNavLink[];
  counts: Counts;
}) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  return (
    <Sheet
      onOpenChange={(open) => setOpenOn(open ? pathname : null)}
      open={openOn === pathname}
    >
      <SheetTrigger asChild>
        <Button
          aria-label="Open the admin menu"
          className="qa-ib md:hidden"
          size="icon"
          variant="ghost"
        >
          <HamburgerMenu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent className="qa-drawer w-72 gap-0 p-0" side="left">
        <SheetHeader className="sr-only">
          <SheetTitle>Admin menu</SheetTitle>
          <SheetDescription>Every admin section</SheetDescription>
        </SheetHeader>
        <AdminMenu
          counts={counts}
          links={links}
          onNavigate={() => setOpenOn(null)}
          rail={false}
        />
      </SheetContent>
    </Sheet>
  );
}

/** "Admin / Users": where you are. */
function Crumb({ links }: { links: AdminNavLink[] }) {
  const pathname = usePathname();
  const page =
    pathname === "/admin/search"
      ? { label: "Search", href: "/admin/search" }
      : pathname === "/admin/confirm"
        ? { label: "Confirm it's you", href: "/admin/confirm" }
        : links.find(
            (item) => item.href !== "/admin" && isActive(pathname, item),
          );
  return (
    <nav aria-label="Breadcrumb" className="qa-crumb">
      <ol>
        <li className={page ? "hidden shrink-0 sm:block" : "shrink-0"}>
          {page ? (
            <Link href="/admin">Admin</Link>
          ) : (
            <span className="qa-here">Admin</span>
          )}
        </li>
        {page && (
          <>
            <li aria-hidden className="qa-slash hidden sm:block">
              /
            </li>
            <li className="min-w-0">
              <Link
                aria-current={pathname === page.href ? "page" : undefined}
                className="qa-here block truncate"
                href={page.href}
              >
                {page.label}
              </Link>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}

export function AdminFrame({
  consoleEnabled,
  adminConsoleUrl,
  counts,
  search,
  children,
}: {
  /** The back-office console is proxied here (CONSOLE_ORIGIN). */
  consoleEnabled: boolean;
  /** The console at its own address (ADMIN_CONSOLE_URL). */
  adminConsoleUrl?: string;
  /** What waits on each queue, streamed after the frame (_lib/attention.ts). */
  counts: Counts;
  /** The search box (a client part reading the URL, in its own Suspense). */
  search: ReactNode;
  children: ReactNode;
}) {
  const links = adminNavLinks(consoleEnabled, adminConsoleUrl);
  const rail = useNarrow();
  useDarkDefault();

  return (
    <div className={cn(cleanFonts, "qx-clean qx-app qa-frame qad")}>
      <aside
        className={cn("qa-side", rail && "qa-rail")}
        data-state={rail ? "collapsed" : "expanded"}
      >
        <AdminMenu counts={counts} links={links} rail={rail} />
      </aside>
      <div className="qa-main">
        <header className="qa-top">
          <AdminDrawer counts={counts} links={links} />
          <Crumb links={links} />
          <div className="qa-acts">
            <div className="qad-search-top">{search}</div>
            <UserProfileDropdown signedIn />
          </div>
        </header>
        <main
          className="qa-page px-4 pt-6 pb-5 md:overflow-y-auto md:overscroll-contain md:px-8 md:pt-10 md:pb-8"
          data-app-scroll=""
          tabIndex={-1}
        >
          <div className="qa-in">
            <div className="qad-search-phone">{search}</div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
