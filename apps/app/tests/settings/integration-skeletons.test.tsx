// @vitest-environment jsdom
// Settings → Integrations, the parts that load after the page: while they
// load they draw their own view from a sample (components/clean/skeleton.tsx),
// out of reach in an aria-hidden copy, with "Loading…" for screen readers.
// - The short-link account: the domain picker and the recent links each
//   wait for their own request; a failed domains request ends the wait (the
//   panel says why and that there are no domains), never a skeleton forever.
// - The source preview: the items, and "And more in the picker" with them
//   when the account has more; a failed request says so.
import type { ShortLink, SourceItem } from "@repo/integrations";
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const accounts = vi.hoisted(() => ({
  loadShortLinkDomains: vi.fn(),
  listShortLinks: vi.fn(),
}));
const sources = vi.hoisted(() => ({ loadSourcePage: vi.fn() }));

vi.mock("@/lib/connected-accounts/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/connected-accounts/client")>()),
  ...accounts,
}));
vi.mock("@/lib/data-connections/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data-connections/client")>()),
  ...sources,
}));
// The panel's server action (its module reaches the database)
vi.mock("@/app/(app)/settings/integrations/connected-account-actions", () => ({
  setDefaultShortLinkDomainAction: vi.fn(),
}));
vi.mock("@/components/editor/sound", () => ({ emitSound: () => undefined }));

const { ConnectedAccountPanel } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/connected-account-panel"
);
const { SourcePreview } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/source-preview"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const LOADING = en.app.settings.loading;
const account = en.app.settings.integrations.connectedAccountPanel;
const preview = en.app.settings.integrations.sourcePreview;

/** A promise and the functions that settle it */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  for (const loader of [...Object.values(accounts), sources.loadSourcePage]) {
    loader.mockReset();
  }
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function render(node: ReactNode) {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
}

/** Lets the settled requests' updates (and the reveals) through */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The text people can reach: outside the samples' aria-hidden copies */
function shownText(): string {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll("[aria-hidden='true']")) {
    hidden.remove();
  }
  return copy.textContent ?? "";
}

const busy = () => container.querySelectorAll("[aria-busy='true']").length;

const link = (n: number): ShortLink => ({
  id: `l${n}`,
  shortUrl: `https://bit.ly/hl-${n}`,
  longUrl: `https://harborlane.example/menu-${n}`,
  domain: "bit.ly",
});

describe("the short-link account panel", () => {
  it("waits for the domains and the links each on their own, then shows them", async () => {
    const domains = deferred<unknown>();
    const links = deferred<unknown>();
    accounts.loadShortLinkDomains.mockReturnValue(domains.promise);
    accounts.listShortLinks.mockReturnValue(links.promise);
    await render(
      <ConnectedAccountPanel
        kind="short-links"
        logo="/bitly.svg"
        name="Bitly"
        slug="bitly"
      />,
    );

    expect(busy()).toBe(2);
    expect(shownText()).toContain(LOADING);
    expect(shownText()).not.toContain("bit.ly/hl-1");

    await act(async () =>
      links.resolve({ links: [link(1), link(2)], nextCursor: null }),
    );
    await settle();
    expect(busy()).toBe(1);
    expect(shownText()).toContain("bit.ly/hl-1");
    expect(shownText()).toContain("bit.ly/hl-2");

    await act(async () =>
      domains.resolve({
        domains: [
          { id: "go", hostname: "go.harborlane.example", branded: true },
        ],
        defaultDomainId: "go",
      }),
    );
    await settle();
    expect(busy()).toBe(0);
    expect(container.querySelector("[role='combobox']")).not.toBeNull();
  });

  it("stops waiting when the domains don't load, and says so", async () => {
    accounts.loadShortLinkDomains.mockRejectedValue(new Error(""));
    accounts.listShortLinks.mockResolvedValue({ links: [] });
    await render(
      <ConnectedAccountPanel
        kind="short-links"
        logo="/bitly.svg"
        name="Bitly"
        slug="bitly"
      />,
    );
    await settle();

    expect(busy()).toBe(0);
    const shown = shownText();
    expect(shown).toContain(account.couldntLoadDomains);
    expect(shown).toContain(
      account.noDomainsYetAddOne.replace("{name}", "Bitly"),
    );
    expect(shown).toContain(
      account.noLinksYetCreateOne.replace("{name}", "Bitly"),
    );
  });
});

describe("the source preview", () => {
  const item = (n: number): SourceItem => ({
    id: `p${n}`,
    title: `Product ${n}`,
    subtitle: "$14.00",
    url: `https://shop.example/products/${n}`,
  });

  it("shows the items, and that there are more, once they're in", async () => {
    const page = deferred<unknown>();
    sources.loadSourcePage.mockReturnValue(page.promise);
    await render(<SourcePreview name="Shopify" slug="shopify" />);

    expect(busy()).toBe(1);
    expect(shownText()).not.toContain(preview.andMoreInThePicker);

    await act(async () =>
      page.resolve({
        items: Array.from({ length: 7 }, (_, n) => item(n + 1)),
      }),
    );
    await settle();
    expect(busy()).toBe(0);
    const shown = shownText();
    expect(shown).toContain("Product 6");
    // Six at most, then the line that says the picker has the rest
    expect(shown).not.toContain("Product 7");
    expect(shown).toContain(preview.andMoreInThePicker);
  });

  it("says when the items didn't load", async () => {
    sources.loadSourcePage.mockRejectedValue(new Error("offline"));
    await render(<SourcePreview name="Cal.com" slug="calcom" />);
    await settle();

    expect(busy()).toBe(0);
    expect(shownText()).toContain(preview.couldntLoad);
    expect(shownText()).not.toContain(preview.andMoreInThePicker);
  });
});
