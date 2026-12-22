"use server";

import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  enforceCreateRateLimit,
  getCode,
  type QrCodeView,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  createCodeForPage,
  createPage,
  createPageSchema,
  deletePage,
  getPageForEdit,
  getPageUsage,
  type PageUsage,
  pageIdSchema,
  publishPage,
  publishPageSchema,
} from "@/app/(app)/dashboard/pages/_lib/landing-pages";
import {
  CODE_ACTION_MESSAGES,
  MAX_BULK_PAGES,
  ownMessage,
} from "@/lib/code-actions/messages";
import { codeActionText } from "@/lib/code-actions/messages-server";
import { HttpError } from "@/lib/error-response";
import { assertCan } from "@/lib/permissions-server";
import {
  isPlaygroundPageType,
  PLAYGROUND_PAGE_TYPES,
} from "@/lib/playground-dynamic";
import { scaffoldPlaygroundPage } from "@/lib/playground-page-scaffold";
import { enforceRateLimits } from "@/lib/request-guards";
import { type ActiveScope, getActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { UnauthorizedError, ValidationError } from "@/types/errors";

export type LandingPageErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "LIMIT_REACHED"
  | "PLAN_REQUIRED"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSAFE_DESTINATION"
  | "CODE_FROZEN"
  | "UNKNOWN_ERROR";

export type LandingPageActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: { code: LandingPageErrorCode; message: string };
    };

const KNOWN_CODES = new Set<string>([
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "FORBIDDEN",
  "LIMIT_REACHED",
  "PLAN_REQUIRED",
  "RATE_LIMITED",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "UNSAFE_DESTINATION",
  "CODE_FROZEN",
]);

const publishLimiter = createRateLimiter({
  limiter: slidingWindow(30, "60 s"),
});

const ENGLISH = CODE_ACTION_MESSAGES.landingPages;

/** The answer for a thrown `error`, in the person's language (codeActionText). */
async function failure(
  error: unknown,
  context: Record<string, unknown>,
  who: { pageLocale?: string; userId?: string },
): Promise<LandingPageActionResult<never>> {
  const text = (await codeActionText(who)).landingPages;
  const say = (message: string) => ownMessage(ENGLISH, text, message);
  if (error instanceof UnauthorizedError) {
    return {
      success: false,
      error: { code: "UNAUTHORIZED", message: text.signIn },
    };
  }
  if (error instanceof ValidationError) {
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: say(error.message) },
    };
  }
  if (error instanceof HttpError) {
    return {
      success: false,
      error: {
        code: KNOWN_CODES.has(error.code)
          ? (error.code as LandingPageErrorCode)
          : "UNKNOWN_ERROR",
        message: say(error.message),
      },
    };
  }
  logError(error as Error, context);
  return {
    success: false,
    error: { code: "UNKNOWN_ERROR", message: text.failed },
  };
}

function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues[0]?.message ?? "Invalid input",
    );
  }
  return result.data;
}

/**
 * Every action resolves the caller's scope itself; nothing scope-related
 * comes from the client. Changes need a role that may write
 * (lib/permissions.ts); reads say so.
 */
async function run<T>(
  action: string,
  fn: (scope: ActiveScope) => Promise<T>,
  {
    revalidate = false,
    access = "write",
    pageLocale,
  }: {
    revalidate?: boolean;
    access?: "read" | "write";
    /** The calling page's useLocale(): the language its messages are in */
    pageLocale?: string;
  } = {},
): Promise<LandingPageActionResult<T>> {
  let userId: string | undefined;
  try {
    const scope = await getActiveScope();
    userId = scope.userId;
    if (access === "write") assertCan(scope, "content.write");
    const data = await fn(scope);
    if (revalidate) revalidatePath("/dashboard", "layout");
    return { success: true, data };
  } catch (error) {
    return failure(error, { action }, { pageLocale, userId });
  }
}

export async function createLandingPage(
  input: z.input<typeof createPageSchema>,
  pageLocale?: string,
): Promise<LandingPageActionResult<{ pageId: string; codeId: string }>> {
  return run(
    "createLandingPage",
    async (scope) => {
      const data = parse(createPageSchema, input);
      await enforceCreateRateLimit(scope.userId);
      return createPage(scope, data);
    },
    { revalidate: true, pageLocale },
  );
}

const playgroundPageSchema = createPageSchema.extend({
  type: z.enum(PLAYGROUND_PAGE_TYPES),
  fields: z.record(z.string().max(64), z.string().max(4000)).default({}),
});

/**
 * Playground Dynamic for a non-URL type: a hosted page from the template,
 * the visitor's fields written onto it, and the page's dynamic code in the
 * current design. Plan limits are createPage's (pages and dynamic codes).
 */
export async function createPlaygroundDynamicPage(
  input: z.input<typeof playgroundPageSchema>,
  pageLocale?: string,
): Promise<
  LandingPageActionResult<
    Pick<QrCodeView, "id" | "shortLink" | "destinationUrl" | "status"> & {
      pageId: string;
    }
  >
> {
  return run(
    "createPlaygroundDynamicPage",
    async (scope) => {
      const data = parse(playgroundPageSchema, input);
      if (!isPlaygroundPageType(data.type)) {
        throw new ValidationError("Unknown page type.");
      }
      await enforceCreateRateLimit(scope.userId);
      const { pageId, codeId } = await createPage(scope, {
        type: data.type,
        variantId: data.variantId,
        title: data.title,
        style: data.style,
      });
      const page = await getPageForEdit(scope, pageId);
      const content = scaffoldPlaygroundPage(
        data.type,
        data.fields,
        data.variantId,
      );
      await publishPage(scope, {
        id: pageId,
        title: data.title ?? page.title,
        content,
        baseVersion: page.version,
      });
      const code = await getCode(scope, codeId);
      return {
        id: code.id,
        shortLink: code.shortLink,
        destinationUrl: code.destinationUrl,
        status: code.status,
        pageId,
      };
    },
    { revalidate: true, pageLocale },
  );
}

export async function publishLandingPage(
  input: z.input<typeof publishPageSchema>,
): Promise<LandingPageActionResult<{ version: number; updatedAt: Date }>> {
  return run(
    "publishLandingPage",
    async (scope) => {
      const data = parse(publishPageSchema, input);
      await enforceRateLimits([
        {
          limiter: publishLimiter,
          key: `landing-pages:publish:user:${scope.userId}`,
        },
      ]);
      return publishPage(scope, data);
    },
    { revalidate: true },
  );
}

export async function deleteLandingPage(input: {
  id: string;
}): Promise<LandingPageActionResult<{ id: string; deletedCodes: number }>> {
  return run(
    "deleteLandingPage",
    (scope) => deletePage(scope, parse(pageIdSchema, input?.id)),
    { revalidate: true },
  );
}

// ─── Bulk delete (the Pages list's selection) ────────────────────────────────

const pageIdsSchema = z
  .array(pageIdSchema)
  .min(1, ENGLISH.selectAtLeastOne)
  .max(MAX_BULK_PAGES, ENGLISH.selectUpTo)
  .transform((ids) => [...new Set(ids)]);

/**
 * Deletes several pages with their QR codes, each the way deleteLandingPage
 * does. Viewers and billing members are refused before anything is read
 * (run's content.write check); pages this member may not delete (someone
 * else's, in a team) or that are gone are skipped and counted.
 */
export async function deleteLandingPages(input: { ids: string[] }): Promise<
  LandingPageActionResult<{
    deleted: number;
    skipped: number;
    deletedCodes: number;
  }>
> {
  return run(
    "deleteLandingPages",
    async (scope) => {
      const ids = parse(pageIdsSchema, input?.ids);
      let deleted = 0;
      let skipped = 0;
      let deletedCodes = 0;
      for (const id of ids) {
        try {
          const result = await deletePage(scope, id);
          deleted += 1;
          deletedCodes += result.deletedCodes;
        } catch (error) {
          if (
            error instanceof HttpError &&
            (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
          ) {
            skipped += 1;
            continue;
          }
          throw error;
        }
      }
      return { deleted, skipped, deletedCodes };
    },
    { revalidate: true },
  );
}

export async function createLandingPageCode(input: {
  id: string;
}): Promise<LandingPageActionResult<{ codeId: string; samples: number }>> {
  return run(
    "createLandingPageCode",
    async (scope) => {
      const id = parse(pageIdSchema, input?.id);
      await enforceCreateRateLimit(scope.userId);
      return createCodeForPage(scope, id);
    },
    { revalidate: true },
  );
}

export async function getLandingPageUsage(
  pageLocale?: string,
): Promise<LandingPageActionResult<PageUsage>> {
  return run("getLandingPageUsage", getPageUsage, {
    access: "read",
    pageLocale,
  });
}
