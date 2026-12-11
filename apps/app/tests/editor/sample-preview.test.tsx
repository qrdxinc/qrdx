// @vitest-environment jsdom
// The playground preview before there's content (components/qr-preview-panel.tsx)
// shows a sample code drawn sharp, at full size, exactly as a real code, with
// a "Sample · Add your link to make it yours" label under it. It used to be
// blurred past scanning and faded, so the first thing a visitor saw in the
// product was a blur. The sample encodes our own site, so a scan of it lands
// somewhere harmless, and it never reaches a download: the store's value
// stays empty and the Download button stays off. Typing replaces the sample
// with the visitor's code at once.
import { CANONICAL_ORIGIN } from "@repo/config";
import { NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// The engine's code as a stub that says what it encodes: jsdom draws nothing,
// and what matters here is the value the preview hands it.
vi.mock("@/lib/qrdx-lazy/qr-code", () => ({
  QRCode: ({ value }: { value: string }) => <svg data-encodes={value} />,
}));
// What sits around the code (the AI art canvas, the scan score badge, the
// inline editors) has its own tests; here only its presence matters.
vi.mock("@/components/editor/art/art-canvas", () => ({
  ArtCanvas: () => null,
  useShownArt: () => ({
    visible: false,
    result: null,
    variant: null,
    generating: false,
    pendingVariations: 0,
  }),
}));
vi.mock("@/components/editor/scan-score", () => ({
  ScanScoreBadge: () => <div data-scan-score="" />,
}));
vi.mock("@/components/editor/part-inline/part-overlay", () => ({
  PartOverlay: () => <div data-part-overlay="" />,
}));
vi.mock("@/components/editor/frame-inline/frame-text-overlay", () => ({
  FrameTextOverlay: () => null,
}));

const { default: QRPreviewPanel, SAMPLE_PREVIEW_VALUE } = await import(
  "@/components/qr-preview-panel"
);
const { DownloadButton } = await import(
  "@/components/editor/action-bar/download-button"
);
const { defaultThemeState } = await import("@/config/qr");
const { useQREditorStore } = await import("@/store/editor-store");

const SAMPLE_SRC = "/images/editor/sample-qr.svg";
const messages = en.editor.qrPreviewPanel;

let container: HTMLDivElement;
let root: Root;

function render(node: ReactNode) {
  act(() => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <NuqsTestingAdapter>{node}</NuqsTestingAdapter>
      </NextIntlClientProvider>,
    );
  });
}

/** Lets effects and the lazy code chunk settle. */
async function settle(rounds = 6) {
  await act(async () => {
    for (let step = 0; step < rounds; step++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
}

/**
 * Outlasts the preview's swap: the sample leaves through a 0.1 s exit
 * animation before the visitor's code mounts (AnimatePresence, mode wait).
 */
async function swap() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  await settle();
}

const codeBox = () =>
  container.querySelector<HTMLElement>("[data-preview-code]");
const encodes = () =>
  container
    .querySelector("[data-preview-code] svg")
    ?.getAttribute("data-encodes");
/** The line under the code: the sample's prompt, or the score line. */
const label = () =>
  container.querySelector(".qx-pg-scorebar")?.textContent ?? "";

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useQREditorStore.setState({ value: "", contentType: "url" });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useQREditorStore.setState({ value: "", contentType: "url" });
});

describe("the preview's sample, before there's content", () => {
  it("is drawn sharp and at full size, like a real code", async () => {
    render(<QRPreviewPanel style={defaultThemeState.styles} />);
    await settle();

    const box = codeBox();
    expect(box, "the code is drawn").not.toBeNull();
    // No blur and no fading: the class list is what styles the sample.
    expect(box?.className).not.toMatch(/blur|opacity/);
    expect(box?.getAttribute("style") ?? "").not.toMatch(/filter|opacity/);
    // Still kept from the accessibility tree: the label below says it all.
    expect(box?.getAttribute("aria-hidden")).toBe("true");
  });

  it("encodes our own site, so a scan of it is harmless", async () => {
    expect(SAMPLE_PREVIEW_VALUE).toBe(CANONICAL_ORIGIN);
    render(<QRPreviewPanel style={defaultThemeState.styles} />);
    await settle();
    expect(encodes()).toBe(CANONICAL_ORIGIN);
    // The sample is only drawn: the editor's own content stays empty.
    expect(useQREditorStore.getState().value).toBe("");
  });

  it("is labelled as a sample, in place of the scan score", async () => {
    render(<QRPreviewPanel style={defaultThemeState.styles} />);
    await settle();
    expect(label()).toContain(messages.sample);
    expect(label()).toContain(messages.addYourLinkToMake);
    expect(container.querySelector("[data-scan-score]")).toBeNull();
    // No inline editors over the sample either.
    expect(container.querySelector("[data-part-overlay]")).toBeNull();
  });

  it("asks for details, not a link, for the other content types", async () => {
    useQREditorStore.setState({ contentType: "wifi" });
    render(<QRPreviewPanel style={defaultThemeState.styles} />);
    await settle();
    expect(label()).toContain(messages.addYourDetailsToMake);
  });

  it("is sharp as the server snapshot's image file too", async () => {
    render(
      <QRPreviewPanel
        sampleSrc={SAMPLE_SRC}
        still
        style={defaultThemeState.styles}
      />,
    );
    await settle();
    const box = codeBox();
    const image = box?.querySelector("img");
    expect(image?.getAttribute("src")).toBe(SAMPLE_SRC);
    expect(box?.className).not.toMatch(/blur|opacity/);
    expect(image?.className).not.toMatch(/blur|opacity/);
    expect(label()).toContain(messages.sample);
  });

  it("gives way to the visitor's code at once", async () => {
    render(<QRPreviewPanel style={defaultThemeState.styles} />);
    await settle();
    expect(encodes()).toBe(CANONICAL_ORIGIN);

    act(() => useQREditorStore.getState().setValue("https://example.com"));
    await swap();

    expect(encodes()).toBe("https://example.com");
    expect(codeBox()?.getAttribute("aria-hidden")).toBeNull();
    expect(label()).not.toContain(messages.sample);
    expect(container.querySelector("[data-scan-score]")).not.toBeNull();
    expect(container.querySelector("[data-part-overlay]")).not.toBeNull();
  });

  it("never reaches a download", async () => {
    const { useDownloadDialogStore } = await import(
      "@/components/editor/action-bar/download-dialog-store"
    );
    const { useContentFocusStore } = await import(
      "@/components/playground/content-focus"
    );
    useDownloadDialogStore.setState({ open: false });
    render(<DownloadButton tooltip={false} />);
    await settle();

    // On the sample it asks for the content (the Content step, its field
    // focused, a line saying why) instead of opening the download.
    act(() => container.querySelector("button")?.click());
    await settle();
    expect(useDownloadDialogStore.getState().open).toBe(false);
    expect(useContentFocusStore.getState().reason).toBe("download");

    act(() => useQREditorStore.getState().setValue("https://example.com"));
    await settle();
    act(() => container.querySelector("button")?.click());
    await settle();
    expect(useDownloadDialogStore.getState().open).toBe(true);
    useDownloadDialogStore.setState({ open: false });
  });
});
