// @vitest-environment jsdom
// The "QR scans and NFC taps" card: a slim split bar, QR in the primary
// colour and NFC in a muted one, that stays full in a single colour when
// the other side is 0 (so it never looks like something failed to load),
// with the two counts and shares under it.
import { act, Suspense } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/lib/i18n/app-locale",
  async () => (await import("../support/intl")).appLocale,
);

const { ScanSourceCard } = await import(
  "@/app/(app)/dashboard/codes/_components/scan-source-card"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("the scan source card", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = (sources: { qr: number; nfc: number }) =>
    act(async () =>
      root.render(
        <Suspense fallback={null}>
          <ScanSourceCard sources={sources} />
        </Suspense>,
      ),
    );
  const bar = () => container.querySelector<HTMLElement>("[role='img']");
  const segments = () =>
    Array.from(
      container.querySelectorAll<HTMLElement>("[role='img'] [data-source]"),
    ).map((segment) => ({
      source: segment.dataset.source,
      width: segment.style.width,
      primary: /\bbg-primary\b/.test(segment.className),
    }));

  it("splits the bar by share, QR in the primary colour, NFC muted", async () => {
    await render({ qr: 3, nfc: 1 });
    expect(segments()).toEqual([
      { source: "qr", width: "75%", primary: true },
      { source: "nfc", width: "25%", primary: false },
    ]);
    expect(container.textContent).toContain("QR scans");
    expect(container.textContent).toContain("NFC taps");
    expect(container.textContent).toContain("75%");
    expect(container.textContent).toContain("25%");
  });

  it("fills the bar in the one colour when the other side is 0", async () => {
    await render({ qr: 12, nfc: 0 });
    expect(segments()).toEqual([
      { source: "qr", width: "100%", primary: true },
    ]);
    expect(bar()?.getAttribute("aria-label")).toBe("12 QR scans, 0 NFC taps");
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("0%");
  });

  it("is a slim rounded bar, empty before any scan", async () => {
    await render({ qr: 0, nfc: 0 });
    expect(bar()?.className).toMatch(/\bh-1\.5\b/);
    expect(bar()?.className).toMatch(/\brounded-full\b/);
    expect(segments()).toEqual([]);
  });
});
