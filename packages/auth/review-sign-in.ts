import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { redis } from "@repo/rate-limit";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { keys } from "./keys";
import {
  REVIEW_SIGN_IN_CODE_PATTERN,
  SEND_SIGN_IN_CODE_PATH,
  SIGN_IN_CODE_RATE_LIMITED,
  SIGN_IN_WITH_CODE_PATH,
} from "./sign-in-code-rules";

/**
 * A reviewer account for app-store reviews. App directories (OpenAI's plugin
 * directory for one) review a listing with a test account of their own, and
 * ask that it sign in without codes by email or SMS or a magic link. QRdx
 * has no passwords, so one address, named in the environment, signs in with
 * a fixed 6-digit code (REVIEW_SIGN_IN_CODE) instead of an emailed one:
 * - the emailOTP plugin's generateOTP returns it for that address's sign-in
 *   codes and for nothing else (./server.ts);
 * - sendVerificationOTP sends nothing for it (./email-otp.ts);
 * - the gate below caps the codes checked for it, as a fixed code that
 *   could be guessed would be a password without a lockout. Every sign-in
 *   attempt is charged one unit first, atomically (Redis INCR orders
 *   parallel attempts), so at most WRONG_CODE_BUDGET codes are ever
 *   compared in WRONG_CODE_WINDOW_SECONDS across the deployment, however
 *   many requests arrive at once; a right code gets its unit back, so only
 *   wrong codes count in the end. Over budget, asking for a code and
 *   signing in are both refused (429, which the sign-in dialog shows as
 *   "too many tries") until the window runs out or the code changes. The
 *   count lives in Redis under the code's keyed hash, so a new code starts
 *   a fresh count and the key names no code.
 * Everything else stays as it is for everyone: the per-IP limits, 3 tries
 * per code, the 5-minute expiry and the per-address limit on code requests.
 * The account is an ordinary one, made on its first sign-in like any
 * email-code sign-up. On only when both variables are set.
 */

/**
 * Wrong codes allowed in a window before the account is locked (a right
 * code's unit is given back).
 */
export const WRONG_CODE_BUDGET = 10;
/** The window: 30 days from the first wrong code. */
export const WRONG_CODE_WINDOW_SECONDS = 30 * 24 * 60 * 60;

export interface ReviewSignInSettings {
  /** The reviewer's address, trimmed and lower-case. */
  email: string;
  /** The fixed 6-digit sign-in code. */
  code: string;
  /** Keys the hash of the code in the counter's key. */
  secret: string;
}

interface Env {
  REVIEW_SIGN_IN_EMAIL?: string | undefined;
  REVIEW_SIGN_IN_CODE?: string | undefined;
  BETTER_AUTH_SECRET: string;
}

const normalise = (email: string) => email.trim().toLowerCase();

/**
 * The settings while both variables are set (./keys.ts), else null: off.
 * The address is compared trimmed and case-insensitively.
 */
export function reviewSignInSettings(env: Env): ReviewSignInSettings | null {
  const email = normalise(env.REVIEW_SIGN_IN_EMAIL ?? "");
  const code = env.REVIEW_SIGN_IN_CODE?.trim() ?? "";
  if (!(email && REVIEW_SIGN_IN_CODE_PATTERN.test(code))) return null;
  return { email, code, secret: env.BETTER_AUTH_SECRET };
}

type Log = (
  level: "warn" | "error",
  event: string,
  fields?: Record<string, unknown>
) => void;

// Codes and addresses never go into these logs.
const defaultLog: Log = (level, event, fields = {}) => {
  console[level](JSON.stringify({ event, ...fields }));
};

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Units charged so far: in Redis, shared, or in this instance's memory. */
export interface FailureCounter {
  /** Units charged under `key` in the current window. */
  count(key: string): Promise<number>;
  /**
   * Charges one more under `key`, which expires `ttlSeconds` after the
   * first one; the new total. Atomic, so parallel callers each get their
   * own total.
   */
  add(key: string, ttlSeconds: number): Promise<number>;
  /** Gives one unit back under `key` (a right code), never below 0; the new total. */
  release(key: string): Promise<number>;
}

/** The counter in this instance's memory. */
export function memoryFailureCounter(
  now: () => number = () => Date.now()
): FailureCounter {
  const counts = new Map<string, { total: number; expiresAt: number }>();
  const live = (key: string) => {
    const entry = counts.get(key);
    if (entry && entry.expiresAt > now()) return entry;
    counts.delete(key);
  };
  return {
    count: (key) => Promise.resolve(live(key)?.total ?? 0),
    add: (key, ttlSeconds) => {
      const entry = live(key) ?? {
        total: 0,
        expiresAt: now() + ttlSeconds * 1000,
      };
      entry.total += 1;
      counts.set(key, entry);
      return Promise.resolve(entry.total);
    },
    release: (key) => {
      const entry = live(key);
      if (!entry) return Promise.resolve(0);
      entry.total = Math.max(0, entry.total - 1);
      return Promise.resolve(entry.total);
    },
  };
}

/** The commands the counter uses, as the client @repo/rate-limit exports has them. */
export interface CounterClient {
  get: (key: string) => Promise<unknown>;
  incr: (key: string) => Promise<number>;
  decr: (key: string) => Promise<number>;
  expire: (key: string, seconds: number) => Promise<unknown>;
}

/**
 * The counter in Redis, shared by every instance of the app. When Redis
 * fails (down, or past @repo/rate-limit's one quick retry), the request is
 * judged by `fallback`, this instance's memory: the cap then holds per
 * instance rather than across the deployment until Redis answers again,
 * which is tried on the next request. Far better than no cap, and the per-IP
 * limits, the 3 tries per code and the 5-minute expiry still apply.
 */
export function redisFailureCounter(
  client: CounterClient,
  fallback: FailureCounter,
  log: Log = defaultLog
): FailureCounter {
  const unavailable = (error: unknown) => {
    log("warn", "auth.review_sign_in.counter_unavailable", {
      error: describeError(error),
    });
  };
  return {
    async count(key) {
      try {
        return Math.max(0, Number(await client.get(key)) || 0);
      } catch (error) {
        unavailable(error);
        return fallback.count(key);
      }
    },
    async add(key, ttlSeconds) {
      try {
        const total = await client.incr(key);
        if (total === 1) await client.expire(key, ttlSeconds);
        return total;
      } catch (error) {
        unavailable(error);
        return fallback.add(key, ttlSeconds);
      }
    },
    async release(key) {
      try {
        const total = await client.decr(key);
        if (total >= 0) return total;
        // Below 0 (the key expired between the charge and this): put the
        // unit back, so the count is never short one.
        await client.incr(key);
        return 0;
      } catch (error) {
        unavailable(error);
        return fallback.release(key);
      }
    },
  };
}

/**
 * Where the count lives: under the code's keyed hash, so a new code starts
 * a fresh count and nobody reading the key names learns the code.
 */
function failureKey({ code, secret }: ReviewSignInSettings): string {
  const digest = createHmac("sha256", secret)
    .update(code)
    .digest("hex")
    .slice(0, 16);
  return `qrdx:review-sign-in:failures:${digest}`;
}

/**
 * Whether `submitted` is `code`, in constant time: both are hashed first,
 * so the buffers compared always have the same length, and a submission of
 * any length is simply wrong rather than an error.
 */
export function sameCode(submitted: string, code: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(submitted), digest(code));
}

/**
 * The refusal once the budget is spent: 429 with the code-request path's
 * existing error code. The sign-in dialog shows any 429 as "too many
 * tries", on both paths.
 */
function tooManyWrongCodes(): APIError {
  return new APIError("TOO_MANY_REQUESTS", {
    code: SIGN_IN_CODE_RATE_LIMITED,
    message: "Too many wrong codes for this account. Try again later.",
  });
}

export interface ReviewSignIn {
  /** Whether the feature is on (both variables set). */
  readonly on: boolean;
  /**
   * Whether `email` is the reviewer's address (any case, surrounding
   * spaces) and the feature is on.
   */
  isReviewAccount(email: unknown): boolean;
  /**
   * The emailOTP plugin's generateOTP: the fixed code for the reviewer's
   * sign-in codes, undefined (Better Auth's own random code) for every other
   * address and every other kind of code.
   */
  generateOTP(data: { email: string; type: string }): string | undefined;
  /** The plugin that caps wrong codes for the reviewer (above). */
  gate(): BetterAuthPlugin;
}

const onCodePaths = (ctx: { path?: string }) =>
  ctx.path === SEND_SIGN_IN_CODE_PATH || ctx.path === SIGN_IN_WITH_CODE_PATH;

/** The feature for `settings` (null: off), counting wrong codes in `counter`. */
export function createReviewSignIn(
  settings: ReviewSignInSettings | null,
  counter: FailureCounter,
  log: Log = defaultLog
): ReviewSignIn {
  const isReviewAccount = (email: unknown): boolean =>
    settings !== null &&
    typeof email === "string" &&
    normalise(email) === settings.email;
  const key = settings ? failureKey(settings) : "";
  // The lock is logged once per instance, when this instance first sees an
  // attempt over budget; refusals are warnings.
  let lockedLogged = false;
  const refuse = (path: string | undefined): never => {
    log("warn", "auth.review_sign_in.refused", { path });
    throw tooManyWrongCodes();
  };

  return {
    on: settings !== null,
    isReviewAccount,
    generateOTP: ({ email, type }) =>
      settings && type === "sign-in" && isReviewAccount(email)
        ? settings.code
        : undefined,
    gate: () =>
      ({
        id: "qrdx-review-sign-in",
        hooks: {
          before: [
            {
              matcher: onCodePaths,
              handler: createAuthMiddleware(async (ctx) => {
                if (!settings) return;
                const { email, otp } = (ctx.body ?? {}) as {
                  email?: unknown;
                  otp?: unknown;
                };
                if (!isReviewAccount(email)) return;
                if (ctx.path !== SIGN_IN_WITH_CODE_PATH) {
                  // Asking for a code checks none, so a look is enough:
                  // over budget, no code is issued.
                  if ((await counter.count(key)) >= WRONG_CODE_BUDGET) {
                    refuse(ctx.path);
                  }
                  return;
                }
                // A code that isn't a string is refused by Better Auth's
                // own validation; it isn't a guess.
                if (typeof otp !== "string") return;
                // Charged first, before the code is looked at: the counter
                // orders parallel attempts, so at most WRONG_CODE_BUDGET
                // codes are ever compared in a window, however many
                // requests arrive at once.
                const total = await counter.add(key, WRONG_CODE_WINDOW_SECONDS);
                if (total > WRONG_CODE_BUDGET) {
                  if (total === WRONG_CODE_BUDGET + 1 && !lockedLogged) {
                    lockedLogged = true;
                    log("error", "auth.review_sign_in.locked", {
                      budget: WRONG_CODE_BUDGET,
                      windowSeconds: WRONG_CODE_WINDOW_SECONDS,
                    });
                  }
                  refuse(ctx.path);
                }
                if (sameCode(otp, settings.code)) {
                  // The right code costs nothing in the end.
                  await counter.release(key);
                  return;
                }
                // A wrong code keeps its unit; Better Auth then refuses it
                // as it refuses any wrong code, counting it against the
                // code's 3 tries.
                log("warn", "auth.review_sign_in.wrong_code", {
                  remaining: Math.max(0, WRONG_CODE_BUDGET - total),
                });
              }),
            },
          ],
        },
      }) satisfies BetterAuthPlugin,
  };
}

let instance: ReviewSignIn | undefined;

/**
 * This deployment's, from the environment (./keys.ts). Wrong codes are
 * counted in Upstash where it's set (KV_REST_API_* or UPSTASH_REDIS_REST_*,
 * read by @repo/rate-limit), shared by every instance; without it, in this
 * instance's memory, where the cap holds per instance. The Redis client is
 * only looked at while the feature is on.
 */
export function reviewSignIn(): ReviewSignIn {
  if (!instance) {
    const settings = reviewSignInSettings(keys());
    const memory = memoryFailureCounter();
    const counter =
      settings && redis ? redisFailureCounter(redis, memory) : memory;
    instance = createReviewSignIn(settings, counter);
  }
  return instance;
}
