// The console: QRdx's back office, a separate Next.js app at its own address
// (https://console.qrdx.dev), with clean URLs (/users/<id>, /growth) and its
// own sign-in through this app's OAuth provider (lib/admin-console). It
// serves every admin section (ADMIN_CONSOLE_SECTIONS), some of which this app
// has no page for (CONSOLE_ONLY_SECTIONS). ADMIN_CONSOLE_URL turns it on: the
// main app then redirects all of /admin there, links there instead of to
// /admin, and confirms the console's sensitive actions on /oauth/confirm.
// Unset (self-hosting), the main app serves its own admin pages. Both apps
// import these lists. Pure: next.config.ts, client components and tests
// import it.

export interface ConsoleZoneOptions {
  /**
   * The host condition's value: a regex of QRdx's own hosts (next.config's
   * PLATFORM_HOSTS). Customers' domains never reach the console.
   */
  hosts: string;
}

/**
 * `url` without its trailing slashes. A loop rather than /\/+$/, which
 * backtracks on every position of a long run of slashes.
 */
function withoutTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url[end - 1] === "/") end--;
  return url.slice(0, end);
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

/**
 * Whether `value` can be ADMIN_CONSOLE_URL: an origin and nothing else (no
 * path, query, hash or credentials; trailing slashes are fine), over https,
 * or over http on localhost for local development.
 */
export function isConsoleOrigin(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOCAL_HOSTNAMES.has(url.hostname));
  return secure && withoutTrailingSlashes(value).toLowerCase() === url.origin;
}

/** A `..` or an encoded dot (%2e, %2E) anywhere in `pathname`. */
export function hasDotSegment(pathname: string): boolean {
  return pathname.includes("..") || /%2e/i.test(pathname);
}

const RETURN_BASE = "https://return.invalid";

// Its OAuth client, as both apps know it (the main app's lib/admin-console
// defines the client from these; the console sends them).

/** The client id the console sends; not an oauth_app row. */
export const ADMIN_CONSOLE_CLIENT_ID = "qrdx_admin_console";

/** The console's one redirect URI: this path under ADMIN_CONSOLE_URL. */
export const ADMIN_CONSOLE_CALLBACK_PATH = "/auth/callback";

/** OpenID Connect's names; `openid` is required, the others optional. */
export const ADMIN_CONSOLE_SCOPES = ["openid", "email", "profile"] as const;
export type AdminConsoleScope = (typeof ADMIN_CONSOLE_SCOPES)[number];

/** The console's access tokens start with this, so userinfo knows whose they are. */
export const ADMIN_CONSOLE_TOKEN_PREFIX = "qrdxc_";

/** A next.config redirect that only applies on the hosts given. */
export interface ConsoleRedirect {
  source: string;
  destination: string;
  permanent: boolean;
  has: { type: "host"; value: string }[];
}

/**
 * The client secret must be this long to count (the console requires the
 * same): a short or missing CONSOLE_ZONE_KEY leaves everything off.
 */
export const ADMIN_CONSOLE_SECRET_MIN_LENGTH = 32;

/**
 * The console's address once it can be used: ADMIN_CONSOLE_URL, but only
 * with a CONSOLE_ZONE_KEY of 32 characters or more (the console's OAuth
 * client secret), since without it the console can't sign anyone in and
 * sending admins there would strand them. Undefined otherwise. The
 * redirects, the admin menus, the overview, the user menu's Admin link and
 * /oauth/confirm all read this one.
 */
export function adminConsoleAddress({
  adminConsoleUrl,
  secret,
}: {
  adminConsoleUrl: string | undefined;
  secret: string | undefined;
}): string | undefined {
  if (!(adminConsoleUrl && secret)) return undefined;
  if (secret.length < ADMIN_CONSOLE_SECRET_MIN_LENGTH) return undefined;
  return new URL(adminConsoleUrl).origin;
}

/**
 * Sections only the console has (no app/(app)/admin/<section> here). The
 * first five are about running qrdx.dev as a business: growth, the home
 * page's numbers, revenue, AI usage and the affiliate program. Its Email page
 * sends personal notes through this app's signed endpoints
 * (/api/internal/console/emails/*), and its Blog comments page moderates the
 * comments on qrdx.dev's blog (the marketing site's; a deployment without it
 * has no blog).
 */
export const CONSOLE_ONLY_SECTIONS = [
  "growth",
  "numbers",
  "subscriptions",
  "ai-usage",
  "affiliates",
  "email",
  "blog-comments",
] as const;

/**
 * Every section the console serves at /<section>: CONSOLE_ONLY_SECTIONS, then
 * each of the main app's admin sections (app/(app)/admin/<section>). /admin
 * itself is the console's front page (/).
 */
export const ADMIN_CONSOLE_SECTIONS = [
  ...CONSOLE_ONLY_SECTIONS,
  "users",
  "themes",
  "community",
  "codes",
  "abuse",
  "integrations",
  "audit-log",
  "health",
  "search",
] as const;

export type AdminConsoleSection = (typeof ADMIN_CONSOLE_SECTIONS)[number];

/**
 * The main app's "Confirm it's you" page for the console's sensitive
 * actions, outside /admin (app/(app)/oauth/confirm): ?next= is a page at the
 * console's own address (adminConsoleReturnUrl).
 */
export const ADMIN_CONSOLE_CONFIRM_PATH = "/oauth/confirm";

/**
 * The main app's redirects while the console is at its own address
 * (`adminConsoleUrl`, from adminConsoleAddress): every /admin URL goes there,
 * the query kept (as Next does by default).
 * - /admin → https://console.qrdx.dev/
 * - /admin/<section>[/…] → …/<section>[/…], for every ADMIN_CONSOLE_SECTIONS
 *   entry: /admin/users/abc/export → …/users/abc/export, /admin/search?q=a →
 *   …/search?q=a. One pair of rules per section with literal, lower-case
 *   destinations: Next matches sources without regard to case, so
 *   /admin/Users/abc lands on /users/abc, not /Users/abc. The bare section
 *   has a rule of its own because Vercel writes an empty :path* as a
 *   trailing slash (/growth/), an extra hop at the console.
 * - /admin/confirm → /oauth/confirm here (ADMIN_CONSOLE_CONFIRM_PATH): the
 *   page's old address, which the console doesn't have.
 * - anything else under /admin → the same path there (the console's 404).
 * None while it's unset: this app serves its own pages.
 *
 * Permanent (308): browsers keep it, so one that followed a redirect goes on
 * asking the console for that page after ADMIN_CONSOLE_URL is unset, until
 * its cache is cleared.
 */
export function adminConsoleRedirects(
  adminConsoleUrl: string | undefined,
  { hosts }: ConsoleZoneOptions
): ConsoleRedirect[] {
  if (!adminConsoleUrl) return [];
  const origin = new URL(adminConsoleUrl).origin;
  const rule = (source: string, destination: string): ConsoleRedirect => ({
    source,
    destination,
    permanent: true,
    has: [{ type: "host", value: hosts }],
  });
  return [
    rule("/admin", `${origin}/`),
    rule("/admin/confirm", ADMIN_CONSOLE_CONFIRM_PATH),
    ...ADMIN_CONSOLE_SECTIONS.flatMap((section) => [
      rule(`/admin/${section}`, `${origin}/${section}`),
      rule(`/admin/${section}/:path+`, `${origin}/${section}/:path+`),
    ]),
    rule("/admin/:path+", `${origin}/:path+`),
  ];
}

// /admin/<section> for any of the console's sections, in any case.
const ADMIN_CONSOLE_SECTION_PATH = new RegExp(
  `^/admin/(${ADMIN_CONSOLE_SECTIONS.join("|")})(?=/|$)`,
  "i"
);

/**
 * The console's own URL for an admin page named the way this app names it
 * (/admin, /admin/users/abc, /admin/subscriptions?status=active): the same
 * path without /admin, with its query, on `adminConsoleUrl`. Null while
 * that's unset, and for any href that isn't /admin or one of its sections.
 */
export function adminConsoleHref(
  href: string,
  adminConsoleUrl: string | undefined
): string | null {
  if (!adminConsoleUrl) return null;
  let url: URL;
  try {
    url = new URL(href, RETURN_BASE);
  } catch {
    return null;
  }
  if (url.origin !== RETURN_BASE) return null;
  const origin = new URL(adminConsoleUrl).origin;
  if (url.pathname === "/admin" || url.pathname === "/admin/") {
    return `${origin}/${url.search}`;
  }
  const section = ADMIN_CONSOLE_SECTION_PATH.exec(url.pathname)?.[1];
  if (!section) return null;
  const rest = url.pathname.slice("/admin/".length + section.length);
  return `${origin}/${section.toLowerCase()}${rest}${url.search}`;
}

const MAX_RETURN_LENGTH = 2048;

/**
 * The query parameter the console adds to the page it sends to
 * /oauth/confirm, so it can tell, once back, that the admin has just
 * confirmed (`?confirmed=1`). Going back without confirming drops it
 * (adminConsoleCancelUrl).
 */
export const ADMIN_CONSOLE_CONFIRMED_PARAM = "confirmed";

/**
 * Where /oauth/confirm may send an admin back to, or null: a page at exactly
 * the console's own address (`adminConsoleUrl`), as an absolute URL, without
 * its hash. Never another origin (scheme, host or port), credentials, a
 * relative or protocol-relative URL, a backslash, whitespace or a control
 * character (browsers rewrite those), a path with an empty segment (//) or
 * any percent-encoding (so what's checked is what the console routes), a dot
 * segment, the console's sign-in routes (/auth…), or anything longer than
 * 2,048 characters. The query may hold anything.
 */
export function adminConsoleReturnUrl(
  next: string | null | undefined,
  adminConsoleUrl: string | undefined
): string | null {
  if (!(adminConsoleUrl && next) || next.length > MAX_RETURN_LENGTH) {
    return null;
  }
  // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting them is the point
  if (/[\\\s\u0000-\u001f\u007f]/.test(next)) return null;
  // Absolute only: no base, so "/users" and "//host/users" don't parse.
  let url: URL;
  try {
    url = new URL(next);
  } catch {
    return null;
  }
  const path = url.pathname;
  if (
    url.origin !== new URL(adminConsoleUrl).origin ||
    url.username ||
    url.password ||
    // The console's ids and section names are plain: an encoded character
    // (%61uth, auth%2flogin) or an empty segment (//auth) is never needed,
    // and could hide a path the checks below would refuse.
    path.includes("%") ||
    path.includes("//") ||
    hasDotSegment(path) ||
    /^\/auth(?:\/|$)/i.test(path)
  ) {
    return null;
  }
  return `${url.origin}${path}${url.search}`;
}

/**
 * The console page `back` (from adminConsoleReturnUrl) without the console's
 * "just confirmed" marker: where "Go back" on /oauth/confirm goes, so a
 * return without confirming isn't read as one after confirming.
 */
export function adminConsoleCancelUrl(back: string): string {
  const url = new URL(back);
  url.searchParams.delete(ADMIN_CONSOLE_CONFIRMED_PARAM);
  return url.toString();
}
