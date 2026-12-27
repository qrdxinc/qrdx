import "server-only";

import { unstable_cache } from "next/cache";
import { OFFICIAL_FRAME_COLLECTIONS } from "qrdx";
import {
  findOfficialFrame,
  officialFramePreview,
} from "@/lib/community/catalog";
import { listFrames, listItems, listScenes } from "@/lib/community/queries";
import { COMMUNITY_TAG } from "@/lib/community/store";
import {
  CARD_CACHE_KEY,
  type CommunityItemCard,
  type CommunityItemType,
  TYPE_SEGMENTS,
} from "@/lib/community/types";
import { viewerId } from "@/lib/community/viewer";

// One community gallery (/community/frames, /themes, /sekai, /templates,
// /collections, /kits): what its filters, sort, group and tag show. Shared by the page,
// which draws the first page, and the server action that loads the pages
// after it as someone scrolls (./actions.tsx).

export type GalleryType = CommunityItemType;
export type Filter = "all" | "official" | "community" | "mine" | "bookmarked";
export type Sort = "popular" | "newest" | "oldest";

export const FILTERS = [
  "all",
  "official",
  "community",
  "mine",
  "bookmarked",
] as const satisfies readonly Filter[];

export interface GalleryQuery {
  type: GalleryType;
  filter: Filter;
  sort: Sort;
  /** An official frame collection (frames only) */
  group: string | null;
  /** A tag (not frames: theirs are one-offs, they have groups) */
  tag: string | null;
}

const GALLERY_TYPES = [
  "frame",
  "theme",
  "scene",
  "collection",
  "page-template",
  "kit",
] as const satisfies readonly GalleryType[];

const first = (value: unknown): unknown =>
  Array.isArray(value) ? value[0] : value;

/**
 * The query in a gallery's search parameters (or a request's), with
 * anything unknown dropped: the page reads the URL, the server action the
 * values the browser sends back.
 */
export function parseGalleryQuery(
  type: unknown,
  params: Record<string, unknown>,
): GalleryQuery | null {
  const galleryType = GALLERY_TYPES.find((item) => item === type);
  if (!galleryType) return null;
  const from = first(params.from);
  const sortParam = first(params.sort);
  const groupParam = first(params.group);
  const tagParam = first(params.tag);
  const group =
    galleryType === "frame"
      ? (OFFICIAL_FRAME_COLLECTIONS.find((item) => item.id === groupParam)
          ?.id ?? null)
      : null;
  const tag =
    galleryType !== "frame" &&
    typeof tagParam === "string" &&
    tagParam.length > 0 &&
    tagParam.length <= 64
      ? tagParam
      : null;
  return {
    type: galleryType,
    // Bookmarks were once called saves: ?from=saved still lists them
    filter:
      FILTERS.find(
        (option) => option === (from === "saved" ? "bookmarked" : from),
      ) ?? "all",
    sort:
      sortParam === "newest" || sortParam === "oldest" ? sortParam : "popular",
    group,
    tag,
  };
}

/**
 * Cards per page. Page templates and kits draw a page preview each (tens
 * of kilobytes), so their pages are shorter: two rows.
 */
export const galleryPerPage = (type: GalleryType): number =>
  type === "page-template" || type === "kit" ? 6 : 24;

/** Groups hold official frames only. */
export const groupsApply = (query: GalleryQuery) =>
  query.type === "frame" &&
  (query.filter === "all" || query.filter === "official");

/** The group a card belongs to (official frames only). */
export const groupOf = (card: CommunityItemCard) =>
  card.isOfficial ? findOfficialFrame(card.slug)?.collection : undefined;

/** The gallery's link with some of its query changed (a new filter starts at page 1). */
export function galleryHref(
  query: GalleryQuery,
  next: Partial<Omit<GalleryQuery, "type"> & { page: number }> = {},
): string {
  const params = new URLSearchParams();
  const from = next.filter ?? query.filter;
  const sort = next.sort ?? query.sort;
  const group =
    next.group === undefined
      ? groupsApply(query)
        ? query.group
        : null
      : next.group;
  const tag = next.tag === undefined ? query.tag : next.tag;
  const page = next.page ?? 1;
  if (from !== "all") params.set("from", from);
  if (sort !== "popular") params.set("sort", sort);
  if (group && (from === "all" || from === "official")) {
    params.set("group", group);
  }
  if (tag) params.set("tag", tag);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  const base = `/community/${TYPE_SEGMENTS[query.type]}`;
  return search ? `${base}?${search}` : base;
}

/**
 * The canonical URL of a gallery page. Each page of the full list is its
 * own, so search engines reach the items past the first page; a filtered,
 * re-sorted or tagged view points at the full list's first page.
 */
export function galleryCanonical(query: GalleryQuery, page: number): string {
  const full =
    query.filter === "all" &&
    query.sort === "popular" &&
    query.group === null &&
    query.tag === null;
  return galleryHref(
    {
      type: query.type,
      filter: "all",
      sort: "popular",
      group: null,
      tag: null,
    },
    { page: full ? page : 1 },
  );
}

/** Names the list a query shows, for the infinite list's restore on Back. */
export const galleryListKey = (query: GalleryQuery) =>
  galleryHref(query).replace("/community/", "community:");

export interface GalleryCards {
  /** Every card of the type and filter, before the group and tag */
  cards: CommunityItemCard[];
  /** The cards the gallery shows, in order */
  shown: CommunityItemCard[];
  /** The visitor, for "mine" and "bookmarked" */
  userId: string | null;
}

async function listCards(
  type: GalleryType,
  filter: Filter,
  sort: Sort,
  userId: string | null,
): Promise<CommunityItemCard[]> {
  const official =
    filter === "official" ? true : filter === "community" ? false : undefined;
  const createdBy = filter === "mine" ? (userId ?? undefined) : undefined;
  const savedBy = filter === "bookmarked" ? (userId ?? undefined) : undefined;
  if (type === "frame") {
    return listFrames({ official, sort, createdBy, savedBy });
  }
  if (type === "scene") {
    return listScenes({ official, sort, createdBy, savedBy });
  }
  return listItems({ type, official, sort, createdBy, savedBy, limit: 200 });
}

// The data cache keeps items up to 2 MB, and the official frames' specs
// alone come close to that: their cards are cached without previews, which
// come back from the engine's catalogue after the cache is read.
const officialFrameOf = (card: CommunityItemCard) =>
  card.type === "frame" && card.isOfficial
    ? findOfficialFrame(card.slug)
    : undefined;

const withoutOfficialPreviews = (cards: CommunityItemCard[]) =>
  cards.map((card) =>
    officialFrameOf(card) ? { ...card, preview: {} } : card,
  );

const withOfficialPreviews = (cards: CommunityItemCard[]) =>
  cards.map((card) => {
    const frame = officialFrameOf(card);
    return frame ? { ...card, preview: officialFramePreview(frame) } : card;
  });

/**
 * A gallery's list for everyone (not "mine" or "bookmarked"), cached for a
 * minute like the overview's (lib/community/home.ts): the page and each
 * page the list loads after it read the same list, not one query each.
 */
const publicCards = unstable_cache(
  async (type: GalleryType, filter: Filter, sort: Sort) =>
    withoutOfficialPreviews(await listCards(type, filter, sort, null)),
  ["community-gallery", CARD_CACHE_KEY],
  { revalidate: 60, tags: [COMMUNITY_TAG] },
);

export async function galleryCards(query: GalleryQuery): Promise<GalleryCards> {
  const personal = query.filter === "mine" || query.filter === "bookmarked";
  const userId = personal ? await viewerId() : null;
  const cards = personal
    ? userId
      ? await listCards(query.type, query.filter, query.sort, userId)
      : []
    : withOfficialPreviews(
        await publicCards(query.type, query.filter, query.sort),
      );
  const activeGroup = groupsApply(query) ? query.group : null;
  const shown = cards.filter(
    (card) =>
      (!activeGroup || groupOf(card) === activeGroup) &&
      (!query.tag || card.tags.includes(query.tag)),
  );
  return { cards, shown, userId };
}
