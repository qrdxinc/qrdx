// What the community pages show, shared by the server queries and the
// client components. Safe to import anywhere.
import type { BackdropId, LightId } from "@/components/scene/catalog";
import type { LandingPageContent } from "@/types/landing";
import type { ThemeStyles } from "@/types/theme";

export type CommunityItemType =
  | "frame"
  | "theme"
  | "collection"
  | "page-template"
  | "kit"
  // A QR Sekai scene with its look (lib/community/scene-items.ts)
  | "scene";

export const COMMUNITY_TYPES: CommunityItemType[] = [
  "frame",
  "theme",
  "collection",
  "page-template",
  "kit",
  "scene",
];

/**
 * The types the REST API, the MCP tools, the OpenAPI document and the SDKs
 * know (lib/community/api.ts). QR Sekai scenes stay out of them: a new value
 * in the API's type enum would break the SDKs' builds, and Generate isn't
 * offered there yet.
 */
export type ApiCommunityItemType = Exclude<CommunityItemType, "scene">;

export const API_COMMUNITY_TYPES: ApiCommunityItemType[] = [
  "frame",
  "theme",
  "collection",
  "page-template",
  "kit",
];

export const isApiCommunityType = (
  type: CommunityItemType,
): type is ApiCommunityItemType =>
  (API_COMMUNITY_TYPES as CommunityItemType[]).includes(type);

/** URL segment of each type: /community/frames/<slug> */
export const TYPE_SEGMENTS: Record<CommunityItemType, string> = {
  frame: "frames",
  theme: "themes",
  collection: "collections",
  "page-template": "templates",
  kit: "kits",
  scene: "sekai",
};

export const TYPE_LABELS: Record<
  CommunityItemType,
  { one: string; many: string }
> = {
  frame: { one: "Frame", many: "Frames" },
  theme: { one: "Theme", many: "Themes" },
  collection: { one: "Collection", many: "Collections" },
  "page-template": { one: "Page template", many: "Page templates" },
  kit: { one: "Kit", many: "Kits" },
  scene: { one: "Scene", many: "Scenes" },
};

export function typeFromSegment(segment: string): CommunityItemType | null {
  const entry = Object.entries(TYPE_SEGMENTS).find(([, s]) => s === segment);
  return entry ? (entry[0] as CommunityItemType) : null;
}

export const itemPath = (type: CommunityItemType, slug: string) =>
  `/community/${TYPE_SEGMENTS[type]}/${slug}`;

/** The AI art tab: the ready-made designs (lib/community/ready-art.ts). */
export const COMMUNITY_ART_HREF = "/community/ai-art";

export interface CommunityCreator {
  /** null for official frames the database doesn't hold */
  profileId: string | null;
  handle: string | null;
  displayName: string;
  avatarUrl: string | null;
  official: boolean;
  verified: boolean;
}

/**
 * The cards' shape, as a part of every cache key that holds cards: change
 * it when a card changes shape, so lists cached before aren't read as the
 * new shape (since v2 a collection's stack entries carry their type).
 */
export const CARD_CACHE_KEY = "cards-v2";

/**
 * A QR Sekai scene's card (type "scene"): what it's drawn from, its look,
 * its picture and where "Use this scene" opens /sekai.
 */
export interface CommunitySceneCard {
  /** A built-in scene in a look, or a copy of a generated one */
  kind: "built-in" | "generated";
  /** The built-in scene's id (built-in only) */
  base: string | null;
  colour: string;
  light: LightId;
  backdrop: BackdropId;
  /** The palette's three colours: a dark top, the light floor, an accent */
  swatch: [string, string, string];
  /** A generated copy's palette name (the scene's own word) */
  paletteName: string | null;
  /** A still at an angle for the card; null: the card shows the swatch */
  picture: string | null;
  /** A larger still for the item page (the official scenes'), else the card's */
  still: string | null;
  /** /sekai with this scene on its stage */
  href: string;
}

/**
 * One of a collection's items on the collection's card: its type, its
 * design and, for a page template, its page (server only, as on its card).
 */
export interface CommunityStackEntry {
  type: CommunityItemType;
  preview: ThemeStyles;
  page?: CommunityItemCard["page"];
}

/** One card in a grid or row. */
export interface CommunityItemCard {
  /** null: an official frame read from the engine (not in the database yet) */
  id: string | null;
  type: CommunityItemType;
  slug: string;
  name: string;
  description: string | null;
  creator: CommunityCreator;
  isOfficial: boolean;
  version: number;
  likeCount: number;
  saveCount: number;
  useCount: number;
  tags: string[];
  publishedAt: string | null;
  /** The design to draw on the card (frames on a plain code) */
  preview: ThemeStyles;
  /** Collections: their first few items, as their cards draw them */
  stack?: CommunityStackEntry[];
  /** Collections and kits: how many items they hold */
  itemCount?: number;
  /** Kits whose page template was removed: shown as no longer available */
  unavailable?: boolean;
  /** Kits: which of their entries is the page, the theme and the frame */
  kit?: { page?: string; theme?: string; frame?: string };
  /**
   * Page templates: the hosted page, scrubbed of personal data when it was
   * published. Server only: rendered as a preview, never sent to browsers.
   */
  page?: { type: string; content: LandingPageContent };
  /** QR Sekai scenes: what the card draws and where it opens */
  scene?: CommunitySceneCard;
}

export interface CommunityItemDetail extends CommunityItemCard {
  /** What "Use in editor" applies: a theme's style, or { frame } */
  apply: ThemeStyles;
  /** Content types a frame suits (empty: any) */
  contentTypes: string[];
  scanScore: number | null;
  /** Collections and kits: their items, in order */
  entries?: CommunityItemCard[];
  remixedFromLabel: string | null;
  /** The original's page while it's still in the community */
  remixedFrom?: { type: CommunityItemType; slug: string } | null;
  /** Published remixes of this item */
  remixCount?: number;
  isLikedByMe: boolean;
  isSavedByMe: boolean;
  /** The viewer published it (and may unpublish it) */
  isMine: boolean;
}

/** An item in a ranking, with what it was ranked by (saves, activity). */
export interface RankedCard {
  card: CommunityItemCard;
  count: number;
}

/** A member in the "Top makers" row. */
export interface CommunityMaker {
  creator: CommunityCreator;
  /** Their published items */
  itemCount: number;
  /** Saves on those items, all time */
  saveCount: number;
}

export interface CommunityProfileView {
  creator: CommunityCreator;
  bio: string | null;
  itemCount: number;
  likeCount: number;
  useCount: number;
  items: CommunityItemCard[];
}

/** Something a person can put in a collection or kit (create page). */
export interface BundleSource {
  id: string;
  type: CommunityItemType;
  slug: string;
  name: string;
  /** "@ana", or the display name without a handle */
  creator: string;
  /** The viewer published it */
  mine: boolean;
}
