// @vitest-environment jsdom
// The panel under Download after a signed-out download: it follows every
// download, "Not now" rests it, and its events say which download it was.
import { NextIntlClientProvider } from "next-intl";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  events: [] as [string, Record<string, unknown>][],
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/playground" }));
vi.mock("@repo/auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: state.user && { user: state.user },
      isPending: false,
    }),
  },
}));
vi.mock("@repo/analytics", () => ({
  track: (event: string, props: Record<string, unknown>) => {
    state.events.push([event, props]);
  },
}));
vi.mock("@repo/analytics/auth-prompt", () => ({
  trackAuthPromptShown: (
    prompt: object,
    kind: string,
    details: Record<string, unknown>,
  ) => state.events.push(["shown", { ...prompt, kind, ...details }]),
  trackAuthPromptDismissed: (
    prompt: object,
    kind: string,
    details: Record<string, unknown>,
  ) => state.events.push(["dismissed", { ...prompt, kind, ...details }]),
}));

const { DownloadNudge } = await import(
  "@/components/editor/action-bar/download-nudge"
);
const { useSignUpNudge } = await import("@/components/sign-up-nudge");
const { __resetSignUpNudgesForTests } = await import("@/lib/sign-up-nudges");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let download: (index: number | null) => void;
const onCta = vi.fn();

/** What the download dialog does with it: null is the dialog closed. */
function Host({ canBeDynamic }: { canBeDynamic: boolean }) {
  const [index, setIndex] = useState<number | null>(null);
  download = (next) => act(() => setIndex(next));
  const nudge = useSignUpNudge("after_download", index !== null);
  if (!(nudge.shown && index)) return null;
  return (
    <DownloadNudge
      canBeDynamic={canBeDynamic}
      contentType={canBeDynamic ? "url" : "text"}
      download={{ index, format: "png" }}
      onCta={onCta}
      onDismiss={nudge.dismiss}
      qr={{ value: "https://example.com" }}
    />
  );
}

const render = (canBeDynamic = true) =>
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <Host canBeDynamic={canBeDynamic} />
      </NextIntlClientProvider>,
    ),
  );
const press = (label: string) =>
  act(() =>
    [...container.querySelectorAll("button")]
      .find((button) => button.textContent === label)
      ?.click(),
  );
const DETAILS = {
  format: "png",
  content_type: "url",
  can_be_dynamic: true,
  dismiss_count: 0,
};

beforeEach(() => {
  __resetSignUpNudgesForTests();
  localStorage.clear();
  sessionStorage.clear();
  state.user = null;
  state.events = [];
  onCta.mockClear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("after a signed-out download", () => {
  it("offers an editable code, with Free's count from the code", () => {
    render();
    expect(container.textContent).toBe("");
    download(1);
    expect(container.textContent).toContain(
      "Make this code editable after print",
    );
    expect(container.textContent).toContain("Free includes 3 dynamic codes.");
    expect(container.querySelector("svg")).toBeTruthy();
    press("Make it editable");
    expect(onCta).toHaveBeenCalledTimes(1);
    expect(state.events).toEqual([
      [
        "shown",
        {
          reason: "after_download",
          surface: "playground",
          kind: "nudge",
          download_index: 1,
          ...DETAILS,
        },
      ],
      ["post_download_prompt_cta_clicked", { download_index: 1, ...DETAILS }],
    ]);
  });

  it("offers to save what can't be dynamic", () => {
    render(false);
    download(1);
    expect(container.textContent).toContain("Save this design to your account");
    expect(container.textContent).not.toContain("editable");
    press("Save design");
    expect(onCta).toHaveBeenCalledTimes(1);
  });

  it("follows every download, in the same dialog or a new one", () => {
    render();
    download(1);
    download(2);
    download(null);
    expect(container.textContent).toBe("");
    download(3);
    expect(container.textContent).toContain("Make it editable");
    expect(state.events.map(([, props]) => props.download_index)).toEqual([
      1, 2, 3,
    ]);
  });

  it('"Not now" puts it away for the downloads that follow', () => {
    render();
    download(1);
    press("Not now");
    expect(container.textContent).toBe("");
    expect(state.events.at(-1)).toEqual([
      "dismissed",
      {
        reason: "after_download",
        surface: "playground",
        kind: "nudge",
        download_index: 1,
        ...DETAILS,
      },
    ]);
    download(2);
    download(null);
    download(3);
    expect(container.textContent).toBe("");
  });

  it("never shows to someone signed in", () => {
    state.user = { id: "u_ana" };
    render();
    download(1);
    expect(container.textContent).toBe("");
  });
});
