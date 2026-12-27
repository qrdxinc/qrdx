import "server-only";

import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import {
  communityItem,
  communityProfile,
  database as db,
  generatedScene,
  user as userTable,
} from "@repo/database";
import { and, eq, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import {
  isReleasedScene,
  type ReleasedSceneId,
  resolveChoice,
} from "@/components/scene/catalog";
import type {
  GeneratedSceneCheck,
  SceneRasterScorer,
} from "@/components/scene/generated/check-types";
import { SCAN_BARS } from "@/components/scene/generated/scan-bars";
import {
  isGeneratedSceneId,
  type SceneSpec,
  sceneSpecSchema,
} from "@/components/scene/generated/spec";
import { isMissingSchemaError } from "@/lib/community/tables";
import { can } from "@/lib/permissions";
import { SCENE_CHECK_BUDGET_MS } from "@/lib/scenes/config";
import type { ActiveScope } from "@/lib/scope";
import { CheckError } from "./messages";
import {
  cleanDetails,
  findPublishedDuplicate,
  insertItem,
  PublishError,
  type PublishOptions,
  payloadHash,
} from "./publish";
import type { RemixSource } from "./remix";
import {
  isOfficialLook,
  publicSpec,
  readScenePayload,
  SCENE_SEED_PATTERN,
  type ScenePayload,
  sceneDuplicateKey,
  scenePayloadSchema,
} from "./scene-items";
import { COMMUNITY_TAG, guardedRead } from "./store";
import { textProblem } from "./text";
import type { CommunityItemType } from "./types";
import { authorNotBanned } from "./visibility";

// Publishing a QR Sekai scene to the community (type "scene"): from a
// built-in scene in a look of the publisher's, from a scene their workspace
// generated (a copy of its spec under a seed of its own, never a link to
// it), or again from a community copy (a remix, crediting the original).
// The scan check runs here, on the server, before anything is written: a
// built-in scene in its own palette and light, a copy over every palette
// and light the page offers (the check Generate runs, components/scene/
// generated/scan-check.ts). Duplicates (the same scene in the same look,
// sceneDuplicateKey) are refused before the check, so a repeat costs nothing.

/** Where a scene item is published from. */
export type SceneSource =
  /** A built-in scene; `from`: the member's item it was opened from (credited) */
  | { kind: "built-in"; id: string; from?: string | null }
  /** A scene the active workspace generated, by public id, copied under `seed` */
  | { kind: "generated"; id: string; seed: string }
  /** A community copy of a generated scene, by its item's slug (a remix) */
  | { kind: "community"; slug: string };

export interface SceneLook {
  colour: string;
  light: string;
  backdrop: string;
}

/** A refusal about who may publish a scene (the action answers FORBIDDEN). */
export class SceneAccessError extends CheckError {
  constructor() {
    super((m) => m.sceneNotYours);
    this.name = "SceneAccessError";
  }
}

/** The scores a scene item went in with: the lowest on each test link. */
export interface SceneScores {
  short: number;
  long: number;
}

/** A built-in scene's check: its scores in its own palette and light. */
export type BuiltInSceneCheck = (payload: {
  id: ReleasedSceneId;
  colour: string;
  light: string;
}) => Promise<SceneScores>;

export interface PublishSceneInput extends PublishOptions {
  userId: string;
  source: SceneSource;
  look: SceneLook;
  details: { name: string; description?: string | null };
  /** The active workspace: asked for only when publishing a generated scene */
  scope: () => Promise<Pick<ActiveScope, "organizationId" | "role">>;
  /** The generated scenes' scan check (lib/scenes/scene-check.ts); null: none here */
  check: GeneratedSceneCheck | null;
  /** The built-in scenes' check (checkBuiltInScene below; tests pass a fake) */
  builtInCheck?: BuiltInSceneCheck;
  /** Milliseconds since the epoch (tests) */
  now?: () => number;
}

export interface PublishedScene {
  id: string;
  slug: string;
  type: CommunityItemType;
  /** A copy's seed and safety level (the page draws its picture with them) */
  seed: string | null;
  safety: number | null;
}

const invalid = () =>
  new PublishError("VALIDATION_ERROR", (m) => m.sceneMissing);

/** A published scene item by slug, with what a remix credits. */
async function publishedSceneItem(slug: string): Promise<{
  payload: ScenePayload;
  remix: RemixSource;
} | null> {
  return guardedRead(async () => {
    const [row] = await db
      .select({
        id: communityItem.id,
        version: communityItem.currentVersion,
        name: communityItem.name,
        payload: communityItem.payload,
        handle: communityProfile.handle,
        displayName: communityProfile.displayName,
      })
      .from(communityItem)
      .innerJoin(
        communityProfile,
        eq(communityProfile.id, communityItem.profileId),
      )
      .leftJoin(userTable, eq(userTable.id, communityProfile.userId))
      .where(
        and(
          eq(communityItem.type, "scene"),
          eq(communityItem.slug, slug),
          eq(communityItem.status, "published"),
          eq(communityProfile.status, "active"),
          authorNotBanned(),
        ),
      )
      .limit(1);
    const payload = row ? readScenePayload(row.payload) : null;
    if (!(row && payload)) return null;
    const by = row.handle ? `@${row.handle}` : row.displayName;
    return {
      payload,
      remix: {
        itemId: row.id,
        version: Number(row.version),
        label: `${row.name} by ${by}`.slice(0, 120),
      },
    };
  }, null);
}

/** A ready generated scene by public id: its row id, workspace and spec. */
async function generatedSceneRow(publicId: string): Promise<{
  id: string;
  organizationId: string;
  spec: SceneSpec;
} | null> {
  if (!isGeneratedSceneId(publicId)) return null;
  try {
    const [row] = await db
      .select({
        id: generatedScene.id,
        organizationId: generatedScene.organizationId,
        spec: generatedScene.spec,
      })
      .from(generatedScene)
      .where(
        and(
          eq(generatedScene.publicId, publicId),
          eq(generatedScene.status, "ready"),
        ),
      )
      .limit(1);
    const spec = row ? sceneSpecSchema.safeParse(row.spec) : null;
    return row && spec?.success
      ? { id: row.id, organizationId: row.organizationId, spec: spec.data }
      : null;
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
}

/**
 * Whether a copy's seed is free: no generated scene has it as its public id
 * (its link would open the copy as that scene) and no community copy has it.
 */
async function seedIsFree(seed: string): Promise<boolean> {
  return guardedRead(async () => {
    let taken = false;
    try {
      const [scene] = await db
        .select({ id: generatedScene.id })
        .from(generatedScene)
        .where(eq(generatedScene.publicId, seed))
        .limit(1);
      taken = Boolean(scene);
    } catch (error) {
      if (!isMissingSchemaError(error)) throw error;
    }
    if (taken) return false;
    const [copy] = await db
      .select({ id: communityItem.id })
      .from(communityItem)
      .where(
        and(
          eq(communityItem.type, "scene"),
          sql`${communityItem.payload} -> 'scene' ->> 'seed' = ${seed}`,
        ),
      )
      .limit(1);
    return !copy;
  }, false);
}

/**
 * A built-in scene in its palette and light, faced and seen from above
 * without a GPU, scored by the engine on both test links (the bars
 * generated scenes are held to, ./scan-bars.ts). Two builds and two scores:
 * cheap next to a generated scene's check.
 */
export const checkBuiltInScene: BuiltInSceneCheck = async ({
  id,
  colour,
  light,
}) => {
  const [{ SCENES }, raster, { engineScore }, { SCORE_CODE_WIDTH }] =
    await Promise.all([
      import("@/components/scene/scenes"),
      import("@/components/scene/generated/top-raster"),
      import("@/components/scene/generated/scan-check"),
      import("@/components/scene/scene-score-props"),
    ]);
  const { LONG_LINK, SHORT_LINK } = await import(
    "@/components/scene/generated/scan-bars"
  );
  const choice = resolveChoice({ scene: id, colour, light });
  const definition = SCENES[id];
  const score: SceneRasterScorer = engineScore;
  const scoreOn = async (link: string) => {
    const { group, size } = raster.buildFacedScene(definition, link, {
      colour: choice.colour,
      frame: choice.frame,
      light: choice.light,
    });
    return score(
      raster.rasterTopView(group, size, { width: SCORE_CODE_WIDTH }),
      link,
    );
  };
  return { short: await scoreOn(SHORT_LINK), long: await scoreOn(LONG_LINK) };
};

const passes = (scores: SceneScores) =>
  scores.short >= SCAN_BARS.short && scores.long >= SCAN_BARS.long;

/** The payload, its credit and where it came from, checked but not yet scanned. */
async function payloadOf(
  input: PublishSceneInput,
  name: string,
): Promise<{
  payload: ScenePayload;
  remix: RemixSource | null;
  source: { kind: string; id: string } | null;
}> {
  const { source, look } = input;
  const parse = (raw: unknown) => {
    const parsed = scenePayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new PublishError("VALIDATION_ERROR", (m) => m.sceneLook);
    }
    return parsed.data;
  };
  if (source.kind === "built-in") {
    if (!isReleasedScene(source.id)) throw invalid();
    const payload = parse({
      scene: { kind: "built-in", id: source.id },
      colour: look.colour,
      light: look.light,
      backdrop: look.backdrop,
    });
    // Credit the member's item it came from, while it's the same scene.
    const from = source.from ? await publishedSceneItem(source.from) : null;
    const credited =
      from?.payload.scene.kind === "built-in" &&
      from.payload.scene.id === source.id;
    return { payload, remix: credited ? from.remix : null, source: null };
  }
  if (!SCENE_GENERATE_RELEASED) throw invalid();
  if (source.kind === "community") {
    const original = await publishedSceneItem(source.slug);
    if (!original) {
      throw new PublishError("VALIDATION_ERROR", (m) => m.itemNotFound);
    }
    if (original.payload.scene.kind === "built-in") {
      // A member's built-in look: the built-in scene in the new look, credited.
      return payloadOf(
        {
          ...input,
          source: {
            kind: "built-in",
            id: original.payload.scene.id,
            from: source.slug,
          },
        },
        name,
      );
    }
    const scene = original.payload.scene;
    return {
      payload: parse({
        scene: {
          kind: "generated",
          seed: scene.seed,
          safety: scene.safety,
          spec: publicSpec(scene.spec, name),
        },
        colour: look.colour,
        light: look.light,
        backdrop: look.backdrop,
      }),
      remix: original.remix,
      source: null,
    };
  }
  // A scene the active workspace generated: only its members may publish it.
  const row = await generatedSceneRow(source.id);
  if (!row) throw invalid();
  const scope = await input.scope();
  if (
    scope.organizationId !== row.organizationId ||
    !can(scope.role, "content.write")
  ) {
    throw new SceneAccessError();
  }
  if (
    !SCENE_SEED_PATTERN.test(source.seed) ||
    source.seed === source.id ||
    !(await seedIsFree(source.seed))
  ) {
    throw new PublishError("VALIDATION_ERROR", (m) => m.sceneTryAgain);
  }
  return {
    payload: parse({
      scene: {
        kind: "generated",
        seed: source.seed,
        safety: 0,
        spec: publicSpec(row.spec, name),
      },
      colour: look.colour,
      light: look.light,
      backdrop: look.backdrop,
    }),
    remix: null,
    source: { kind: "generated_scene", id: row.id },
  };
}

/**
 * Publishes a scene item. Checks, in order: the name and description (the
 * community's text checks), the payload, who may publish it, the palette
 * names a copy shows, duplicates and the scene's own look (the official
 * item), then the scan check; the daily publish limit is counted last
 * (beforeWrite), so a refusal never uses it up.
 */
export async function publishScene(
  input: PublishSceneInput,
): Promise<PublishedScene> {
  const details = cleanDetails(
    { name: input.details.name, description: input.details.description },
    [],
  );
  const built = await payloadOf(input, details.name);
  let payload = built.payload;
  if (payload.scene.kind === "generated") {
    for (const palette of payload.scene.spec.palettes) {
      if (textProblem(palette.name)) {
        throw new PublishError(
          "VALIDATION_ERROR",
          (m) => textProblem(palette.name, m) ?? "",
        );
      }
    }
  }
  if (isOfficialLook(payload) && payload.scene.kind === "built-in") {
    throw new PublishError(
      "ALREADY_PUBLISHED",
      (m) => m.sceneAlreadyPublished,
      payload.scene.id,
      "scene",
    );
  }
  const duplicateOf = sceneDuplicateKey(payload);
  const duplicate = await findPublishedDuplicate(
    "scene",
    payloadHash(duplicateOf),
  );
  if (duplicate) {
    throw new PublishError(
      "ALREADY_PUBLISHED",
      (m) => m.sceneAlreadyPublished,
      duplicate,
      "scene",
    );
  }

  let scores: SceneScores;
  if (payload.scene.kind === "built-in") {
    scores = await (input.builtInCheck ?? checkBuiltInScene)({
      id: payload.scene.id,
      colour: payload.colour,
      light: payload.light,
    });
    if (!passes(scores)) {
      throw new PublishError("SCAN_GATE", (m) => m.sceneGateFailed);
    }
  } else {
    if (!input.check) {
      throw new PublishError("VALIDATION_ERROR", (m) => m.unavailable);
    }
    const now = input.now ?? Date.now;
    const result = await input.check(payload.scene.spec, payload.scene.seed, {
      deadlineMs: now() + SCENE_CHECK_BUDGET_MS,
    });
    if (!result.ok) {
      throw new PublishError(
        "SCAN_GATE",
        result.reason === "timeout"
          ? (m) => m.sceneCheckTimeout
          : (m) => m.sceneGateFailed,
      );
    }
    scores = {
      short: Math.min(...result.scores.short),
      long: Math.min(...result.scores.long),
    };
    // The copy's spec carries its level too, as Generate stores it
    // (lib/scenes/generate-run.ts): the page checks from that level up.
    payload = {
      ...payload,
      scene: {
        ...payload.scene,
        safety: result.safety,
        spec: { ...payload.scene.spec, safety: result.safety },
      },
    };
  }

  const item = await insertItem({
    userId: input.userId,
    type: "scene",
    ...details,
    tags: [],
    payload: payload as unknown as Record<string, unknown>,
    hashOf: duplicateOf,
    gate: { passed: true, minScore: scores.short, results: [] },
    facets: { scores },
    remix: built.remix,
    beforeWrite: input.beforeWrite,
    ...(built.source
      ? { sourceKind: built.source.kind, sourceId: built.source.id }
      : {}),
  });
  return {
    ...item,
    seed: payload.scene.kind === "generated" ? payload.scene.seed : null,
    safety: payload.scene.kind === "generated" ? payload.scene.safety : null,
  };
}

/** How long after publishing its picture may be sent (the publish dialog sends it at once). */
export const SCENE_PICTURE_WINDOW_MS = 30 * 60 * 1000;

/**
 * Stores the card picture the publisher's browser took (scene-pictures.ts
 * checks it), once, for their own scene item, right after it went in. Null
 * when this server keeps no pictures (the card shows the swatch) or the
 * item isn't one the person may give a picture to.
 */
export async function attachScenePicture(input: {
  userId: string;
  itemId: string;
  bytes: Uint8Array;
  now?: Date;
}): Promise<string | null> {
  const pictures = await import("./scene-pictures");
  if (!pictures.scenePicturesStored()) return null;
  const now = input.now ?? new Date();
  const [item] = await guardedRead(
    () =>
      db
        .select({
          id: communityItem.id,
          facets: communityItem.facets,
          publishedAt: communityItem.publishedAt,
        })
        .from(communityItem)
        .where(
          and(
            eq(communityItem.id, input.itemId),
            eq(communityItem.type, "scene"),
            eq(communityItem.status, "published"),
            eq(communityItem.createdBy, input.userId),
          ),
        )
        .limit(1),
    [],
  );
  if (
    !item ||
    pictures.pictureOf(item.facets) ||
    now.getTime() - item.publishedAt.getTime() > SCENE_PICTURE_WINDOW_MS
  ) {
    return null;
  }
  const webp = await pictures.cleanScenePicture(input.bytes);
  const stored = await pictures.storeScenePicture(item.id, webp);
  await db
    .update(communityItem)
    .set({
      facets: { ...(item.facets ?? {}), picture: stored },
      updatedAt: now,
    })
    .where(eq(communityItem.id, item.id));
  revalidateTag(COMMUNITY_TAG, "max");
  return pictures.scenePictureUrl(item.id, stored.key);
}
