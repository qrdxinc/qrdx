import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CreatorLine } from "@/components/community/creator-line";
import { ItemGrid } from "@/components/community/item-card";
import {
  ItemPages,
  pageOf,
  pageParam,
} from "@/components/community/item-pages";
import {
  normalizeHandle,
  profileCanonical,
  profileHref,
} from "@/lib/community/handles";
import { LICENSE_SHORT } from "@/lib/community/licence";
import { getProfileByHandle } from "@/lib/community/queries";
import {
  type CommunityItemType,
  TYPE_LABELS,
  typeFromSegment,
} from "@/lib/community/types";
import { createMetadata } from "@/lib/metadata";

// A creator's public profile: /community/@handle (rewritten here in
// next.config.ts; a folder named @x would be a parallel route slot).

const loadProfile = cache(async (raw: string) => {
  const handle = normalizeHandle(decodeURIComponent(raw));
  return handle ? getProfileByHandle(handle) : null;
});

/** The tab in `?type=` (a gallery segment, "templates"), if it names one. */
const tabOf = (value: string | string[] | undefined) =>
  typeof value === "string" ? typeFromSegment(value) : null;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const profile = await loadProfile((await params).handle);
  if (!profile?.creator.handle) return {};
  const query = await searchParams;
  return createMetadata({
    title: `${profile.creator.displayName} (@${profile.creator.handle}) | Community`,
    description: `QR code frames and themes by ${profile.creator.displayName} on QRdx.`,
    path: profileCanonical(
      profile.creator.handle,
      tabOf(query.type),
      pageParam(query.page),
    ),
  });
}

const NUMBER = new Intl.NumberFormat("en");

export default async function CreatorProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await loadProfile((await params).handle);
  if (!profile?.creator.handle) notFound();
  const query = await searchParams;
  const tab = tabOf(query.type);
  const counts = new Map<CommunityItemType, number>();
  for (const item of profile.items) {
    counts.set(item.type, (counts.get(item.type) ?? 0) + 1);
  }
  const listed = tab
    ? profile.items.filter((item) => item.type === tab)
    : profile.items;
  const { page, pages, items } = pageOf(listed, pageParam(query.page));
  const handle = profile.creator.handle;
  const tabs: { id: CommunityItemType | null; label: string; count: number }[] =
    [
      { id: null, label: "All", count: profile.items.length },
      ...(["frame", "theme", "collection", "page-template", "kit"] as const)
        .filter((type) => counts.get(type))
        .map((type) => ({
          id: type,
          label: TYPE_LABELS[type].many,
          count: counts.get(type) ?? 0,
        })),
    ];

  return (
    <main className="w-full">
      <section className="hc-row">
        <div className="hc-in qx-cm-profile space-y-4">
          <CreatorLine creator={profile.creator} link={false} size="lg" />
          {profile.creator.official && (
            <p className="text-muted-foreground text-sm">
              Made and checked by the QRdx team.
            </p>
          )}
          {profile.bio && (
            <p className="text-muted-foreground max-w-xl text-sm">
              {profile.bio}
            </p>
          )}
          <p className="text-muted-foreground text-sm tabular-nums">
            {NUMBER.format(profile.itemCount)}{" "}
            {profile.itemCount === 1 ? "item" : "items"} ·{" "}
            {NUMBER.format(profile.useCount)}{" "}
            {profile.useCount === 1 ? "use" : "uses"} ·{" "}
            {NUMBER.format(profile.likeCount)}{" "}
            {profile.likeCount === 1 ? "like" : "likes"}
          </p>
          <p className="text-muted-foreground text-xs">{LICENSE_SHORT}</p>
        </div>
      </section>

      <nav aria-label="Item types" className="hc-row qx-cm-tabs">
        {/* The column draws the crossing marks; the row scrolls inside it,
            so its overflow can't cut them off */}
        <div className="hc-in">
          <div className="no-scrollbar relative -mb-px flex gap-1 overflow-x-auto px-3 sm:px-5">
            {tabs.map((entry) => {
              const active = entry.id === tab;
              const href = profileHref(handle, { tab: entry.id });
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className="relative shrink-0 px-3 transition-colors duration-150"
                  href={href}
                  key={entry.label}
                >
                  {entry.label}{" "}
                  <span className="text-muted-foreground tabular-nums">
                    {entry.count}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-0 bottom-0",
                      !active && "opacity-0",
                    )}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="hc-row">
        <div className="hc-in">
          {items.length > 0 ? (
            <div>
              <ItemGrid cards={items} eager={4} />
              <ItemPages
                href={(next) => profileHref(handle, { tab, page: next })}
                page={page}
                pages={pages}
              />
            </div>
          ) : (
            <p className="text-muted-foreground py-16 text-center text-sm">
              Nothing published here yet.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
