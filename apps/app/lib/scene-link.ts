// The 3D scenes page's link rules (app/[lang]/(stage)/sekai,
// components/scene/qr-scenes-tool.tsx). Pure: no DOM, no three.js.
//
// The scene is a plain static code for the link exactly as typed (trimmed):
// never normalised, shortened or sent anywhere. A share link carries the
// combination in readable query parameters (?scene=cake&colour=berry&…) and
// the link in the URL hash (#link=…), which browsers never send to a server,
// so the link reaches no server log; nothing is stored. A generated scene's
// share link names it by its public id instead (?gen=…&s=…), and the page
// loads its spec (never the link) from the server; until Generate is
// released (SCENE_GENERATE_RELEASED) `gen` is ignored.

import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import {
  BACKDROP_IDS,
  type BackdropId,
  DEFAULT_HERO,
  generatedChoice,
  type HeroId,
  isReleasedScene,
  RELEASED_SCENES,
  resolveChoice,
  type SafetyLevel,
  type SceneChoice,
  toSafetyLevel,
} from "@/components/scene/catalog";
import { isGeneratedSceneId } from "@/components/scene/generated/spec";

/**
 * The scenes on the page, in the picker's order (components/scene/catalog.ts
 * RELEASED_SCENES). A link to any other scene opens the default one.
 */
export const SCENE_IDS = RELEASED_SCENES;

/** The scene a page opens on without one in its address. */
export const DEFAULT_SCENE: HeroId = DEFAULT_HERO;

/** Longest link a scene takes, in characters, so the code stays readable as a scene. */
export const SCENE_LINK_MAX = 300;

/**
 * The downloaded picture of a scene, px square (Stage.snapshot). At 1,200 px
 * the faced picture decodes with zbarimg; at 1,600 px and up the scenes' fine
 * detail starts to read as edges.
 */
export const SCENE_PICTURE_SIZE = 1200;

export type SceneLinkError = "empty" | "not-a-link" | "not-http" | "too-long";

export type SceneLinkResult =
  | { ok: true; link: string }
  | { ok: false; reason: SceneLinkError };

/** Whether `value` is the id of a scene on the page (a released one). */
export function isSceneId(value: unknown): value is HeroId {
  return isReleasedScene(value);
}

/**
 * Checks a typed link: an absolute http or https web address, written out
 * with its `//` (`https://…`), with no spaces inside and at most
 * SCENE_LINK_MAX characters. Anything else is refused (javascript:, data:,
 * mailto:, ftp:, relative paths, bare words and domains without a scheme).
 * The link comes back trimmed and otherwise exactly as typed.
 */
export function parseSceneLink(input: string): SceneLinkResult {
  const link = input.trim();
  if (!link) return { ok: false, reason: "empty" };
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { ok: false, reason: "not-a-link" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "not-http" };
  }
  // "https:example.com" and "https:/example.com" parse, but a phone may not
  // open them as typed; a space would end the link in some readers.
  if (!/^https?:\/\/[^/]/i.test(link) || /\s/.test(link) || !url.hostname) {
    return { ok: false, reason: "not-a-link" };
  }
  // Characters as people count them (an emoji is one), not UTF-16 units.
  if (Array.from(link).length > SCENE_LINK_MAX) {
    return { ok: false, reason: "too-long" };
  }
  return { ok: true, link };
}

/** The share link's hash: `#link=https%3A%2F%2F…`; none without a link (the page's example). */
export function encodeSceneHash({ link }: { link?: string }): string {
  return link ? `#${new URLSearchParams({ link }).toString()}` : "";
}

/**
 * Reads a share link's hash (with or without its `#`). Only a link that
 * passes parseSceneLink comes back. Links shared before the options moved to
 * the query carried the scene here too (`#scene=…&link=…`): a scene that is
 * still one of ours is read as well.
 */
export function decodeSceneHash(hash: string): {
  link?: string;
  scene?: HeroId;
} {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const result: { link?: string; scene?: HeroId } = {};
  const scene = params.get("scene");
  if (isSceneId(scene)) result.scene = scene;
  const typed = params.get("link");
  if (typed !== null) {
    const parsed = parseSceneLink(typed);
    if (parsed.ok) result.link = parsed.link;
  }
  return result;
}

/**
 * The query naming a combination: `?scene=cake&colour=berry&light=night&frame=ribbon&sky=petals&backdrop=night`,
 * or a generated scene's: `?gen=<id>&s=<safety>&colour=p<k>&backdrop=<id>`
 * (no scene, light, frame or sky: a generated scene is calm). A community
 * scene copied from a generated one (`community`, its item's slug) goes by
 * its item instead: `?c=<slug>&s=<safety>&colour=p<k>&light=…&backdrop=…`
 * (encodeCommunityQuery); the page loads the copy from the community.
 */
export function encodeSceneQuery(
  choice: SceneChoice,
  community?: string | null,
): string {
  if (choice.gen && community) return encodeCommunityQuery(community, choice);
  if (choice.gen) {
    const params = new URLSearchParams({
      gen: choice.gen,
      s: String(choice.safety ?? 0),
      colour: choice.colour,
      light: choice.light,
      backdrop: choice.backdrop,
    });
    return `?${params.toString()}`;
  }
  const params = new URLSearchParams({
    scene: choice.scene,
    colour: choice.colour,
    light: choice.light,
    frame: choice.frame,
    sky: choice.sky,
    backdrop: choice.backdrop,
  });
  return `?${params.toString()}`;
}

/**
 * A combination from a query (with or without its `?`); unknown values fall
 * back to defaults. A `gen` that is a public id (12 base62 characters) names
 * a generated scene: `s` (0 to 3, else 0), `colour` (`p0` to `p2`, else
 * `p0`), `light` (day, golden or night, else day) and `backdrop` come with
 * it and the built-in options are ignored. A
 * `gen` that isn't one is ignored, and the rest reads as before; so is any
 * `gen` while Generate isn't released.
 */
export function decodeSceneQuery(search: string): SceneChoice {
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  const gen = params.get("gen");
  if (SCENE_GENERATE_RELEASED && isGeneratedSceneId(gen)) {
    const s = params.get("s");
    const backdrop = params.get("backdrop");
    return generatedChoice(gen, {
      safety: s !== null && /^[0-3]$/.test(s) ? toSafetyLevel(Number(s)) : 0,
      // A palette that isn't p0 to p2 reads as p0 (generatedChoice)
      colour: params.get("colour") ?? undefined,
      // A light that isn't one reads as day (generatedChoice)
      light: params.get("light") ?? undefined,
      backdrop: (BACKDROP_IDS as readonly (string | null)[]).includes(backdrop)
        ? (backdrop as BackdropId)
        : undefined,
    });
  }
  return resolveChoice({
    scene: params.get("scene"),
    colour: params.get("colour"),
    light: params.get("light"),
    frame: params.get("frame"),
    sky: params.get("sky"),
    backdrop: params.get("backdrop"),
  });
}

// ── Community scenes (lib/community/scene-items.ts) ───────────────────────
//
// A community item made from a built-in scene opens as that combination's
// plain query (it can't go missing), with `from=<slug>` when it came from a
// member's item, so publishing it again credits theirs. One copied from a
// generated scene opens by its item: `?c=<slug>`, its safety level and its
// look. When the item has been taken out of the community the page says so
// and shows the built-in castle, as for a deleted generated scene.

/** An item's slug, as the community writes them (lib/community/publish.ts itemSlug). */
const COMMUNITY_SLUG = /^[a-z0-9][a-z0-9-]{0,95}$/;

/** Whether `value` can be a community item's slug. */
export const isCommunitySlug = (value: unknown): value is string =>
  typeof value === "string" && COMMUNITY_SLUG.test(value);

/** A community copy's query: `?c=<slug>&s=<safety>&colour=p<k>&light=…&backdrop=…`. */
export function encodeCommunityQuery(
  slug: string,
  choice: Pick<SceneChoice, "backdrop" | "colour" | "light" | "safety">,
): string {
  const params = new URLSearchParams({
    c: slug,
    s: String(choice.safety ?? 0),
    colour: choice.colour,
    light: choice.light,
    backdrop: choice.backdrop,
  });
  return `?${params.toString()}`;
}

/** What a community copy's query names: its item, and the look to show it in. */
export interface CommunitySceneRef {
  slug: string;
  safety: SafetyLevel;
  colour?: string;
  light?: string;
  backdrop?: BackdropId;
}

/**
 * The community copy a query names (`c`), or null. The look's values are
 * passed on as they are; generatedChoice keeps only those that fit, as for
 * `gen`. Read only while Generate is released, like `gen`.
 */
export function decodeCommunityQuery(search: string): CommunitySceneRef | null {
  if (!SCENE_GENERATE_RELEASED) return null;
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  const slug = params.get("c");
  if (!isCommunitySlug(slug)) return null;
  const s = params.get("s");
  const backdrop = params.get("backdrop");
  return {
    slug,
    safety: s !== null && /^[0-3]$/.test(s) ? toSafetyLevel(Number(s)) : 0,
    colour: params.get("colour") ?? undefined,
    light: params.get("light") ?? undefined,
    backdrop: (BACKDROP_IDS as readonly (string | null)[]).includes(backdrop)
      ? (backdrop as BackdropId)
      : undefined,
  };
}

/** The member's item a built-in combination was opened from (`from`), or null. */
export function decodeSceneOrigin(search: string): string | null {
  const from = new URLSearchParams(search.replace(/^\?/, "")).get("from");
  return isCommunitySlug(from) ? from : null;
}

/** The panel tab a link opens on (`tab`: the community's Remix opens Style), or null. */
export function decodeSceneTab(search: string): "scene" | "style" | null {
  const tab = new URLSearchParams(search.replace(/^\?/, "")).get("tab");
  return tab === "scene" || tab === "style" ? tab : null;
}
