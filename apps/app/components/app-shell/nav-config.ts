import {
  ClipboardText as AuditLog,
  Barcode,
  Notification as Bell,
  Briefcase,
  Chart as ChartNoAxesColumn,
  ProfileCircle as CircleUser,
  Code1 as CodeXml,
  Colorfilter,
  DocumentText,
  FolderOpen,
  Speedometer as Gauge,
  Gift,
  Global as Globe,
  HeartTick,
  Home2 as Home,
  KeySquare,
  type Icon as LucideIcon,
  MoneySend,
  Element2 as PanelsTopLeft,
  Electricity as Plug,
  ScanBarcode as QrCode,
  Setting2,
  ShieldTick,
  Setting4 as SlidersHorizontal,
  ColorsSquare as SwatchBook,
  Profile2User as Users,
  Share as Webhook,
} from "iconsax-reactjs";
import { workspaceHref } from "@/lib/workspace-paths";

export interface AppNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Overrides the default "href or anything below it" active rule. */
  match?: (pathname: string) => boolean;
  /** Extra words the ⌘K palette matches on (never shown). */
  keywords?: string[];
}

export interface AppNavGroup {
  id: string;
  /** Group heading; the first main group has none. */
  label?: string;
  items: AppNavItem[];
}

const isAtOrBelow = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * The app's main sidebar. Everything here belongs to the workspace open in
 * the URL (/dashboard/<slug>/...), picked in the switcher.
 */
export function mainNav(slug: string): AppNavGroup[] {
  const home = workspaceHref(slug);
  return [
    {
      id: "main",
      items: [
        {
          href: home,
          label: "Home",
          icon: Home,
          match: (pathname) => pathname === home,
          keywords: ["dashboard", "overview", "setup"],
        },
        {
          href: workspaceHref(slug, "/codes"),
          label: "Codes",
          icon: QrCode,
          keywords: ["dynamic", "qr", "short links", "import"],
        },
        {
          href: workspaceHref(slug, "/pages"),
          label: "Pages & forms",
          icon: PanelsTopLeft,
          keywords: ["landing pages", "forms", "responses", "menu", "vcard"],
        },
        {
          href: workspaceHref(slug, "/analytics"),
          label: "Analytics",
          icon: ChartNoAxesColumn,
          keywords: ["scans", "stats"],
        },
        {
          href: workspaceHref(slug, "/health"),
          label: "Health",
          icon: HeartTick,
          keywords: ["broken", "errors", "404", "expired", "check", "issues"],
        },
        {
          href: workspaceHref(slug, "/barcodes"),
          label: "Barcodes",
          icon: Barcode,
          keywords: ["ean", "upc", "code 128", "data matrix", "gs1", "saved"],
        },
      ],
    },
    {
      id: "library",
      label: "Library",
      items: [
        {
          href: workspaceHref(slug, "/files"),
          label: "Files",
          icon: FolderOpen,
          keywords: ["uploads", "pdf", "images", "storage"],
        },
        {
          href: workspaceHref(slug, "/themes"),
          label: "Themes",
          icon: SwatchBook,
          keywords: ["brand", "logo", "colors", "design"],
        },
      ],
    },
  ];
}

/**
 * The settings area (its own sidebar, with a way back to the dashboard), in
 * four groups so the list scans: the workspace itself, then what it connects
 * to (Connections), then the signed-in person (Account) and their rewards.
 * Workspace settings live under /dashboard/<slug>/settings and follow the
 * switcher; the Account and Rewards pages are the signed-in person's, under
 * /settings, the same in every workspace.
 */
export function settingsNav(slug: string): AppNavGroup[] {
  const general = workspaceHref(slug, "/settings");
  return [
    {
      id: "workspace",
      label: "Workspace",
      items: [
        {
          href: general,
          label: "General",
          icon: Setting2,
          match: (pathname) => pathname === general,
          keywords: ["name", "url", "slug", "rename", "delete", "leave"],
        },
        {
          href: workspaceHref(slug, "/settings/usage"),
          label: "Plan & usage",
          icon: Gauge,
          keywords: [
            "billing",
            "subscription",
            "limits",
            "upgrade",
            "invoices",
          ],
        },
        {
          href: workspaceHref(slug, "/settings/team"),
          label: "Team",
          icon: Users,
          keywords: ["members", "invite", "roles"],
        },
        {
          href: workspaceHref(slug, "/settings/brand"),
          label: "Brand Kit",
          icon: Colorfilter,
          keywords: ["brand", "colors", "logo", "lock", "scan score"],
        },
        {
          href: workspaceHref(slug, "/settings/reports"),
          label: "Scheduled reports",
          icon: DocumentText,
          keywords: ["reports", "pdf", "csv", "weekly", "monthly", "email"],
        },
        {
          // Agency tools (Business): read-only access for clients
          href: workspaceHref(slug, "/settings/clients"),
          label: "Client portal",
          icon: Briefcase,
          keywords: ["clients", "agency", "white-label", "reports", "share"],
        },
      ],
    },
    {
      // What the workspace plugs into: its own domains, its identity
      // provider, and the ways other software reads from and writes to it.
      id: "connections",
      label: "Connections",
      items: [
        {
          href: workspaceHref(slug, "/settings/domains"),
          label: "Domains",
          icon: Globe,
          keywords: ["custom domain", "dns"],
        },
        {
          href: workspaceHref(slug, "/settings/sso"),
          label: "Single sign-on",
          icon: KeySquare,
          keywords: ["sso", "saml", "oidc", "okta", "identity provider"],
        },
        {
          href: workspaceHref(slug, "/settings/webhooks"),
          label: "Webhooks",
          icon: Webhook,
          keywords: ["events", "zapier", "slack", "discord"],
        },
        {
          href: workspaceHref(slug, "/settings/developers"),
          label: "API keys & apps",
          icon: CodeXml,
          keywords: ["api", "oauth", "developers", "keys"],
        },
        {
          href: workspaceHref(slug, "/settings/audit-log"),
          label: "Audit log",
          icon: AuditLog,
          keywords: ["activity", "history", "security", "changes", "export"],
        },
      ],
    },
    {
      id: "account",
      label: "Account",
      items: [
        {
          href: "/settings/account",
          label: "Profile & security",
          icon: CircleUser,
          keywords: ["account", "email", "sign-in", "sessions", "delete"],
        },
        {
          href: "/settings/general",
          label: "Preferences",
          icon: SlidersHorizontal,
          keywords: ["appearance", "dark mode", "sounds", "shortcuts"],
        },
        {
          href: "/settings/notifications",
          label: "Notifications",
          icon: Bell,
          keywords: ["email", "digest", "slack", "discord", "alerts"],
        },
        {
          href: "/settings/integrations",
          label: "Integrations",
          icon: Plug,
          keywords: ["connect", "bitly", "dropbox", "stripe", "mcp"],
        },
        {
          href: "/settings/authorized-apps",
          label: "Authorized apps",
          icon: ShieldTick,
          keywords: ["oauth", "access", "revoke"],
        },
      ],
    },
    {
      // The signed-in person's rewards, so they don't sit among the account
      // settings. Both pages are the account's (under /settings).
      id: "rewards",
      label: "Rewards",
      items: [
        {
          // Only where invite rewards run (packages/availability/rules.ts
          // hides the path elsewhere).
          href: "/settings/invite",
          label: "Invite friends",
          icon: Gift,
          keywords: ["invite", "referral", "friends", "bonus", "free codes"],
        },
        {
          // Only where the program runs (packages/availability/rules.ts
          // hides the path elsewhere).
          href: "/settings/affiliate",
          label: "Affiliate program",
          icon: MoneySend,
          keywords: ["referral", "commission", "partner", "payout", "paypal"],
        },
      ],
    },
  ];
}

/** The settings groups that are the signed-in person's, not a workspace's. */
const ACCOUNT_GROUP_IDS: ReadonlySet<string> = new Set(["account", "rewards"]);

/**
 * The settings offered without a workspace (signed out of every workspace,
 * or the shell's lookup failed): the account's groups, whose pages live
 * under /settings and are the same everywhere.
 */
export function accountSettingsNav(): AppNavGroup[] {
  return settingsNav("").filter((group) => ACCOUNT_GROUP_IDS.has(group.id));
}

/** Where the switcher's Settings link goes: the workspace's General page. */
export const settingsHome = (slug: string) => workspaceHref(slug, "/settings");

/** Every app destination in a workspace, main nav first. */
export function allNavItems(slug: string): AppNavItem[] {
  return [...mainNav(slug), ...settingsNav(slug)].flatMap(
    (group) => group.items,
  );
}

export const isNavItemActive = (item: AppNavItem, pathname: string) =>
  item.match ? item.match(pathname) : isAtOrBelow(pathname, item.href);

export const findActiveNavItem = (pathname: string, slug: string) =>
  allNavItems(slug).find((item) => isNavItemActive(item, pathname));

/** True on any settings page: the account's and the workspace's. */
export const isSettingsPath = (pathname: string) =>
  isAtOrBelow(pathname, "/settings") ||
  /^\/dashboard\/[^/]+\/settings(?:\/|$)/.test(pathname);

/**
 * Client-side check for showing admin links only; /admin enforces access on
 * the server (including env-bootstrapped admins).
 */
export const hasAdminRole = (role: string | null | undefined) =>
  (role ?? "").split(",").some((value) => value.trim() === "admin");
