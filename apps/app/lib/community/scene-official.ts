// The released QR Sekai scenes as official community items, from code (no
// database rows), the way the engine's official frames are: @qrdx's, each in
// its own look, each opening that scene on /sekai. Their names and their
// first lines are the scene page's English copy (messages/en.json,
// qrScenes.scenes); the community pages are in English.

import {
  RELEASED_SCENES,
  type ReleasedSceneId,
} from "@/components/scene/catalog";
import en from "@/messages/en.json";
import { OFFICIAL_CREATOR } from "./catalog";
import {
  officialSceneOf,
  officialScenePayload,
  sceneCardView,
} from "./scene-items";
import type {
  CommunityItemCard,
  CommunityItemDetail,
  CommunitySceneCard,
} from "./types";

const COPY = en.qrScenes.scenes as Record<
  string,
  { name: string; line: string } | undefined
>;

/** A scene's first sentence: its line's opening, the rest is how it's drawn. */
function firstSentence(line: string): string {
  const end = line.indexOf(". ");
  return end === -1 ? line : line.slice(0, end + 1);
}

export function officialSceneCard(id: ReleasedSceneId): CommunityItemCard {
  const copy = COPY[id];
  return {
    id: null,
    type: "scene",
    slug: id,
    name: copy?.name ?? id,
    description: copy ? firstSentence(copy.line) : null,
    creator: OFFICIAL_CREATOR,
    isOfficial: true,
    version: 1,
    likeCount: 0,
    saveCount: 0,
    useCount: 0,
    tags: [],
    publishedAt: null,
    preview: {},
    scene: sceneCardView(officialScenePayload(id), {
      slug: id,
      official: true,
      picture: null,
    }),
  };
}

export function officialSceneDetail(id: ReleasedSceneId): CommunityItemDetail {
  return {
    ...officialSceneCard(id),
    apply: {},
    contentTypes: [],
    scanScore: null,
    remixedFromLabel: null,
    isLikedByMe: false,
    isSavedByMe: false,
    isMine: false,
  };
}

/** The ten released scenes, in the picker's order. */
export const officialSceneCards = (): CommunityItemCard[] =>
  RELEASED_SCENES.map(officialSceneCard);

/** An official scene item by its slug (the scene's id), or null. */
export function findOfficialScene(slug: string): CommunityItemDetail | null {
  const id = officialSceneOf(slug);
  return id ? officialSceneDetail(id) : null;
}

const EDITOR = en.qrScenes.editor as {
  lights: Record<string, string>;
  backdrops: Record<string, string>;
  colours: Record<string, Record<string, string> | undefined>;
};

/** What a scene item's page lists about it, in the page's English. */
export function sceneFacts(scene: CommunitySceneCard): {
  scene: string | null;
  colour: string;
  light: string;
  backdrop: string;
} {
  return {
    scene: scene.base ? (COPY[scene.base]?.name ?? scene.base) : null,
    colour:
      scene.paletteName ??
      (scene.base ? EDITOR.colours[scene.base]?.[scene.colour] : undefined) ??
      scene.colour,
    light: EDITOR.lights[scene.light] ?? scene.light,
    backdrop: EDITOR.backdrops[scene.backdrop] ?? scene.backdrop,
  };
}
