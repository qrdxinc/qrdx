import { Bot } from "@repo/design-system/components/icons";
import { adminConsoleHref } from "@repo/next-config/console-zone";
import {
  People as Community,
  Card as CreditCard,
  TrendUp as Growth,
  Health as HeartPulse,
  type Icon,
  Element3 as LayoutDashboard,
  Sms as Mail,
  Messages2 as MessagesSquare,
  ColorSwatch as Palette,
  MoneySend as Payouts,
  Electricity as Plug,
  ScanBarcode as QrCode,
  DocumentText as ScrollText,
  ShieldCross as ShieldAlert,
  StatusUp as TrendingUp,
  Profile2User as Users,
} from "iconsax-reactjs";

// The admin menu, for this app's nav and the back-office console's, so both
// zones show the same one. Pure and client-safe.

/**
 * Which app has the page: "core" pages are in this app, on every
 * deployment; "console" pages only exist in the console
 * (CONSOLE_ONLY_SECTIONS), so they're listed only where a console serves
 * them (ADMIN_CONSOLE_URL).
 */
export type AdminZone = "core" | "console";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: Icon;
  zone: AdminZone;
}

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, zone: "core" },
  { href: "/admin/growth", label: "Growth", icon: Growth, zone: "console" },
  { href: "/admin/users", label: "Users", icon: Users, zone: "core" },
  { href: "/admin/themes", label: "Themes", icon: Palette, zone: "core" },
  {
    href: "/admin/community",
    label: "Community",
    icon: Community,
    zone: "core",
  },
  { href: "/admin/codes", label: "QR Codes", icon: QrCode, zone: "core" },
  { href: "/admin/abuse", label: "Abuse", icon: ShieldAlert, zone: "core" },
  { href: "/admin/ai-usage", label: "AI Usage", icon: Bot, zone: "console" },
  {
    href: "/admin/subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    zone: "console",
  },
  {
    href: "/admin/numbers",
    label: "Home numbers",
    icon: TrendingUp,
    zone: "console",
  },
  {
    href: "/admin/affiliates",
    label: "Affiliates",
    icon: Payouts,
    zone: "console",
  },
  {
    href: "/admin/integrations",
    label: "Integrations",
    icon: Plug,
    zone: "core",
  },
  {
    href: "/admin/audit-log",
    label: "Audit Log",
    icon: ScrollText,
    zone: "core",
  },
  { href: "/admin/health", label: "Health", icon: HeartPulse, zone: "core" },
  // Personal notes to users, sent through this app's signed endpoints.
  { href: "/admin/email", label: "Email", icon: Mail, zone: "console" },
  // Moderation of the blog's comments (the blog is the marketing site's).
  {
    href: "/admin/blog-comments",
    label: "Blog comments",
    icon: MessagesSquare,
    zone: "console",
  },
];

export interface AdminNavLink extends AdminNavItem {
  /**
   * Served by the other zone: a plain <a> (a full page load), since
   * next/link can't navigate between zones.
   */
  crossZone: boolean;
}

/**
 * The menu as this app shows it. With the console on (`adminConsoleUrl`,
 * ADMIN_CONSOLE_URL) it serves every entry, so each link loads a new page at
 * the console's address: https://console.qrdx.dev/growth and the like. (With
 * ADMIN_CONSOLE_URL set, /admin itself redirects there too.) Without it, the
 * menu lists this app's own pages.
 */
export function adminNavLinks(adminConsoleUrl?: string): AdminNavLink[] {
  return ADMIN_NAV_ITEMS.flatMap((item) => {
    const ownAddress = adminConsoleHref(item.href, adminConsoleUrl);
    if (item.zone === "console" && ownAddress === null) return [];
    return [
      {
        ...item,
        href: ownAddress ?? item.href,
        crossZone: ownAddress !== null,
      },
    ];
  });
}
