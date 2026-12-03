// @vitest-environment jsdom
// Settings → Integrations in Spanish, the words the pages write themselves
// (the registry's copy is tests/lib/integration-copy.test.ts):
// - an integration's page: its category, capability badges, connected date
//   and "How to connect" steps;
// - the toast for a failed connect (`?error=`), with the channel limit from
//   code;
// - Disconnect and Dub's Archive ask in a dialog in the page's language,
//   never the browser's own confirm();
// - the list's shortcuts to built-in integrations.
import { mergeMessages } from "@repo/i18n/messages";
import type { IntegrationCapability } from "@repo/integrations";
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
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
import { MAX_CHAT_TARGETS } from "@/lib/events/types";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    refresh: nav.refresh,
    prefetch: () => undefined,
  }),
  useSearchParams: () => nav.params,
  usePathname: () => "/settings/integrations/stripe",
}));
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));
vi.mock("@/components/confirm-identity/actions", () => ({
  ensureConfirmed: async () => ({ ok: true }),
  finishSignInConfirmation: async () => ({ ok: true }),
  getConfirmationOptions: async () => ({ ok: false, error: "unused" }),
}));
const actions = vi.hoisted(() => ({
  connectIntegrationAction: vi.fn(),
  disconnectIntegrationAction: vi.fn(async () => ({ revoked: false })),
}));
vi.mock("@/app/(app)/settings/integrations/actions", () => actions);
// The panels' server actions (their modules reach the database)
vi.mock("@/app/(app)/settings/integrations/connected-account-actions", () => ({
  connectWithApiKeyAction: vi.fn(),
  setDefaultShortLinkDomainAction: vi.fn(),
}));
vi.mock("@/app/(app)/settings/integrations/data-connection-actions", () => ({
  connectDataSourceAction: vi.fn(),
}));
vi.mock("@/app/(app)/settings/integrations/slack-bot-actions", () => ({
  unlinkSlackIdentityAction: vi.fn(),
}));
// The data panels load from the API; these tests are about the page's copy.
vi.mock(
  "@/app/(app)/settings/integrations/[slug]/components/data-connection-panel",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/app/(app)/settings/integrations/[slug]/components/data-connection-panel")
    >()),
    DataConnectionPanel: () => null,
  }),
);
const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/api-fetch", () => api);

const { ConfirmIdentityProvider } = await import(
  "@/components/confirm-identity/provider"
);
const { IntegrationDetail } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/integration-detail"
);
const { DubManagement } = await import(
  "@/app/(app)/settings/integrations/[slug]/components/dub-management"
);
const { IntegrationsClient } = await import(
  "@/app/(app)/settings/integrations/components/integrations-client"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const spanish = mergeMessages(en, es);
const copy = es.app.settings.integrations;
const english = en.app.settings.integrations;

/** `message` with its {name} and {count, number} arguments filled in */
function fill(message: string, values: Record<string, string | number>) {
  return message.replace(/\{(\w+)(?:, number)?\}/g, (_match, key: string) => {
    const value = values[key];
    return typeof value === "number"
      ? value.toLocaleString("es")
      : String(value);
  });
}

const PICKER: IntegrationCapability = {
  kind: "qr-content-source",
  id: "stripe-payment-links",
  label: "Pick a payment link",
  description: "List your active Payment Links.",
  surfaces: ["settings-detail"],
  requiresConnection: true,
  contentType: "url",
  sourceTypes: ["link"],
} as IntegrationCapability;

const CONNECTED_AT = new Date("2026-11-03T12:00:00.000Z");

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: Root;
let confirmSpy: MockInstance<typeof window.confirm>;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  nav.params = new URLSearchParams();
  for (const mock of [
    nav.replace,
    nav.push,
    nav.refresh,
    toasts.error,
    toasts.success,
    actions.disconnectIntegrationAction,
    api.apiFetch,
  ]) {
    mock.mockClear();
  }
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  confirmSpy.mockRestore();
  vi.unstubAllGlobals();
});

async function render(node: ReactNode) {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="es" messages={spanish} timeZone="UTC">
        <ConfirmIdentityProvider>{node}</ConfirmIdentityProvider>
      </NextIntlClientProvider>,
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const page = () => document.body.textContent ?? "";

function button(label: string, scope: ParentNode = document): HTMLElement {
  const found = [...scope.querySelectorAll("button")].filter(
    (candidate) => candidate.textContent?.trim() === label,
  );
  const last = found.at(-1);
  if (!last) throw new Error(`no button "${label}"`);
  return last;
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.click();
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const stripePage = (
  props: Partial<Parameters<typeof IntegrationDetail>[0]>,
) => (
  <IntegrationDetail
    apiKey={{
      label: "Restricted API key",
      helpUrl: "https://dashboard.stripe.com/apikeys/create",
      helpText: "Create a restricted key.",
    }}
    capabilities={[PICKER]}
    category={["communication"]}
    description="Payment Links as QR codes"
    features={[]}
    isConfigured
    isConnected={false}
    logos={{
      light: "/integrations/stripe.svg",
      dark: "/integrations/stripe.svg",
    }}
    name="Stripe"
    oauthConfigured={false}
    slug="stripe"
    {...props}
  />
);

describe("an integration's page in Spanish", () => {
  it("has Spanish to show", () => {
    expect(copy.categories.communication).not.toBe(
      english.categories.communication,
    );
    expect(copy.capabilityKinds.qrContentSource).not.toBe(
      english.capabilityKinds.qrContentSource,
    );
    expect(copy.integrationDetail.howTo.keyCreate).not.toBe(
      english.integrationDetail.howTo.keyCreate,
    );
  });

  it("names its category and capabilities, and dates the connection, in Spanish", async () => {
    await render(
      stripePage({
        isConnected: true,
        status: "active",
        connectedAt: CONNECTED_AT,
      }),
    );
    expect(page()).toContain(copy.categories.communication);
    expect(page()).toContain(copy.capabilityKinds.qrContentSource);
    expect(page()).not.toContain(english.capabilityKinds.qrContentSource);
    expect(page()).toContain(
      CONNECTED_AT.toLocaleDateString("es", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    );
  });

  it("explains connecting with a key in Spanish", async () => {
    await render(stripePage({}));
    const steps = copy.integrationDetail.howTo;
    expect(page()).toContain(fill(steps.keyCreate, { name: "Stripe" }));
    expect(page()).toContain(fill(steps.keyPaste, { name: "Stripe" }));
    expect(page()).toContain(fill(steps.keyDisconnect, { name: "Stripe" }));
    expect(page()).not.toContain("Paste it here");
  });

  it("explains a sign-in connection with the button's own label", async () => {
    await render(stripePage({ apiKey: undefined, oauthConfigured: true }));
    const steps = copy.integrationDetail.howTo;
    expect(page()).toContain(
      fill(steps.oauthStart, {
        name: "Stripe",
        button: copy.integrationDetail.enable,
      }),
    );
    expect(page()).toContain(steps.oauthApprove);
  });
});

describe("a failed connect in Spanish", () => {
  it.each([
    [
      "limit_reached",
      fill(copy.integrationDetail.connectErrors.limit_reached, {
        count: MAX_CHAT_TARGETS,
      }),
    ],
    [
      "confirmation_required",
      fill(copy.integrationDetail.connectErrors.confirmation_required, {
        name: "Stripe",
      }),
    ],
    ["rate_limited", copy.integrationDetail.connectErrors.rate_limited],
    [
      "two_factor_required",
      copy.integrationDetail.connectErrors.two_factor_required,
    ],
    [
      "unsupported_region",
      fill(copy.integrationDetail.nameRegionNotSupported, { name: "Stripe" }),
    ],
    [
      "something_new",
      fill(copy.integrationDetail.failedToConnectName, { name: "Stripe" }),
    ],
  ])("says %s in Spanish", async (code, message) => {
    nav.params = new URLSearchParams({ error: code });
    await render(stripePage({}));
    expect(toasts.error).toHaveBeenCalledWith(message);
    expect(nav.replace).toHaveBeenCalledWith("/settings/integrations/stripe");
  });

  it("keeps the two-step message the server's own copy has", () => {
    expect(
      en.app.settings.integrations.integrationDetail.connectErrors
        .two_factor_required,
    ).toBe(en.workspaceActions.shared.twoFactorRequired);
  });
});

describe("Disconnect", () => {
  it("asks in a dialog in Spanish, then disconnects", async () => {
    await render(stripePage({ isConnected: true, status: "active" }));
    await click(button(copy.integrationDetail.disconnect, container));

    expect(page()).toContain(
      fill(copy.integrationDetail.disconnectTitle, { name: "Stripe" }),
    );
    expect(actions.disconnectIntegrationAction).not.toHaveBeenCalled();

    const dialog = document.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("no dialog");
    await click(button(copy.integrationDetail.disconnect, dialog));
    expect(actions.disconnectIntegrationAction).toHaveBeenCalledWith("stripe");
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("does nothing when cancelled", async () => {
    await render(stripePage({ isConnected: true, status: "active" }));
    await click(button(copy.integrationDetail.disconnect, container));
    const dialog = document.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("no dialog");
    await click(button(copy.integrationDetail.cancel, dialog));
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(actions.disconnectIntegrationAction).not.toHaveBeenCalled();
  });
});

describe("Dub's Archive", () => {
  it("asks in a dialog in Spanish, then archives", async () => {
    api.apiFetch.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? Response.json({ ok: true })
        : Response.json({
            links: [
              {
                id: "link_1",
                domain: "dub.sh",
                key: "spring",
                url: "https://example.com/spring",
                archived: false,
                createdAt: "2026-11-01T00:00:00.000Z",
              },
            ],
            meta: { hasMore: false },
            url,
          }),
    );
    await render(<DubManagement metadata={{}} />);
    await click(button(copy.dubManagement.archive, container));

    expect(page()).toContain(
      fill(copy.dubManagement.archiveTitle, { link: "dub.sh/spring" }),
    );
    expect(page()).toContain(copy.dubManagement.archiveBody);
    expect(
      api.apiFetch.mock.calls.some(([, init]) => init?.method === "DELETE"),
    ).toBe(false);

    const dialog = document.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("no dialog");
    await click(button(copy.dubManagement.archive, dialog));
    expect(api.apiFetch).toHaveBeenCalledWith(
      "/api/integrations/dub/links?linkId=link_1",
      { method: "DELETE" },
    );
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});

describe("the list's built-in integrations in Spanish", () => {
  it("titles and describes each shortcut in Spanish", async () => {
    await render(<IntegrationsClient integrations={[]} />);
    for (const key of ["alerts", "webhooks", "domains"] as const) {
      expect(copy.integrationsClient.shortcuts[key].title).not.toBe(
        english.integrationsClient.shortcuts[key].title,
      );
      expect(page()).toContain(copy.integrationsClient.shortcuts[key].title);
      expect(page()).toContain(
        copy.integrationsClient.shortcuts[key].description,
      );
    }
    expect(page()).toContain(
      copy.integrationsClient.shortcuts.pixels.description,
    );
  });

  it("leaves Tag Manager out of the pixels' description where it's hidden", async () => {
    await render(
      <IntegrationsClient
        hiddenSlugs={["google-tag-manager"]}
        integrations={[]}
      />,
    );
    expect(page()).toContain(
      copy.integrationsClient.shortcuts.pixels.descriptionWithoutTagManager,
    );
  });
});
