// @vitest-environment jsdom
// Settings → Integrations → Klaviyo (and Mailchimp), the list and audience
// pickers in the response-sink panel:
// - a saved list Klaviyo no longer returns (deleted there) shows the
//   picker's placeholder and a hint to pick another, not a blank select;
// - the pickers stay controlled from the first render, so picking the first
//   list or audience doesn't warn "Select is changing from uncontrolled to
//   controlled" (seen in the 3 Dec live test);
// - lists that didn't load say so in the panel.
import type { KlaviyoList } from "@repo/integrations/src/integrations/klaviyo/client";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import type { SinkViewData } from "@/lib/data-connections/client";
import en from "@/messages/en.json";

const loaders = vi.hoisted(() => ({
  loadSinkView: vi.fn(),
  loadKlaviyoLists: vi.fn(),
  loadMailchimpAudiences: vi.fn(),
  loadMailchimpMergeFields: vi.fn(),
}));

vi.mock("@/lib/data-connections/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data-connections/client")>()),
  ...loaders,
}));
vi.mock("@/components/editor/sound", () => ({ emitSound: () => undefined }));

const { ResponseSinkPanel } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/response-sink-panel"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const copy = en.app.settings.integrations.responseSinkPanel;
const LISTS: KlaviyoList[] = [
  { id: "Y6nRLr", name: "Newsletter", optInProcess: "double_opt_in" },
  { id: "Xa9Pq2", name: "Trade show", optInProcess: "single_opt_in" },
];

const view = (settings: Record<string, unknown>): SinkViewData => ({
  sync: null,
  settings,
  pages: [],
  pagesCursor: null,
  selectedPages: [],
  workspaceId: null,
});

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: Root;
let consoleError: MockInstance<typeof console.error>;
let consoleWarn: MockInstance<typeof console.warn>;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  for (const loader of Object.values(loaders)) loader.mockReset();
  consoleError = vi.spyOn(console, "error");
  consoleWarn = vi.spyOn(console, "warn");
  // Radix scrolls the open list to the picked item; jsdom has no layout.
  Element.prototype.scrollIntoView = () => undefined;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  consoleError.mockRestore();
  consoleWarn.mockRestore();
  vi.unstubAllGlobals();
});

async function renderPanel(provider: "klaviyo" | "mailchimp") {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ResponseSinkPanel
          name={provider === "klaviyo" ? "Klaviyo" : "Mailchimp"}
          provider={provider}
        />
      </NextIntlClientProvider>,
    );
  });
  // The loaders' promises settle
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The select trigger the label names */
function picker(label: string): HTMLElement {
  const tag = [...container.querySelectorAll("label")].find(
    (candidate) => candidate.textContent === label,
  );
  const trigger = tag && document.getElementById(tag.htmlFor);
  if (!trigger) throw new Error(`no picker labelled ${label}`);
  return trigger;
}

/** Opens the picker and picks an option, with the keyboard */
async function pick(label: string, option: string) {
  const trigger = picker(label);
  await act(async () => {
    trigger.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
  const item = [...document.querySelectorAll('[role="option"]')].find(
    (candidate) => candidate.textContent === option,
  );
  if (!item) throw new Error(`no option ${option}`);
  await act(async () => {
    item.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
}

/** What React and Radix wrote to the console, as text */
const consoleText = () =>
  [...consoleError.mock.calls, ...consoleWarn.mock.calls]
    .map((call) => call.map(String).join(" "))
    .join("\n");

describe("the Klaviyo list picker", () => {
  it("says when the saved list isn't among Klaviyo's lists any more", async () => {
    loaders.loadSinkView.mockResolvedValue(view({ listId: "Gone01" }));
    loaders.loadKlaviyoLists.mockResolvedValue(LISTS);
    await renderPanel("klaviyo");

    expect(container.textContent).toContain(copy.klaviyoListMissing);
    // The placeholder, not a blank select
    expect(picker(copy.list).textContent).toBe(copy.pickAList);
    expect(container.textContent).not.toContain(copy.noKlaviyoLists);
  });

  it("shows the saved list when Klaviyo still has it", async () => {
    loaders.loadSinkView.mockResolvedValue(view({ listId: "Y6nRLr" }));
    loaders.loadKlaviyoLists.mockResolvedValue(LISTS);
    await renderPanel("klaviyo");

    expect(picker(copy.list).textContent).toBe("Newsletter (double opt-in)");
    expect(container.textContent).not.toContain(copy.klaviyoListMissing);
  });

  it("shows the placeholder, and no hint, before a list is picked", async () => {
    loaders.loadSinkView.mockResolvedValue(view({}));
    loaders.loadKlaviyoLists.mockResolvedValue(LISTS);
    await renderPanel("klaviyo");

    expect(picker(copy.list).textContent).toBe(copy.pickAList);
    expect(container.textContent).not.toContain(copy.klaviyoListMissing);
  });

  it("says the lists didn't load, and doesn't call the saved list missing", async () => {
    loaders.loadSinkView.mockResolvedValue(view({ listId: "Y6nRLr" }));
    loaders.loadKlaviyoLists.mockRejectedValue(new Error("Klaviyo is down."));
    await renderPanel("klaviyo");

    expect(container.textContent).toContain("Klaviyo is down.");
    expect(container.textContent).not.toContain(copy.klaviyoListMissing);
    expect(container.textContent).not.toContain(copy.noKlaviyoLists);
  });

  it("falls back to its own words when the error has none", async () => {
    loaders.loadSinkView.mockResolvedValue(view({}));
    loaders.loadKlaviyoLists.mockRejectedValue("offline");
    await renderPanel("klaviyo");

    expect(container.textContent).toContain(copy.couldntLoadKlaviyoLists);
  });

  it("stays controlled when the first list is picked", async () => {
    loaders.loadSinkView.mockResolvedValue(view({}));
    loaders.loadKlaviyoLists.mockResolvedValue(LISTS);
    await renderPanel("klaviyo");
    await pick(copy.list, "Trade show (single opt-in)");

    expect(picker(copy.list).textContent).toBe("Trade show (single opt-in)");
    expect(consoleText()).not.toMatch(/uncontrolled|controlled to/);
  });

  it("drops the hint once another list is picked", async () => {
    loaders.loadSinkView.mockResolvedValue(view({ listId: "Gone01" }));
    loaders.loadKlaviyoLists.mockResolvedValue(LISTS);
    await renderPanel("klaviyo");
    await pick(copy.list, "Newsletter (double opt-in)");

    expect(picker(copy.list).textContent).toBe("Newsletter (double opt-in)");
    expect(container.textContent).not.toContain(copy.klaviyoListMissing);
    expect(consoleText()).not.toMatch(/uncontrolled|controlled to/);
  });
});

describe("the Mailchimp audience picker", () => {
  it("stays controlled when the first audience is picked", async () => {
    loaders.loadSinkView.mockResolvedValue(view({}));
    loaders.loadMailchimpAudiences.mockResolvedValue([
      { id: "aud_1", name: "Customers", memberCount: 1200 },
    ]);
    loaders.loadMailchimpMergeFields.mockResolvedValue([]);
    await renderPanel("mailchimp");
    await pick(copy.audience, "Customers (1,200)");

    expect(picker(copy.audience).textContent).toBe("Customers (1,200)");
    expect(consoleText()).not.toMatch(/uncontrolled|controlled to/);
  });

  it("shows its placeholder before an audience is picked", async () => {
    loaders.loadSinkView.mockResolvedValue(view({}));
    loaders.loadMailchimpAudiences.mockResolvedValue([
      { id: "aud_1", name: "Customers", memberCount: 1200 },
    ]);
    await renderPanel("mailchimp");

    expect(picker(copy.audience).textContent).toBe(copy.pickAnAudience);
  });
});
