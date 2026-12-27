// QR Sekai scenes as community items (type "scene", /community/sekai): what
// an item stores, how it's checked before anything is written, and how the
// community pages and /sekai read it. An item is a scene with its look and
// never a link: whoever uses it puts their own link on it.
//
// A payload is either a built-in scene (one of RELEASED_SCENES) or a copy of
// a generated scene's spec, with a palette, a light and a backdrop. A copy
// carries its own seed (12 base62 characters, drawn as `gen:<seed>`, the
// way a generated scene is drawn from its public id) and the safety level
// the server's scan check settled on for that seed, so it survives the
// generated scene being deleted and never names it.
//
// Pure: no database, no three.js, no Node APIs; safe in the browser.

import { z } from "zod";
import {
  BACKDROP_IDS,
  type BackdropId,
  defaultChoice,
  generatedChoice,
  HERO_CHOICES,
  LIGHT_IDS,
  type LightId,
  RELEASED_SCENES,
  type ReleasedSceneId,
  resolveChoice,
  type SceneChoice,
  toSafetyLevel,
} from "@/components/scene/catalog";
import {
  LABEL_PATTERN,
  type SceneSpec,
  SPEC_LIMITS,
  sceneSpecSchema,
} from "@/components/scene/generated/spec";
import { SWATCHES } from "@/components/scene/swatches";
import { encodeCommunityQuery, encodeSceneQuery } from "@/lib/scene-link";
import type { CommunitySceneCard } from "./types";

/** A copy's seed: 12 base62 characters, like a generated scene's public id. */
export const SCENE_SEED_PATTERN = /^[0-9A-Za-z]{12}$/;

/** An item's slug as the share link carries it (lib/community/publish.ts itemSlug). */
export const SCENE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,95}$/;

const look = {
  colour: z.string().min(1).max(32),
  light: z.enum(LIGHT_IDS),
  backdrop: z.enum(BACKDROP_IDS),
};

/** A built-in scene in a palette, a light and a backdrop. */
export const builtInScenePayloadSchema = z
  .object({
    scene: z
      .object({ kind: z.literal("built-in"), id: z.enum(RELEASED_SCENES) })
      .strict(),
    ...look,
  })
  .strict()
  .superRefine((payload, ctx) => {
    const colours = HERO_CHOICES[payload.scene.id].colours as readonly string[];
    if (!colours.includes(payload.colour)) {
      ctx.addIssue({
        code: "custom",
        path: ["colour"],
        message: `${payload.colour} isn't one of the ${payload.scene.id}'s palettes`,
      });
    }
  });

/** A copy of a generated scene's spec, its seed and safety level, in a look. */
export const generatedScenePayloadSchema = z
  .object({
    scene: z
      .object({
        kind: z.literal("generated"),
        seed: z.string().regex(SCENE_SEED_PATTERN),
        safety: z.number().int().min(0).max(3),
        spec: sceneSpecSchema,
      })
      .strict(),
    ...look,
  })
  .strict()
  .superRefine((payload, ctx) => {
    const index = /^p([0-2])$/.exec(payload.colour)?.[1];
    if (
      index === undefined ||
      Number(index) >= payload.scene.spec.palettes.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["colour"],
        message: `${payload.colour} isn't one of the scene's palettes`,
      });
    }
  });

export const scenePayloadSchema = z.union([
  builtInScenePayloadSchema,
  generatedScenePayloadSchema,
]);

export type BuiltInScenePayload = z.infer<typeof builtInScenePayloadSchema>;
export type GeneratedScenePayload = z.infer<typeof generatedScenePayloadSchema>;
export type ScenePayload = z.infer<typeof scenePayloadSchema>;

/** A stored payload, checked again on the way out; null when it no longer parses. */
export function readScenePayload(raw: unknown): ScenePayload | null {
  const parsed = scenePayloadSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** What /sekai draws for a payload: the built-in combination, or the copy by its seed. */
export function sceneChoiceOf(payload: ScenePayload): SceneChoice {
  if (payload.scene.kind === "built-in") {
    return resolveChoice({
      scene: payload.scene.id,
      colour: payload.colour,
      light: payload.light,
      backdrop: payload.backdrop,
    });
  }
  return generatedChoice(payload.scene.seed, {
    backdrop: payload.backdrop,
    colour: payload.colour,
    light: payload.light,
    safety: toSafetyLevel(payload.scene.safety),
  });
}

/** The palette's three colours (a dark top, the light floor, an accent). */
export function sceneSwatch(payload: ScenePayload): [string, string, string] {
  if (payload.scene.kind === "built-in") {
    return (
      SWATCHES[payload.scene.id][payload.colour] ??
      SWATCHES[payload.scene.id][defaultChoice(payload.scene.id).colour] ?? [
        "#1f1f1f",
        "#f7f1e3",
        "#155dfc",
      ]
    );
  }
  const palette =
    payload.scene.spec.palettes[Number(payload.colour.slice(1))] ??
    payload.scene.spec.palettes[0];
  return palette ? [...palette.family] : ["#1f1f1f", "#f7f1e3", "#155dfc"];
}

/** A generated copy's palette name (the scene's own word, never translated). */
export function scenePaletteName(payload: ScenePayload): string | null {
  if (payload.scene.kind !== "generated") return null;
  return (
    payload.scene.spec.palettes[Number(payload.colour.slice(1))]?.name ?? null
  );
}

/**
 * What two payloads are duplicates by: what's drawn. A copy's seed and
 * safety (a new seed each publish) and its words (the item's own) are left
 * out, so the same scene in the same look can't go in twice.
 */
export function sceneDuplicateKey(payload: ScenePayload): unknown {
  if (payload.scene.kind === "built-in") return payload;
  const {
    name: _name,
    line: _line,
    safety: _safety,
    ...drawn
  } = payload.scene.spec;
  return {
    scene: {
      kind: "generated",
      spec: {
        ...drawn,
        palettes: drawn.palettes.map(({ name: _n, ...palette }) => palette),
      },
    },
    colour: payload.colour,
    light: payload.light,
    backdrop: payload.backdrop,
  };
}

/** The line every community copy carries: the original's stays private. */
export const COMMUNITY_SCENE_LINE = "A scene from the QRdx community.";

/** A copy's name when the item's own doesn't fit a scene label. */
export const COMMUNITY_SCENE_NAME = "Community scene";

/**
 * A generated spec as the community gets it: its name is the item's (when
 * it fits a scene's label, else a neutral one), its line a neutral one, so
 * nothing the AI wrote from the person's description goes public unless
 * they write it again. Its palette names stay (each is checked like the
 * item's text when it's published).
 */
export function publicSpec(spec: SceneSpec, itemName: string): SceneSpec {
  const name = itemName.trim();
  const fits =
    name.length >= 2 &&
    name.length <= SPEC_LIMITS.nameMax &&
    LABEL_PATTERN.test(name);
  return {
    ...spec,
    name: fits ? name : COMMUNITY_SCENE_NAME,
    line: COMMUNITY_SCENE_LINE,
  };
}

// ── The official items: the released scenes, from code ─────────────────────

/** A built-in scene's own look: what its official item holds. */
export function officialScenePayload(id: ReleasedSceneId): BuiltInScenePayload {
  const choice = defaultChoice(id);
  return {
    scene: { kind: "built-in", id },
    colour: choice.colour,
    light: choice.light,
    backdrop: choice.backdrop as BackdropId,
  };
}

/** Whether a built-in payload is its scene's own look (the official item). */
export function isOfficialLook(payload: ScenePayload): boolean {
  if (payload.scene.kind !== "built-in") return false;
  const own = officialScenePayload(payload.scene.id);
  return (
    own.colour === payload.colour &&
    own.light === payload.light &&
    own.backdrop === payload.backdrop
  );
}

/** The official item of a released scene, by its slug (the scene's id). */
export const officialSceneOf = (slug: string): ReleasedSceneId | null =>
  (RELEASED_SCENES as readonly string[]).includes(slug)
    ? (slug as ReleasedSceneId)
    : null;

/** A built-in scene's stills (public/images/qr-scenes): the card's and the larger one. */
export const builtInStills = (id: ReleasedSceneId) => ({
  card: `/images/qr-scenes/${id}-card.webp`,
  still: `/images/qr-scenes/${id}-example.webp`,
});

export type { BackdropId, LightId };

// ── The card's picture (lib/community/scene-pictures.ts stores it) ────────

/** The picture the publisher's browser takes of the scene at an angle: px square. */
export const SCENE_CARD_PICTURE_PX = 720;

/** The most a picture sent to the server may weigh. */
export const SCENE_CARD_PICTURE_MAX_BYTES = 900_000;

/** The types the browser may send it in (WebP where it can make one). */
export const SCENE_CARD_PICTURE_TYPES = ["image/webp", "image/jpeg"] as const;

// ── The card: what the community pages draw ────────────────────────────────

/**
 * Where "Use this scene" opens /sekai: a built-in combination by its plain
 * query (with `from`, a member's item, so publishing it again credits
 * theirs), a generated copy by its item (`c`).
 */
export function sceneHref(
  payload: ScenePayload,
  slug: string,
  official: boolean,
): string {
  const choice = sceneChoiceOf(payload);
  if (payload.scene.kind === "generated") {
    return `/sekai${encodeCommunityQuery(slug, choice)}`;
  }
  const query = encodeSceneQuery(choice);
  return official ? `/sekai${query}` : `/sekai${query}&from=${slug}`;
}

/** A scene item's card view, from its payload and its stored picture's address. */
export function sceneCardView(
  payload: ScenePayload,
  options: { slug: string; official: boolean; picture: string | null },
): CommunitySceneCard {
  const stills =
    payload.scene.kind === "built-in" && options.official
      ? builtInStills(payload.scene.id)
      : null;
  const picture = options.picture ?? stills?.card ?? null;
  return {
    kind: payload.scene.kind,
    base: payload.scene.kind === "built-in" ? payload.scene.id : null,
    colour: payload.colour,
    light: payload.light,
    backdrop: payload.backdrop,
    swatch: sceneSwatch(payload),
    paletteName: scenePaletteName(payload),
    picture,
    still: stills?.still ?? picture,
    href: sceneHref(payload, options.slug, options.official),
  };
}

// ── /sekai's view of a member's scene (app/api/sekai/community) ────────────

/** A member's scene item as /sekai picks it: its look, its picture, its maker. */
export interface CommunitySceneEntry {
  slug: string;
  name: string;
  description: string | null;
  /** "@handle", or the maker's display name */
  by: string;
  payload: ScenePayload;
  swatch: [string, string, string];
  /** The card's picture; null: the swatch stands in */
  picture: string | null;
  /** The item's page in the community */
  page: string;
  likeCount: number;
  useCount: number;
}

/** GET /api/sekai/community */
export interface CommunitySceneShelf {
  items: CommunitySceneEntry[];
}
