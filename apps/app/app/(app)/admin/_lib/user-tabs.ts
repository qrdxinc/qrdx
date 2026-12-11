// A user's admin page in tabs (?tab=): what support reads first, their codes
// and pages, what they connected, and what happened to the account. Only
// the open tab's panels render, so a view reads a part of the data. Pure, so
// the page and the tests share it.

export const USER_TABS = [
  { id: "overview", label: "Overview" },
  { id: "codes", label: "Codes and pages" },
  { id: "connections", label: "Connections" },
  { id: "activity", label: "Activity" },
] as const;

export type UserTab = (typeof USER_TABS)[number]["id"];

/** The tab `?tab=` asks for; anything else opens the first. */
export function parseUserTab(value: string | string[] | undefined): UserTab {
  const asked = Array.isArray(value) ? value[0] : value;
  return USER_TABS.find((tab) => tab.id === asked)?.id ?? "overview";
}

/** A tab's address on the user's page; the first tab is the page itself. */
export function userTabHref(userId: string, tab: UserTab): string {
  const path = `/admin/users/${encodeURIComponent(userId)}`;
  return tab === "overview" ? path : `${path}?tab=${tab}`;
}
