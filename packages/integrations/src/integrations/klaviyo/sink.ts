import {
  IntegrationApiError,
  isIntegrationApiError,
} from "../../core/http-client";
import {
  EMAIL_TARGET,
  FULL_NAME_TARGET,
  isPageIncluded,
  mappingFor,
  normalizeEmail,
  type ResponseSinkSettings,
  type SinkTarget,
  splitName,
} from "../../sinks/mapping";
import { cursorAfter, SinkPartialDeliveryError } from "../../sinks/state";
import type { SinkDeliveryResult, SinkFormResponse } from "../../sinks/types";
import {
  isMarketingRefused,
  KLAVIYO_LIST_ID,
  KLAVIYO_LOOKUP_BATCH_SIZE,
  KLAVIYO_SUBSCRIBE_BATCH_SIZE,
  type KlaviyoClient,
  type KlaviyoProfileInput,
  type KlaviyoUpsertResult,
  klaviyoErrors,
} from "./client";

/** metadata.settings of a Klaviyo stream. */
export interface KlaviyoSettings extends ResponseSinkSettings {
  /** The list people who tick the consent checkbox are subscribed to */
  listId: string;
}

/** Sends the answer as a custom property named by the question's label. */
export const KLAVIYO_CUSTOM_PROPERTY_TARGET = "__custom";
export const KLAVIYO_PHONE_TARGET = "phone_number";

/**
 * Profile attributes offered in the mapping UI, by Klaviyo's names (the
 * location ones are sent inside `location`), and one target for any other
 * question: a custom property named by its label.
 */
export const KLAVIYO_TARGETS: SinkTarget[] = [
  { id: EMAIL_TARGET, label: "Email", types: ["email"] },
  {
    id: FULL_NAME_TARGET,
    label: "Full name (first + last)",
    hints: /^(full\s*)?name$|^your name|^name\b/i,
  },
  { id: "first_name", label: "First name", hints: /first\s*name|given/i },
  { id: "last_name", label: "Last name", hints: /last\s*name|surname|family/i },
  { id: KLAVIYO_PHONE_TARGET, label: "Phone number", types: ["phone"] },
  {
    id: "organization",
    label: "Organization",
    hints: /company|organi[sz]ation|business/i,
  },
  { id: "title", label: "Job title", hints: /job|role|position/i },
  { id: "city", label: "City", hints: /\bcity\b|town/i },
  { id: "region", label: "Region", hints: /\bstate\b|province|region/i },
  { id: "country", label: "Country", hints: /country/i },
  { id: "zip", label: "Zip code", hints: /zip|postal|post\s*code/i },
  {
    id: KLAVIYO_CUSTOM_PROPERTY_TARGET,
    label: "Custom property (named by the question)",
  },
];

const PROFILE_FIELDS = new Set([
  "first_name",
  "last_name",
  "organization",
  "title",
]);
const LOCATION_FIELDS = new Set(["city", "region", "country", "zip"]);

/** E.164: "+", a country code, 7 to 15 digits in all. */
const E164 = /^\+[1-9]\d{6,14}$/;

/**
 * The number in E.164, once spaces, dots, dashes and brackets are taken out
 * ("+44 20 7946 0958" → "+442079460958"), or null. Klaviyo only takes E.164.
 */
export function toE164(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return E164.test(compact) ? compact : null;
}

/**
 * A question's label as a custom property name: trimmed, without a leading
 * "$" (Klaviyo's own properties start with one). Null when nothing is left.
 */
export function customPropertyKey(label: string): string | null {
  const key = label.trim().replace(/^\$+/, "").trim();
  return key || null;
}

const answerText = (text: string) => text.trim().slice(0, 1000);

interface KlaviyoEntry {
  /** Index in the batch */
  index: number;
  responseId: string;
  /** The response ticked the consent checkbox */
  subscribe: boolean;
}

/** A phone answer in E.164, and where it goes if Klaviyo refuses it. */
interface KlaviyoPhone {
  e164: string;
  /** The custom property it falls back to (the question's label) */
  key: string | null;
  text: string;
}

/** One profile: every response in the batch from the same email. */
export interface KlaviyoProfilePlan {
  email: string;
  fields: Record<string, string>;
  location: Record<string, string>;
  properties: Record<string, string>;
  phone: KlaviyoPhone | null;
  entries: KlaviyoEntry[];
}

/** True when at least one of the profile's responses asks to subscribe. */
const wantsSubscription = (plan: KlaviyoProfilePlan) =>
  plan.entries.some((entry) => entry.subscribe);

/** The profile Klaviyo gets, with or without the phone number. */
export function klaviyoProfileInput(
  plan: KlaviyoProfilePlan,
  { withPhone = true } = {}
): KlaviyoProfileInput {
  const properties = { ...plan.properties };
  if (plan.phone && !withPhone && plan.phone.key) {
    properties[plan.phone.key] = plan.phone.text;
  }
  return {
    email: plan.email,
    ...plan.fields,
    ...(plan.phone && withPhone ? { phone_number: plan.phone.e164 } : {}),
    ...(Object.keys(plan.location).length > 0
      ? { location: plan.location }
      : {}),
    ...(Object.keys(properties).length > 0 ? { properties } : {}),
  };
}

/**
 * The batch's profiles, grouped by email in the order each email first
 * appears; within a profile a later answer wins for a field, as if the
 * responses were sent one by one.
 *
 * Consent, per form: with a consent checkbox mapped, a response that ticked
 * it is sent and subscribed, and one that didn't is skipped entirely. With
 * none mapped, the profile is created or updated and never subscribed.
 * Responses from pages left out, or without a valid email, are skipped.
 */
export function klaviyoProfiles(
  responses: SinkFormResponse[],
  settings: KlaviyoSettings
): { plans: KlaviyoProfilePlan[]; skipped: number } {
  const byEmail = new Map<string, KlaviyoProfilePlan>();
  let skipped = 0;
  for (const [index, response] of responses.entries()) {
    if (!isPageIncluded(settings, response.pageId)) {
      skipped++;
      continue;
    }
    const mapping = mappingFor(response, settings, KLAVIYO_TARGETS);
    let subscribe = false;
    if (mapping.consentFieldId) {
      const consent = response.answers.find(
        (answer) => answer.id === mapping.consentFieldId
      );
      if (consent?.value !== true) {
        skipped++;
        continue;
      }
      subscribe = true;
    }
    let email: string | null = null;
    let fullName: string | null = null;
    const fields: Record<string, string> = {};
    const location: Record<string, string> = {};
    const properties: Record<string, string> = {};
    let phone: KlaviyoPhone | null = null;
    for (const answer of response.answers) {
      const target = mapping.fields[answer.id];
      if (!target) continue;
      const text = answerText(answer.text);
      if (!text) continue;
      if (target === EMAIL_TARGET) {
        email = email ?? normalizeEmail(text);
      } else if (target === FULL_NAME_TARGET) {
        fullName = text;
      } else if (target === KLAVIYO_PHONE_TARGET) {
        const key = customPropertyKey(answer.label);
        const e164 = toE164(text);
        if (e164) phone = { e164, key, text };
        // Not E.164: kept as a custom property, never sent as the number
        else if (key) properties[key] = text;
      } else if (target === KLAVIYO_CUSTOM_PROPERTY_TARGET) {
        const key = customPropertyKey(answer.label);
        if (key) properties[key] = text;
      } else if (PROFILE_FIELDS.has(target)) {
        fields[target] = text;
      } else if (LOCATION_FIELDS.has(target)) {
        location[target] = text;
      }
      // Any other target in a saved mapping is dropped.
    }
    if (!email) {
      skipped++;
      continue;
    }
    if (fullName) {
      const split = splitName(fullName);
      if (split.first && !fields.first_name) fields.first_name = split.first;
      if (split.last && !fields.last_name) fields.last_name = split.last;
    }
    const plan = byEmail.get(email) ?? {
      email,
      fields: {},
      location: {},
      properties: {},
      phone: null,
      entries: [],
    };
    Object.assign(plan.fields, fields);
    Object.assign(plan.location, location);
    Object.assign(plan.properties, properties);
    plan.phone = phone ?? plan.phone;
    plan.entries.push({ index, responseId: response.id, subscribe });
    byEmail.set(email, plan);
  }
  return { plans: [...byEmail.values()], skipped };
}

/** Klaviyo refused the request for something in the body it points at. */
const refusedAttribute = (error: unknown, pointer: (p: string) => boolean) =>
  isIntegrationApiError(error) &&
  error.status === 400 &&
  klaviyoErrors(error.body).some(
    (entry) => entry.pointer !== null && pointer(entry.pointer)
  );

/** The phone number was refused: invalid for Klaviyo, or another profile's. */
const refusedPhone = (error: unknown) =>
  (isIntegrationApiError(error) && error.status === 409) ||
  refusedAttribute(error, (p) => p === "/data/attributes/phone_number");

/** Refused for one of the profile's values: that profile is skipped. */
const refusedProfile = (error: unknown) =>
  refusedAttribute(error, (p) => p.startsWith("/data/attributes/"));

/**
 * Creates or updates one profile; null when Klaviyo refused it for its
 * values. A phone number Klaviyo refuses doesn't cost the profile: it's sent
 * again without the number, which is kept as a custom property instead.
 */
async function upsertPlan(
  client: KlaviyoClient,
  plan: KlaviyoProfilePlan
): Promise<KlaviyoUpsertResult | null> {
  try {
    return await client.upsertProfile(klaviyoProfileInput(plan));
  } catch (error) {
    if (!(plan.phone && refusedPhone(error))) {
      if (refusedProfile(error)) return null;
      throw error;
    }
  }
  try {
    return await client.upsertProfile(
      klaviyoProfileInput(plan, { withPhone: false })
    );
  } catch (error) {
    if (refusedProfile(error)) return null;
    throw error;
  }
}

interface SavedProfile {
  plan: KlaviyoProfilePlan;
  saved: KlaviyoUpsertResult;
}

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

/**
 * Subscribes the saved profiles whose responses ticked the consent checkbox
 * to the list, except anyone who said no. Klaviyo's Bulk Subscribe Profiles
 * lifts unsubscribes, spam reports and suppressions by the account, so QRdx
 * leaves out every profile that unsubscribed, can't receive email marketing,
 * or unsubscribed from this list: first by the status the upsert answered
 * with, then by Get Profiles for every email it is about to subscribe. An
 * email with no profile there yet is subscribed.
 */
async function subscribeConsenting(
  client: KlaviyoClient,
  listId: string,
  profiles: SavedProfile[],
  subscribed: ReadonlySet<string>,
  onSubscribed: (responseIds: string[]) => Promise<void>
): Promise<void> {
  const open = profiles.filter(
    ({ plan, saved }) =>
      plan.entries.some(
        (entry) => entry.subscribe && !subscribed.has(entry.responseId)
      ) && !(saved.marketing && isMarketingRefused(saved.marketing, listId))
  );
  const emailOf = ({ plan, saved }: SavedProfile) => saved.email ?? plan.email;
  for (const chunk of chunks(open, KLAVIYO_LOOKUP_BATCH_SIZE)) {
    const found = await client.emailMarketingByEmail([
      ...new Set(chunk.map(emailOf)),
    ]);
    const allowed = chunk.filter((profile) =>
      (found.get(emailOf(profile).toLowerCase()) ?? []).every(
        (marketing) => !isMarketingRefused(marketing, listId)
      )
    );
    for (const part of chunks(allowed, KLAVIYO_SUBSCRIBE_BATCH_SIZE)) {
      await client.subscribeToList(listId, part.map(emailOf));
      await onSubscribed(
        part.flatMap(({ plan }) =>
          plan.entries
            .filter((entry) => entry.subscribe)
            .map((entry) => entry.responseId)
        )
      );
    }
  }
}

export interface KlaviyoSyncOptions {
  /**
   * Responses already subscribed in an earlier attempt at this batch (QRdx's
   * own record, see `onSubscribed`): not subscribed again.
   */
  subscribed?: ReadonlySet<string>;
  /**
   * Called right after Klaviyo took a subscribe call, with the responses it
   * covered, for the caller to record before anything else can fail.
   */
  onSubscribed?: (responseIds: string[]) => Promise<void>;
}

/**
 * Creates or updates a profile for each email in the responses (Klaviyo
 * matches by email: no duplicates), then subscribes the people who ticked
 * the consent checkbox to the list. Nothing is ever sent as null, so a
 * question left blank never clears what the profile has.
 *
 * Safe to send again however the last attempt ended: profiles are matched
 * by email, and a response in `subscribed` isn't subscribed a second time.
 *
 * A profile Klaviyo refuses for its values skips its responses. Any other
 * failure after earlier profiles went through subscribes those first, then
 * throws a SinkPartialDeliveryError with a cursor just before the failed
 * profile's first response, so a retry starts there.
 */
export async function syncResponsesToKlaviyo(
  client: KlaviyoClient,
  settings: KlaviyoSettings,
  responses: SinkFormResponse[],
  {
    subscribed = new Set<string>(),
    onSubscribed = async () => undefined,
  }: KlaviyoSyncOptions = {}
): Promise<SinkDeliveryResult> {
  const { plans } = klaviyoProfiles(responses, settings);
  const listId = settings.listId;
  if (
    plans.some(wantsSubscription) &&
    !(typeof listId === "string" && KLAVIYO_LIST_ID.test(listId))
  ) {
    throw new IntegrationApiError({
      provider: "klaviyo",
      status: 400,
      code: "bad_request",
      message: "Klaviyo: no list is picked.",
      detail:
        "Klaviyo: no list is picked for people who consent; pick a list, then retry",
    });
  }
  const saved: SavedProfile[] = [];
  let failed: { at: number; error: unknown } | null = null;
  for (const [at, plan] of plans.entries()) {
    try {
      const result = await upsertPlan(client, plan);
      if (result) saved.push({ plan, saved: result });
    } catch (error) {
      failed = { at, error };
      break;
    }
  }
  if (failed?.at === 0) throw failed.error;
  await subscribeConsenting(client, listId, saved, subscribed, onSubscribed);
  const deliveredBefore = (through: number) =>
    saved.reduce(
      (sum, { plan }) =>
        sum + plan.entries.filter((entry) => entry.index < through).length,
      0
    );
  if (failed) {
    // Every response before the failed profile's first one is settled:
    // delivered, refused for its values, or left out.
    const failedPlan = plans[failed.at] as KlaviyoProfilePlan;
    const through = (failedPlan.entries[0] as KlaviyoEntry).index;
    const delivered = deliveredBefore(through);
    const last = responses[through - 1] as SinkFormResponse;
    throw new SinkPartialDeliveryError(
      {
        delivered,
        skipped: through - delivered,
        cursor: { at: last.createdAt, id: last.id },
      },
      failed.error
    );
  }
  const delivered = deliveredBefore(responses.length);
  return {
    delivered,
    skipped: responses.length - delivered,
    cursor: cursorAfter(responses, (response) => ({
      at: response.createdAt,
      id: response.id,
    })),
  };
}
