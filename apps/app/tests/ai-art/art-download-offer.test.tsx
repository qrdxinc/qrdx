// @vitest-environment jsdom
// /ai/art after a Free download: Pro through checkout (never the no-card
// preview), and "Make it dynamic", a playground link with the same address
// and style. Then when the art surfaces offer Pro before images run out.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { artNearlyOut } from "@/components/sections/ai-art/ai-art-run";
import type { AIArtCredits } from "@/components/sections/ai-art/config";
import { AI_ART_PER_MONTH } from "@/lib/plan-allowances";
import { parsePlaygroundParams } from "@/lib/playground-links";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({
  offer: true,
  events: [] as [string, Record<string, unknown>][],
}));
vi.mock("@repo/analytics", () => ({
  track: (event: string, props: Record<string, unknown>) => {
    state.events.push([event, props]);
  },
}));
vi.mock("@/components/i18n/locale-link", () => ({
  LocaleLink: (props: React.ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("@/components/billing/checkout-buttons", () => ({
  CheckoutButtons: ({ surface }: { surface: string }) => (
    <button type="button">checkout:{surface}</button>
  ),
}));
vi.mock("@/components/sections/ai-art/use-art-upgrade", () => ({
  useArtUpgrade: (_credits: unknown, when: boolean) => ({
    target: "pro",
    offer: when && state.offer,
    waiting: false,
  }),
}));

const { ArtDownloadOffer } = await import(
  "@/components/sections/ai-art/art-download-offer"
);
const { __resetPostDownloadUpgradeForTests } = await import(
  "@/lib/post-download-upgrade"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const credits = (change: Partial<AIArtCredits> = {}): AIArtCredits => ({
  plan: "free",
  limit: 3,
  used: 1,
  remaining: 2,
  pooled: false,
  resetsAt: "2027-01-01T00:00:00.000Z",
  ...change,
});
const render = (
  props: Partial<React.ComponentProps<typeof ArtDownloadOffer>> = {},
) =>
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ArtDownloadOffer
          credits={credits()}
          style="watercolor"
          text="https://example.com/menu"
          {...props}
        />
      </NextIntlClientProvider>,
    ),
  );

beforeEach(() => {
  __resetPostDownloadUpgradeForTests();
  localStorage.clear();
  state.offer = true;
  state.events = [];
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("ArtDownloadOffer", () => {
  it("opens checkout, with Pro's count from the code", () => {
    render();
    expect(container.textContent).toContain(
      `Pro makes ${AI_ART_PER_MONTH.pro} AI art images a month, plus unlimited dynamic codes.`,
    );
    expect(container.textContent).toContain("checkout:ai_art_download");
    expect(container.textContent).not.toMatch(/no card|try pro free/i);
    expect(state.events).toEqual([
      ["post_download_upgrade_shown", { surface: "ai_art_download" }],
    ]);
  });

  it("makes the same address and style dynamic in the Art tab", () => {
    render();
    const link = container.querySelector("a");
    const href = new URL(link?.getAttribute("href") ?? "", "https://qrdx.dev");
    // The address stays after the "#", which never reaches a server.
    expect(href.search).not.toContain("example.com");
    expect(parsePlaygroundParams(href.search, href.hash)).toMatchObject({
      tab: "art",
      art: "ai",
      artStyle: "watercolor",
      url: "https://example.com/menu",
      open: "dynamic",
    });
    act(() => link?.click());
    expect(state.events.at(-1)).toEqual([
      "ai_art_dynamic_bridge_clicked",
      { style: "watercolor" },
    ]);
  });

  it("offers no dynamic code for text, which can't travel in a link", () => {
    render({ text: "Table 4", style: null });
    expect(container.querySelector("a")).toBe(null);
    expect(container.textContent).toContain("checkout:ai_art_download");
  });

  it("keeps the dynamic way where nothing is sold", () => {
    state.offer = false;
    render();
    expect(container.querySelector("a")).toBeTruthy();
    expect(container.textContent).not.toContain("checkout:");
  });

  it("stays away on a paid plan, signed out and once dismissed", () => {
    render({ credits: credits({ plan: "pro" }) });
    expect(container.textContent).toBe("");
    render({ credits: null });
    expect(container.textContent).toBe("");
    render();
    act(() =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')
        ?.click(),
    );
    expect(container.textContent).toBe("");
  });
});

describe("artNearlyOut", () => {
  it("is Free with one image left, or none", () => {
    expect(artNearlyOut(credits({ remaining: 2 }))).toBe(false);
    expect(artNearlyOut(credits({ remaining: 1 }))).toBe(true);
    expect(artNearlyOut(credits({ remaining: 0 }))).toBe(true);
    expect(artNearlyOut(credits({ remaining: null }))).toBe(false);
    expect(artNearlyOut(credits({ plan: "pro", remaining: 1 }))).toBe(false);
    expect(artNearlyOut(null)).toBe(false);
  });
});
