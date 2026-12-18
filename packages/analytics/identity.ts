import { takeAuthPrompt } from "./auth-prompt";
import { classifyEmailDomain } from "./email-domain";
import type { SignInMethod, SignupMethod } from "./events";
import { setPostHogUser } from "./posthog";
import { resetAnalytics, track } from "./track";

/**
 * Keeps analytics in step with the Better Auth session: PostHog identifies
 * by user id (never email) with coarse person properties (signup day, email
 * domain, and work-email flag), groups by team, and resets on sign-out. A
 * session that started moments ago is a fresh sign-in (or a sign-up, when
 * the account is as new as the session), which catches social sign-ins after
 * their redirect as well as email codes. It names the dialog it came from
 * (why it opened, and where), when there was one (auth-prompt.ts).
 */
export type AnalyticsSession = {
  userId: string;
  userCreatedAt: number;
  sessionCreatedAt: number;
  organizationId: string | null;
  /** Optional email used only to derive email_domain and is_work_email (never stored raw). */
  email?: string | null;
} | null;

const FRESH_SESSION_MS = 2 * 60_000;
const NEW_ACCOUNT_MS = 60_000;
/** Holds the start time of the last session counted, so reloads don't recount. */
const COUNTED_KEY = "qrdx:analytics-auth";

const METHODS = new Set<SignInMethod>([
  "google",
  "github",
  "email-otp",
  "passkey",
  "sso",
]);

export function toSignInMethod(
  method: string | null | undefined
): SignInMethod {
  return METHODS.has(method as SignInMethod)
    ? (method as SignInMethod)
    : "unknown";
}

export function toSignupMethod(
  method: string | null | undefined
): SignupMethod {
  if (method === "email-otp" || method === "email_otp") return "email_otp";
  const signIn = toSignInMethod(method);
  return signIn === "email-otp" ? "email_otp" : signIn;
}

/** sign_up / sign_in for a session that just started, else null. */
export function authEventFor(
  session: NonNullable<AnalyticsSession>,
  now: number
): "sign_up" | "sign_in" | null {
  if (now - session.sessionCreatedAt > FRESH_SESSION_MS) return null;
  return Math.abs(session.sessionCreatedAt - session.userCreatedAt) <
    NEW_ACCOUNT_MS
    ? "sign_up"
    : "sign_in";
}

function claimSession(sessionCreatedAt: number): boolean {
  try {
    const marker = String(sessionCreatedAt);
    if (window.sessionStorage.getItem(COUNTED_KEY) === marker) return false;
    window.sessionStorage.setItem(COUNTED_KEY, marker);
  } catch {
    // No storage (blocked): count it; a reload may count it again.
  }
  return true;
}

/** "2026-11-01": the signup day is enough. */
function isoDay(time: number): string | undefined {
  return Number.isFinite(time)
    ? new Date(time).toISOString().slice(0, 10)
    : undefined;
}

let lastUserId: string | null | undefined;

export function syncAnalyticsSession(
  session: AnalyticsSession,
  lastLoginMethod: () => string | null
): void {
  if (!session) {
    // Signed out in this tab (or arrived signed out).
    if (lastUserId) resetAnalytics();
    else setPostHogUser(null, null);
    lastUserId = null;
    return;
  }

  const emailInfo = classifyEmailDomain(session.email);
  setPostHogUser(
    {
      id: session.userId,
      properties: {
        signup_date: isoDay(session.userCreatedAt),
        ...(emailInfo ?? {}),
      },
    },
    session.organizationId
  );

  const event = authEventFor(session, Date.now());
  if (
    event &&
    lastUserId !== session.userId &&
    claimSession(session.sessionCreatedAt)
  ) {
    const prompt = takeAuthPrompt();
    const rawMethod = lastLoginMethod();
    const method = toSignInMethod(rawMethod);
    const promptProps = prompt
      ? { reason: prompt.reason, surface: prompt.surface }
      : {};
    if (event === "sign_up") {
      track("sign_up", {
        method,
        signup_method: toSignupMethod(rawMethod),
        ...promptProps,
      });
    } else {
      track("sign_in", {
        method,
        ...promptProps,
      });
    }
  }
  lastUserId = session.userId;
}

/** Test hook. */
export function __resetIdentityForTests() {
  lastUserId = undefined;
}
