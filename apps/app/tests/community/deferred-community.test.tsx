// @vitest-environment jsdom
// Community rows that load as they near the screen (components/community/
// deferred-community.tsx): a skeleton of the row's size, measured from a
// sample row, until the row arrives; then the row, and the button that
// loads it by hand is gone. When loading fails the skeleton stays, with
// the failure said and the button to try again. (jsdom has no layout, so
// the row "nears the screen" at once and the reveal is instant.)
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RAIL_CARD } from "@/components/community/card-layout";
import en from "@/messages/en.json";

const server = vi.hoisted(() => ({
  loadCommunityChunks:
    vi.fn<(keys: string[]) => Promise<Record<string, ReactNode>>>(),
}));
vi.mock("@/app/(app)/(home)/community/actions", () => server);

const { DeferredRow } = await import(
  "@/components/community/deferred-community"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const LABELS = {
  load: en.community.more.load,
  loading: en.community.more.loading,
  failed: en.community.more.failed,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  server.loadCommunityChunks.mockReset();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

/** A request the test answers when it chooses. */
function pending() {
  let settle:
    | {
        resolve: (value: Record<string, ReactNode>) => void;
        reject: (error: Error) => void;
      }
    | undefined;
  server.loadCommunityChunks.mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        settle = { resolve, reject };
      }),
  );
  return {
    resolve: (value: Record<string, ReactNode>) =>
      act(async () => settle?.resolve(value)),
    reject: () => act(async () => settle?.reject(new Error("offline"))),
  };
}

/** Lets the loader send what was asked for in the same moment (a timer). */
const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const draw = async (row: string) => {
  await act(async () =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en}>
        <DeferredRow count={4} kind="cards" labels={LABELS} row={row} />
      </NextIntlClientProvider>,
    ),
  );
  await tick();
};

const busy = () => container.querySelector('[aria-busy="true"]');
const button = () =>
  [...container.querySelectorAll("button")].find(
    (element) => !element.closest('[aria-hidden="true"]'),
  );

describe("a community row that loads later", () => {
  it("is a skeleton of a row of its cards until the row arrives", async () => {
    const request = pending();
    await draw("picks");
    expect(server.loadCommunityChunks).toHaveBeenCalledWith(["row:picks"]);
    expect(busy()).not.toBeNull();
    // The sample row, laid out unseen for the skeleton's measure.
    const sample = busy()?.querySelector('[aria-hidden="true"]');
    expect(sample?.hasAttribute("inert")).toBe(true);
    expect(sample?.querySelectorAll(`[class="${RAIL_CARD}"]`)).toHaveLength(4);
    expect(button()?.textContent).toContain(LABELS.loading);

    await request.resolve({
      "row:picks": (
        <ol aria-label="Staff picks">
          <li>Menu on the table</li>
        </ol>
      ),
    });
    expect(busy()).toBeNull();
    const row = container.querySelector('ol[aria-label="Staff picks"]');
    expect(row?.closest('[aria-hidden="true"]')).toBeNull();
    expect(row?.textContent).toBe("Menu on the table");
    expect(button()).toBeUndefined();
  });

  it("keeps the skeleton when the row fails, says so and offers to try again", async () => {
    const first = pending();
    await draw("fresh");
    await first.reject();
    expect(busy()).not.toBeNull();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      LABELS.failed,
    );
    expect(button()?.textContent).toBe(LABELS.load);

    const again = pending();
    await act(async () => button()?.click());
    await tick();
    expect(server.loadCommunityChunks).toHaveBeenCalledTimes(2);
    await again.resolve({ "row:fresh": <p>New this week</p> });
    expect(busy()).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
