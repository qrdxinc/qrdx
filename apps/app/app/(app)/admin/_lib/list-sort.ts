// How a list is ordered: one of the columns it allows (each with the way it
// sorts first, newest or A to Z) and a direction, from `?sort=` and `?dir=`.
// Pure, so pages, the head links and the tests share it. The queries sort on
// the column, then the row's unique id, so offset paging stays exact.

export type SortDir = "asc" | "desc";

export interface ListSort<K extends string> {
  key: K;
  dir: SortDir;
}

/** A list's sortable columns, each with the direction it sorts first. */
export type SortKeys<K extends string> = Readonly<Record<K, SortDir>>;

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** The order `params` ask for; anything else is the list's own order. */
export function parseSort<K extends string>(
  params: Params,
  keys: SortKeys<K>,
  fallback: K,
): ListSort<K> {
  const asked = first(params.sort);
  const key =
    asked !== undefined && Object.hasOwn(keys, asked) ? (asked as K) : fallback;
  const dir = first(params.dir);
  return { key, dir: dir === "asc" || dir === "desc" ? dir : keys[key] };
}

/** `sort` and `dir` for a URL: none when it's the list's own order. */
export function sortParams<K extends string>(
  sort: ListSort<K>,
  keys: SortKeys<K>,
  fallback: K,
): { sort?: string; dir?: string } {
  if (sort.key === fallback && sort.dir === keys[fallback]) return {};
  return { sort: sort.key, dir: sort.dir };
}

/** What a column's head sorts by when pressed: the other way round if it's the current one. */
export function nextSort<K extends string>(
  current: ListSort<K>,
  key: K,
  keys: SortKeys<K>,
): ListSort<K> {
  if (current.key === key) {
    return { key, dir: current.dir === "asc" ? "desc" : "asc" };
  }
  return { key, dir: keys[key] };
}

/** An admin list's URL: `path` (an /admin page) with the set params, empty ones left out. */
export function listHref(
  path: string,
  params: Record<string, string | undefined>,
): string {
  if (!(path === "/admin" || path.startsWith("/admin/"))) {
    throw new Error(`Not an admin page: ${path}`);
  }
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value) search.set(name, value);
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
