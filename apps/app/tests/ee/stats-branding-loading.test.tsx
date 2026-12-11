// @vitest-environment jsdom
// The share dialog's client branding (ee/client-portal/stats-branding-section.tsx)
// loads its branding when the dialog opens. Until it arrives the section is
// one busy region drawn from a sample (components/clean/skeleton.tsx): its
// own shapes, "Loading…" for screen readers, the sample out of reach. Then
// the real section; nothing when the server keeps no client branding; the
// error alone when the branding couldn't be read. jsdom has no layout, so
// the skeleton reveals at once; the sample sits in an aria-hidden copy.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StatsBranding } from "@/ee/client-portal/brands-shared";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Read =
  | { success: true; data: StatsBranding }
  | { success: false; error: { message: string } };

const server = vi.hoisted(() => ({
  answer: null as null | ((value: unknown) => void),
}));

vi.mock("@/ee/client-portal/stats-branding-actions", () => ({
  getStatsBrandingAction: () =>
    new Promise((resolve) => {
      server.answer = resolve;
    }),
  setStatsBrandingAction: vi.fn(),
}));
vi.mock("@/ee/client-portal/brand-actions", () => ({
  deleteClientBrandAction: vi.fn(),
  saveClientBrandAction: vi.fn(),
}));
vi.mock("@/components/workspace-provider", () => ({
  useWorkspaceHref:
    () =>
    (path = "") =>
      `/dashboard/acme${path}`,
}));

const { StatsBrandingSection } = await import(
  "@/ee/client-portal/stats-branding-section"
);

const BRANDING: StatsBranding = {
  available: true,
  canManage: true,
  allowed: true,
  whiteLabel: false,
  brandingPlan: "Pro",
  whiteLabelPlan: "Business",
  brandId: "brand_bayside",
  brands: [
    { id: "brand_bayside", name: "Bayside Catering", logo: null, accent: null },
  ],
  domainId: null,
  domains: [],
};

const t = en.app.dashboard.settings.clients.statsBrandingSection;

/** Elements matching `selector` that people (and screen readers) can reach. */
const reachable = (root: HTMLElement, selector: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter(
    (element) => !element.closest("[aria-hidden='true']"),
  );

describe("client branding in the share dialog while it loads", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    server.answer = null;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <StatsBrandingSection codeId="code_1" onShareChange={() => {}} />
        </NextIntlClientProvider>,
      ),
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const answer = (read: Read) => act(async () => server.answer?.(read));

  it("is one busy region with its own shapes, the sample out of reach", () => {
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(container.textContent).toContain(en.app.dashboard.loading.loading);
    // The sample section is laid out to be measured, but nobody can use it.
    expect(container.textContent).toContain(t.clientBranding);
    expect(reachable(container, "button, [role='combobox']")).toEqual([]);
  });

  it("shows the section once the branding arrives", async () => {
    await answer({ success: true, data: BRANDING });
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
    expect(reachable(container, "[role='combobox']")).toHaveLength(1);
    const labels = reachable(container, "button[aria-label]").map((button) =>
      button.getAttribute("aria-label"),
    );
    expect(labels).toContain(t.editName.replace("{name}", "Bayside Catering"));
  });

  it("shows nothing where the server keeps no client branding", async () => {
    await answer({ success: true, data: { ...BRANDING, available: false } });
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
    expect(container.textContent).not.toContain(t.clientBranding);
    expect(reachable(container, "label, button, [role='combobox']")).toEqual(
      [],
    );
  });

  it("shows only the error when the branding couldn't be read", async () => {
    await answer({ success: false, error: { message: "Couldn't load." } });
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
    const alert = container.querySelector("[role='alert']");
    expect(alert?.textContent).toBe("Couldn't load.");
  });
});
