// The admin's structure in the clean look (11 Dec 2026): the menu grouped by
// job, what waits on each queue beside its entry, the lists' sort
// whitelists and the user page's tabs. All pure; nothing touches a database.
import { describe, expect, it } from "vitest";
import { waitingFirst } from "@/app/(app)/admin/_components/figures";
import {
  CODE_SORT,
  SUBSCRIPTION_SORT,
  USER_SORT,
} from "@/app/(app)/admin/_lib/list-orders";
import {
  listHref,
  nextSort,
  parseSort,
  sortParams,
} from "@/app/(app)/admin/_lib/list-sort";
import { menuCountsOf } from "@/app/(app)/admin/_lib/menu-counts";
import { ADMIN_NAV_ITEMS, adminNavLinks } from "@/app/(app)/admin/_lib/nav";
import {
  ADMIN_NAV_GROUPS,
  adminPathOf,
  groupAdminNav,
} from "@/app/(app)/admin/_lib/nav-groups";
import {
  parseUserTab,
  USER_TABS,
  userTabHref,
} from "@/app/(app)/admin/_lib/user-tabs";

describe("the admin menu by job", () => {
  it("leaves ADMIN_NAV_ITEMS as the console reads it", () => {
    // The console builds its menu from this list and expects
    // /admin/numbers in it for now (its tests/routes.test.ts).
    expect(ADMIN_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/admin",
      "/admin/growth",
      "/admin/users",
      "/admin/themes",
      "/admin/community",
      "/admin/codes",
      "/admin/abuse",
      "/admin/ai-usage",
      "/admin/subscriptions",
      "/admin/numbers",
      "/admin/affiliates",
      "/admin/integrations",
      "/admin/audit-log",
      "/admin/health",
      "/admin/email",
    ]);
  });

  it("puts every entry in exactly one group, the queues first", () => {
    const groups = groupAdminNav(adminNavLinks(false));
    const placed = groups.flatMap((group) => group.items.map((i) => i.href));
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual(
      adminNavLinks(false)
        .map((item) => item.href)
        .sort(),
    );
    expect(groups.map((group) => group.label)).toEqual([
      null,
      "Moderation",
      "People",
      "Money",
      "Reports",
      "System",
    ]);
    expect(groups[1]?.items.map((item) => item.label)).toEqual([
      "Abuse",
      "Community",
      "Themes",
      "QR Codes",
    ]);
  });

  it("keeps each entry's label, icon and href", () => {
    for (const group of groupAdminNav(adminNavLinks(false))) {
      for (const item of group.items) {
        const source = ADMIN_NAV_ITEMS.find((i) => i.href === item.href);
        expect(source, item.href).toBeDefined();
        expect(item.label).toBe(source?.label);
        expect(item.icon).toBe(source?.icon);
      }
    }
  });

  it("places entries at the console's own address by their admin path", () => {
    const links = adminNavLinks(false, "https://console.example.com");
    expect(adminPathOf({ href: "https://console.example.com/growth" })).toBe(
      "/admin/growth",
    );
    expect(adminPathOf({ href: "https://console.example.com/" })).toBe(
      "/admin",
    );
    const placed = groupAdminNav(links).flatMap((group) => group.items);
    expect(placed).toHaveLength(links.length);
    // Email exists only in the console: with its address it's in People.
    expect(
      groupAdminNav(links)
        .find((group) => group.label === "People")
        ?.items.map((item) => item.label),
    ).toEqual(["Users", "Email"]);
  });

  it("puts an entry no group names under More", () => {
    const groups = groupAdminNav([
      { href: "/admin" },
      { href: "/admin/somewhere-new" },
    ]);
    expect(groups.at(-1)).toEqual({
      label: "More",
      items: [{ href: "/admin/somewhere-new" }],
    });
  });

  it("names each path in one group only", () => {
    const hrefs = ADMIN_NAV_GROUPS.flatMap((group) => group.hrefs);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("what waits on each queue", () => {
  const nothing = {
    openReports: 0,
    failedDeliveries7d: 0,
    overdueDeliveries: 0,
    integrationErrors: 0,
    affiliates: { applications: 0, withPayableBalance: 0 },
  };

  it("counts nothing when nothing waits", () => {
    expect(menuCountsOf(nothing)).toEqual({});
  });

  it("adds up an entry's parts and says them in words", () => {
    expect(
      menuCountsOf({
        openReports: 1,
        failedDeliveries7d: 7,
        overdueDeliveries: 1,
        integrationErrors: 3,
        affiliates: { applications: 1, withPayableBalance: 2 },
      }),
    ).toEqual({
      "/admin/abuse": { count: 1, label: "1 open report" },
      "/admin/affiliates": {
        count: 3,
        label: "1 application waiting · 2 affiliates to pay",
      },
      "/admin/integrations": { count: 3, label: "3 broken integrations" },
      "/admin/health": {
        count: 8,
        label: "7 webhooks failed this week · 1 webhook overdue",
      },
    });
  });

  it("leaves out a part with nothing waiting, and affiliates before their tables exist", () => {
    expect(
      menuCountsOf({ ...nothing, overdueDeliveries: 1200, affiliates: null }),
    ).toEqual({
      "/admin/health": { count: 1200, label: "1,200 webhooks overdue" },
    });
  });

  it("lists the waiting rows first, each group in its own order", () => {
    const row = (label: string, value: number) => ({ label, value, href: "/" });
    expect(
      waitingFirst([row("a", 0), row("b", 2), row("c", 0), row("d", 1)]).map(
        (item) => item.label,
      ),
    ).toEqual(["b", "d", "a", "c"]);
  });
});

describe("sorting a list", () => {
  it("reads only the columns a list allows", () => {
    expect(parseSort({ sort: "email" }, USER_SORT, "joined")).toEqual({
      key: "email",
      dir: "asc",
    });
    for (const sort of ["password", "__proto__", "toString", "", undefined]) {
      expect(parseSort({ sort }, USER_SORT, "joined"), String(sort)).toEqual({
        key: "joined",
        dir: "desc",
      });
    }
    expect(
      parseSort({ sort: "scans", dir: "up" }, CODE_SORT, "created"),
    ).toEqual({ key: "scans", dir: "desc" });
    expect(
      parseSort(
        { sort: ["periodEnd", "created"], dir: "desc" },
        SUBSCRIPTION_SORT,
        "created",
      ),
    ).toEqual({ key: "periodEnd", dir: "desc" });
  });

  it("whitelists only columns the queries already read", () => {
    expect(Object.keys(USER_SORT)).toEqual(["joined", "email", "name"]);
    expect(Object.keys(CODE_SORT)).toEqual(["created", "scans"]);
    expect(Object.keys(SUBSCRIPTION_SORT)).toEqual(["created", "periodEnd"]);
  });

  it("turns a pressed head the other way round, or starts it its own way", () => {
    const joined = { key: "joined", dir: "desc" } as const;
    expect(nextSort(joined, "joined", USER_SORT)).toEqual({
      key: "joined",
      dir: "asc",
    });
    expect(nextSort(joined, "name", USER_SORT)).toEqual({
      key: "name",
      dir: "asc",
    });
  });

  it("leaves the list's own order out of its URL", () => {
    expect(
      sortParams({ key: "joined", dir: "desc" }, USER_SORT, "joined"),
    ).toEqual({});
    expect(
      sortParams({ key: "joined", dir: "asc" }, USER_SORT, "joined"),
    ).toEqual({
      sort: "joined",
      dir: "asc",
    });
    expect(
      listHref("/admin/users", { q: "ana", sort: "email", dir: undefined }),
    ).toBe("/admin/users?q=ana&sort=email");
  });

  it("makes links to admin pages only", () => {
    expect(() => listHref("https://example.com/admin", {})).toThrow();
    expect(() => listHref("/administrator", {})).toThrow();
    expect(() => listHref("//example.com/admin", {})).toThrow();
    expect(listHref("/admin", {})).toBe("/admin");
  });
});

describe("the user page's tabs", () => {
  it("opens the tab asked for, else the first", () => {
    expect(USER_TABS.map((tab) => tab.id)).toEqual([
      "overview",
      "codes",
      "connections",
      "activity",
    ]);
    expect(parseUserTab("connections")).toBe("connections");
    expect(parseUserTab(["activity", "codes"])).toBe("activity");
    for (const value of [undefined, "", "billing", "__proto__"]) {
      expect(parseUserTab(value)).toBe("overview");
    }
  });

  it("links each tab, the first at the page's own address", () => {
    expect(userTabHref("u 1", "overview")).toBe("/admin/users/u%201");
    expect(userTabHref("u_1", "codes")).toBe("/admin/users/u_1?tab=codes");
  });
});
