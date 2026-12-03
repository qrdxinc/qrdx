// @vitest-environment jsdom
// The page's side of the integration API errors in the reader's language
// (lib/i18n/page-locale.ts): a provider that carries the editor's
// connections leaves its language for the API clients (<RequestLanguage />),
// every call sends it (X-QRdx-Locale), and the two failures only the browser
// can word (QRdx never answered, or answered without text) come in that
// language. The Dub and Google Drive pickers show the server's words, or
// their own in the page's language, never "Unknown error".
import { mergeMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestLanguage } from "@/components/i18n/request-language";
import {
  ConnectedAccountError,
  loadPickerPage,
} from "@/lib/connected-accounts/client";
import {
  DataConnectionError,
  loadSinkView,
} from "@/lib/data-connections/client";
import { useDubIntegration } from "@/lib/hooks/use-dub-integration";
import { useGoogleDriveIntegration } from "@/lib/hooks/use-google-drive-integration";
import {
  carriesRequestErrors,
  ENGLISH_REQUEST_ERRORS,
  PAGE_LOCALE_HEADER,
  requestErrorText,
  setRequestLanguage,
  withPageLocale,
} from "@/lib/i18n/page-locale";
import {
  AI_ART_STUDIO_NAMESPACES,
  AI_CHAT_NAMESPACES,
  APP_NAMESPACES,
  CONTENT_FORM_NAMESPACES,
  DASHBOARD_NAMESPACES,
  PLAYGROUND_NAMESPACES,
  SETTINGS_NAMESPACES,
} from "@/lib/i18n/playground";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const spanish = es.editor.connections.requestErrors;
const fetchMock = vi.fn<typeof fetch>();

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setRequestLanguage("", ENGLISH_REQUEST_ERRORS);
  document.documentElement.lang = "en";
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function render(node: ReactNode) {
  await act(async () => {
    root.render(node);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The page-locale header of the nth fetch */
const sentLocale = (call = 0) =>
  new Headers(fetchMock.mock.calls[call]?.[1]?.headers).get(PAGE_LOCALE_HEADER);

function inSpanish(children?: ReactNode) {
  return (
    <NextIntlClientProvider
      locale="es"
      messages={mergeMessages(en, es)}
      timeZone="UTC"
    >
      <RequestLanguage />
      {children}
    </NextIntlClientProvider>
  );
}

describe("the fallbacks", () => {
  it("are the catalog's English until a page sets them", () => {
    expect(ENGLISH_REQUEST_ERRORS).toEqual(en.editor.connections.requestErrors);
    expect(requestErrorText("network")).toBe(ENGLISH_REQUEST_ERRORS.network);
    // Would prove nothing if they were still the English
    expect(spanish.network).not.toBe(ENGLISH_REQUEST_ERRORS.network);
    expect(spanish.unknown).not.toBe(ENGLISH_REQUEST_ERRORS.unknown);
  });

  it("are in every provider that renders the editor's connections", () => {
    for (const namespaces of [
      APP_NAMESPACES,
      DASHBOARD_NAMESPACES,
      SETTINGS_NAMESPACES,
      PLAYGROUND_NAMESPACES,
      CONTENT_FORM_NAMESPACES,
      AI_CHAT_NAMESPACES,
      AI_ART_STUDIO_NAMESPACES,
    ]) {
      expect(carriesRequestErrors(namespaces)).toBe(true);
    }
    expect(carriesRequestErrors(["nav", "editor.ai", "editorial"])).toBe(false);
  });
});

describe("a page in Spanish", () => {
  it("leaves its language and words for the clients", async () => {
    await render(inSpanish());
    expect(requestErrorText("network")).toBe(spanish.network);
    expect(requestErrorText("unknown")).toBe(spanish.unknown);
    expect(
      withPageLocale({ "Content-Type": "application/json" }).get(
        PAGE_LOCALE_HEADER,
      ),
    ).toBe("es");
  });

  it("names <html lang> before a provider has set one", () => {
    document.documentElement.lang = "de";
    expect(withPageLocale().get(PAGE_LOCALE_HEADER)).toBe("de");
  });

  it("sends its language with a data-connection call and words a failed one", async () => {
    await render(inSpanish());
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const offline = await loadSinkView("mailchimp").catch((error) => error);
    expect(offline).toBeInstanceOf(DataConnectionError);
    expect(offline.message).toBe(spanish.network);
    expect(sentLocale()).toBe("es");

    // A proxy's page: no error text to show
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 502 }));
    const blank = await loadSinkView("mailchimp").catch((error) => error);
    expect(blank.message).toBe(spanish.unknown);

    // The server's words, already in the page's language, as they come
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: "Conecta la cuenta primero.", code: "NOT_CONNECTED" },
        { status: 404 },
      ),
    );
    const said = await loadSinkView("mailchimp").catch((error) => error);
    expect(said.message).toBe("Conecta la cuenta primero.");
    expect(said.code).toBe("NOT_CONNECTED");
  });

  it("sends its language with a connected-account call and words a failed one", async () => {
    await render(inSpanish());
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const offline = await loadPickerPage("dropbox", {}).catch((error) => error);
    expect(offline).toBeInstanceOf(ConnectedAccountError);
    expect(offline.message).toBe(spanish.network);
    expect(sentLocale()).toBe("es");

    fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
    const blank = await loadPickerPage("dropbox", {}).catch((error) => error);
    expect(blank.message).toBe(spanish.unknown);
  });
});

/** The hooks' error: "none", the server's words, or "" for the form's own */
function DubProbe() {
  const { error } = useDubIntegration();
  return <output data-error={error === null ? "none" : error} />;
}
function DriveProbe() {
  const { error } = useGoogleDriveIntegration();
  return <output data-error={error === null ? "none" : error} />;
}

describe("the Dub and Google Drive pickers", () => {
  const shown = () =>
    container.querySelector("output")?.getAttribute("data-error");

  it("show the server's words when it sends some", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: "No se pudieron cargar tus enlaces de Dub." },
        { status: 500 },
      ),
    );
    await render(inSpanish(<DubProbe />));
    expect(shown()).toBe("No se pudieron cargar tus enlaces de Dub.");
    expect(sentLocale()).toBe("es");
  });

  it("leave the words to the form, never 'Unknown error'", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await render(inSpanish(<DubProbe />));
    expect(shown()).toBe("");
    await act(async () => root.render(inSpanish(<DriveProbe />)));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(shown()).toBe("");
    expect(sentLocale(1)).toBe("es");
  });

  it("treat not connected as no error", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "x" }, { status: 404 }));
    await render(inSpanish(<DriveProbe />));
    expect(shown()).toBe("none");
  });
});
