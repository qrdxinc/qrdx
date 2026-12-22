// Playground Dynamic for non-URL types: which drafts become a hosted page
// or a redirect, how fields land on the page, and how a short link compares
// with a dense static payload (module count and getScanScore).
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      clear: () => items.clear(),
      getItem: (key: string) => items.get(key) ?? null,
      removeItem: (key: string) => items.delete(key),
      setItem: (key: string, value: string) => items.set(key, String(value)),
    },
  });
});

import { defaultThemeState } from "@/config/qr";
import { compareModuleDensity } from "@/lib/playground-density";
import {
  PLAYGROUND_PAGE_TYPES,
  PREVIEW_SHORT_LINK,
  playgroundDynamicBlockedReason,
  playgroundDynamicPlan,
  staticPlaygroundValue,
} from "@/lib/playground-dynamic";
import { scaffoldPlaygroundPage } from "@/lib/playground-page-scaffold";
import { scoreDesign } from "@/lib/qr-design/score";
import en from "@/messages/en.json";
import { useQREditorStore } from "@/store/editor-store";
import { encodeQRContent } from "@/utils/qr-content-encoder";

const vcard = {
  type: "vcard" as const,
  firstName: "Alex",
  lastName: "Rivera",
  organization: "Rivera Design Studio",
  phone: "+1 202 555 0142",
  email: "alex@example.com",
  url: "https://example.com",
  address: "12 Market Street",
  note: "Designer",
};

const wifi = {
  type: "wifi" as const,
  ssid: "Bloom Café Guest",
  password: "fresh-flowers-24",
  encryption: "WPA" as const,
  hidden: false,
};

describe("playgroundDynamicPlan", () => {
  it("turns a filled vCard, Wi-Fi, event and store link into a hosted page", () => {
    expect(
      playgroundDynamicPlan({
        contentType: "vcard",
        config: vcard,
        pageDraft: null,
      }),
    ).toMatchObject({ kind: "page", pageType: "vcard", title: "Alex Rivera" });
    expect(
      playgroundDynamicPlan({
        contentType: "wifi",
        config: wifi,
        pageDraft: null,
      }),
    ).toMatchObject({ kind: "page", pageType: "wifi", title: wifi.ssid });
    expect(
      playgroundDynamicPlan({
        contentType: "calendar-event",
        config: {
          type: "calendar-event",
          title: "Launch",
          startDate: "2026-12-22",
          startTime: "18:00",
        },
        pageDraft: null,
      }),
    ).toMatchObject({ kind: "page", pageType: "event", title: "Launch" });
    expect(
      playgroundDynamicPlan({
        contentType: "app-store",
        config: { type: "app-store", app: "123456789" },
        pageDraft: null,
      }),
    ).toMatchObject({
      kind: "page",
      pageType: "apps",
      fields: { appStoreUrl: "https://apps.apple.com/app/id123456789" },
    });
  });

  it("turns a website-style type into a redirect, and a page draft into its page", () => {
    expect(
      playgroundDynamicPlan({
        contentType: "url",
        config: { type: "url", url: "https://example.com/menu" },
        pageDraft: null,
      }),
    ).toEqual({ kind: "redirect", destination: "https://example.com/menu" });
    expect(
      playgroundDynamicPlan({
        contentType: "url",
        config: { type: "url", url: "" },
        pageDraft: {
          type: "menu",
          fields: { title: "Lunch", items: "Soup | 8" },
        },
      }),
    ).toMatchObject({ kind: "page", pageType: "menu", title: "Lunch" });
  });

  it("waits for the required fields, and keeps payments and enterprise Wi-Fi static", () => {
    expect(
      playgroundDynamicPlan({
        contentType: "vcard",
        config: { type: "vcard", firstName: "" },
        pageDraft: null,
      }).kind,
    ).toBe("incomplete");
    expect(
      playgroundDynamicPlan({
        contentType: "wifi",
        config: { ...wifi, encryption: "WPA2-EAP" },
        pageDraft: null,
      }),
    ).toMatchObject({ kind: "blocked" });
    expect(playgroundDynamicBlockedReason("bitcoin", null)).toMatch(
      /Payment details/,
    );
    expect(playgroundDynamicBlockedReason("vcard", null)).toBeNull();
    expect(
      playgroundDynamicPlan({
        contentType: "url",
        config: undefined,
        pageDraft: {
          type: "pdf",
          fields: { url: "https://example.com/a.pdf" },
        },
        fileStorage: false,
      }),
    ).toMatchObject({ kind: "page", pageType: "pdf" });
  });
});

describe("scaffoldPlaygroundPage", () => {
  it("writes the Playground fields onto the matching hosted page", () => {
    const page = scaffoldPlaygroundPage("vcard", {
      firstName: "Alex",
      lastName: "Rivera",
      organization: "Rivera Design Studio",
      phone: "+1 202 555 0142",
      email: "alex@example.com",
      url: "https://example.com",
    });
    const contact = page.blocks.find((block) => block.type === "contact");
    expect(contact?.props).toMatchObject({
      firstName: "Alex",
      lastName: "Rivera",
      company: "Rivera Design Studio",
    });

    const menu = scaffoldPlaygroundPage("menu", {
      title: "Lunch",
      items: "Soup | 8\nSalad | 12",
    });
    const menuBlock = menu.blocks.find((block) => block.type === "menu");
    expect(menuBlock?.props).toMatchObject({ title: "Lunch" });

    const guest = scaffoldPlaygroundPage("wifi", {
      ssid: "Cafe",
      password: "secret",
      encryption: "WPA",
    });
    expect(
      guest.blocks.find((block) => block.type === "wifi")?.props,
    ).toMatchObject({ ssid: "Cafe", password: "secret" });
  });
});

describe("density and scan score", () => {
  it("a full vCard uses more modules than the Dynamic short link", async () => {
    const payload = encodeQRContent(vcard);
    const style = defaultThemeState.styles;
    const modules = compareModuleDensity(payload, PREVIEW_SHORT_LINK, style);
    expect(modules.static.modules).toBeGreaterThan(modules.dynamic.modules);
    expect(modules.modulesSaved).toBeGreaterThan(0);

    const staticScore = await scoreDesign(payload, style);
    const dynamicScore = await scoreDesign(PREVIEW_SHORT_LINK, style);
    expect(dynamicScore.score).toBeGreaterThanOrEqual(staticScore.score);
  });
});

describe("hosted page type labels", () => {
  it("names every Playground hosted page type in the selector copy", () => {
    const labels = en.editor.contentTypeSelector.pageTypes;
    for (const type of PLAYGROUND_PAGE_TYPES) {
      expect(labels[type].label.length).toBeGreaterThan(0);
      expect(labels[type].description.length).toBeGreaterThan(0);
    }
  });
});

describe("static to dynamic conversion", () => {
  it("keeps the design when the value becomes a short link, and restores the static payload", () => {
    const editor = useQREditorStore.getState();
    editor.setContentType("vcard");
    editor.setContentConfig("vcard", vcard);
    const payload = staticPlaygroundValue({
      contentType: "vcard",
      config: vcard,
      pageDraft: null,
    });
    editor.setValue(payload);
    editor.setThemeState({
      ...editor.themeState,
      styles: {
        ...editor.themeState.styles,
        bodyPattern: "circle",
        showLogo: true,
      },
    });
    const design = useQREditorStore.getState().themeState.styles;

    editor.setValue(PREVIEW_SHORT_LINK);
    expect(useQREditorStore.getState().themeState.styles).toEqual(design);
    expect(useQREditorStore.getState().value).toBe(PREVIEW_SHORT_LINK);

    editor.setValue(
      staticPlaygroundValue({
        contentType: "vcard",
        config: useQREditorStore.getState().contentConfigs.vcard,
        pageDraft: null,
      }),
    );
    expect(useQREditorStore.getState().value).toBe(payload);
    expect(useQREditorStore.getState().themeState.styles).toEqual(design);
    expect(useQREditorStore.getState().contentConfigs.vcard).toEqual(vcard);
  });

  it("clears the previous preview when the hosted page type changes", () => {
    const editor = useQREditorStore.getState();
    editor.setPageDraft({
      type: "menu",
      fields: { title: "Lunch menu", items: "Soup | 6" },
    });
    editor.setValue("Lunch menu");
    editor.setThemeState({
      ...editor.themeState,
      styles: { ...editor.themeState.styles, bodyPattern: "circle" },
    });
    const design = useQREditorStore.getState().themeState.styles;

    editor.setPageDraft({ type: "pdf", fields: {} });
    expect(useQREditorStore.getState().pageDraft).toEqual({
      type: "pdf",
      fields: {},
    });
    expect(useQREditorStore.getState().value).toBe("");
    expect(useQREditorStore.getState().themeState.styles).toEqual(design);
  });
});
