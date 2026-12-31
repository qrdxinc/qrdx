import "server-only";

import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { isMissingSchemaError } from "@/lib/community/tables";
import { HttpError } from "@/lib/http-error";
import { logError } from "@/lib/log-error";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";
import { ValidationError } from "@/types/errors";
import { blogIsHere } from "./posts";
import { blogIpKey, daySalt, utcDay } from "./views";

// What every app/api/blog/* route shares. They're qrdx.dev's own: the blog's
// pages (the marketing site, rewritten onto this origin) call them from the
// browser with the reader's session cookie, so they're not part of the
// public API. A deployment without the blog (SITE_ORIGIN unset, or the site
// not serving it) answers 404. Failures are { ok: false, code, message },
// the message in plain English (the blog is in English).

export const NO_STORE = { "Cache-Control": "no-store" };

export const json = (
  body: Record<string, unknown>,
  status = 200,
  headers: Record<string, string> = NO_STORE,
) => Response.json(body, { status, headers });

const failure = (
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {},
) => json({ ok: false, code, message }, status, { ...NO_STORE, ...headers });

/** The answer for an error a route threw. */
export function errorResponse(error: unknown, route: string): Response {
  if (error instanceof HttpError) {
    return failure(error.status, error.code, error.message, error.headers);
  }
  if (error instanceof ValidationError) {
    return failure(400, "VALIDATION", "That request isn't valid.");
  }
  if (isMissingSchemaError(error)) {
    return failure(
      503,
      "UNAVAILABLE",
      "Comments are unavailable right now. Try again in a few minutes.",
    );
  }
  logError(error as Error, { route });
  return failure(500, "FAILED", "Something went wrong. Try again.");
}

/** Runs a blog route: 404 without the blog, errors as JSON. */
export async function blogRoute(
  route: string,
  run: () => Promise<Response>,
): Promise<Response> {
  if (!blogIsHere()) return failure(404, "NOT_FOUND", "Not found.");
  try {
    return await run();
  } catch (error) {
    return errorResponse(error, route);
  }
}

/**
 * Writes come from qrdx.dev's own pages only: the Origin header (which
 * browsers send on every POST, PATCH and DELETE) must name this host. With a
 * body, it must be JSON, which a form on another site can't send without a
 * preflight this app never grants.
 */
export function assertSameOrigin(request: Request, { body = true } = {}) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  let same = false;
  try {
    same = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    same = false;
  }
  if (!same) {
    throw new HttpError(403, "CROSS_ORIGIN", "Cross-origin request rejected.");
  }
  const type = request.headers.get("content-type") ?? "";
  if (body && !/^application\/json\b/i.test(type)) {
    throw new HttpError(415, "VALIDATION", "Send the request as JSON.");
  }
}

const limiters = {
  comment10m: createRateLimiter({ limiter: slidingWindow(5, "10 m") }),
  commentDay: createRateLimiter({ limiter: slidingWindow(30, "1 d") }),
  commentIp: createRateLimiter({ limiter: slidingWindow(20, "1 h") }),
  edit: createRateLimiter({ limiter: slidingWindow(30, "1 h") }),
  remove: createRateLimiter({ limiter: slidingWindow(30, "1 h") }),
  report: createRateLimiter({ limiter: slidingWindow(20, "1 d") }),
  read: createRateLimiter({
    limiter: slidingWindow(120, "60 s"),
    instance: true,
  }),
  viewIp: createRateLimiter({
    limiter: slidingWindow(60, "10 m"),
    instance: true,
  }),
  viewIpPost: createRateLimiter({
    limiter: slidingWindow(20, "30 m"),
    instance: true,
  }),
};

/** The client's IP as a limiter key: a hash under today's salt, never the address. */
export async function ipKey(request: Request, now = new Date()) {
  return blogIpKey(await daySalt(utcDay(now)), getClientIp(request));
}

export type BlogLimit = "comment" | "edit" | "remove" | "report" | "read";

/** Throws the 429 (with Retry-After) when `kind` is over its limits. */
export async function enforceBlogLimit(
  kind: BlogLimit,
  { userId, ip }: { userId?: string; ip: string },
) {
  const user = userId ?? "anonymous";
  const checks =
    kind === "comment"
      ? [
          { limiter: limiters.comment10m, key: `blog-comment:${user}` },
          { limiter: limiters.commentDay, key: `blog-comment-day:${user}` },
          { limiter: limiters.commentIp, key: `blog-comment-ip:${ip}` },
        ]
      : kind === "read"
        ? [{ limiter: limiters.read, key: `blog-read:${ip}` }]
        : [{ limiter: limiters[kind], key: `blog-${kind}:${user}` }];
  await enforceRateLimits(checks);
}

/** Whether a view from `ip` of `slug` may count (it's answered either way). */
export async function viewAllowed(ip: string, slug: string): Promise<boolean> {
  try {
    const [all, post] = await Promise.all([
      limiters.viewIp.limit(`blog-view:${ip}`),
      limiters.viewIpPost.limit(`blog-view:${ip}:${slug}`),
    ]);
    return all.success && post.success;
  } catch {
    return true;
  }
}
