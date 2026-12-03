import {
  IntegrationApiError,
  isIntegrationApiError,
  providerRequest,
} from "../../core/http-client";

/**
 * Klaviyo's REST API with an OAuth access token, pinned to one dated
 * revision. Everything here follows that revision's reference
 * (https://developers.klaviyo.com/en/v2026-10-15/reference, and its OpenAPI
 * document, github.com/klaviyo/openapi, openapi/stable.json):
 * - Create or Update Profile: POST /api/profile-import
 * - Get Profiles: GET /api/profiles, filtered by email, with the
 *   `subscriptions` additional field
 * - Get Lists: GET /api/lists (10 a page)
 * - Bulk Subscribe Profiles: POST /api/profile-subscription-bulk-create-jobs
 * - OAuth revoke: POST https://a.klaviyo.com/oauth/revoke
 *   (https://developers.klaviyo.com/en/docs/set_up_oauth)
 */

const PROVIDER = { slug: "klaviyo", name: "Klaviyo" };

/** The API revision every call names (Klaviyo's `revision` header). */
export const KLAVIYO_REVISION = "2026-10-15";
export const KLAVIYO_API_ORIGIN = "https://a.klaviyo.com";
const API = `${KLAVIYO_API_ORIGIN}/api`;
export const KLAVIYO_REVOKE_URL = `${KLAVIYO_API_ORIGIN}/oauth/revoke`;
const JSON_API = "application/vnd.api+json";

/** Emails per Get Profiles call (`any(email,[…])`, 100 profiles a page). */
export const KLAVIYO_LOOKUP_BATCH_SIZE = 50;
/** Profiles per Bulk Subscribe Profiles call (Klaviyo takes up to 1,000). */
export const KLAVIYO_SUBSCRIBE_BATCH_SIZE = 100;
/** Pages of Get Profiles read for one lookup (100 profiles each). */
const MAX_PROFILE_PAGES = 5;
/** Pages of Get Lists read for the picker (10 lists each). */
const MAX_LIST_PAGES = 20;
/**
 * A 429 is waited out once in place when Klaviyo asks for this many seconds
 * or fewer (Retry-After); a longer wait goes to the stream's backoff.
 */
const MAX_RETRY_WAIT_SECONDS = 10;

/** Klaviyo's list ids, like "Y6nRLr". */
export const KLAVIYO_LIST_ID = /^[A-Za-z0-9]{1,32}$/;
const LIST_ID = KLAVIYO_LIST_ID;
/** Klaviyo's error codes, like "invalid" or "not_found". */
const ERROR_CODE = /^[a-z][a-z0-9_]{0,63}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** One entry of a Klaviyo error body (`errors[]`). */
export interface KlaviyoError {
  code: string | null;
  /** source.pointer, like "/data/attributes/phone_number" */
  pointer: string | null;
}

/** The entries of a Klaviyo error body, codes and pointers only. */
export function klaviyoErrors(body: unknown): KlaviyoError[] {
  const errors = isRecord(body) ? body.errors : undefined;
  if (!Array.isArray(errors)) return [];
  return errors.filter(isRecord).map((error) => {
    const source = isRecord(error.source) ? error.source : {};
    return {
      code:
        typeof error.code === "string" && ERROR_CODE.test(error.code)
          ? error.code
          : null,
      pointer:
        typeof source.pointer === "string" &&
        /^\/[\w/]{1,200}$/.test(source.pointer)
          ? source.pointer
          : null,
    };
  });
}

/**
 * Klaviyo's code only: its `detail` can quote what was sent (an email, a
 * phone number), so it's never kept.
 */
const describeKlaviyoError = (body: unknown) => {
  const code = klaviyoErrors(body)[0]?.code;
  return code ? `request failed (${code}).` : undefined;
};

/** Klaviyo answered with something other than what its reference describes. */
function unexpected(what: string): never {
  throw new IntegrationApiError({
    provider: PROVIDER.slug,
    status: 200,
    code: "server",
    message: `Klaviyo sent a ${what} QRdx didn't expect.`,
  });
}

/** `subscriptions.email.marketing` of a profile, the fields QRdx reads. */
export interface KlaviyoEmailMarketing {
  /** False when a global suppression keeps the profile from email marketing */
  canReceive: boolean;
  /** SUBSCRIBED, UNSUBSCRIBED, NEVER_SUBSCRIBED… */
  consent: string;
  /** Lists the profile is suppressed from (unsubscribed from that list) */
  suppressedLists: string[];
}

/**
 * The email marketing status in a profile resource, or null without one
 * (Klaviyo's EmailMarketing object always has `can_receive_email_marketing`
 * and `consent`).
 */
export function readEmailMarketing(
  profile: unknown
): KlaviyoEmailMarketing | null {
  const attributes = isRecord(profile) ? profile.attributes : undefined;
  const subscriptions = isRecord(attributes)
    ? attributes.subscriptions
    : undefined;
  const email = isRecord(subscriptions) ? subscriptions.email : undefined;
  const marketing = isRecord(email) ? email.marketing : undefined;
  if (
    !isRecord(marketing) ||
    typeof marketing.can_receive_email_marketing !== "boolean" ||
    typeof marketing.consent !== "string"
  ) {
    return null;
  }
  const lists = Array.isArray(marketing.list_suppressions)
    ? marketing.list_suppressions
    : [];
  return {
    canReceive: marketing.can_receive_email_marketing,
    consent: marketing.consent,
    suppressedLists: lists.flatMap((entry) =>
      isRecord(entry) && typeof entry.list_id === "string"
        ? [entry.list_id]
        : []
    ),
  };
}

/**
 * True when subscribing the profile to `listId` would undo someone's no:
 * they unsubscribed (consent UNSUBSCRIBED), can't receive email marketing
 * (a suppression: an unsubscribe, a spam report, a bounce, or suppressed by
 * the account), or unsubscribed from this list. Bulk Subscribe Profiles
 * removes UNSUBSCRIBE, SPAM_REPORT and USER_SUPPRESSED suppressions, so these
 * people are left out.
 */
export function isMarketingRefused(
  marketing: KlaviyoEmailMarketing,
  listId: string
): boolean {
  return (
    marketing.consent === "UNSUBSCRIBED" ||
    marketing.canReceive === false ||
    marketing.suppressedLists.includes(listId)
  );
}

/** A list for the picker. */
export interface KlaviyoList {
  id: string;
  name: string;
  /** "double_opt_in" or "single_opt_in", as the list is set up */
  optInProcess: "double_opt_in" | "single_opt_in" | null;
}

/** The profile QRdx creates or updates (attributes as Klaviyo names them). */
export interface KlaviyoProfileInput {
  email: string;
  first_name?: string;
  last_name?: string;
  organization?: string;
  title?: string;
  /** E.164 only */
  phone_number?: string;
  location?: Record<string, string>;
  /** Custom properties, by the question's label */
  properties?: Record<string, string>;
}

/** What Create or Update Profile answered. */
export interface KlaviyoUpsertResult {
  /** The profile's email as Klaviyo keeps it */
  email: string | null;
  /** The profile's email marketing status, when the answer carried it */
  marketing: KlaviyoEmailMarketing | null;
}

export interface KlaviyoClientOptions {
  sleep?: (ms: number) => Promise<void>;
}

/** Klaviyo's API with an OAuth token (a Bearer token on a.klaviyo.com). */
export class KlaviyoClient {
  private readonly accessToken: string;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(accessToken: string, options: KlaviyoClientOptions = {}) {
    this.accessToken = accessToken;
    this.sleep =
      options.sleep ??
      ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  }

  private async request<T>(
    url: string,
    init: RequestInit & { ignoreBody?: boolean } = {},
    retried = false
  ): Promise<T> {
    try {
      return await providerRequest<T>(PROVIDER, url, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          revision: KLAVIYO_REVISION,
          Accept: JSON_API,
          ...(init.body ? { "Content-Type": JSON_API } : {}),
          ...init.headers,
        },
        describeError: describeKlaviyoError,
      });
    } catch (error) {
      // A 429 is never processed, so one retry after a short wait is safe.
      if (
        !retried &&
        isIntegrationApiError(error) &&
        error.status === 429 &&
        error.retryAfterSeconds !== undefined &&
        error.retryAfterSeconds <= MAX_RETRY_WAIT_SECONDS
      ) {
        await this.sleep(error.retryAfterSeconds * 1000);
        return this.request<T>(url, init, true);
      }
      if (error instanceof SyntaxError) unexpected("answer");
      throw error;
    }
  }

  /**
   * Creates the profile, or updates the one with this email (Klaviyo matches
   * it). Fields left out stay as they are; nothing is ever sent as null, so
   * nothing is cleared. The answer carries the profile's subscriptions.
   */
  async upsertProfile(
    profile: KlaviyoProfileInput
  ): Promise<KlaviyoUpsertResult> {
    const { email, ...rest } = profile;
    const attributes: Record<string, unknown> = { email };
    for (const [key, value] of Object.entries(rest)) {
      if (
        typeof value === "string"
          ? value
          : value && Object.keys(value).length > 0
      ) {
        attributes[key] = value;
      }
    }
    const search = new URLSearchParams({
      "additional-fields[profile]": "subscriptions",
    });
    const body = await this.request<unknown>(
      `${API}/profile-import?${search}`,
      {
        method: "POST",
        body: JSON.stringify({ data: { type: "profile", attributes } }),
      }
    );
    const data = isRecord(body) ? body.data : undefined;
    if (!isRecord(data)) unexpected("profile");
    const saved = isRecord(data.attributes) ? data.attributes.email : undefined;
    return {
      email: typeof saved === "string" && saved ? saved : null,
      marketing: readEmailMarketing(data),
    };
  }

  /**
   * The email marketing status of the profiles with these emails, by email
   * (lowercased). An email with no profile isn't in the map; an email with
   * more than one profile gets each one's status. A profile without its
   * status (asked for with `additional-fields`) throws: QRdx never guesses
   * whether someone said no.
   */
  async emailMarketingByEmail(
    emails: string[]
  ): Promise<Map<string, KlaviyoEmailMarketing[]>> {
    if (emails.length > KLAVIYO_LOOKUP_BATCH_SIZE) {
      throw new RangeError(
        `At most ${KLAVIYO_LOOKUP_BATCH_SIZE} emails per lookup`
      );
    }
    const found = new Map<string, KlaviyoEmailMarketing[]>();
    if (emails.length === 0) return found;
    // Double-quoted strings; a quote or backslash inside one is escaped
    // (https://developers.klaviyo.com/en/docs/filtering_).
    const quoted = emails.map(
      (email) => `"${email.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
    );
    let url: string | null = `${API}/profiles?${new URLSearchParams({
      filter: `any(email,[${quoted.join(",")}])`,
      "additional-fields[profile]": "subscriptions",
      "page[size]": "100",
    })}`;
    for (let page = 0; url && page < MAX_PROFILE_PAGES; page++) {
      const body: unknown = await this.request<unknown>(url);
      const data = isRecord(body) ? body.data : undefined;
      if (!Array.isArray(data)) unexpected("profile list");
      for (const profile of data) {
        const attributes = isRecord(profile) ? profile.attributes : undefined;
        const email = isRecord(attributes) ? attributes.email : undefined;
        if (typeof email !== "string") continue;
        const marketing = readEmailMarketing(profile);
        if (!marketing) unexpected("profile");
        const key = email.trim().toLowerCase();
        found.set(key, [...(found.get(key) ?? []), marketing]);
      }
      url = nextPage(body, "/api/profiles");
    }
    if (url) unexpected("profile list");
    return found;
  }

  /** The account's lists, by name (the first 200). */
  async listLists(): Promise<KlaviyoList[]> {
    const lists: KlaviyoList[] = [];
    let url: string | null = `${API}/lists?${new URLSearchParams({
      "fields[list]": "name,opt_in_process",
      sort: "name",
    })}`;
    for (let page = 0; url && page < MAX_LIST_PAGES; page++) {
      const body: unknown = await this.request<unknown>(url);
      const data = isRecord(body) ? body.data : undefined;
      if (!Array.isArray(data)) unexpected("list of lists");
      for (const list of data) {
        if (!(isRecord(list) && typeof list.id === "string")) continue;
        if (!LIST_ID.test(list.id)) continue;
        const attributes = isRecord(list.attributes) ? list.attributes : {};
        const optIn = attributes.opt_in_process;
        lists.push({
          id: list.id,
          name: typeof attributes.name === "string" ? attributes.name : list.id,
          optInProcess:
            optIn === "double_opt_in" || optIn === "single_opt_in"
              ? optIn
              : null,
        });
      }
      url = nextPage(body, "/api/lists");
    }
    return lists;
  }

  /**
   * Subscribes the emails to email marketing and adds them to the list.
   * The list's own opt-in setting decides whether Klaviyo asks each person
   * to confirm first. `historical_import` is never sent: it would skip that
   * confirmation. A missing profile is created by Klaviyo.
   */
  async subscribeToList(listId: string, emails: string[]): Promise<void> {
    if (!LIST_ID.test(listId)) {
      throw new IntegrationApiError({
        provider: PROVIDER.slug,
        status: 400,
        code: "bad_request",
        message: "Klaviyo list id is invalid.",
        detail: "Klaviyo: the list is invalid; pick a list, then retry",
      });
    }
    if (emails.length > KLAVIYO_SUBSCRIBE_BATCH_SIZE) {
      throw new RangeError(
        `At most ${KLAVIYO_SUBSCRIBE_BATCH_SIZE} profiles per subscribe call`
      );
    }
    if (emails.length === 0) return;
    try {
      await this.request(`${API}/profile-subscription-bulk-create-jobs`, {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "profile-subscription-bulk-create-job",
            attributes: {
              custom_source: "QRdx form",
              profiles: {
                data: emails.map((email) => ({
                  type: "profile",
                  attributes: {
                    email,
                    subscriptions: {
                      email: { marketing: { consent: "SUBSCRIBED" } },
                    },
                  },
                })),
              },
            },
            relationships: { list: { data: { type: "list", id: listId } } },
          },
        }),
        // 202 with no body
        ignoreBody: true,
      });
    } catch (error) {
      if (isIntegrationApiError(error) && error.status === 404) {
        throw new IntegrationApiError({
          provider: PROVIDER.slug,
          status: 404,
          code: "not_found",
          message: error.message,
          body: error.body,
          detail:
            "Klaviyo: the list QRdx subscribes people to no longer exists; pick another list, then retry",
        });
      }
      throw error;
    }
  }
}

/**
 * `links.next` of a Klaviyo collection, only when it's the same endpoint on
 * Klaviyo's API (the token goes with it); null on the last page.
 */
function nextPage(body: unknown, pathname: string): string | null {
  const links = isRecord(body) ? body.links : undefined;
  const next = isRecord(links) ? links.next : undefined;
  if (typeof next !== "string" || !next) return null;
  let url: URL;
  try {
    url = new URL(next);
  } catch {
    unexpected("page link");
  }
  if (
    url.origin !== KLAVIYO_API_ORIGIN ||
    url.pathname.replace(/\/$/, "") !== pathname ||
    url.username ||
    url.password
  ) {
    unexpected("page link");
  }
  return url.href;
}

export function createKlaviyoClient(
  accessToken: string,
  options?: KlaviyoClientOptions
): KlaviyoClient {
  return new KlaviyoClient(accessToken, options);
}

/**
 * Revokes the refresh token, which ends the access tokens made from it too
 * (within minutes), as Klaviyo documents it
 * (https://developers.klaviyo.com/en/docs/set_up_oauth): POST
 * https://a.klaviyo.com/oauth/revoke with `token_type_hint` and `token` in a
 * form body and the app's client ID and secret as Basic auth. Klaviyo's
 * revoke only takes refresh tokens. Klaviyo documents no answer; anything
 * but a 2xx throws here.
 */
export async function revokeKlaviyoToken(options: {
  token: string;
  clientId: string;
  clientSecret: string;
}): Promise<void> {
  await providerRequest(PROVIDER, KLAVIYO_REVOKE_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(
        `${options.clientId}:${options.clientSecret}`
      ).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      token_type_hint: "refresh_token",
      token: options.token,
    }).toString(),
    ignoreBody: true,
  });
}
