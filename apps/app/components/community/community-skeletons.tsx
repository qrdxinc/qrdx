// What a community view shows while it loads: the view itself, drawn from
// sample cards and measured into a skeleton (components/clean/skeleton.tsx),
// a square bar over each line and block in one shimmer, so it takes the
// view's room line for line and nothing moves when the view arrives. The
// samples are the real rows (./row-section.tsx), gallery frame
// (./browse-layout.tsx) and sidebar rows, with cards built from the classes
// the server's cards use (./card-layout.ts, ./item-card.tsx,
// ./maker-card.tsx), minus what costs: no designs on the stages, no links,
// no likes looked up. Their words are never shown, only their length.
// Shown by the views' loading.tsx files and, the moment a tab is chosen, by
// the shared header (./community-shell.tsx); a row that loads later
// (./deferred-community.tsx) stands in with one of its rows. No
// "use client": the server draws them for loading.tsx, the browser for a
// tab still loading.

import { cn } from "@repo/design-system/lib/utils";
import { Archive, Heart } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { PageSkeleton } from "@/components/clean/skeleton";
import { TOP_TITLES } from "@/lib/community/home-sections";
import { TYPE_LABELS } from "@/lib/community/types";
import { GALLERY_FRAME } from "./browse-geometry";
import { BrowseLayout } from "./browse-layout";
import {
  GALLERY_GRID,
  HowToPublish,
  SidebarRow,
  SidebarSection,
  SortMenu,
} from "./browse-sidebar";
import {
  CARD_ART,
  CARD_FRAME,
  CARD_LINE,
  CARD_TEXT,
  MAKER_CARD,
  RAIL,
  RAIL_CARD,
  RAIL_MAKER,
  RAIL_RANKED,
  RANK_ROOM,
  RANK_ROOM_WIDE,
  REACTION_BUTTON,
  REACTION_COUNT,
  TYPE_CHIP,
} from "./card-layout";
import { type CommunityTab, typeOfTab } from "./community-views";
import { CreatorAvatar, CreatorLine } from "./creator-line";
import { RowSection } from "./row-section";

/** A card's sample: what its caption says, typical in length. */
interface SampleItem {
  name: string;
  creator: string;
  official?: boolean;
  likes: number;
  bookmarks: number;
}

/**
 * Cards as the community's usually read: members' themes and pages, and
 * QRdx's frames (which have no likes or bookmarks on their cards).
 */
const SAMPLE_ITEMS: SampleItem[] = [
  { name: "Classic", creator: "Noor Haddad", likes: 30, bookmarks: 20 },
  {
    name: "Wi-Fi card",
    creator: "QRdx",
    official: true,
    likes: 0,
    bookmarks: 0,
  },
  { name: "Harbor", creator: "Ravi Menon", likes: 28, bookmarks: 18 },
  { name: "Terracotta", creator: "June Park", likes: 27, bookmarks: 17 },
  {
    name: "Order at table",
    creator: "QRdx",
    official: true,
    likes: 0,
    bookmarks: 0,
  },
  { name: "Event tickets", creator: "Teo Rossi", likes: 12, bookmarks: 24 },
];

/** A sample's creator, as CreatorLine and CreatorAvatar take one. */
const creatorOf = (name: string, official = false) => ({
  profileId: null,
  handle: official ? null : name.toLowerCase().replace(/\s+/g, ""),
  displayName: name,
  avatarUrl: null,
  official,
  verified: official,
});

/** The sample at `index`, round the list. */
const sampleAt = (index: number) =>
  SAMPLE_ITEMS[index % SAMPLE_ITEMS.length] as SampleItem;

/** Members, for the makers' row (QRdx isn't one). */
const MEMBERS = SAMPLE_ITEMS.filter((item) => !item.official);

/**
 * A card as ItemCard (./item-card.tsx) draws it: the stage with the type
 * mark in its corner, the name with its likes and bookmarks (members'
 * items), the creator.
 */
export function SampleCard({ item }: { item: SampleItem }) {
  return (
    <article className={CARD_FRAME}>
      <div className="relative">
        <div className={CARD_ART} />
        <div className={cn(TYPE_CHIP, "absolute top-2.5 inset-e-2.5 z-20")} />
      </div>
      <div className={cn(CARD_TEXT, "relative z-20")}>
        <div className={CARD_LINE}>
          <span className="min-w-0 text-sm font-medium text-pretty">
            {item.name}
          </span>
          {!item.official && (
            <span className="flex shrink-0 items-center gap-0.5">
              <span className={REACTION_BUTTON}>
                <Heart aria-hidden className="size-4" />
                {REACTION_COUNT.format(item.likes)}
              </span>
              <span className={REACTION_BUTTON}>
                <Archive aria-hidden className="size-4" />
                {REACTION_COUNT.format(item.bookmarks)}
              </span>
            </span>
          )}
        </div>
        <div className={cn(CARD_LINE, "text-muted-foreground text-xs")}>
          <CreatorLine
            className="min-w-0"
            creator={creatorOf(item.creator, item.official)}
            handle={false}
            link={false}
          />
        </div>
      </div>
    </article>
  );
}

/** A member in the makers' row, as MakerCard (./maker-card.tsx) draws one. */
function SampleMaker({ item }: { item: SampleItem }) {
  const t = useTranslations("community.makerCard");
  const creator = creatorOf(item.creator);
  return (
    <div className={MAKER_CARD}>
      <CreatorAvatar
        className="size-14"
        creator={creator}
        initialsClassName="text-base font-medium"
      />
      <span className="flex w-full min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">
          {creator.displayName}
        </span>
        <span className="text-muted-foreground truncate text-xs">
          @{creator.handle}
        </span>
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {t("itemsAndSaves", { items: 12, saves: item.likes * 4 })}
      </span>
    </div>
  );
}

/**
 * An overview row's cards (lib/community/home.ts) as CardRail lays them
 * out, without its arrows (they come with the row).
 */
export function SampleRow({
  count,
  kind,
}: {
  count: number;
  kind: "cards" | "ranked" | "makers";
}) {
  return (
    <div className="relative">
      <ol className={RAIL}>
        {Array.from({ length: count }, (_, index) => {
          if (kind === "makers") {
            return (
              <li className={RAIL_MAKER} key={index}>
                <SampleMaker
                  item={MEMBERS[index % MEMBERS.length] as SampleItem}
                />
              </li>
            );
          }
          const item = sampleAt(index);
          // A ranked card leaves its numeral's room; the numeral itself
          // comes with the row.
          const rank = index + 1;
          return (
            <li
              className={
                kind === "ranked"
                  ? cn(RAIL_RANKED, rank >= 10 ? RANK_ROOM_WIDE : RANK_ROOM)
                  : RAIL_CARD
              }
              key={index}
            >
              <SampleCard item={item} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** "Loading" for screen readers, in a view's skeleton. */
function useLoadingLabel() {
  return useTranslations("community.more")("loading");
}

/**
 * The overview while it loads: its first rows as they usually come
 * (lib/community/home-sections.ts, SECTION_ORDER), two ranked, then cards.
 */
export function OverviewSkeleton() {
  const label = useLoadingLabel();
  const rows = [
    { ...TOP_TITLES.day, href: "/community/all?period=day", kind: "ranked" },
    {
      title: "Trending this week",
      sub: "Bookmarked, used and remixed most in the last 7 days",
      href: "/community/all?sort=trending&period=week",
      kind: "ranked",
    },
    {
      title: "Staff picks",
      sub: "Chosen by the QRdx team",
      href: "/community/all?sort=newest&from=picks",
      kind: "cards",
    },
  ] as const;
  return (
    <PageSkeleton label={label}>
      {rows.map((row) => (
        <RowSection
          href={row.href}
          key={row.title}
          sub={row.sub}
          title={row.title}
        >
          <SampleRow count={6} kind={row.kind} />
        </RowSection>
      ))}
    </PageSkeleton>
  );
}

/** A sidebar's rows: the filters (the first in use), then one section. */
function SampleSidebar({
  filters,
  sections,
}: {
  filters: string[];
  sections: { title: string; rows: [string, number?][]; active?: number }[];
}) {
  return (
    <>
      {filters.map((filter, index) => (
        <SidebarRow active={index === 0} key={filter} strong>
          {filter}
        </SidebarRow>
      ))}
      {sections.map((section) => (
        <SidebarSection key={section.title} title={section.title}>
          {section.rows.map(([name, count], index) => (
            <SidebarRow
              active={index === section.active}
              count={count}
              key={name}
            >
              {name}
            </SidebarRow>
          ))}
        </SidebarSection>
      ))}
    </>
  );
}

/** A gallery's groups (official frames) or tags, with typical counts. */
const SAMPLE_GROUPS: [string, number][] = [
  ["Call to action", 134],
  ["Holidays", 283],
  ["Seasons", 60],
  ["Food & drink", 71],
  ["Shops & packaging", 48],
  ["Beauty & wellness", 36],
  ["Events & weddings", 52],
  ["Places & Wi-Fi", 44],
];
const SAMPLE_TAGS: [string, number][] = [
  ["blue", 4],
  ["minimal", 3],
  ["restaurant", 3],
  ["dots", 2],
  ["black and white", 2],
  ["rounded", 1],
];

/** Cards in a gallery's skeleton: two full rows on a wide screen. */
const GALLERY_CARDS = 6;

/**
 * A gallery while it loads (frames, themes, collections, page templates,
 * kits, or "All"): its frame (./browse-layout.tsx) with the sidebar, the
 * toolbar and the grid, as the gallery's page draws them.
 */
export function GallerySkeleton({ view }: { view: CommunityTab }) {
  const label = useLoadingLabel();
  const type = typeOfTab(view);
  const cards = Array.from({ length: GALLERY_CARDS }, (_, index) =>
    sampleAt(index),
  );
  // "All" (app/(app)/(home)/community/all/page.tsx): its sorts, periods and
  // sources, a heading for a toolbar, and the cards in a list.
  if (!type) {
    return (
      <PageSkeleton className={GALLERY_FRAME} label={label}>
        <BrowseLayout
          sheetTitle="Everything"
          sidebar={
            <SampleSidebar
              filters={["Most bookmarked", "Trending", "Newest"]}
              sections={[
                {
                  title: "Period",
                  rows: [
                    ["Today"],
                    ["This week"],
                    ["This month"],
                    ["All time"],
                  ],
                  active: 3,
                },
                {
                  title: "From",
                  rows: [["Everyone"], ["Members"], ["QRdx"], ["Staff picks"]],
                  active: 0,
                },
              ]}
            />
          }
          toolbar={
            <h2 className="text-lg font-semibold tracking-tight">
              Most bookmarked of all time
            </h2>
          }
        >
          <ol className={GALLERY_GRID}>
            {cards.map((item, index) => (
              <li key={index}>
                <SampleCard item={item} />
              </li>
            ))}
          </ol>
        </BrowseLayout>
      </PageSkeleton>
    );
  }
  // A gallery (app/(app)/(home)/community/[type]/(gallery)/page.tsx).
  const many = TYPE_LABELS[type].many.toLowerCase();
  const makes = type === "collection" || type === "kit";
  return (
    <PageSkeleton className={GALLERY_FRAME} label={label}>
      <BrowseLayout
        aside={
          // Its popover never opens here: the button alone
          <HowToPublish
            label={makes ? "How to make one" : undefined}
            title={TYPE_LABELS[type].many}
          >
            {null}
          </HowToPublish>
        }
        sheetTitle={TYPE_LABELS[type].many}
        sidebar={
          <SampleSidebar
            filters={[
              `All ${many}`,
              "From QRdx",
              "From the community",
              `My ${many}`,
              `Bookmarked ${many}`,
            ]}
            sections={[
              type === "frame"
                ? { title: "Groups", rows: SAMPLE_GROUPS }
                : { title: "Tags", rows: SAMPLE_TAGS },
            ]}
          />
        }
        toolbar={<SortMenu groups={[]} label="Popular" />}
      >
        <div className={GALLERY_GRID}>
          {cards.map((item, index) => (
            <SampleCard item={item} key={index} />
          ))}
        </div>
      </BrowseLayout>
    </PageSkeleton>
  );
}

/** The skeleton for a view. */
export function ViewSkeleton({ view }: { view: CommunityTab }) {
  return view === "home" ? (
    <OverviewSkeleton />
  ) : (
    <GallerySkeleton view={view} />
  );
}
