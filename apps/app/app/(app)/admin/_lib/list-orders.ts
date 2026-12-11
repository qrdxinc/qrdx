import type { SortKeys } from "./list-sort";

// The columns each admin list may be sorted by (?sort=), each with the way
// it sorts first. Only columns the list's query already reads; anything
// else in the URL falls back to the list's own order (parseSort). Pure, so
// the pages, the queries and the tests share one list.

export type UserSortKey = "joined" | "email" | "name";
export const USER_SORT: SortKeys<UserSortKey> = {
  joined: "desc",
  email: "asc",
  name: "asc",
};

export type CodeSortKey = "created" | "scans";
export const CODE_SORT: SortKeys<CodeSortKey> = {
  created: "desc",
  scans: "desc",
};

export type SubscriptionSortKey = "created" | "periodEnd";
export const SUBSCRIPTION_SORT: SortKeys<SubscriptionSortKey> = {
  created: "desc",
  periodEnd: "asc",
};
