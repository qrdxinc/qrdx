// Right to left (issue #376): Radix primitives read the direction from
// React context, not from <html dir>, so both roots hand it to them. The
// translated pages' root (components/root-document.tsx) puts the
// language's direction on <html> and in a DirectionProvider; the signed-in
// app's pages (AppMessages, whose language comes from the person) get a
// nested provider and, right to left, a box-less wrapper with dir and lang,
// so the server's HTML is already right to left. The server components are
// called as functions and the elements they return are read.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DirectionProvider } from "@repo/design-system/components/direction";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import type { Locale } from "@repo/i18n/config";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({
  appLocale: "en" as string,
  fonts: {} as Record<string, Record<string, unknown>>,
}));

// next/font only works inside Next. The mock records each face's options;
// its class names don't start with "font-", like next/font's hashed ones, so
// cn() keeps them next to font-sans.
vi.mock("next/font/google", () => {
  const face =
    (name: string) =>
    (options: { variable: string } & Record<string, unknown>) => {
      state.fonts[name] = options;
      return { className: "", variable: `next-font${options.variable}` };
    };
  return {
    Geist: face("Geist"),
    Geist_Mono: face("Geist_Mono"),
    Mona_Sans: face("Mona_Sans"),
    Noto_Sans_Arabic: face("Noto_Sans_Arabic"),
  };
});
vi.mock("@/lib/i18n/app-locale", () => ({
  getAppLocale: async () => state.appLocale,
}));
vi.mock("@/lib/i18n/messages", () => ({ loadMessages: async () => en }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getMessages: async () => en,
}));
// The providers' own modules (stores, consent, auth) aren't needed here.
vi.mock("@/app/providers", () => ({
  Provider: ({ children }: { children: ReactNode }) => children,
}));

type AnyElement = ReactElement<Record<string, unknown>>;

/** Every element in a tree of returned (not rendered) elements. */
function elements(node: ReactNode): AnyElement[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as AnyElement;
  return [element, ...elements(element.props.children as ReactNode)];
}

const providers = (tree: ReactNode) =>
  elements(tree).filter((element) => element.type === DirectionProvider);

describe("DirectionProvider", () => {
  it("is what Radix reads its direction from", () => {
    const tabs = (dir?: "rtl") => {
      const list = (
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">A</TabsTrigger>
          </TabsList>
        </Tabs>
      );
      return renderToStaticMarkup(
        dir ? <DirectionProvider dir={dir}>{list}</DirectionProvider> : list,
      );
    };
    expect(tabs("rtl")).toMatch(/<div dir="rtl" data-orientation="horizontal"/);
    expect(tabs()).toMatch(/<div dir="ltr" data-orientation="horizontal"/);
  });
});

describe("the translated pages' root", () => {
  it.each([
    ["ar", "rtl"],
    ["he", "rtl"],
    ["es", "ltr"],
    ["en", "ltr"],
  ] as const)(
    "in %s, puts %s on <html> and in the provider",
    async (locale, dir) => {
      const { RootDocument } = await import("@/components/root-document");
      const tree = await RootDocument({
        children: <main />,
        locale: locale as Locale,
      });
      const html = elements(tree).find((element) => element.type === "html");
      expect(html?.props.dir).toBe(dir);
      expect(html?.props.lang).toBe(locale);
      const found = providers(tree);
      expect(found).toHaveLength(1);
      expect(found[0]?.props.dir).toBe(dir);
    },
  );

  it("has the Arabic face's variable on <html>, without preloading it", async () => {
    const { RootDocument } = await import("@/components/root-document");
    const tree = await RootDocument({ children: <main />, locale: "en" });
    const html = elements(tree).find((element) => element.type === "html");
    expect(html?.props.className).toContain("next-font--font-arabic");
    // Only :lang(ar) puts it in the stack (styles/styles.css), so other
    // pages never download it.
    expect(state.fonts.Noto_Sans_Arabic).toMatchObject({
      preload: false,
      subsets: ["arabic"],
      variable: "--font-arabic",
    });
    // Arabic pages put it right after Mona Sans, before Mona Sans's
    // fallback (a local Arial, which has Arabic letters of its own).
    expect(state.fonts.Mona_Sans).toMatchObject({
      variable: "--font-mona-sans",
    });
    const styles = readFileSync(
      join(import.meta.dirname, "../../styles/styles.css"),
      "utf8",
    );
    expect(styles).toMatch(
      /:root:lang\(ar\),\s*:lang\(ar\)\s*\{\s*--font-mona-sans:\s*"Mona Sans",\s*var\(--font-arabic\),\s*"Mona Sans Fallback";\s*\}/,
    );
  });
});

describe("the signed-in app's pages", () => {
  beforeEach(() => {
    state.appLocale = "en";
  });

  async function appMessages(locale: string) {
    state.appLocale = locale;
    const { AppMessages } = await import("@/components/i18n/app-messages");
    return AppMessages({ namespaces: ["common"], children: <main /> });
  }

  it("right to left, get Radix's direction and a dir and lang wrapper", async () => {
    for (const locale of ["ar", "he"]) {
      const tree = await appMessages(locale);
      const found = providers(tree);
      expect(found).toHaveLength(1);
      expect(found[0]?.props.dir).toBe("rtl");
      const wrapper = elements(tree).find(
        (element) => element.type === "div" && element.props.dir,
      );
      expect(wrapper?.props).toMatchObject({ dir: "rtl", lang: locale });
      // Box-less, and the Arabic face applies inside (styles.css, :lang(ar)).
      expect(wrapper?.props.className).toBe("contents font-sans");
      expect(
        elements(wrapper?.props.children as ReactNode).some(
          (element) => element.type === "main",
        ),
      ).toBe(true);
    }
  });

  it("left to right, keep their markup: no wrapper", async () => {
    for (const locale of ["en", "es"]) {
      const tree = await appMessages(locale);
      expect(providers(tree)[0]?.props.dir).toBe("ltr");
      expect(elements(tree).some((element) => element.type === "div")).toBe(
        false,
      );
    }
  });
});
