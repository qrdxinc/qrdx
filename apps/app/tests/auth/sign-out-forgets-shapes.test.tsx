// @vitest-environment jsdom
// /sign-out forgets the skeleton shapes this browser remembered
// (components/clean/skeleton.tsx keeps some in localStorage), so the next
// person on the device doesn't get the last one's: once the session is
// gone, and when there was none to end. A failed sign-out keeps them: the
// person is still signed in.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

// next/font only works inside Next; the account pages' frame loads the clean faces.
vi.mock(
  "@repo/design-system/lib/clean-fonts",
  () => import("../support/clean-fonts"),
);

const calls = vi.hoisted(() => [] as string[]);
const auth = vi.hoisted(() => ({
  signOut: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("@repo/auth/client", () => ({ authClient: auth }));
vi.mock("@repo/analytics", () => ({
  track: () => undefined,
  resetAnalytics: () => undefined,
}));
vi.mock("@/components/clean/skeleton", () => ({
  forgetSkeletonShapes: () => calls.push("forget"),
}));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({
    push: () => undefined,
    replace: (href: string) => calls.push(`replace ${href}`),
    refresh: () => undefined,
    prefetch: () => undefined,
    back: () => undefined,
    forward: () => undefined,
  }),
}));

const { SignOutScreen } = await import(
  "@/app/(app)/(auth)/sign-out/sign-out-screen"
);
const { markSignOutIntent, SIGNED_OUT_PATH } = await import(
  "@/app/(app)/(auth)/sign-out/_lib/intent"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const copy = en.app.signOut.signOutScreen;

describe("signing out forgets the skeleton shapes", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    calls.length = 0;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    auth.getSession.mockResolvedValue({ data: { user: { id: "user_1" } } });
    auth.signOut.mockResolvedValue({ error: null });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  const open = () =>
    act(async () => {
      root.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <SignOutScreen />
        </NextIntlClientProvider>,
      );
    });

  const click = (label: string) =>
    act(async () => {
      [...host.querySelectorAll("button")]
        .find((button) => button.textContent === label)
        ?.click();
    });

  it("forgets them once the session is gone, then opens /sign-in", async () => {
    await open();
    expect(calls).toEqual([]);
    await click(copy.signOut);
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(calls).toEqual(["forget", `replace ${SIGNED_OUT_PATH}`]);
  });

  it("forgets them on arrival from the account menu", async () => {
    markSignOutIntent();
    await open();
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(calls).toEqual(["forget", `replace ${SIGNED_OUT_PATH}`]);
  });

  it("forgets them when there was no session to end", async () => {
    auth.getSession.mockResolvedValue({ data: null });
    await open();
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(calls).toEqual(["forget", `replace ${SIGNED_OUT_PATH}`]);
  });

  it("keeps them when signing out fails", async () => {
    auth.signOut.mockResolvedValue({ error: { message: "network" } });
    await open();
    await click(copy.signOut);
    expect(host.textContent).toContain(copy.youreStillSignedIn);
    expect(calls).toEqual([]);
  });
});
