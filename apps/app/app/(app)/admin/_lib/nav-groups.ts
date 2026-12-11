import type { AdminNavLink } from "./nav";

// The admin menu by job, for this app's side column. The entries stay
// ADMIN_NAV_ITEMS' (./nav.ts, which the back-office console builds its own
// menu from): same order inside a group, same label, icon and href. Pure and
// client-safe.

export interface AdminNavGroup<T> {
  /** None for the first group, the front page. */
  label: string | null;
  items: T[];
}

/**
 * The groups in the order an admin needs them: the front page, then the
 * queues worked every day (reports, community items, themes, codes), the
 * people and the money they ask about, the reports read now and then, and
 * the system. Each names its entries by their /admin path.
 */
export const ADMIN_NAV_GROUPS: readonly {
  label: string | null;
  hrefs: readonly string[];
}[] = [
  { label: null, hrefs: ["/admin"] },
  {
    label: "Moderation",
    hrefs: [
      "/admin/abuse",
      "/admin/community",
      "/admin/themes",
      "/admin/codes",
    ],
  },
  { label: "People", hrefs: ["/admin/users", "/admin/email"] },
  { label: "Money", hrefs: ["/admin/subscriptions", "/admin/affiliates"] },
  {
    label: "Reports",
    hrefs: ["/admin/growth", "/admin/ai-usage", "/admin/numbers"],
  },
  {
    label: "System",
    hrefs: ["/admin/health", "/admin/integrations", "/admin/audit-log"],
  },
];

/** The /admin path an entry stands for, whichever address its link has. */
export function adminPathOf(item: { href: string }): string {
  if (item.href.startsWith("/")) return item.href;
  // At the console's own address (https://console.qrdx.dev/growth): its path
  // there is the admin path without /admin.
  try {
    const path = new URL(item.href).pathname.replace(/\/$/, "");
    return path === "" ? "/admin" : `/admin${path}`;
  } catch {
    return item.href;
  }
}

/**
 * `links` in ADMIN_NAV_GROUPS' groups and order, every entry once. An entry
 * no group names goes under "More", so a section added to the menu is never
 * left out.
 */
export function groupAdminNav<T extends Pick<AdminNavLink, "href">>(
  links: readonly T[],
): AdminNavGroup<T>[] {
  const byPath = new Map(links.map((link) => [adminPathOf(link), link]));
  const placed = new Set<T>();
  const groups = ADMIN_NAV_GROUPS.flatMap(({ label, hrefs }) => {
    const items = hrefs.flatMap((href) => {
      const link = byPath.get(href);
      return link ? [link] : [];
    });
    for (const item of items) placed.add(item);
    return items.length > 0 ? [{ label, items }] : [];
  });
  const rest = links.filter((link) => !placed.has(link));
  return rest.length > 0 ? [...groups, { label: "More", items: rest }] : groups;
}
