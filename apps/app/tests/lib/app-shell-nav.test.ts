// The app shell's information architecture: which nav item is active, which
// pages count as settings, and the ⌘K match rule, for a workspace's URLs
// (/dashboard/<slug>/...) and the account's (/settings/...).
import { describe, expect, it } from "vitest";
import {
  accountSettingsNav,
  allNavItems,
  findActiveNavItem,
  isSettingsPath,
  mainNav,
  settingsHome,
  settingsNav,
} from "@/components/app-shell/nav-config";
import { paletteFilter } from "@/components/app-shell/palette-filter";

const SLUG = "acme";

describe("app nav", () => {
  it("has Home, Codes, Pages & forms, Analytics, Health, Barcodes and a Library", () => {
    const nav = mainNav(SLUG);
    expect(nav.flatMap((g) => g.items.map((i) => i.label))).toEqual([
      "Home",
      "Codes",
      "Pages & forms",
      "Analytics",
      "Health",
      "Barcodes",
      "Files",
      "Themes",
    ]);
    expect(nav.find((g) => g.id === "library")?.label).toBe("Library");
    expect(nav.flatMap((g) => g.items.map((i) => i.href))).toEqual([
      "/dashboard/acme",
      "/dashboard/acme/codes",
      "/dashboard/acme/pages",
      "/dashboard/acme/analytics",
      "/dashboard/acme/health",
      "/dashboard/acme/barcodes",
      "/dashboard/acme/files",
      "/dashboard/acme/themes",
    ]);
  });

  it("groups settings: Workspace, Connections, Account, Rewards", () => {
    const nav = settingsNav(SLUG);
    expect(nav.map((g) => [g.id, g.label])).toEqual([
      ["workspace", "Workspace"],
      ["connections", "Connections"],
      ["account", "Account"],
      ["rewards", "Rewards"],
    ]);
    expect(settingsHome(SLUG)).toBe("/dashboard/acme/settings");
    const group = (id: string) => nav.find((g) => g.id === id)?.items ?? [];
    // The workspace itself.
    expect(group("workspace").map((i) => [i.label, i.href])).toEqual([
      ["General", "/dashboard/acme/settings"],
      ["Plan & usage", "/dashboard/acme/settings/usage"],
      ["Team", "/dashboard/acme/settings/team"],
      ["Brand Kit", "/dashboard/acme/settings/brand"],
      ["Scheduled reports", "/dashboard/acme/settings/reports"],
      // Agency tools (Business)
      ["Client portal", "/dashboard/acme/settings/clients"],
    ]);
    // What the workspace plugs into, still under the workspace's URL.
    expect(group("connections").map((i) => [i.label, i.href])).toEqual([
      ["Domains", "/dashboard/acme/settings/domains"],
      ["Single sign-on", "/dashboard/acme/settings/sso"],
      ["Webhooks", "/dashboard/acme/settings/webhooks"],
      ["API keys & apps", "/dashboard/acme/settings/developers"],
      ["Audit log", "/dashboard/acme/settings/audit-log"],
    ]);
    // Account pages are the same in every workspace.
    expect(group("account").map((i) => [i.label, i.href])).toEqual([
      ["Profile & security", "/settings/account"],
      ["Preferences", "/settings/general"],
      ["Notifications", "/settings/notifications"],
      ["Integrations", "/settings/integrations"],
      ["Authorized apps", "/settings/authorized-apps"],
    ]);
    // The person's rewards, the account's pages too.
    expect(group("rewards").map((i) => [i.label, i.href])).toEqual([
      // Hidden where invite rewards are off (feature-availability-rules.ts).
      ["Invite friends", "/settings/invite"],
      // Hidden where the program is off (feature-availability-rules.ts).
      ["Affiliate program", "/settings/affiliate"],
    ]);
    expect(settingsNav("other").find((g) => g.id === "account")).toEqual(
      expect.objectContaining({ label: "Account" }),
    );
  });

  it("keeps every settings page, under the same URL, when regrouped", () => {
    // The regrouping (29 Nov 2026) moved links between groups; none was
    // added, dropped or re-addressed.
    const links = settingsNav(SLUG)
      .flatMap((g) => g.items.map((i) => i.href))
      .sort();
    expect(links).toEqual(
      [
        "/dashboard/acme/settings",
        "/dashboard/acme/settings/usage",
        "/dashboard/acme/settings/team",
        "/dashboard/acme/settings/brand",
        "/dashboard/acme/settings/reports",
        "/dashboard/acme/settings/clients",
        "/dashboard/acme/settings/domains",
        "/dashboard/acme/settings/sso",
        "/dashboard/acme/settings/audit-log",
        "/dashboard/acme/settings/webhooks",
        "/dashboard/acme/settings/developers",
        "/settings/account",
        "/settings/general",
        "/settings/notifications",
        "/settings/integrations",
        "/settings/authorized-apps",
        "/settings/invite",
        "/settings/affiliate",
      ].sort(),
    );
    // Workspace pages sit in the workspace's groups and the person's in theirs.
    for (const group of settingsNav(SLUG)) {
      const inWorkspace = ["workspace", "connections"].includes(group.id);
      for (const item of group.items) {
        expect(item.href.startsWith("/dashboard/acme/"), item.label).toBe(
          inWorkspace,
        );
      }
    }
  });

  it("offers the account's groups, Rewards too, without a workspace", () => {
    const nav = accountSettingsNav();
    expect(nav.map((g) => [g.id, g.label])).toEqual([
      ["account", "Account"],
      ["rewards", "Rewards"],
    ]);
    expect(nav.flatMap((g) => g.items.map((i) => i.href))).toEqual([
      "/settings/account",
      "/settings/general",
      "/settings/notifications",
      "/settings/integrations",
      "/settings/authorized-apps",
      "/settings/invite",
      "/settings/affiliate",
    ]);
  });

  it("links every destination once, with its own icon", () => {
    const items = allNavItems(SLUG);
    const hrefs = items.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    const icons = items.map((item) => item.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("marks Home only on the workspace root, and Codes on code pages", () => {
    expect(findActiveNavItem("/dashboard/acme", SLUG)?.label).toBe("Home");
    expect(findActiveNavItem("/dashboard/acme/codes", SLUG)?.label).toBe(
      "Codes",
    );
    expect(findActiveNavItem("/dashboard/acme/codes/abc123", SLUG)?.label).toBe(
      "Codes",
    );
    expect(findActiveNavItem("/dashboard/acme/pages/p1", SLUG)?.label).toBe(
      "Pages & forms",
    );
    // General is only the settings root, not every settings page.
    expect(
      findActiveNavItem("/dashboard/acme/settings/usage", SLUG)?.label,
    ).toBe("Plan & usage");
    expect(findActiveNavItem("/dashboard/acme/settings", SLUG)?.label).toBe(
      "General",
    );
    expect(
      findActiveNavItem("/dashboard/acme/settings/webhooks/w1", SLUG)?.label,
    ).toBe("Webhooks");
  });

  it("treats the workspace's and the account's settings as settings", () => {
    for (const path of [
      "/settings",
      "/settings/account",
      "/settings/notifications",
      "/dashboard/acme/settings",
      "/dashboard/acme/settings/developers/new",
      "/dashboard/other/settings/webhooks/w1",
    ]) {
      expect(isSettingsPath(path), path).toBe(true);
    }
    for (const path of [
      "/dashboard",
      "/dashboard/acme",
      "/dashboard/acme/codes",
      "/dashboard/acme/themes",
      // A workspace may be called "settings-team"; only the segment counts.
      "/dashboard/settings-team/codes",
    ]) {
      expect(isSettingsPath(path), path).toBe(false);
    }
  });
});

describe("paletteFilter", () => {
  it("needs every word in the label or keywords", () => {
    expect(paletteFilter("Plan & usage", "plan")).toBe(1);
    expect(paletteFilter("Plan & usage", "billing", ["billing"])).toBe(1);
    expect(paletteFilter("Connect a domain", "connect domain")).toBe(1);
    // cmdk's fuzzy default matched this; the palette doesn't.
    expect(paletteFilter("Codes", "domain", ["dynamic", "qr"])).toBe(0);
    expect(paletteFilter("Codes", "")).toBe(1);
  });
});
