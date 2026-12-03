// @vitest-environment jsdom
// The form-response panel's load errors in the page's language
// (app/(app)/settings/integrations/[slug]/components/response-sink-panel.tsx):
// the server's words as they come (already in that language), and the
// panel's own when there are none: an unexpected error never shows its
// message, and nothing is English on a Spanish page.
import { mergeMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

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

const { DataConnectionError } = await import("@/lib/data-connections/client");
const { ResponseSinkPanel } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/response-sink-panel"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const english = en.app.settings.integrations.responseSinkPanel;
const spanish = es.app.settings.integrations.responseSinkPanel;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  for (const loader of Object.values(loaders)) loader.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function renderInSpanish(provider: "klaviyo" | "mailchimp") {
  await act(async () => {
    root.render(
      <NextIntlClientProvider
        locale="es"
        messages={mergeMessages(en, es)}
        timeZone="UTC"
      >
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

const never = () => new Promise(() => undefined);

describe("the form-response panel's load errors in Spanish", () => {
  it("has Spanish to show", () => {
    expect(spanish.couldntLoad).not.toBe(english.couldntLoad);
    expect(spanish.couldntLoadAudiences).not.toBe(english.couldntLoadAudiences);
  });

  it("says its own words for an unexpected error, never the error's", async () => {
    loaders.loadSinkView.mockRejectedValue(
      new Error("view.settings is undefined"),
    );
    loaders.loadKlaviyoLists.mockImplementation(never);
    await renderInSpanish("klaviyo");
    expect(container.textContent).toContain(spanish.couldntLoad);
    expect(container.textContent).not.toContain("undefined");
  });

  it("shows the server's words as they come", async () => {
    loaders.loadSinkView.mockRejectedValue(
      new DataConnectionError("Conecta la cuenta primero.", "NOT_CONNECTED"),
    );
    loaders.loadKlaviyoLists.mockImplementation(never);
    await renderInSpanish("klaviyo");
    expect(container.textContent).toContain("Conecta la cuenta primero.");
    expect(container.textContent).not.toContain(spanish.couldntLoad);
  });

  it("says Mailchimp's audiences didn't load in Spanish", async () => {
    loaders.loadSinkView.mockImplementation(never);
    loaders.loadMailchimpAudiences.mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    await renderInSpanish("mailchimp");
    expect(container.textContent).toContain(spanish.couldntLoadAudiences);
    expect(container.textContent).not.toContain("Failed to fetch");
  });
});
