"use server";

import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { headers } from "next/headers";
import { z } from "zod";
import {
  type CommunityActionText,
  lazyCommunityText,
} from "@/lib/community/action-text";
import { PublishError } from "@/lib/community/publish";
import { ScenePictureError } from "@/lib/community/scene-pictures";
import {
  attachScenePicture,
  publishScene,
  SceneAccessError,
} from "@/lib/community/scene-publish";
import { recordSceneUse } from "@/lib/community/scene-uses";
import { CommunityUnavailableError } from "@/lib/community/store";
import { itemPath } from "@/lib/community/types";
import { viewerId } from "@/lib/community/viewer";
import { getClientIp } from "@/lib/request-guards";
import { loadServerSceneCheck } from "@/lib/scenes/scene-check";
import { getActiveScope, WorkspaceNotFoundError } from "@/lib/scope";
import { getCurrentUserId, logError } from "@/lib/shared";
import { UnauthorizedError } from "@/types/errors";
import type { CommunityResult } from "./community";

// QR Sekai scenes in the community, from /sekai (a translated page: what
// these say is in its language, `pageLocale`): publishing a scene, its card
// picture, and counting a use. Nothing the browser says about a scene is
// trusted: the server builds the payload, checks who may publish it and
// runs the scan check (lib/community/scene-publish.ts). The /sekai page
// allows its actions 60 seconds (app/[lang]/(stage)/sekai/page.tsx): a
// generated scene's check may take up to 25.

/** The community's daily publish limit, shared with every other publish. */
const publishLimiter = createRateLimiter({
  limiter: slidingWindow(10, "1 d"),
});
/** A signed-out visitor's use of one item counts once a day an address. */
const useLimiter = createRateLimiter({
  limiter: slidingWindow(1, "1 d"),
});

async function limited(
  limiter: ReturnType<typeof createRateLimiter>,
  key: string,
): Promise<boolean> {
  if (process.env.NODE_ENV === "development") return false;
  const { success } = await limiter.limit(key);
  return !success;
}

type Failure = Extract<CommunityResult<never>, { ok: false }>;

const fail = (
  code: Failure["code"],
  message: string,
  href?: string,
): Failure => ({ ok: false, code, message, ...(href && { href }) });

function failure(
  error: unknown,
  action: string,
  text: CommunityActionText,
): Failure {
  if (error instanceof UnauthorizedError) {
    return fail("UNAUTHORIZED", text.actions.signIn);
  }
  if (error instanceof CommunityUnavailableError) {
    return fail("UNAVAILABLE", error.messageIn(text.checks));
  }
  if (error instanceof SceneAccessError) {
    return fail("FORBIDDEN", error.messageIn(text.checks));
  }
  if (error instanceof PublishError) {
    return fail(
      error.code,
      error.messageIn(text.checks),
      error.slug ? itemPath(error.type ?? "scene", error.slug) : undefined,
    );
  }
  logError(error as Error, { action });
  return fail("UNKNOWN", text.actions.failed);
}

const lookSchema = z.object({
  colour: z.string().max(32),
  light: z.string().max(16),
  backdrop: z.string().max(16),
});

const publishSceneSchema = z.object({
  source: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("built-in"),
      id: z.string().max(40),
      from: z.string().max(100).nullish(),
    }),
    z.object({
      kind: z.literal("generated"),
      id: z.string().max(20),
      seed: z.string().max(20),
    }),
    z.object({ kind: z.literal("community"), slug: z.string().max(100) }),
  ]),
  look: lookSchema,
  name: z.string().max(200),
  description: z.string().max(2000).optional(),
  acceptLicense: z.boolean(),
});

export interface PublishedCommunityScene {
  /** The item's page */
  href: string;
  id: string;
  slug: string;
  /** A copy's seed and safety level: the picture is taken with them */
  seed: string | null;
  safety: number | null;
}

/**
 * Publishes a scene from /sekai: a built-in scene in a look, a scene the
 * active workspace generated (only its members may), or a community copy
 * again (a remix). Signed in, the CC0 licence confirmed, within the daily
 * publish limit; the scan check runs here.
 */
export async function publishCommunityScene(
  input: z.input<typeof publishSceneSchema>,
  pageLocale?: string,
): Promise<CommunityResult<PublishedCommunityScene>> {
  const text = lazyCommunityText(pageLocale, "publishCommunityScene");
  try {
    const userId = await getCurrentUserId();
    const parsed = publishSceneSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", (await text()).actions.checkDetails);
    }
    if (parsed.data.acceptLicense !== true) {
      return fail("LICENSE_REQUIRED", (await text()).checks.licenceRequired);
    }
    const item = await publishScene({
      userId,
      source: parsed.data.source,
      look: parsed.data.look,
      details: {
        name: parsed.data.name,
        description: parsed.data.description,
      },
      scope: async () => {
        try {
          return await getActiveScope();
        } catch (error) {
          if (error instanceof WorkspaceNotFoundError) {
            throw new SceneAccessError();
          }
          throw error;
        }
      },
      check:
        parsed.data.source.kind === "built-in"
          ? null
          : await loadServerSceneCheck(),
      beforeWrite: async () => {
        if (await limited(publishLimiter, `community-publish:${userId}`)) {
          throw new PublishError("RATE_LIMITED", (m) => m.publishedALot);
        }
      },
    });
    return {
      ok: true,
      data: {
        href: itemPath(item.type, item.slug),
        id: item.id,
        slug: item.slug,
        seed: item.seed,
        safety: item.safety,
      },
    };
  } catch (error) {
    return failure(error, "publishCommunityScene", await text());
  }
}

/**
 * The card picture of a scene item just published, taken by the browser:
 * stored when this server keeps pictures, else nothing (the card shows the
 * scene's colours). A picture the checks refuse is logged and dropped; the
 * item stays as it is.
 */
export async function attachCommunityScenePicture(
  form: FormData,
): Promise<{ picture: string | null }> {
  try {
    const userId = await getCurrentUserId();
    const itemId = form.get("item");
    const file = form.get("picture");
    if (
      typeof itemId !== "string" ||
      itemId.length > 40 ||
      !(file instanceof Blob)
    ) {
      return { picture: null };
    }
    const picture = await attachScenePicture({
      userId,
      itemId,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return { picture };
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) {
      logError(error as Error, {
        action: "attachCommunityScenePicture",
        refused: error instanceof ScenePictureError,
      });
    }
    return { picture: null };
  }
}

/**
 * Counts a use of a member's scene (put on the stage from /sekai's shelf or
 * from its page). Anyone may: signed out, once a day an item and address.
 */
export async function recordCommunitySceneUse(slug: string): Promise<void> {
  if (typeof slug !== "string" || slug.length > 100) return;
  try {
    const userId = await viewerId();
    const ip = getClientIp({ headers: await headers() });
    await recordSceneUse({
      slug,
      userId,
      seenToday: () => limited(useLimiter, `community-scene-use:${ip}:${slug}`),
    });
  } catch (error) {
    logError(error as Error, { action: "recordCommunitySceneUse" });
  }
}
