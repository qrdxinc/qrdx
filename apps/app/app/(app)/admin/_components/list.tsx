import { Button } from "@repo/design-system/components/ui/button";
import { TableHead } from "@repo/design-system/components/ui/table";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown, ArrowSwapVertical, ArrowUp } from "iconsax-reactjs";
import Link from "next/link";
import type { ReactNode } from "react";
import { type ListSort, nextSort, type SortKeys } from "../_lib/list-sort";

// An admin page's main list, the same way on every page: the bar (its
// filters, its own search where it has one), the table with sortable heads
// and the row's actions in one last column, then the pager (./pager.tsx).
// On phones (styles/clean-admin.css .qad-stack) each row stacks as label
// and value: cells carry their column's name in `data-label`.

/** The bar over a list, pinned under the top bar: filters at the start, the list's own search at the end. */
export function ListBar({
  children,
  search,
}: {
  /** The filters: FilterLinks. */
  children?: ReactNode;
  /** The list's own search: a GET form written in the page (its action a literal path). */
  search?: ReactNode;
}) {
  return (
    <div className="qd-bar qad-listbar">
      {children && <div className="qad-filters">{children}</div>}
      {search}
    </div>
  );
}

/** Filters as joined links, the one in use marked current. */
export function FilterLinks({
  label,
  items,
}: {
  /** What the filters choose, for screen readers ("Status"). */
  label: string;
  items: { href: string; label: ReactNode; current: boolean; key?: string }[];
}) {
  return (
    <nav aria-label={label} className="qd-seg">
      {items.map((item) => (
        <Link
          aria-current={item.current ? "page" : undefined}
          href={item.href}
          key={item.key ?? item.href}
          scroll={false}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * A list's own search fields, inside the page's GET form to the list: the
 * term in `name`, the list's other filters kept as hidden fields, so a new
 * search starts on page one.
 */
export function ListSearchFields({
  label,
  placeholder,
  value,
  name = "q",
  keep = {},
  button = "Search",
}: {
  label: string;
  placeholder: string;
  value?: string;
  name?: string;
  keep?: Record<string, string | undefined>;
  button?: string;
}) {
  return (
    <>
      {Object.entries(keep).map(([key, kept]) =>
        kept ? <input key={key} name={key} type="hidden" value={kept} /> : null,
      )}
      <input
        aria-label={label}
        autoComplete="off"
        defaultValue={value}
        enterKeyHint="search"
        maxLength={200}
        name={name}
        placeholder={placeholder}
        type="search"
      />
      <Button type="submit" variant="outline">
        {button}
      </Button>
    </>
  );
}

/**
 * A column head that sorts the list: pressed, it sorts by its column (the
 * other way round if it already does). `hrefFor` makes the list's URL for
 * an order, with the list's filters kept and its page dropped.
 */
export function SortHead<K extends string>({
  label,
  column,
  sort,
  keys,
  hrefFor,
  className,
  wide = false,
}: {
  label: string;
  column: K;
  sort: ListSort<K>;
  keys: SortKeys<K>;
  hrefFor: (sort: ListSort<K>) => string;
  className?: string;
  /** A column the row can do without: it goes between 1024 and 1279 px (styles/clean-admin.css). */
  wide?: boolean;
}) {
  const active = sort.key === column;
  const ascending = sort.dir === "asc";
  const Icon = active ? (ascending ? ArrowUp : ArrowDown) : ArrowSwapVertical;
  return (
    <TableHead
      aria-sort={active ? (ascending ? "ascending" : "descending") : undefined}
      className={className}
      data-wide={wide ? "" : undefined}
    >
      <Link
        className="qad-sort"
        data-active={active ? "" : undefined}
        href={hrefFor(nextSort(sort, column, keys))}
        scroll={false}
      >
        {label}
        <Icon aria-hidden />
      </Link>
    </TableHead>
  );
}

/** The last column's head: the row's actions, named for screen readers only. */
export function ActionsHead() {
  return (
    <TableHead className="qad-actions-col">
      <span className="sr-only">Actions</span>
    </TableHead>
  );
}

/** A row's actions, at the end of the row (under it on phones). */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="qad-actions">{children}</div>;
}

/** The list's table: ruled rows that stack on phones. */
export const LIST_TABLE = "qad-stack";
export const LIST_WRAP = "qad-table";

/** A part's quiet line: nothing to show, or what went wrong. */
export function Quiet({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={cn("qad-quiet", className)}>{children}</p>;
}
