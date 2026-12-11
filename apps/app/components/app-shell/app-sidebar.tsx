"use client";

import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowLeft,
  type Icon,
  SidebarLeft,
  SidebarRight,
} from "iconsax-reactjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  type ReactElement,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Meter } from "@/app/(app)/settings/usage/_lib/meters";
import { useAvailability } from "@/components/availability-provider";
import { useContentText } from "@/components/i18n/content-text";
import { OrgSwitcher } from "@/components/org-switcher";
import { useCan } from "@/components/workspace-provider";
import { formatCount } from "@/lib/format-count";
import { PLAN_NAMES } from "@/lib/pricing";
import { workspaceHref } from "@/lib/workspace-paths";
import { useCreate } from "./create-actions";
import { LimitNotice } from "./limit-notice";
import {
  AREA_ROW_ICON,
  areaForPath,
  areaOffset,
  NAV_AREAS,
  type NavAction,
  type NavArea,
  type NavAreaId,
  type NavRow,
  navAreas,
} from "./nav-areas";
import { isNavItemActive } from "./nav-config";
import type { ShellData } from "./shell-data";
import { showsSidebarUpgrade, UpgradeRow } from "./upgrade-row";

/** In the icon rail every row is a square with its label in a tooltip. */
function RailTip({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: ReactElement;
}) {
  if (!collapsed) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function NavLink({
  href,
  label,
  icon: ItemIcon,
  active = false,
  collapsed,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: Icon;
  active?: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  // The focus ring is inset (styles/clean-app.css .qa-it): the area panels
  // clip their sides (they slide), and an outside ring would be cut off there.
  return (
    <RailTip collapsed={collapsed} label={label}>
      <Link
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        className="qa-it"
        href={href}
        onClick={onNavigate}
      >
        <ItemIcon aria-hidden />
        {!collapsed && <span>{label}</span>}
      </Link>
    </RailTip>
  );
}

/** A row that opens another area, ending with a chevron. */
function AreaRow({
  row,
  collapsed,
  onArea,
}: {
  row: Extract<NavRow, { kind: "area" }>;
  collapsed: boolean;
  onArea: (href: string, byKeyboard: boolean) => void;
}) {
  const tc = useContentText();
  const ItemIcon = row.icon;
  return (
    <RailTip collapsed={collapsed} label={tc(row.label)}>
      <Link
        aria-label={collapsed ? tc(row.label) : undefined}
        className="qa-it"
        data-area-row={row.area}
        href={row.href}
        // A click from Enter or Space has no pointer details (detail 0).
        onClick={(event) => onArea(row.href, event.detail === 0)}
      >
        <ItemIcon aria-hidden />
        {!collapsed && (
          <>
            <span>{tc(row.label)}</span>
            <AREA_ROW_ICON aria-hidden className="qa-go" />
          </>
        )}
      </Link>
    </RailTip>
  );
}

/** A row that starts something here, without leaving the page. */
function ActionRow({
  row,
  collapsed,
  onAction,
}: {
  row: Extract<NavRow, { kind: "action" }>;
  collapsed: boolean;
  onAction: (action: NavAction) => void;
}) {
  const tc = useContentText();
  const ItemIcon = row.icon;
  return (
    <RailTip collapsed={collapsed} label={tc(row.label)}>
      <button
        aria-label={collapsed ? tc(row.label) : undefined}
        className="qa-it"
        onClick={() => onAction(row.action)}
        type="button"
      >
        <ItemIcon aria-hidden />
        {!collapsed && <span>{tc(row.label)}</span>}
      </button>
    </RailTip>
  );
}

/**
 * One area's panel: its way back and title, then its groups. Every area is
 * rendered; the open one sits in place and the others wait off to their
 * side (areaOffset), faded and inert, so a change of area slides them.
 */
function AreaPanel({
  area,
  offset,
  collapsed,
  onNavigate,
  onArea,
  onAction,
}: {
  area: NavArea;
  /** -1 waiting on the left, 0 open, 1 waiting on the right */
  offset: -1 | 0 | 1;
  collapsed: boolean;
  onNavigate?: () => void;
  onArea: (href: string, byKeyboard: boolean) => void;
  onAction: (action: NavAction) => void;
}) {
  const tc = useContentText();
  const t = useTranslations("app.shell.appSidebar");
  const pathname = usePathname();
  // Rendered twice (rail + sheet), so ids must be unique per instance.
  const idPrefix = useId();
  // Pages for features this deployment can't offer (e.g. adding custom
  // domains) aren't linked; their URLs keep working for existing users.
  const { showsPath } = useAvailability();
  const open = offset === 0;
  const groups = area.groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) =>
        row.kind === "link"
          ? showsPath(row.item.href)
          : row.kind === "area"
            ? showsPath(row.href)
            : true,
      ),
    }))
    .filter((group) => group.rows.length > 0);
  const titleId = `${idPrefix}-title`;

  return (
    <div
      aria-hidden={open ? undefined : true}
      className={cn(
        "flex w-full flex-col transition-[translate,opacity] duration-[220ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none",
        open
          ? "relative"
          : "pointer-events-none absolute inset-x-0 top-0 opacity-0",
        // Areas before this one wait off the start side, later ones off the end.
        offset < 0 && "-translate-x-full rtl:translate-x-full",
        offset > 0 && "translate-x-full rtl:-translate-x-full",
      )}
      data-area-panel={area.id}
      inert={!open}
    >
      {area.back && (
        // The way back ("‹ Dashboard", named "Back to Dashboard"), then the
        // area's title; the rail keeps just the arrow.
        <>
          <RailTip
            collapsed={collapsed}
            label={t("backToLabel", { label: tc(area.back.label) })}
          >
            <Link
              aria-label={t("backToLabel", { label: tc(area.back.label) })}
              className="qa-back"
              data-area-back=""
              href={area.back.href}
              onClick={(event) =>
                onArea(area.back?.href ?? "", event.detail === 0)
              }
            >
              <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
              {!collapsed && <span aria-hidden>{tc(area.back.label)}</span>}
            </Link>
          </RailTip>
          {!collapsed && (
            <h2 className="qa-area" id={titleId}>
              {tc(area.title)}
            </h2>
          )}
        </>
      )}
      <nav
        aria-label={area.back && !collapsed ? undefined : tc(area.title)}
        aria-labelledby={area.back && !collapsed ? titleId : undefined}
        className="flex flex-col"
      >
        {groups.map((group, index) => {
          const labelId = `${idPrefix}-${group.id}`;
          return (
            <div className="flex w-full flex-col" key={group.id}>
              {collapsed
                ? index > 0 && <span aria-hidden className="qa-sep" />
                : group.label && (
                    <div className="qa-grp" id={labelId}>
                      {tc(group.label)}
                    </div>
                  )}
              {/* A group without a label after another: a little air. */}
              {!collapsed && !group.label && index > 0 && (
                <span aria-hidden className="h-1.5" />
              )}
              <ul
                aria-label={
                  collapsed && group.label ? tc(group.label) : undefined
                }
                aria-labelledby={
                  !collapsed && group.label ? labelId : undefined
                }
                className="flex w-full flex-col"
              >
                {group.rows.map((row) => (
                  <li
                    key={
                      row.kind === "link"
                        ? row.item.href
                        : row.kind === "area"
                          ? `area:${row.area}`
                          : `action:${row.action}`
                    }
                  >
                    {row.kind === "link" ? (
                      <NavLink
                        active={isNavItemActive(row.item, pathname)}
                        collapsed={collapsed}
                        href={row.item.href}
                        icon={row.item.icon}
                        label={tc(row.item.label)}
                        onNavigate={onNavigate}
                      />
                    ) : row.kind === "area" ? (
                      <AreaRow
                        collapsed={collapsed}
                        onArea={onArea}
                        row={row}
                      />
                    ) : (
                      <ActionRow
                        collapsed={collapsed}
                        onAction={onAction}
                        row={row}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

/**
 * The foot's usage line on a plan that caps dynamic codes: "3 of 5 dynamic
 * codes" over a thin meter, linking to Plan & usage. From 90% the limit
 * notice under it says it louder, so this line steps aside.
 */
function CodesUsage({
  codes,
  href,
  onNavigate,
}: {
  codes: NonNullable<ShellData["codes"]>;
  href: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("app.shell.appSidebar");
  const locale = useLocale();
  if (codes.limit <= 0 || codes.used / codes.limit >= 0.9) return null;
  const share = Math.min(1, codes.used / codes.limit);
  return (
    <Link className="qc-use" href={href} onClick={onNavigate}>
      <span>
        {t("codesUsed", {
          used: formatCount(codes.used, locale),
          limit: formatCount(codes.limit, locale),
        })}
      </span>
      <span aria-hidden className="qc-use-bar">
        <span style={{ transform: `scaleX(${share})` }} />
      </span>
    </Link>
  );
}

/**
 * The sidebar, shared by the desktop rail and the mobile sheet. Its areas
 * (nav-areas.ts) are the dashboard, Codes, Pages & forms and Settings; the
 * URL picks the open one, and changing it slides the panels sideways
 * (deeper from the right, back from the left; instant with reduced
 * motion). The logo and the workspace switcher (top), the notices and
 * Collapse (bottom) stay put in every area.
 * `collapsed` turns it into an icon rail (desktop only).
 * Without shell data (signed out, or the lookup failed) only the account
 * settings are listed.
 */
export function AppSidebar({
  shell,
  limitWarnings = null,
  collapsed = false,
  onCollapsedChange,
  onNavigate,
  onAreaNavigate,
}: {
  shell: ShellData | null;
  /** Limits at 90% or more, streamed from the server (app-shell.tsx) */
  limitWarnings?: Promise<Meter[]> | null;
  collapsed?: boolean;
  /** Present on the desktop rail, which can collapse; absent in the sheet. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** A page was picked (the sheet closes) */
  onNavigate?: () => void;
  /** Another area was opened at `href` (the sheet stays open to show it) */
  onAreaNavigate?: (href: string) => void;
}) {
  const t = useTranslations("app.shell.appSidebar");
  const tb = useTranslations("app.shell.appTopbar");
  const pathname = usePathname();
  const create = useCreate();
  const planName = shell ? PLAN_NAMES[shell.plan] : undefined;
  const slug = shell?.workspace.slug ?? null;
  // Viewers and billing members get no create-only rows (lib/permissions.ts).
  const canWrite = useCan("content.write");
  const areas = useMemo(() => navAreas(slug, { canWrite }), [slug, canWrite]);
  const current = areaForPath(pathname, slug);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shown = useRef(current);
  // Set when the keyboard changed the area from this sidebar, so focus
  // follows into the new panel (a pointer click leaves focus alone).
  const leaving = useRef<NavAreaId | null>(null);

  useEffect(() => {
    const left = shown.current;
    shown.current = current;
    if (left === current) return;
    scrollRef.current?.scrollTo({ top: 0 });
    if (leaving.current === null) return;
    leaving.current = null;
    // The old panel went inert and took focus with it: land on the row that
    // leads back to it, else the new area's way back, else its first item.
    const panel = rootRef.current?.querySelector(
      `[data-area-panel="${current}"]`,
    );
    const target =
      panel?.querySelector<HTMLElement>(`[data-area-row="${left}"]`) ??
      panel?.querySelector<HTMLElement>("[data-area-back]") ??
      panel?.querySelector<HTMLElement>("a[href], button");
    target?.focus({ preventScroll: true });
  }, [current]);

  const openArea = (href: string, byKeyboard: boolean) => {
    leaving.current = byKeyboard ? current : null;
    onAreaNavigate?.(href);
  };
  const runAction = (action: NavAction) => {
    onNavigate?.();
    create(action === "form-templates" ? "form" : "page");
  };

  // The links' scroll area fades at its end while there's more below.
  const [atEnd, setAtEnd] = useState(true);
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const update = () =>
      setAtEnd(node.scrollTop + node.clientHeight >= node.scrollHeight - 2);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, []);

  const home = slug ? workspaceHref(slug) : "/dashboard";
  const switcher = (
    <OrgSwitcher
      collapsed={collapsed}
      onNavigate={onNavigate}
      planName={planName}
      shell={shell}
    />
  );

  return (
    <div className="qa-col" ref={rootRef}>
      {/* The logo's square and the workspace you're in, at the top bar's
          height; the rail keeps the logo, with the workspace's tile under it. */}
      <div className="qa-brand">
        <Link
          aria-label={tb("qrdxDashboard")}
          className="qa-logo"
          href={home}
          onClick={onNavigate}
        >
          <QrdxLogo />
        </Link>
        {!collapsed && switcher}
      </div>
      {collapsed && switcher}

      <div className="qa-nav" data-end={atEnd} ref={scrollRef}>
        {/* Clips the panels waiting off to either side. */}
        <div className="relative overflow-hidden">
          {NAV_AREAS.map((id) => (
            <AreaPanel
              area={areas[id]}
              collapsed={collapsed}
              key={id}
              offset={areaOffset(id, current)}
              onAction={runAction}
              onArea={openArea}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>

      <div className="qa-foot">
        {shell?.codes && !collapsed && (
          <CodesUsage
            codes={shell.codes}
            href={shell.limits.usageHref}
            onNavigate={onNavigate}
          />
        )}
        {shell && showsSidebarUpgrade(shell.limits) && (
          <UpgradeRow collapsed={collapsed} onNavigate={onNavigate} />
        )}
        {shell && limitWarnings && (
          <Suspense fallback={null}>
            <LimitNotice
              collapsed={collapsed}
              onNavigate={onNavigate}
              plan={shell.plan}
              usageHref={shell.limits.usageHref}
              warnings={limitWarnings}
            />
          </Suspense>
        )}
      </div>

      {onCollapsedChange && (
        <div className="qa-coll">
          <RailTip collapsed={collapsed} label={t("expandSidebar")}>
            <button
              aria-label={collapsed ? t("expandSidebar") : undefined}
              className="qa-it"
              onClick={() => onCollapsedChange(!collapsed)}
              type="button"
            >
              {collapsed ? (
                <SidebarRight aria-hidden className="rtl:-scale-x-100" />
              ) : (
                <SidebarLeft aria-hidden className="rtl:-scale-x-100" />
              )}
              {!collapsed && <span>{t("collapseSidebar")}</span>}
            </button>
          </RailTip>
        </div>
      )}
    </div>
  );
}
