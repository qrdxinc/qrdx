// @vitest-environment jsdom
// The download buttons under the barcode widget, which the dashboard's
// barcode editor renders too. In four columns every label spilled out of
// its button on 320 px phones: the grid has two columns on phones. (The QR
// code generator's buttons were tested here too; that widget is the
// site's now.)
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BarcodeDownloads,
  type BarcodeGeneratorState,
} from "@/components/sections/tools/barcode-generator";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(node: ReactNode) {
  act(() => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("the barcode widget's download buttons", () => {
  it("sit two to a row on phones and four from the sm breakpoint", () => {
    const state = {
      canDownload: true,
      downloading: null,
      download: vi.fn(),
    } as unknown as BarcodeGeneratorState;
    render(<BarcodeDownloads state={state} />);
    const grid = container.firstElementChild as HTMLElement;
    expect(grid.className).toMatch(/(^|\s)grid-cols-2(\s|$)/);
    expect(grid.className).toContain("sm:grid-cols-4");
    expect(
      [...grid.querySelectorAll("button")].map((button) =>
        button.textContent?.trim(),
      ),
    ).toEqual(["PNG", "SVG", "PDF", "More"]);
  });
});
