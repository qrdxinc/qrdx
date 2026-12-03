import "server-only";

// The words the integration API routes answer an error with
// (integrationsApi in messages/en.json), in the language of the page that
// called them (lib/i18n/page-locale.ts): the pickers, panels and settings
// show them as they come. A route or helper throws a SaidError, which names
// its catalog key, and the response is worded where it's built (saidJson,
// sayError); its message is the English, for logs and for callers outside a
// request, such as the daily sync. Of a connected tool's errors only the
// generic text of an error code is reworded; the tool's own wording (a
// client's detail, "Zoho CRM: …") stays as written.

import { DEFAULT_LOCALE } from "@repo/i18n/config";
// The error helpers alone: the package's index brings its database code
import {
  genericErrorProvider,
  isIntegrationApiError,
} from "@repo/integrations/src/core/http-client";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { TranslationValues } from "next-intl";
import { createTranslator } from "use-intl/core";
import en from "@/messages/en.json";
import { HttpError } from "./http-error";
import { loadMessages } from "./i18n/messages";
import { PAGE_LOCALE_HEADER } from "./i18n/page-locale";
import type { Translator } from "./i18n/translator";
import { logError } from "./log-error";

type ApiText = Translator<"integrationsApi">;

/** A sentence of integrationsApi (the provider group is worded by code). */
export type ApiTextKey = Exclude<keyof typeof en.integrationsApi, "provider">;

/**
 * `t` for a key known only at run time: keyed by a union, next-intl wants
 * every key's arguments at once. Here a key and its values travel together
 * (a SaidError holds both), and the tests render each one.
 */
function say(
  t: ApiText,
  key: ApiTextKey | `provider.${string}`,
  values?: TranslationValues,
): string {
  return (t as unknown as (key: string, values?: TranslationValues) => string)(
    key,
    values,
  );
}

const english = createTranslator({
  locale: DEFAULT_LOCALE,
  messages: en,
  namespace: "integrationsApi",
}) as unknown as ApiText;

/** An HttpError the response words in the page's language (see above). */
export class SaidError extends HttpError {
  readonly key: ApiTextKey;
  readonly values?: TranslationValues;

  constructor(
    status: number,
    code: string,
    key: ApiTextKey,
    values?: TranslationValues,
    headers?: Record<string, string>,
  ) {
    super(status, code, say(english, key, values), headers);
    this.name = "SaidError";
    this.key = key;
    this.values = values;
  }
}

/**
 * integrationsApi in the calling page's language, else the app's (the saved
 * language, else the cookie). English, logged, when it can't be read: a
 * translation never turns one error into another.
 */
export async function apiText(): Promise<ApiText> {
  try {
    // Loaded here, not with the module: it brings the session's code (auth),
    // which helpers that only throw a SaidError (the daily sync) never need.
    const { actionLocale } = await import("./i18n/action-locale");
    const locale = await actionLocale(
      (await headers()).get(PAGE_LOCALE_HEADER),
    );
    if (locale === DEFAULT_LOCALE) return english;
    return createTranslator({
      locale,
      messages: await loadMessages(locale),
      namespace: "integrationsApi",
    }) as unknown as ApiText;
  } catch (error) {
    logError(error as Error, { action: "integrationsApi.text" });
    return english;
  }
}

/** What `error` says to the page, in `t`'s language where QRdx words it. */
export function sayError(t: ApiText, error: unknown): string {
  if (error instanceof SaidError) return say(t, error.key, error.values);
  if (error instanceof HttpError) {
    // From the shared request guards (lib/request-guards.ts)
    if (error.code === "RATE_LIMITED") return t("rateLimited");
    if (error.code === "PAYLOAD_TOO_LARGE") return t("tooLarge");
    return error.message;
  }
  if (isIntegrationApiError(error)) {
    const name = genericErrorProvider(error);
    return name ? t(`provider.${error.code}`, { name }) : error.message;
  }
  return t("unknown");
}

/**
 * A JSON error in the page's language, in the shape the clients read:
 * `{ error, code }`, or `{ error }` where the route never sent a code.
 */
export async function saidJson(
  status: number,
  code: string | undefined,
  key: ApiTextKey,
  values?: TranslationValues,
  responseHeaders?: Record<string, string>,
): Promise<NextResponse> {
  const error = say(await apiText(), key, values);
  return NextResponse.json(code ? { error, code } : { error }, {
    status,
    headers: responseHeaders,
  });
}
