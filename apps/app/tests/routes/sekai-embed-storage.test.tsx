// @vitest-environment jsdom
// QR Sekai's embed (/sekai/embed, /<lang>/sekai/embed) sits inside other
// sites' pages, so nothing site-wide may set a cookie or write browser
// storage there, and the cookie banner never shows: the embed's language
// comes from its address only (lib/framed-pages.ts).
//
// This loads the embed's real root: app/[lang]/layout.tsx and the
// RootDocument it renders (components/root-document.tsx), with the real
// providers (app/providers.tsx) and RememberLocale. The server components
// are called as functions and the elements they return are read; the body
// is then rendered in the browser (jsdom) at the embed's address, and the
// head's inline scripts are run there. The same root at /es/sekai, the
// page people visit, writes the language cookie and the editor state, so
// the test would see a write if the embed made one.

import { act, isValidElement, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";

const state = vi.hoisted(() => ({ pathname: "/es/sekai/embed" }));

// next/font only works inside Next.
vi.mock("next/font/google", () => {
  const face = (options: { variable: string }) => ({
    className: "",
    variable: `next-font${options.variable}`,
  });
  return {
    Geist: face,
    Geist_Mono: face,
    Mona_Sans: face,
    Noto_Sans_Arabic: face,
  };
});
// The server half runs in the same jsdom window here, where the env schema
// would refuse server variables: read them as the server does. The
// deployment's features come from the database's integrations; all on.
vi.mock("@/env", () => ({
  env: new Proxy({}, { get: (_, key) => process.env[String(key)] }),
}));
vi.mock("@/lib/integration-availability", async () => {
  const { ALL_AVAILABLE } =
    await vi.importActual<typeof import("@repo/availability")>(
      "@repo/availability",
    );
  return { getPublicAvailability: () => ALL_AVAILABLE };
});
// The [lang] root param and the request's catalog, as Next gives them.
vi.mock("next/root-params", () => ({ lang: async () => "es" }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getMessages: async () => es,
  getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => state.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: () => undefined,
    replace: () => undefined,
    refresh: () => undefined,
    prefetch: () => undefined,
    back: () => undefined,
    forward: () => undefined,
  }),
}));
// nuqs reads Next's router from inside node_modules, where the mock above
// doesn't reach; it keeps URL state and stores nothing.
vi.mock("nuqs/adapters/next/app", () => ({
  NuqsAdapter: ({ children }: { children: ReactNode }) => children,
}));
// The cookie banner and the consent-gated scripts (c15t, PostHog,
// Featurebase) as one marker: whether it renders at all is what's tested.
vi.mock("@/components/consent/consent-manager", () => ({
  ConsentManager: () => (
    <section aria-labelledby="cookie-banner-title">Cookies on QRdx</section>
  ),
}));

type AnyElement = ReactElement<Record<string, unknown>>;

/** Every element in a tree of returned (not rendered) elements. */
function elements(node: ReactNode): AnyElement[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as AnyElement;
  return [element, ...elements(element.props.children as ReactNode)];
}

const ofType = (tree: ReactNode, type: unknown) =>
  elements(tree).filter((element) => element.type === type);

/** The [lang] root around a stand-in page: what Next renders for /es/sekai/embed. */
async function langRoot() {
  const { default: Layout } = await import("@/app/[lang]/layout");
  const { RootDocument } = await import("@/components/root-document");
  const layout = (await Layout({
    children: <main>scene</main>,
    params: Promise.resolve({ lang: "es" }),
  } as never)) as AnyElement;
  expect(layout.type).toBe(RootDocument);
  const html = (await RootDocument(
    layout.props as Parameters<typeof RootDocument>[0],
  )) as AnyElement;
  const [head] = ofType(html, "head");
  const [body] = ofType(html, "body");
  return { layout, head, body };
}

/** Runs the head's inline scripts (the theme and consent scripts), as the browser does before the body paints. */
function runHeadScripts(head: AnyElement) {
  for (const element of elements(head.props.children as ReactNode)) {
    if (typeof element.type !== "function") continue;
    const script = (element.type as (props: unknown) => ReactNode)(
      element.props,
    );
    if (!isValidElement(script)) continue;
    const { html } = (script as AnyElement).props as { html?: string };
    // biome-ignore lint/security/noGlobalEval: the app's own static inline scripts, run globally as the browser runs them
    if (html) window.eval(html);
  }
}

let container: HTMLDivElement;
let root: Root;

/** Loads the [lang] root at `pathname` in a fresh browser state and returns what it stored. */
async function load(pathname: string) {
  state.pathname = pathname;
  window.history.replaceState(null, "", pathname);
  const { layout, head, body } = await langRoot();
  runHeadScripts(head);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(body.props.children as ReactNode);
  });
  // Effects (RememberLocale's among them) run after hydration.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return {
    layout,
    cookie: document.cookie,
    localStorage: Object.keys(window.localStorage),
    sessionStorage: Object.keys(window.sessionStorage),
    banner: container.querySelector('[aria-labelledby="cookie-banner-title"]'),
    page: container.querySelector("main")?.textContent,
  };
}

function clearBrowser() {
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim();
    // biome-ignore lint/suspicious/noDocumentCookie: jsdom has no Cookie Store API
    if (name) document.cookie = `${name}=; path=/; max-age=0`;
  }
  window.localStorage.clear();
  window.sessionStorage.clear();
}

beforeEach(() => {
  clearBrowser();
  // jsdom has no matchMedia; next-themes reads the system theme with it.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  clearBrowser();
});

describe("QR Sekai's embed in someone else's page", () => {
  it("the [lang] root is what renders it, with RememberLocale and the site's providers", async () => {
    const { RememberLocale } = await import(
      "@/components/i18n/remember-locale"
    );
    const { Provider } = await import("@/app/providers");
    const { ThemeScript } = await import("@/components/theme-script");
    const { layout, head, body } = await langRoot();
    expect(ofType(layout, RememberLocale)).toHaveLength(1);
    expect(ofType(body, Provider)).toHaveLength(1);
    expect(ofType(head, ThemeScript)).toHaveLength(1);
  });

  it.each(["/es/sekai/embed", "/ja/sekai/embed", "/sekai/embed"])(
    "%s sets no cookie, writes no storage and shows no cookie banner",
    async (pathname) => {
      const loaded = await load(pathname);
      expect(loaded.page).toBe("scene");
      expect(loaded.cookie).toBe("");
      expect(loaded.localStorage).toEqual([]);
      expect(loaded.sessionStorage).toEqual([]);
      expect(loaded.banner).toBeNull();
    },
  );

  it("the page itself, /es/sekai, remembers its language and the editor state (what the embed must not)", async () => {
    const loaded = await load("/es/sekai");
    expect(loaded.page).toBe("scene");
    expect(loaded.cookie).toContain("NEXT_LOCALE=es");
    expect(loaded.localStorage).toContain("editor-storage");
    expect(loaded.banner).not.toBeNull();
  });
});

describe("isFramedPage", () => {
  it("is the embed in every language, and nothing else", async () => {
    const { isFramedPage } = await import("@/lib/framed-pages");
    for (const framed of [
      "/sekai/embed",
      "/sekai/embed/",
      "/es/sekai/embed",
      "/pt-br/sekai/embed",
      "/zh-hans/sekai/embed",
      "/en/sekai/embed",
    ]) {
      expect(isFramedPage(framed), framed).toBe(true);
    }
    for (const page of [
      null,
      "/",
      "/sekai",
      "/es/sekai",
      "/sekai/embedded",
      "/sekai/embed/x",
      "/xx/sekai/embed",
      "/playground/scenes/embed",
    ]) {
      expect(isFramedPage(page), String(page)).toBe(false);
    }
  });
});
