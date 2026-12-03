// The language a page's own API calls answer their errors in: the page's,
// sent along with the call. A route has no language of its own (the app's
// pages carry none in their URLs, and /es/playground calls the same
// /api/integrations/... as /playground), so the page names it. The server
// only takes a value that names one of QRdx's languages
// (lib/i18n/action-locale.ts); without one, the app's rule applies (the
// saved language, else the cookie).
//
// The callers (lib/data-connections/client.ts, lib/connected-accounts/
// client.ts and a few hooks) aren't components, so the providers that carry
// the editor's connections leave the language here, with the two fallbacks
// only the browser can word (the call never reached QRdx, or the answer had
// no text): <RequestLanguage /> (components/i18n/request-language.tsx). Until
// then, and on a page without one, <html lang> names the language and the
// fallbacks are English.

/** The request header with the page's language. */
export const PAGE_LOCALE_HEADER = "X-QRdx-Locale";

/** messages/en.json → editor.connections.requestErrors (a test keeps them equal). */
export const ENGLISH_REQUEST_ERRORS = {
  network: "Couldn't reach QRdx. Check your connection and try again.",
  unknown: "Something went wrong. Try again.",
};

type RequestErrors = typeof ENGLISH_REQUEST_ERRORS;

let page: { locale: string; errors: RequestErrors } = {
  locale: "",
  errors: ENGLISH_REQUEST_ERRORS,
};

/** Called by <RequestLanguage /> with its provider's language and words. */
export function setRequestLanguage(locale: string, errors: RequestErrors) {
  page = { locale, errors };
}

/** A fallback for a failed call, in the page's language. */
export function requestErrorText(key: keyof RequestErrors): string {
  return page.errors[key];
}

/** `headers` plus the page's language, for a call whose errors it shows. */
export function withPageLocale(headers?: HeadersInit): Headers {
  const merged = new Headers(headers);
  const lang =
    page.locale ||
    (typeof document === "undefined" ? "" : document.documentElement.lang);
  if (lang) merged.set(PAGE_LOCALE_HEADER, lang);
  return merged;
}

/** Whether a provider's catalog parts include the fallbacks' words. */
export function carriesRequestErrors(namespaces: readonly string[]): boolean {
  const path = "editor.connections.requestErrors";
  return namespaces.some(
    (namespace) => namespace === path || path.startsWith(`${namespace}.`),
  );
}
