// @vitest-environment jsdom
// The editor while it loads (components/playground/playground-skeleton.tsx):
// layout B drawn as bars, in the route's loading view, the lazy editor's
// chunk and a client-side navigation into the editor. The skeleton library
// sends the script that draws the bars with the first skeleton the server
// renders; on the playground that can be a fallback which streams in after
// the one the first HTML paints, so SkeletonScript renders an empty hidden
// skeleton first, on the server only. These tests hold both halves: the
// script leads the server HTML, and the browser never keeps that skeleton.
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PageSkeleton, SkeletonProvider } from "@/components/clean/skeleton";
import {
  PlaygroundSkeleton,
  SkeletonScript,
} from "@/components/playground/playground-skeleton";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** The library's drawing script, as opposed to the one-line stub that defers to it. */
const DRAWING_SCRIPT = 'var B="skullet-ghost"';
const STUB = 'Symbol.for("skullet.boot")';

const wrap = (node: ReactNode) => (
  <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
    <SkeletonProvider>{node}</SkeletonProvider>
  </NextIntlClientProvider>
);

describe("the editor's skeleton on the server", () => {
  it("puts the drawing script ahead of every skeleton the page paints", () => {
    // A fallback rendered before the loading view takes the script when
    // nothing goes first; SkeletonScript goes first.
    const html = renderToString(
      wrap(
        <>
          <SkeletonScript />
          <PlaygroundSkeleton />
          <PageSkeleton label="Loading…">
            <p>Another part</p>
          </PageSkeleton>
        </>,
      ),
    );
    const script = html.indexOf(DRAWING_SCRIPT);
    const skeleton = html.indexOf('data-layout="skeleton"');
    expect(script).toBeGreaterThan(-1);
    expect(skeleton).toBeGreaterThan(script);
    // Sent once: the skeletons after it carry the stub.
    expect(html.split(DRAWING_SCRIPT)).toHaveLength(2);
    expect(html.indexOf(STUB, script + DRAWING_SCRIPT.length)).toBeGreaterThan(
      -1,
    );
  });

  it("draws the three steps and the Content step from the editor's own copy, hidden from people", () => {
    const html = renderToString(wrap(<PlaygroundSkeleton />));
    expect(html).toContain(en.editor.editor.loadingTheEditor);
    const { steps, content } = en.editor.playground;
    for (const step of [steps.content, steps.design, steps.download]) {
      expect(html).toContain(`>${step}<`);
    }
    expect(html).toContain(content.heading);
    expect(html).toContain(en.editor.contentForms.urlForm.websiteAddress);
    expect(html).toMatch(/skullet-loading="" aria-hidden="true"/);
  });
});

describe("the editor's skeleton in the browser", () => {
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

  it("keeps no script skeleton once the page is live", async () => {
    await act(async () => root.render(wrap(<SkeletonScript />)));
    expect(container.querySelector("[skullet-reveal]")).toBeNull();
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
  });

  it("says it's loading once, and keeps the controls out of reach", async () => {
    await act(async () => root.render(wrap(<PlaygroundSkeleton />)));
    const busy = container.querySelector("[aria-busy='true']");
    expect(busy?.getAttribute("data-layout")).toBe("skeleton");
    expect(busy?.textContent).toContain(en.editor.editor.loadingTheEditor);
    // The rail's panes are bars: measured from an inert, hidden copy.
    const pane = [...container.querySelectorAll("span")].find(
      (span) => span.textContent === en.editor.qrControlPanel.export,
    );
    expect(pane?.closest("[aria-hidden='true']")).not.toBeNull();
    expect(pane?.closest("[inert]")).not.toBeNull();
    // Nothing in it can be reached by keyboard or pointer while it loads.
    expect(container.querySelectorAll("button, a, input")).toHaveLength(0);
    // Without a sample, the code is a bar too.
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the sample code as it will be when the default look is coming", async () => {
    await act(async () =>
      root.render(
        wrap(<PlaygroundSkeleton sampleSrc="/images/editor/sample-qr.svg" />),
      ),
    );
    const code = container.querySelector("img");
    expect(code?.getAttribute("src")).toBe("/images/editor/sample-qr.svg");
    expect(code?.closest("[aria-hidden='true']")).toBeNull();
    expect(code?.getAttribute("fetchpriority")).toBe("high");
    // So does the line under it, which says it's a sample.
    expect(container.querySelector(".qx-pg-sample")?.textContent).toContain(
      en.editor.qrPreviewPanel.addYourLinkToMake,
    );
  });
});
