"use client";

import { SearchNormal1 } from "iconsax-reactjs";
import { usePathname, useSearchParams } from "next/navigation";

/** The search box over every admin page (a plain GET form), in the top bar. */
export function AdminSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const current = pathname === "/admin/search" ? (params.get("q") ?? "") : "";

  return (
    <search className="qad-search">
      <form action="/admin/search" method="get">
        <SearchNormal1 aria-hidden />
        <input
          aria-label="Search users, codes, pages, teams and apps"
          autoComplete="off"
          defaultValue={current}
          enterKeyHint="search"
          key={current}
          maxLength={200}
          name="q"
          placeholder="Search email, name, user id, short link, destination, team or client id"
          type="search"
        />
      </form>
    </search>
  );
}
